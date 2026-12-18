# 部署

## 本地

```bash
export RAG_MOCK=1   # 可选：无外部 API 的验收
npm start
```

默认监听 `127.0.0.1:8080`。对外暴露时设置 `IP=0.0.0.0` 并配置反向代理与 TLS。

## 数据目录

`RAG_DATA_DIR`（默认 `./data`）包含知识库、上传文件、向量索引与 Trace。

## Qdrant（可选）

非 Mock 模式下新建的知识库默认使用 Qdrant（一库一个 collection，地址取 `QDRANT_URL`，默认 `http://127.0.0.1:6333`），需自行运行 Qdrant 服务。设置 `RAG_VECTOR_DRIVER=file` 可改用每库独立的本地文件索引；Mock 模式固定使用文件索引。

## 本地配置

`config/config.local.js`（不进 git）用于放模型 Key 等本机配置。`config/config.prod.js` 会原样透传它，因此 `npm start` / `npm run serve`（production）与 `--dev` 读取的是同一份。