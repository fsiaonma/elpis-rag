<div align="center">

# Elpis RAG

**Build Knowledge. Power Intelligence.**

基于 [Elpis](https://github.com/fsiaonma/elpis) 的自部署知识库与 RAG 应用平台。<br>
上传文档、测试检索与带引用的问答、追踪每一步调用链路，并通过 HTTP 接口无缝接入你的业务系统。

[English](README.md) · **简体中文**

[![官网](https://img.shields.io/badge/Website-elpis--rag-f0a92e?style=flat-square&logoColor=1a1200)](https://fsiaonma.github.io/elpis-rag/)
[![在线体验](https://img.shields.io/badge/Live%20Demo-在线体验-3fc48f?style=flat-square)](https://fsiaonma.github.io/elpis-rag/demo/)
[![Deploy Pages](https://img.shields.io/github/actions/workflow/status/fsiaonma/elpis-rag/deploy-pages.yml?branch=main&style=flat-square&label=Pages)](https://github.com/fsiaonma/elpis-rag/actions/workflows/deploy-pages.yml)
[![Node.js](https://img.shields.io/badge/Node.js-%3E%3D22.12-5fa04e?style=flat-square&logo=node.js&logoColor=white)](https://nodejs.org/)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](#许可证)

[官网](https://fsiaonma.github.io/elpis-rag/) · [在线体验](https://fsiaonma.github.io/elpis-rag/demo/) · [核心功能](#核心功能) · [快速开始](#快速开始) · [配置说明](#配置说明) · [HTTP API](#http-api) · [系统架构](#系统架构)

</div>

---

<p align="center">
  <a href="https://fsiaonma.github.io/elpis-rag/demo/">
    <img src="docs/screenshots/chat.png" alt="Elpis RAG 对话测试界面：内联引用与右侧原文来源面板" width="100%">
  </a>
</p>

| 概览 | 文档与切片 | 检索测试 |
| :---: | :---: | :---: |
| ![概览](docs/screenshots/overview.png) | ![文档管理](docs/screenshots/documents.png) | ![检索测试](docs/screenshots/retrieval.png) |

> *截图取自早期版本的在线演示站（中文界面）。当前工作台默认**英文**，支持在顶部栏一键切换中英文（`EN` / `中文`）。*

---

## Elpis 3.0.0 · 保留分块引用来源

摄取流水线 → 文档分块 → 引用元数据

同一文档的第 2 页和第 7 页包含相同的文本。结构化分块按原页码标记文档与知识库。相同内容出现在不同页时引用不能合并。

[`rag.chunk`](https://fsiaonma.github.io/elpis-rag/site/business.html) · [业务依据](sdd/elpis-3/business.md) · [业务实现](app/rag/chunk-document.ts) · [运行回放](scripts/business/replay.cjs)

在本仓库根目录使用 Node.js 22.12+ 和 `@fsiaonma/elpis@3.0.0`。合成数据与固定模型用于验证授权拒绝和回答修复。生产授权和模型质量需要另行验证。

```sh
npm ci --ignore-scripts
npm run build:modules
npm run verify:impact
npm run verify:business
```

## 为什么选择 Elpis RAG？

多数 RAG 问答外壳只给你一段话，却隐藏了依据。Elpis RAG 把命中的片段、相似度分数和每一步执行耗时都摆在明面上：

- **每条回答都有出处** — 回答直接标注所依据的文档片段与真实 PDF 页码，并在右侧展开原文。没有片段达到阈值时，不会凭空编造引用。
- **全链路调用追踪** — 每次检索与问答都完整记录执行步骤（`retrieve` → `score` → `prompt` → `generate`）、耗时、Token 用量以及发送给模型的原始消息。
- **私有部署，数据可控** — 元数据以本地 JSON 文件存储在 `RAG_DATA_DIR`；向量存放在相互隔离的 **Qdrant** collection 中（无 Docker 场景也可切换为本地文件索引）。
- **零门槛上手** — 使用 `RAG_MOCK=1` 无需任何账号即可走通全流程，再随时接入**千问（阿里云百炼）**或任意 **OpenAI 兼容**模型接口。

## 核心功能

| 能力 | 说明 |
| :--- | :--- |
| **多知识库隔离** | 每个知识库拥有独立的文档集合、Qdrant collection（`elpis_rag_<id>`）、切片参数、检索阈值与系统提示词。 |
| **多格式文档入库** | 支持 **PDF、DOCX、Markdown、TXT、HTML**（单文件最大 20 MB）。后台任务异步执行解析、切片、向量化与入库，支持实时进度轮询与重建索引。 |
| **中文友好的 PDF 解析** | 逐页提取 PDF 文本以在引用中保留真实页码，并自动还原 CJK 部首码位（常见于 Chrome / macOS 导出的 PDF），避免检索漏召回。 |
| **检索测试** | 仅执行向量检索、不调用对话模型。直观查看命中片段与相似度排序，快速调优 `topK` 与 `scoreThreshold`。 |
| **对话测试** | 基于文档的多轮问答，提供内联引用、侧边原文面板、检索/生成耗时统计、Token 用量与可选的 Prompt 调试视图。 |
| **HTTP API 与鉴权** | 按知识库生成与吊销 API Key（完整内容仅在创建时展示一次），通过 `X-API-Key` 或 `Authorization: Bearer` 调用 `/api/v1`。 |
| **追踪与评测就绪** | 回看每次调用的逐步输入、输出与错误信息；支持导出知识库配置快照，供重复评测使用。 |
| **双语界面（i18n）** | 基于 Vue 3 与 Element Plus 构建的深色主题工作台。默认英文，支持在顶部栏即时切换中文，偏好自动保存至 `localStorage`。 |

## 系统架构

Elpis RAG 是构建在 **[Elpis](https://github.com/fsiaonma/elpis)**（NestJS + Vue 3 + LangGraph）之上的独立 RAG 应用仓库。业务与数据模型位于本仓库，模块扫描、切片工具、模型与向量解析、后台任务以及 Dashboard 基础能力均由框架提供。

```mermaid
flowchart LR
    subgraph Ingest["文档摄取流水线（异步任务）"]
        direction LR
        U[上传文件<br/>PDF / DOCX / MD / TXT / HTML] --> P[解析<br/>正文与 PDF 页码]
        P --> C[切片<br/>滑动窗口或按页]
        C --> E1[向量化<br/>text-embedding-v3 / Mock]
        E1 --> V[(向量存储<br/>Qdrant / 本地文件索引)]
    end

    subgraph Query["检索与问答流水线"]
        direction LR
        Q[用户提问] --> E2[问题向量化]
        E2 --> R[向量检索<br/>Top K 与阈值过滤]
        V -.-> R
        R --> A[组装上下文<br/>与系统提示词]
        A --> L[LLM 生成<br/>qwen-plus / Mock]
        L --> O[回答 + 引用来源<br/>+ 调用追踪]
    end
```

### 核心模块

| 模块 | 职责 |
| :--- | :--- |
| `RagStore` | 知识库、文档、切片、API Key、会话与调用追踪的本地文件持久化（`RAG_DATA_DIR`）。 |
| `IngestPipeline` | 编排文档解析（`parse-document.ts`）、切片（`chunk-document.ts`）、向量化与入库流程。 |
| `QdrantKbVectorStore` / `KbVectorStore` | 按知识库隔离的向量存储（支持 Qdrant 增量写入或本地 JSON 文件索引）。 |
| `RetrievalService` | 向量相似度检索、`topK` / `scoreThreshold` 过滤与追踪记录。 |
| `ChatService` | 多轮 RAG 问答：检索、上下文组装、LLM 调用、内联引用与耗时统计。 |
| `document-ingest` | 基于 Elpis `jobStart` 的异步文档索引任务。 |
| `RagPlatformModule` | NestJS 业务模块，提供控制台接口（`/api/proj/*`）与对外接口（`/api/v1/*`）。 |

更多架构细节请查阅 [docs/architecture.md](docs/architecture.md)。

## 在线体验

直接在浏览器中体验：**[fsiaonma.github.io/elpis-rag/demo/](https://fsiaonma.github.io/elpis-rag/demo/)**。

在线演示站是同一套前端界面的纯静态构建，后端接口由运行在浏览器内的引擎模拟：

| 预置知识库 | 文档数 | 切片数 | 预录制问答 | 内容说明 |
| :--- | :---: | :---: | :---: | :--- |
| **Elpis 官方文档** | 5 份 PDF | 142 | 10 | 快速开始、服务端开发、前端配置化页面与 AI 能力 |
| **ai-radar 知识库** | 2 份 PDF | 629 | 8 | `fsiaonma/ai-radar` 代码库与工程文档（由 `elpis-repomap` 与 Elpis Context 生成） |
| **合计** | **7 份 PDF** | **771** | **18** | — |

- **18 个示例问题**返回的回答、引用与追踪均录制自真实的 **千问 + Qdrant** 环境。
- 其他任意问题在浏览器内通过**关键词匹配**检索片段，不调用外部模型。
- 你新建的知识库和上传的文档仅保存在当前浏览器中，点击顶部横幅的**重置数据**（`Reset Data`）即可恢复初始状态。

自行构建或重新录制演示数据：

```bash
npm run build:demo    # 构建静态官网与演示站至 dist-demo/
npm run demo:record   # 对着本机运行中的真实实例重新录制示例问答
```

## 快速开始

**环境要求：** Node.js **22.12** 及以上版本。

```bash
git clone https://github.com/fsiaonma/elpis-rag.git
cd elpis-rag
npm install
```

### 方式一：Mock 模式（无需 API Key、无需 Docker）

```bash
RAG_MOCK=1 npm start
```

打开 **http://127.0.0.1:8080**。向量与回答由本地确定性规则生成，向量写入本地文件索引。适合快速了解流程，不用于评估回答质量。

### 方式二：真实模型（Qdrant + 千问）

需要准备一个运行中的 **Qdrant** 实例与一个**千问（阿里云百炼 DashScope）API Key**。

**1. 启动 Qdrant**（Docker 或独立二进制）：

```bash
# 使用 Docker Compose
docker compose up -d
```

```bash
# 或从 https://github.com/qdrant/qdrant/releases 下载对应系统的可执行文件并运行：
./qdrant
```

确认 Qdrant 已就绪：

```bash
curl http://127.0.0.1:6333/collections
```

**2. 设置 API Key 并启动：**

```bash
export QWEN_API_KEY=sk-...
npm start
```

打开 **http://127.0.0.1:8080**，创建知识库、上传文档（`fixtures/` 目录下提供可直接上传的样例文档），然后在检索测试或对话测试中提问。

> 无需在 Qdrant 中手动创建 collection。每个知识库会在首篇文档入库时自动创建独立的 `elpis_rag_<id>` collection。
> 如果不想启动 Qdrant，设置 `RAG_VECTOR_DRIVER=file` 即可将向量保存在本地 JSON 文件中。

## 配置说明

配置从环境变量或 `config/config.local.js` 读取。

> **注意：** 服务**不会**自动加载 `.env` 文件（`.env.example` 仅供参考）。请在终端中使用 `export` 设置环境变量，或复制 `config/config.local.example.js` 为 `config/config.local.js`（已加入 `.gitignore`）。`config/config.prod.js` 会原样透传 `config/config.local.js`，因此 `npm start`（生产）与 `npm run dev`（开发）共用同一份配置。

### 环境变量

| 变量 | 默认值 | 说明 |
| :--- | :--- | :--- |
| `QWEN_API_KEY` | — | 千问（DashScope）API Key，也兼容 `DASHSCOPE_API_KEY`。未开启 `RAG_MOCK` 时必填。 |
| `QWEN_LLM_MODEL` | `qwen-plus` | 对话模型名称。 |
| `QWEN_EMBEDDING_MODEL` | `text-embedding-v3` | 向量化模型名称。 |
| `QDRANT_URL` | `http://127.0.0.1:6333` | Qdrant HTTP 地址。 |
| `RAG_VECTOR_DRIVER` | `qdrant` | 向量存储驱动（`qdrant` 或 `file`）。开启 `RAG_MOCK` 时固定为 `file`。 |
| `RAG_MOCK` | `false` | 设为 `1` 或 `true` 启用本地规则 Mock 模式。 |
| `RAG_DATA_DIR` | `./data` | 知识库元数据、上传文件、切片、追踪记录及本地向量文件目录。 |
| `IP` | `127.0.0.1` | 监听地址（通过反向代理对外提供服务时设为 `0.0.0.0`）。 |
| `PORT` | `8080` | HTTP 服务端口。 |

### 接入其他 OpenAI 兼容模型

LLM 与 Embedding 默认均使用 `provider: 'openai-compatible'`，你可以在 `config/config.local.js` 中覆盖 `baseURL`、`model` 与 `apiKey`：

<details>
<summary><code>config/config.local.js</code> 示例</summary>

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

> **备份提示：** 知识库元数据、上传文件与追踪记录位于 `RAG_DATA_DIR`，向量数据位于 Qdrant（除非使用 `RAG_VECTOR_DRIVER=file`），备份时请同时备份两处。

## HTTP API

在控制台的 **API 集成**（`API Integration`）页面生成知识库级 API Key。支持以下两种请求头：

- `X-API-Key: <YOUR_API_KEY>`
- `Authorization: Bearer <YOUR_API_KEY>`

每个 Key 仅绑定单个知识库；访问其他知识库将返回 `404`。

### 调用示例

**带引用的问答：**

```bash
curl -X POST 'http://127.0.0.1:8080/api/v1/knowledge-bases/<id>/chat' \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: YOUR_API_KEY' \
  -d '{
    "question": "配置是如何分层的？",
    "topK": 5,
    "includeSources": true,
    "debug": false
  }'
```

**仅向量检索：**

```bash
curl -X POST 'http://127.0.0.1:8080/api/v1/knowledge-bases/<id>/retrieve' \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: YOUR_API_KEY' \
  -d '{
    "query": "配置是如何分层的？",
    "topK": 5,
    "scoreThreshold": 0.35
  }'
```

### 接口列表

| 方法 | 路径 | 鉴权 | 说明 |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/v1/health` | — | 服务健康检查 |
| `GET` | `/api/v1/knowledge-bases` | 需要 | 获取当前 API Key 绑定的知识库 |
| `GET` | `/api/v1/knowledge-bases/:id` | 需要 | 获取知识库详情 |
| `DELETE` | `/api/v1/knowledge-bases/:id` | 需要 | 删除知识库 |
| `GET` | `/api/v1/knowledge-bases/:id/documents` | 需要 | 获取知识库下的文档列表 |
| `GET` | `/api/v1/documents/:id` | 需要 | 获取文档元数据与状态 |
| `DELETE` | `/api/v1/documents/:id` | 需要 | 删除文档及其向量 |
| `POST` | `/api/v1/documents/:id/reindex` | 需要 | 触发文档重建索引 |
| `POST` | `/api/v1/knowledge-bases/:id/retrieve` | 需要 | 执行向量相似度检索 |
| `POST` | `/api/v1/knowledge-bases/:id/chat` | 需要 | 执行多轮 RAG 问答 |

完整的请求与响应结构请参见 [docs/api.md](docs/api.md) 与 [docs/openapi.yaml](docs/openapi.yaml)。

## 本地开发

```bash
npm run dev          # 监听编译 TypeScript 模块，并通过 nodemon 自动重启服务
npm run dev:web      # 前端监听构建
npm run build        # 构建后端模块（tsc）与前端资源
npm test             # 运行集成测试（node:test）
```

<details>
<summary>查看全部 npm scripts</summary>

| 命令 | 说明 |
| :--- | :--- |
| `npm start` | 构建前后端并启动生产服务 |
| `npm run serve` | 直接启动 `server.js`（需先完成构建） |
| `npm run build` | 执行 `build:modules` 与 `build:web` |
| `npm run build:modules` | 编译 TypeScript（`tsc -p tsconfig.json`）至 `dist/` |
| `npm run build:web` | 通过 `build.js` 打包前端资源 |
| `npm run dev` | 并行运行 TypeScript watch 与 nodemon 服务（`--dev`） |
| `npm run dev:web` | 前端监听构建（`build.js --dev`） |
| `npm test` | 编译模块并运行 Node 内置测试框架 |
| `npm run job:ingest` | 通过命令行触发 `document-ingest` 后台任务 |
| `npm run fixtures:elpis-pdf` | 生成 Elpis 官方文档 PDF 测试语料 |
| `npm run build:demo` | 构建静态官网与在线演示站至 `dist-demo/` |
| `npm run demo:record` | 对着本机运行中的真实实例重新录制演示问答 |

</details>

## 常见问题

| 现象 | 原因与处理 |
| :--- | :--- |
| 上传的文档全部变成 `failed`，报错连接 `6333` 端口失败 | Qdrant 未启动或 `QDRANT_URL` 配置有误。请运行 `curl http://127.0.0.1:6333/collections` 排查。 |
| 概览页提示未检测到模型 API Key | 启动服务的终端或 `config/config.local.js` 中未设置 `QWEN_API_KEY`（或 `DASHSCOPE_API_KEY`）。设置后重启。 |
| 修改了 `RAG_VECTOR_DRIVER`，但已有知识库仍在使用旧向量库 | 向量驱动在创建知识库时即已固定。请新建知识库以使用新驱动。 |
| 回答看起来像固定模板 | 服务以 `RAG_MOCK=1` 启动，此时概览页会显示 Mock 模式提示。 |

## 安全与已知限制

- **管理界面无登录鉴权：** 仅 `/api/v1/*` 接口受 API Key 保护。**请勿将管理后台直接暴露到公网**，建议部署在内网或置于带鉴权的反向代理之后。
- **切片策略：** `recursive` 与 `fixed` 当前行为一致（定长滑动窗口，默认 800 字符 / 重叠 100）。PDF 另支持通过 `structure` 按页切片。
- **PDF 文本提取：** 复杂排版的 PDF 提取结果可能偶发少量多余空格。

## 相关文档

- [系统架构](docs/architecture.md)
- [HTTP API 说明](docs/api.md) · [OpenAPI 规范](docs/openapi.yaml)
- [部署指南](docs/deploy.md)
- [旧版 elpis-eval 联动记录](docs/eval-integration.md)
- [路线图](ROADMAP.md)
- [更新记录](CHANGELOG.md)

## 相关项目

- **[Elpis](https://github.com/fsiaonma/elpis)**（[文档](https://fsiaonma.github.io/elpis/)）— 驱动 Elpis RAG 的企业级全栈与 AI 应用框架（NestJS + Vue 3 + LangGraph）。

## 许可证

[MIT](package.json)
