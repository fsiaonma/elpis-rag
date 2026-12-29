<div align="center">

# Elpis RAG

**Build Knowledge. Power Intelligence.**

A self-hosted knowledge base and RAG application platform built on [Elpis](https://github.com/fsiaonma/elpis).<br>
Upload documents, test retrieval and chat with inline citations, inspect every execution trace, and integrate with your own systems over HTTP.

**English** · [简体中文](README.zh-CN.md)

[![Website](https://img.shields.io/badge/Website-elpis--rag-f0a92e?style=flat-square&logoColor=1a1200)](https://fsiaonma.github.io/elpis-rag/)
[![Live Demo](https://img.shields.io/badge/Live%20Demo-Try%20in%20Browser-3fc48f?style=flat-square)](https://fsiaonma.github.io/elpis-rag/demo/)
[![Deploy Pages](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis-rag/deploy-pages.yml?branch=main&style=flat-square&label=Pages)](https://github.com/fsiaonma/elpis-rag/actions/workflows/deploy-pages.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-5fa04e?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](#license)

[Website](https://fsiaonma.github.io/elpis-rag/) · [Live Demo](https://fsiaonma.github.io/elpis-rag/demo/) · [Features](#features) · [Quick Start](#quick-start) · [Configuration](#configuration) · [HTTP API](#http-api) · [Architecture](#architecture)

</div>

---

<p align="center">
  <a href="https://fsiaonma.github.io/elpis-rag/demo/">
    <img src="docs/screenshots/chat.png" alt="Elpis RAG Chat Playground with inline citations and source panel" width="100%">
  </a>
</p>

| Overview | Documents & Chunks | Retrieval Playground |
| :---: | :---: | :---: |
| ![Overview](docs/screenshots/overview.png) | ![Documents](docs/screenshots/documents.png) | ![Retrieval](docs/screenshots/retrieval.png) |

> *Screenshots were captured from an earlier build of the live demo in Chinese. The dashboard defaults to **English** and supports switching between English and Chinese (`EN` / `中文`) from the header bar.*

---

## Elpis 3.0.0 · Preserve chunk provenance

Ingestion pipeline → chunking → citation metadata

Place identical text on pages 2 and 7 of one document. Keep identical text on separate pages independently citable by document, page and knowledge base.

[`rag.chunk`](https://fsiaonma.github.io/elpis-rag/site/business.html) · [Rules](sdd/elpis-3/business.md) · [Implementation](app/rag/chunk-document.ts) · [Replay](scripts/business/replay.cjs)

From the repository root with Node.js 22.12+ and `@fsiaonma/elpis@3.0.0`, run the following checks. The replay uses synthetic data and a fixed model. It covers denial and answer correction. Production access and model quality need separate verification.

```sh
npm ci --ignore-scripts
npm run build:modules
npm run verify:impact
npm run verify:business
```

## Why Elpis RAG?

Most RAG wrappers return a paragraph and hide where it came from. Elpis RAG keeps every matched chunk, similarity score, and execution step visible:

- **Grounded with citations** — Answers point directly to matched document chunks and exact PDF page numbers, with a side-by-side source panel. When nothing passes the threshold, no reference is invented.
- **Full execution trace** — Every retrieval and chat call logs its pipeline steps (`retrieve` → `score` → `prompt` → `generate`), latency, token usage, and exact messages sent to the model.
- **Self-hosted & yours** — Metadata is stored in local JSON files under `RAG_DATA_DIR`; vectors live in isolated **Qdrant** collections (or local file indexes when you don't want Docker).
- **Zero-friction start** — Explore the entire workflow with `RAG_MOCK=1` and zero external accounts, then connect **Qianwen (DashScope)** or any **OpenAI-compatible** model endpoint.

## Features

| Capability | Description |
| :--- | :--- |
| **Multi-Knowledge-Base Isolation** | Separate documents, Qdrant collections (`elpis_rag_<id>`), chunking rules, retrieval settings, and system prompts per workspace. |
| **Document Ingestion** | Upload **PDF, DOCX, Markdown, TXT, and HTML** (up to 20 MB per file). Background jobs handle parsing, chunking, embedding, and indexing with live status polling and re-indexing. |
| **CJK-Friendly PDF Parsing** | Extracts PDF text page-by-page to preserve real page numbers in citations, and normalizes CJK radical code points (common in Chrome/macOS exports) for accurate search. |
| **Retrieval Playground** | Run vector search without calling the LLM. Inspect matched chunks and similarity scores while tuning `topK` and `scoreThreshold`. |
| **Chat Playground** | Multi-turn grounded Q&A with inline citations, source viewer, retrieval/generation timings, token usage, and an optional prompt debug view. |
| **HTTP API & Scoped Keys** | Generate and revoke per-knowledge-base API keys (displayed once on creation) and call `/api/v1` via `X-API-Key` or `Authorization: Bearer`. |
| **Traces & Evaluation Ready** | Inspect step-by-step inputs, outputs, and errors for every call; export knowledge base snapshots for repeatable evaluation. |
| **Bilingual UI (i18n)** | Dark-themed workspace built with Vue 3 and Element Plus. Defaults to English, with instant switching to Chinese persisted in `localStorage`. |

## Architecture

Elpis RAG is an application-layer repository built on **[Elpis](https://github.com/fsiaonma/elpis)** (NestJS + Vue 3 + LangGraph). Business logic and domain models live here, while module scanning, chunking helpers, LLM/embedding resolvers, background jobs, and dashboard primitives are provided by the framework.

```mermaid
flowchart LR
    subgraph Ingest["Ingestion Pipeline (Async Job)"]
        direction LR
        U[Upload File<br/>PDF / DOCX / MD / TXT / HTML] --> P[Parse<br/>Text & PDF Pages]
        P --> C[Chunk<br/>Window or By Page]
        C --> E1[Embed<br/>text-embedding-v3 / Mock]
        E1 --> V[(Vector Store<br/>Qdrant / File Index)]
    end

    subgraph Query["Retrieval & Chat Pipeline"]
        direction LR
        Q[User Query] --> E2[Embed Query]
        E2 --> R[Vector Search<br/>Top K & Threshold]
        V -.-> R
        R --> A[Assemble Context<br/>& System Prompt]
        A --> L[LLM Generation<br/>qwen-plus / Mock]
        L --> O[Answer + Citations<br/>+ Execution Trace]
    end
```

### Core Modules

| Module | Responsibility |
| :--- | :--- |
| `RagStore` | File-backed persistence for knowledge bases, documents, chunks, API keys, conversations, and traces (`RAG_DATA_DIR`). |
| `IngestPipeline` | Orchestrates parsing (`parse-document.ts`), chunking (`chunk-document.ts`), embedding, and vector upsert. |
| `QdrantKbVectorStore` / `KbVectorStore` | Per-knowledge-base vector storage (incremental Qdrant upserts or local JSON index). |
| `RetrievalService` | Similarity search with `topK` / `scoreThreshold` filtering and trace recording. |
| `ChatService` | Multi-turn RAG chat: retrieval, context assembly, LLM invocation, inline citations, and timings. |
| `document-ingest` | Asynchronous ingestion job powered by Elpis `jobStart`. |
| `RagPlatformModule` | NestJS module exposing Dashboard APIs (`/api/proj/*`) and the external API (`/api/v1/*`). |

See [docs/architecture.md](docs/architecture.md) for more details.

## Live Demo

Try Elpis RAG directly in your browser at **[fsiaonma.github.io/elpis-rag/demo/](https://fsiaonma.github.io/elpis-rag/demo/)**.

It is the real frontend built as static files with the backend replaced by an in-browser engine:

| Pre-loaded Knowledge Base | Documents | Chunks | Recorded Q&A | Contents |
| :--- | :---: | :---: | :---: | :--- |
| **Elpis Official Docs** | 5 PDFs | 142 | 10 | Quick start, server development, frontend & schema views, and AI capabilities |
| **ai-radar Knowledge Base** | 2 PDFs | 629 | 8 | Codebase & engineering docs for `fsiaonma/ai-radar` (generated via `elpis-repomap` & Elpis Context) |
| **Total** | **7 PDFs** | **771** | **18** | — |

- The **18 sample questions** return answers, citations, and traces recorded from the real **Qianwen + Qdrant** stack.
- Any other question runs **in-browser keyword matching** against the indexed chunks (no model is called).
- Everything you create or upload stays locally in your browser; click **Reset Data** (`重置数据`) in the top banner to restore the initial state.

Build or re-record the demo yourself:

```bash
npm run build:demo    # Build static site & demo into dist-demo/
npm run demo:record   # Re-record sample answers against a running local instance
```

## Quick Start

**Prerequisite:** Node.js **22.12** or later.

```bash
git clone https://github.com/fsiaonma/elpis-rag.git
cd elpis-rag
npm install
```

### Option 1: Mock Mode (No API Key, No Docker)

```bash
RAG_MOCK=1 npm start
```

Open **http://127.0.0.1:8080**. Embeddings and answers are generated by deterministic local rules, and vectors are stored in local files. Use this to explore the workflow, not to evaluate answer quality.

### Option 2: Real Models (Qdrant + Qianwen)

You need a running **Qdrant** instance and a **Qianwen (Alibaba Cloud DashScope) API key**.

**1. Start Qdrant** (Docker or standalone binary):

```bash
# With Docker Compose
docker compose up -d
```

```bash
# Or download a binary from https://github.com/qdrant/qdrant/releases and run:
./qdrant
```

Verify Qdrant is reachable:

```bash
curl http://127.0.0.1:6333/collections
```

**2. Configure your API key and start:**

```bash
export QWEN_API_KEY=sk-...
npm start
```

Open **http://127.0.0.1:8080**, create a knowledge base, upload a document (sample files are available in `fixtures/`), and test it in the Retrieval or Chat playground.

> You don't need to create collections in Qdrant manually. Each knowledge base gets its own collection (`elpis_rag_<id>`) automatically when its first document is indexed.
> Want to skip Qdrant? Set `RAG_VECTOR_DRIVER=file` to store vectors in local JSON files instead.

## Configuration

Settings are read from environment variables or `config/config.local.js`.

> **Note:** A `.env` file is **not** loaded automatically (`.env.example` is provided as a reference only). Either `export` variables in your shell, or copy `config/config.local.example.js` to `config/config.local.js` (git-ignored). `config/config.prod.js` forwards `config/config.local.js`, so both `npm start` (production) and `npm run dev` (local) share the same file.

### Environment Variables

| Variable | Default | Description |
| :--- | :--- | :--- |
| `QWEN_API_KEY` | — | Qianwen (DashScope) API key. Also accepts `DASHSCOPE_API_KEY`. Required unless `RAG_MOCK=1`. |
| `QWEN_LLM_MODEL` | `qwen-plus` | Chat completion model name. |
| `QWEN_EMBEDDING_MODEL` | `text-embedding-v3` | Embedding model name. |
| `QDRANT_URL` | `http://127.0.0.1:6333` | Qdrant HTTP endpoint. |
| `RAG_VECTOR_DRIVER` | `qdrant` | Vector backend (`qdrant` or `file`). Always `file` when `RAG_MOCK` is enabled. |
| `RAG_MOCK` | `false` | Set to `1` or `true` to use local rule-based mock embeddings and answers. |
| `RAG_DATA_DIR` | `./data` | Directory for knowledge bases, uploaded files, chunks, traces, and local vector files. |
| `IP` | `127.0.0.1` | Bind address (set to `0.0.0.0` behind a reverse proxy when exposing externally). |
| `PORT` | `8080` | HTTP server port. |

### Using Another OpenAI-Compatible Provider

Because both the LLM and embedding clients default to `provider: 'openai-compatible'`, you can override `baseURL`, `model`, and `apiKey` inside `config/config.local.js`:

<details>
<summary>Example <code>config/config.local.js</code></summary>

```js
module.exports = {
  ai: {
    llm: {
      models: {
        qwen: {
          provider: 'openai-compatible',
          baseURL: 'https://api.openai.com/v1',
          model: 'gpt-4o-mini',
          apiKey: process.env.OPENAI_API_KEY || '',
        },
      },
    },
    embedding: {
      models: {
        qwen: {
          provider: 'openai-compatible',
          baseURL: 'https://api.openai.com/v1',
          model: 'text-embedding-3-small',
          apiKey: process.env.OPENAI_API_KEY || '',
        },
      },
    },
    rag: {
      chunk: { size: 800, overlap: 100 },
      topK: 5,
    },
  },
};
```

</details>

> **Backup reminder:** Knowledge base metadata, uploaded files, and traces live in `RAG_DATA_DIR`; vectors live in Qdrant (unless using `RAG_VECTOR_DRIVER=file`). Back up both.

## HTTP API

Create a scoped API key on the **API Integration** page in the dashboard. Pass it using either header:

- `X-API-Key: <YOUR_API_KEY>`
- `Authorization: Bearer <YOUR_API_KEY>`

Each key is scoped to a single knowledge base; accessing another knowledge base returns `404`.

### Examples

**Chat with citations:**

```bash
curl -X POST 'http://127.0.0.1:8080/api/v1/knowledge-bases/<id>/chat' \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: YOUR_API_KEY' \
  -d '{
    "question": "How is configuration layered?",
    "topK": 5,
    "includeSources": true,
    "debug": false
  }'
```

**Vector retrieval only:**

```bash
curl -X POST 'http://127.0.0.1:8080/api/v1/knowledge-bases/<id>/retrieve' \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: YOUR_API_KEY' \
  -d '{
    "query": "How is configuration layered?",
    "topK": 5,
    "scoreThreshold": 0.35
  }'
```

### Endpoints

| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/health` | — | Service health check |
| `GET` | `/api/v1/knowledge-bases` | Yes | List the knowledge base scoped to the API key |
| `GET` | `/api/v1/knowledge-bases/:id` | Yes | Get knowledge base details |
| `DELETE` | `/api/v1/knowledge-bases/:id` | Yes | Delete a knowledge base |
| `GET` | `/api/v1/knowledge-bases/:id/documents` | Yes | List documents in a knowledge base |
| `GET` | `/api/v1/documents/:id` | Yes | Get document metadata and status |
| `DELETE` | `/api/v1/documents/:id` | Yes | Delete a document and its vectors |
| `POST` | `/api/v1/documents/:id/reindex` | Yes | Trigger re-indexing for a document |
| `POST` | `/api/v1/knowledge-bases/:id/retrieve` | Yes | Run vector similarity search |
| `POST` | `/api/v1/knowledge-bases/:id/chat` | Yes | Run multi-turn RAG chat |

For request/response schemas, see [docs/api.md](docs/api.md) and [docs/openapi.yaml](docs/openapi.yaml).

## Development

```bash
npm run dev          # Watch & rebuild TypeScript modules, restart server with nodemon
npm run dev:web      # Run frontend build in watch mode
npm run build        # Build backend modules (tsc) and frontend bundle
npm test             # Run integration tests (node:test)
```

<details>
<summary>All npm scripts</summary>

| Script | Description |
| :--- | :--- |
| `npm start` | Build backend + frontend, then start the production server |
| `npm run serve` | Start `server.js` directly (requires a prior build) |
| `npm run build` | Run `build:modules` and `build:web` |
| `npm run build:modules` | Compile TypeScript (`tsc -p tsconfig.json`) into `dist/` |
| `npm run build:web` | Bundle frontend assets via `build.js` |
| `npm run dev` | Concurrent TypeScript watch + nodemon server (`--dev`) |
| `npm run dev:web` | Frontend watch build (`build.js --dev`) |
| `npm test` | Compile modules and execute Node's built-in test runner |
| `npm run job:ingest` | Run a `document-ingest` background job from the CLI |
| `npm run fixtures:elpis-pdf` | Generate the Elpis documentation PDF fixtures |
| `npm run build:demo` | Build the static website and interactive demo into `dist-demo/` |
| `npm run demo:record` | Re-record demo Q&A responses against a running local instance |

</details>

## Troubleshooting

| Symptom | Cause & Fix |
| :--- | :--- |
| Every uploaded document ends as `failed` with a connection error on port `6333` | Qdrant is not running, or `QDRANT_URL` is incorrect. Verify with `curl http://127.0.0.1:6333/collections`. |
| Overview page warns that no model API key was detected | `QWEN_API_KEY` (or `DASHSCOPE_API_KEY`) is not set in the shell or `config/config.local.js`. Set it and restart. |
| Changed `RAG_VECTOR_DRIVER`, but an existing knowledge base still uses the old backend | The vector driver is bound when a knowledge base is created. Create a new knowledge base to use the updated driver. |
| Answers look generic or templated | The server was started with `RAG_MOCK=1`. The overview page displays a Mock mode banner when active. |

## Security & Known Limitations

- **No authentication on the admin UI:** Only `/api/v1/*` endpoints are protected by API keys. **Do not expose the admin dashboard directly to the public internet** — run it on a private network or behind an authenticating reverse proxy.
- **Chunking strategies:** `recursive` and `fixed` currently behave identically (fixed-size sliding window, default 800 chars / 100 overlap). PDFs also support page-level chunking via `structure`.
- **PDF text extraction:** Extracted text from complex PDF layouts may occasionally contain minor stray spaces.

## Documentation

- [Architecture](docs/architecture.md)
- [HTTP API Reference](docs/api.md) · [OpenAPI Spec](docs/openapi.yaml)
- [Deployment Guide](docs/deploy.md)
- [Historical elpis-eval integration](docs/eval-integration.md)
- [Roadmap](ROADMAP.md)
- [Changelog](CHANGELOG.md)

## Related

- **[Elpis](https://github.com/fsiaonma/elpis)** ([Docs](https://fsiaonma.github.io/elpis/)) — The full-stack enterprise & AI application framework (NestJS + Vue 3 + LangGraph) powering Elpis RAG.

## License

[MIT](package.json)
