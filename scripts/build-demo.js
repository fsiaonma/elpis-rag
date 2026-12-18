const { execSync } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'dist-demo');
const DIST_PROD_DIR = path.join(ROOT, 'app/public/dist/prod');
const TPL_PATH = path.join(ROOT, 'app/public/dist/entry.dashboard.tpl');
const ELPIS_STATIC_DIR = path.join(ROOT, 'node_modules/@fsiaonma/elpis/app/public/static');
const SEED_JSON_PATH = path.join(ROOT, 'demo/seed.json');
const MOCK_API_PATH = path.join(ROOT, 'demo/mock-api.js');
const SKIP_WEB = process.argv.includes('--skip-web');

// 站点挂载的路径。项目仓库的 Pages 地址是 https://<用户>.github.io/<仓库名>/，所以默认带一层仓库名；
// 部署在域名根路径时设 DEMO_BASE=/。Elpis 的路由没有显式 base，vue-router 会读取 <base href>，
// 静态资源的绝对路径则在产物里改写，都不需要改动 Elpis。
const BASE = normalizeBase(process.env.DEMO_BASE || '/elpis-rag/');
const HOME_ROUTE = '/view/dashboard/sider/rag-home?proj_key=workspace&key=main&sider_key=ragDashboard';
const DEFAULT_ROUTE = `${BASE.slice(0, -1)}${HOME_ROUTE}`;

function normalizeBase(value) {
  const trimmed = String(value).replace(/^\/+|\/+$/g, '');
  return trimmed ? `/${trimmed}/` : '/';
}

// 这两个脚本的文件名不带哈希，浏览器会按旧缓存加载；用内容哈希做版本号，
// 否则重新部署后，来过的访客会拿新页面配旧数据（例如旧菜单）。
function version(relativePath) {
  const content = fs.readFileSync(path.join(OUT_DIR, relativePath));
  return crypto.createHash('sha256').update(content).digest('hex').slice(0, 10);
}

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? walk(full) : [full];
  });
}

