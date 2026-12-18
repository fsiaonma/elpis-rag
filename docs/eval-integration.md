# elpis-eval 集成预留

elpis-rag 可独立运行；elpis-eval 通过 HTTP API 拉取可观测数据做质量评估。

## 推荐接口

| 能力 | 端点 |
| --- | --- |
| 检索 | `POST /api/v1/knowledge-bases/:id/retrieve` |
| 问答 | `POST /api/v1/knowledge-bases/:id/chat` |
| Trace | Dashboard `GET /api/proj/playground/trace-detail/:traceId` |

## 响应字段（eval 消费）

- `answer` / `sources[]` / `usage` / `timings` / `traceId`
- Trace 步骤：Retrieval、Context Assembly、LLM Generation 等

## 鉴权

使用知识库级 API Key：`X-API-Key` 头。

## 版本复现

导出知识库 JSON（`GET /api/proj/knowledge-base/:id`）含 `config` 快照；文档 `indexVersion` 用于索引版本对齐。