// Where the site editor reads and publishes, and the two values from setting up sign-in (admin/README.md,
// "Setting up sign-in"). Until both are filled in, only the local test mode works.
window.ZA = {
  config: {
    owner: 'zhanglab-physicalAI',
    repo: 'zhanglab-physicalai.github.io',
    branch: 'main',
    site: 'https://zhanglab-physicalai.github.io/',
    clientId: '',  // the GitHub App's Client ID, from its settings page (it starts with "Iv")
    helper: ''     // the sign-in helper's address, e.g. https://zhanglab-sign-in.example.workers.dev
  }
};