function main() {
  if (!SKIP_WEB) {
    console.log('Building frontend bundle (npm run build:web)...');
    execSync('npm run build:web', { cwd: ROOT, stdio: 'inherit' });
  }

  if (!fs.existsSync(TPL_PATH) || !fs.existsSync(DIST_PROD_DIR)) {
    throw new Error('Frontend build output missing. Run `npm run build:web` first.');
  }
  if (!fs.existsSync(SEED_JSON_PATH)) {
    throw new Error('demo/seed.json missing. Run `npm run demo:record` first.');
  }

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT_DIR, 'dist/prod'), { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'static'), { recursive: true });
  fs.mkdirSync(path.join(OUT_DIR, 'demo'), { recursive: true });

  // 1. Copy compiled frontend assets
  fs.cpSync(DIST_PROD_DIR, path.join(OUT_DIR, 'dist/prod'), { recursive: true });

  // 打包产物里的资源前缀是写死的 /dist/prod/，按站点路径改写。
  if (BASE !== '/') {
    for (const file of walk(path.join(OUT_DIR, 'dist/prod'))) {
      if (!/\.(js|css)$/.test(file)) continue;
      const source = fs.readFileSync(file, 'utf8');
      const next = source.split('/dist/prod/').join(`${BASE}dist/prod/`);
      if (next !== source) fs.writeFileSync(file, next);
    }
  }

  // 2. Copy Elpis static assets (normalize.css, logo.png)
  if (fs.existsSync(ELPIS_STATIC_DIR)) {
    fs.cpSync(ELPIS_STATIC_DIR, path.join(OUT_DIR, 'static'), { recursive: true });
  }

  // 3. Copy browser-side mock API
  fs.copyFileSync(MOCK_API_PATH, path.join(OUT_DIR, 'demo/mock-api.js'));

  // 4. Generate demo/seed.js (seed data + current menu model)
  const model = require(path.join(ROOT, 'model/rag/model.js'));
  const workspace = require(path.join(ROOT, 'model/rag/project/workspace.js'));
  const projectConfig = {
    modelKey: 'rag',
    key: 'workspace',
    name: workspace.name || model.name || 'Elpis RAG',
    desc: workspace.desc || '',
    homePage: HOME_ROUTE,
    menu: model.menu || [],
  };
  const seedRaw = fs.readFileSync(SEED_JSON_PATH, 'utf8');
  const seedJs =
    `window.__ELPIS_DEMO_PROJECT__ = ${JSON.stringify(projectConfig)};\n` +
    `window.__ELPIS_DEMO_SEED__ = ${seedRaw};\n`;
  fs.writeFileSync(path.join(OUT_DIR, 'demo/seed.js'), seedJs);

  // 5. Render static index.html and 404.html from Elpis entry.dashboard.tpl
  const favicon =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23f0a92e'/%3E%3Cg fill='none' stroke='%231a1200' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7.5 9h17'/%3E%3Cpath d='M7.5 15h3.8'/%3E%3Cpath d='M7.5 21h5'/%3E%3Ccircle cx='19.2' cy='17.5' r='4.2'/%3E%3Cpath d='M22.2 20.5 25 23.3'/%3E%3C/g%3E%3C/svg%3E";
  let html = fs.readFileSync(TPL_PATH, 'utf8');
  html = html
    .replace(/\{\{\s*name\s*\}\}/g, 'Elpis RAG · Live Demo')
    .replace(/\{\{\s*projKey\s*\}\}/g, 'workspace')
    .replace(/\{\{\s*env\s*\}\}/g, 'production')
    .replace(/\{\{\s*options\s*\}\}/g, '{"locale":"en"}')
    .replace(/<link[^>]*rel="icon"[^>]*>/i, `<link href="${favicon}" rel="icon" type="image/svg+xml">`)
    .replace(/(href|src)="\/(static|dist)\//g, (_m, attr, dir) => `${attr}="${BASE}${dir}/`)
    .replace('<head>', `<head>\n\t<base href="${BASE}">`);

  const demoBootstrap = [
    '<script type="text/javascript">',
    '  (function () {',
    '    var p = window.location.pathname;',
    `    if (p.indexOf(${JSON.stringify(BASE + 'view/dashboard')}) !== 0) {`,
    `      window.history.replaceState(null, "", ${JSON.stringify(DEFAULT_ROUTE)});`,
    '    }',
    '    if (window.location.search.indexOf("proj_key=") === -1) {',
    '      var sep = window.location.search ? "&" : "?";',
    '      window.history.replaceState(null, "", window.location.pathname + window.location.search + sep + "proj_key=workspace");',
    '    }',
    '    window.projKey = "workspace";',
    '    window.env = "production";',
    '    window.options = { locale: "en" };',
    '  })();',
    '</script>',
    `<script src="${BASE}demo/seed.js?v=${version('demo/seed.js')}"></script>`,
    `<script src="${BASE}demo/mock-api.js?v=${version('demo/mock-api.js')}"></script>`,
  ].join('\n');

  // Inject before the first module script so XHR is patched before axios runs
  const moduleScriptIdx = html.indexOf('<script type="module"');
  if (moduleScriptIdx >= 0) {
    html = `${html.slice(0, moduleScriptIdx)}${demoBootstrap}\n${html.slice(moduleScriptIdx)}`;
  } else {
    html = html.replace('</body>', `${demoBootstrap}\n</body>`);
  }

  fs.writeFileSync(path.join(OUT_DIR, 'index.html'), html);
  fs.writeFileSync(path.join(OUT_DIR, '404.html'), html);
  fs.writeFileSync(path.join(OUT_DIR, '.nojekyll'), '');

  console.log(`Static demo built at ${OUT_DIR} (base: ${BASE})`);
}

main();
