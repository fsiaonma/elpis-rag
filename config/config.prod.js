// `npm run serve` / `npm start` 以 production 模式运行，Elpis 此时读取本文件而不是
// config.local.js。自部署只需要维护一份本地配置，所以这里把 config.local.js 原样透传；
// 该文件不存在时结果为空对象。

let userConfig = {};

try {
  userConfig = require('./config.local.js');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND' || !String(error.message).includes('config.local.js')) {
    throw error;
  }
}

module.exports = userConfig;
