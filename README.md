# elpis-rag

**English** | [简体中文](README.zh-CN.md)

**Build Knowledge. Power Intelligence.**

A self-hosted knowledge base and RAG platform built on [Elpis](https://github.com/fsiaonma/elpis). Upload documents, test retrieval and chat with citations, then call the same knowledge base from your own system over HTTP.

**Website: <https://fsiaonma.github.io/elpis-rag/>** · **Live demo: <https://fsiaonma.github.io/elpis-rag/demo/>** (static, no backend — see [what the demo is](#live-demo))

![Chat with citations](docs/screenshots/chat.png)

| Overview | Documents |
| --- | --- |
| ![Overview](docs/screenshots/overview.png) | ![Documents](docs/screenshots/documents.png) |

| Retrieval test | |
| --- | --- |
| ![Retrieval test](docs/screenshots/retrieval.png) | |

Screenshots are taken from the live demo. The interface is in Chinese.

## What it does

- Multiple isolated knowledge bases, each with its own chunking and retrieval settings
- Upload PDF, DOCX, Markdown, TXT, HTML; parsing, chunking and embedding run as a background job
- Retrieval test and chat test, with cited chunks, page numbers, timings and a step-by-step trace
- HTTP API under `/api/v1`, authenticated by per-knowledge-base API keys

## Quick start

Requires Node.js 22.12 or later.

```bash
git clone https://github.com/fsiaonma/elpis-rag.git
cd elpis-rag
npm install
```

### Option 1: try it without any account (mock mode)

```bash
RAG_MOCK=1 npm start
```

Open <http://127.0.0.1:8080>. Embeddings and answers are produced by local rules, not by a model. Use this to see the workflow, not to judge answer quality.

### Option 2: real models

You need two things: a running **Qdrant** (the vector database) and a **Qianwen (DashScope) API key** (embeddings and chat).

**1. Start Qdrant.** Pick one:

```bash
# With Docker
docker compose up -d
```

```bash
# Without Docker: download the binary for your system from
# https://github.com/qdrant/qdrant/releases, unpack it, then
./qdrant
```

Check that it is up. This should print a JSON response:

```bash
curl http://127.0.0.1:6333/collections
```

**2. Set the API key and start.**

```bash
export QWEN_API_KEY=sk-...
npm start
```

Open <http://127.0.0.1:8080>, create a knowledge base, upload a document, and ask a question in the chat test. `fixtures/` contains sample documents to upload.

You do not create anything in Qdrant by hand: each knowledge base gets its own collection (`elpis_rag_<id>`), created when its first document is indexed.

## Configuration

Settings are read from environment variables. A `.env` file is **not** loaded automatically; `export` the variables, or put the values in `config/config.local.js` (copy `config/config.local.example.js`; the file is git-ignored).

| Variable | Default | Meaning |
| --- | --- | --- |
| `QWEN_API_KEY` | — | Qianwen (DashScope) API key. Required unless `RAG_MOCK=1` |
| `QDRANT_URL` | `http://127.0.0.1:6333` | Where Qdrant is running |
| `RAG_VECTOR_DRIVER` | `qdrant` | Set to `file` to store vectors in local files and skip Qdrant |
| `RAG_MOCK` | off | `1` uses local rule-based embeddings and answers; no key, no Qdrant |
| `QWEN_LLM_MODEL` | `qwen-plus` | Chat model |
| `QWEN_EMBEDDING_MODEL` | `text-embedding-v3` | Embedding model |
| `RAG_DATA_DIR` | `./data` | Knowledge bases, documents, chunks and traces, stored as JSON files |
| `PORT` | `8080` | HTTP port |

Knowledge base metadata lives in `RAG_DATA_DIR`; vectors live in Qdrant. Back up both.

## Troubleshooting

| Symptom | Cause and fix |
| --- | --- |
| Every uploaded document ends as "failed", with a connection error to port 6333 | Qdrant is not running, or `QDRANT_URL` points to the wrong place. Run the `curl` check above. |
| The overview page says no model API key was detected | `QWEN_API_KEY` is not set in the shell that started the server. Set it and restart. |
| You changed `RAG_VECTOR_DRIVER` but an existing knowledge base still uses the old one | The vector store is fixed when a knowledge base is created. Create a new knowledge base. |
| Answers look canned | The server was started with `RAG_MOCK=1`. The overview page shows a Mock notice in that case. |

## Calling it from your system

Generate an API key on the "API 集成" page, then:

```bash
curl -X POST 'http://127.0.0.1:8080/api/v1/knowledge-bases/<id>/chat' \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: YOUR_API_KEY' \
  -d '{"question":"How is configuration layered?","includeSources":true}'
```

See [docs/api.md](docs/api.md) and [docs/openapi.yaml](docs/openapi.yaml) for all endpoints.

## Live demo

The demo at <https://fsiaonma.github.io/elpis-rag/demo/> is the same interface served as static files, with the API replaced by code running in your browser:

- It ships one knowledge base: five PDFs of the Elpis documentation, 142 chunks, indexed by the real pipeline.
- The ten sample questions return answers and citations recorded from the real stack (Qianwen + Qdrant).
- Any other question returns chunks found by keyword matching in the browser. No model is called.
- Whatever you create or upload stays in your own browser. "重置数据" at the top restores the original state.

Build it yourself with `npm run build:demo` (output in `dist-demo/`). `npm run demo:record` re-records the sample answers against a locally running real instance.

## Limitations

- The admin interface has no login. Do not expose it to the public internet as is; only `/api/v1` is protected by API keys.
- The interface is available in Chinese only.
- The "recursive" and "fixed" chunking strategies currently behave the same (fixed-size sliding window). PDFs can also be chunked by page.
- Text extracted from PDFs may contain a few stray spaces.

## More

- [Architecture](docs/architecture.md)
- [Deployment](docs/deploy.md)
- [Evaluation with elpis-eval](docs/eval-integration.md)
- [Changelog](CHANGELOG.md)

## License

MIT
