// The editor's one username and password. They are not stored anywhere: they are what the site's GitHub key is
// encrypted with. The encrypted key is a public file (admin/key.json), so anyone can try passwords on it on their own
// computer for as long as they like. A long random password is therefore the whole protection, and setup.js insists on
// one; the rounds below only make each try slower. How it all fits together: admin/README.md.
(function () {
  var ZA = window.ZA;
  var ROUNDS = 1000000;  // changing it makes the key.json there is unreadable
  var RSA = { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' };

  function bytes(b64) { return Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); }); }

  function b64(buffer) { return btoa(String.fromCharCode.apply(null, new Uint8Array(buffer))); }

  function b64url(buffer) { return b64(buffer).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

  async function secret(username, password, salt) {
    // a capital letter in the username, or a space picked up while pasting, should not keep anyone out
    var typed = new TextEncoder().encode(username.trim().toLowerCase() + '\n' + password.trim());
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: salt, iterations: ROUNDS },
      await crypto.subtle.importKey('raw', typed, 'PBKDF2', false, ['deriveKey']),
      { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'unwrapKey']);
  }

  // one DER element: its tag, its length, its contents
  function der(tag, parts) {
    var body = [].concat.apply([], parts.map(function (p) { return Array.from(p); })), n = body.length;
    return [tag].concat(n < 128 ? [n] : n < 256 ? [0x81, n] : [0x82, n >> 8, n & 255], body);
  }

  // GitHub writes keys as PKCS#1 ("BEGIN RSA PRIVATE KEY"); browsers only read PKCS#8, which is the same key with a
  // note in front saying that it is an RSA key
  function pkcs8(pem) {
    var rsa = [0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00];
    return new Uint8Array(der(0x30, [[2, 1, 0], rsa, der(4, [bytes(pem.replace(/-----[^-]+-----|\s/g, ''))])]));
  }

  ZA.key = {
    // what key.json holds
    lock: async function (username, password, pem, app) {
      var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
      var locked = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, await secret(username, password, salt), pkcs8(pem));
      return {
        about: 'The site editor\'s GitHub key, encrypted with the editor\'s username and password. See admin/README.md.',
        app: app, salt: b64(salt), iv: b64(iv), key: b64(locked)
      };
    },

    // The key comes out as one the browser can sign with but never shows again, not even to this page.
    // Fails when the username or the password is not the one it was locked with.
    unlock: async function (username, password, file) {
      return crypto.subtle.unwrapKey('pkcs8', bytes(file.key), await secret(username, password, bytes(file.salt)),
        { name: 'AES-GCM', iv: bytes(file.iv) }, RSA, false, ['sign']);
    },

    // the signed note that tells GitHub "this is the App", good for nine minutes (GitHub allows ten); it is dated a
    // minute back for computers whose clock runs a little fast
    note: async function (key, app) {
      var now = Math.floor(Date.now() / 1000), text = function (o) { return b64url(new TextEncoder().encode(JSON.stringify(o))); };
      var note = text({ alg: 'RS256', typ: 'JWT' }) + '.' + text({ iat: now - 60, exp: now + 540, iss: app });
      return note + '.' + b64url(await crypto.subtle.sign(RSA.name, key, new TextEncoder().encode(note)));
    }
  };
})();
