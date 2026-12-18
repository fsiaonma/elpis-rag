# elpis-rag

**Build Knowledge. Power Intelligence.**

基于 [Elpis](https://github.com/fsiaonma/elpis) 的 AI 知识库与 RAG 应用平台（Elpis 生态第 3 款产品）。

## 快速开始

```bash
cd elpis-rag
npm install
cp .env.example .env
# 离线验收（Mock Embedding + LLM）
export RAG_MOCK=1
npm test
npm start
```

浏览器打开终端输出的地址。默认首页：**概览**。

![概览](docs/screenshots/overview.png)

| 知识库 | 文档管理 |
| --- | --- |
| ![知识库](docs/screenshots/knowledge-bases.png) | ![文档管理](docs/screenshots/documents.png) |

| 对话测试 | 检索测试 |
| --- | --- |
| ![对话测试](docs/screenshots/chat.png) | ![检索测试](docs/screenshots/retrieval.png) |

| API 集成 | 调用追踪 |
| --- | --- |
| ![API 集成](docs/screenshots/integration.png) | ![调用追踪](docs/screenshots/trace-detail.png) |

以上截图来自 Mock 模式（`RAG_MOCK=1`）下的真实页面，回答与相似度由本地规则生成，不代表真实模型效果。

### 真实环境：Qdrant + 千问

1. 启动向量库：本机 Qdrant（默认 `http://127.0.0.1:6333`，可用 `QDRANT_URL` 覆盖），或 `docker compose up -d`
2. 配置密钥：`export QWEN_API_KEY=sk-...`，或复制 `config/config.local.example.js` 为 `config/config.local.js` 后填写（该文件不进 git；`npm start` / `npm run serve` 与 `--dev` 都会读取它）
3. **不要**设置 `RAG_MOCK`；新建知识库会默认使用 **Qdrant**（一库一 collection）
4. 切片为定长滑动窗口（size/overlap，走 Elpis `chunkText`）；PDF 另可按页切分，切片带页码；向量化使用千问 **`text-embedding-v3`**（可用 `QWEN_EMBEDDING_MODEL` 覆盖）
5. `npm start`

仅用本地文件向量索引时：`export RAG_VECTOR_DRIVER=file`（适合无 Docker 的轻量调试）。

## 主要能力（MVP）

- 多知识库、文档上传（PDF/DOCX/TXT/MD/HTML）
- 异步索引（Elpis Job）
- 检索 / 聊天测试台、引用与 Trace
- `/api/v1` + API Key

## 文档

- [架构](docs/architecture.md)
- [API](docs/api.md)
- [OpenAPI](docs/openapi.yaml)
- [elpis-eval 集成](docs/eval-integration.md)

## 测试知识库

`fixtures/employee-handbook/` 企业员工手册样例（含可验证规则，如年假 10 天、差旅报销上限 5000 元）。

### Elpis 官方文档 PDF

`fixtures/elpis-docs-pdf/` 是由 Elpis 官方文档合并排版出的 5 份 PDF（工程指南 / 服务端 / 前端 / AI 基础 / AI 进阶），可直接在「文档管理」上传，用来测试 PDF 解析、页码引用与检索。重新生成：

```bash
npm run fixtures:elpis-pdf   # 需要本机 Chrome；Elpis 文档目录默认 ../elpis/docs，可用 ELPIS_DOCS_DIR 指定
```

## 许可

MIT