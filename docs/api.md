# HTTP API

## 公开 API（`/api/v1`）

鉴权：`X-API-Key: <key>`（在控制台「API 集成」创建）。

### Health

`GET /api/v1/health`

### Chat

`POST /api/v1/knowledge-bases/:id/chat`

```json
{
  "question": "公司的年假有多少天？",
  "conversationId": "optional",
  "topK": 5,
  "includeSources": true,
  "debug": false
}
```

### Retrieve

`POST /api/v1/knowledge-bases/:id/retrieve`

```json
{
  "query": "公司的年假有多少天？",
  "topK": 5,
  "scoreThreshold": 0.35
}
```

## 管理 API（Dashboard）

前缀 `/api/proj/*`，与 Elpis schema-view 配套。

详见 `docs/openapi.yaml`。