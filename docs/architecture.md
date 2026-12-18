# elpis-rag 架构

## 定位

elpis-rag 是独立 RAG 产品层，**业务与数据模型在本仓库**，**Agent / Embedding / Job / Trace 基础设施由 [Elpis](https://github.com/fsiaonma/elpis) 提供**。

## 模块

| 模块 | 职责 |
| --- | --- |
| `RagStore` | 知识库、文档、Chunk、API Key、会话、RAG Trace 文件持久化 |
| `IngestPipeline` | 解析 → Chunk（Elpis `chunkText`）→ Embedding（`resolveEmbedder`）→ `KbVectorStore` |
| `RetrievalService` | 向量检索 + `RagTraceBuilder` |
| `ChatService` | 检索 → 上下文组装 → LLM（`resolveLlm`）→ 引用 |
| `document-ingest` Job | 异步索引（Elpis `jobStart`） |
| `RagPlatformModule` | Dashboard API + `/api/v1` 对外接口 |

## 多知识库隔离

每个知识库使用独立向量索引目录：`data/vector/<knowledgeBaseId>/index.json`（语义与 Elpis `FileVectorStore` 一致）。

## Elpis 能力复用清单

- `serverStart` / `frontendBuild` / `jobStart`
- Nest 业务模块扫描 `dist/modules/**/*.module.js`
- `RagModule` + `ConfigService`
- RAG：`chunkText`、`resolveEmbedder`、`resolveLlm`
- Vue3 + Element Plus Dashboard 与 schema-view

## 数据流

```text
Upload → Job ingest → Chunks → Embed → KbVectorStore
Query  → Embed → TopK + threshold → Chat → LLM → Sources + Trace
```