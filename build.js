const fs = require('fs');
const path = require('path');

const isDev = process.argv.includes('--dev');
process.env._ENV = process.env._ENV || (isDev ? 'local' : 'production');

const { frontendBuild } = require('@fsiaonma/elpis');

const startedAt = Date.now();
frontendBuild(process.env._ENV);

if (!isDev) {
  const MIN_ENTRY_BYTES = 2048;

  function dashboardBundleValid(root) {
    const tpl = fs.readFileSync(path.join(root, 'app/public/dist/entry.dashboard.tpl'), 'utf8');
    const match = tpl.match(/src="\/(dist\/prod\/js\/entry\.dashboard-[^"]+\.js)"/);
    if (!match) {
      return false;
    }
    const entry = path.join(root, 'app/public', match[1]);
    return fs.existsSync(entry) && fs.statSync(entry).size >= MIN_ENTRY_BYTES;
  }

  process.on('beforeExit', () => {
    const root = process.cwd();
    const tpl = path.resolve(root, 'app/public/dist/entry.dashboard.tpl');
    const tplFresh = fs.existsSync(tpl) && fs.statSync(tpl).mtimeMs >= startedAt;
    if (!tplFresh) {
      console.error('\nFrontend build failed: entry.dashboard.tpl was not produced.\n');
      process.exitCode = 1;
      return;
    }
    if (!dashboardBundleValid(root)) {
      console.error('\nFrontend build failed: dashboard bundle missing or stub.\n');
      process.exitCode = 1;
    }
  });
}