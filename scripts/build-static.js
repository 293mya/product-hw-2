const fs = require('node:fs');
const path = require('node:path');

// dist is the maintained production application.  The root-level prototype is
// retained only for the Node demo and must never overwrite the deployed UI.
const dist = path.resolve(__dirname, '..', 'dist');
for (const file of ['index.html', 'app.js', 'auth.js', 'auth-extended.js', 'config.js', 'ai-route-complexity.js']) {
  if (!fs.existsSync(path.join(dist, file))) throw new Error(`Missing production asset: dist/${file}`);
}
console.log('Production dist/ verified; no legacy files copied.');
