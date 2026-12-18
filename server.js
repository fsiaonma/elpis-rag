process.env.IP = process.env.IP || '127.0.0.1';
process.env._ENV = process.env._ENV || (process.argv.includes('--dev') ? 'local' : 'production');

const { serverStart } = require('@fsiaonma/elpis');

const HOME_PAGE = '/view/dashboard/sider/rag-home?proj_key=workspace&key=main&sider_key=ragDashboard';

serverStart({
  name: 'elpis-rag',
  homePage: HOME_PAGE,
  locale: 'en',
}).then(() => {
  const port = process.env.PORT || 8080;
  console.log(`\nelpis-rag is ready: http://${process.env.IP}:${port}${HOME_PAGE}\n`);
}).catch((error) => {
  console.error(error);
  process.exit(1);
});