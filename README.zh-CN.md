# elpis-rag

[English](README.md) | **简体中文**

**Build Knowledge. Power Intelligence.**

基于 [Elpis](https://github.com/fsiaonma/elpis) 的自部署知识库与 RAG 平台。上传文档，测试检索和带引用的问答，再让自己的业务系统通过 HTTP 调用同一个知识库。

**官网：<https://fsiaonma.github.io/elpis-rag/>** · **在线演示：<https://fsiaonma.github.io/elpis-rag/demo/>**（纯静态、没有后端，见[演示站说明](#在线演示)）

![带引用的问答](docs/screenshots/chat.png)

| 概览 | 文档管理 |
| --- | --- |
| ![概览](docs/screenshots/overview.png) | ![文档管理](docs/screenshots/documents.png) |

| 检索测试 | |
| --- | --- |
| ![检索测试](docs/screenshots/retrieval.png) | |

截图取自在线演示站。

## 能做什么

- 多个相互隔离的知识库，各自有独立的切片与检索参数
- 上传 PDF、DOCX、Markdown、TXT、HTML；解析、切片、向量化在后台任务中完成
- 检索测试与对话测试，展示引用片段、页码、耗时和逐步的调用追踪
- `/api/v1` HTTP 接口，按知识库发放 API Key 鉴权

## 快速开始

需要 Node.js 22.12 或更高版本。

```bash
git clone https://github.com/fsiaonma/elpis-rag.git
cd elpis-rag
npm install
```

### 方式一：不需要任何账号，先看流程（Mock 模式）

```bash
RAG_MOCK=1 npm start
```

打开 <http://127.0.0.1:8080>。向量和回答由本地规则生成，没有调用模型。适合看流程，不能用来判断回答质量。

### 方式二：接入真实模型

需要两样东西：一个运行中的 **Qdrant**（向量数据库），和一个**千问（DashScope）API Key**（向量化与对话）。

**1. 启动 Qdrant。** 二选一：

```bash
# 用 Docker
docker compose up -d
```

```bash
# 不用 Docker：到 https://github.com/qdrant/qdrant/releases
# 下载对应系统的可执行文件，解压后运行
./qdrant
```

确认它已启动，下面的命令应返回一段 JSON：

```bash
curl http://127.0.0.1:6333/collections
```

**2. 设置 API Key 并启动。**

```bash
export QWEN_API_KEY=sk-...
npm start
```

打开 <http://127.0.0.1:8080>，创建知识库，上传文档，然后在对话测试里提问。`fixtures/` 目录下有可以直接上传的样例文档。

不需要在 Qdrant 里手动建任何东西：每个知识库对应一个 collection（`elpis_rag_<id>`），在第一篇文档入库时自动创建。

## 配置

配置从环境变量读取。`.env` 文件**不会**被自动加载；请用 `export` 设置变量，或者把值写进 `config/config.local.js`（复制 `config/config.local.example.js`，该文件不进 git）。

| 变量 | 默认值 | 含义 |
| --- | --- | --- |
| `QWEN_API_KEY` | — | 千问（DashScope）API Key。除非 `RAG_MOCK=1`，否则必填 |
| `QDRANT_URL` | `http://127.0.0.1:6333` | Qdrant 的地址 |
| `RAG_VECTOR_DRIVER` | `qdrant` | 设为 `file` 时向量存本地文件，不需要 Qdrant |
| `RAG_MOCK` | 关闭 | 设为 `1` 时用本地规则生成向量和回答，不需要 Key 和 Qdrant |
| `QWEN_LLM_MODEL` | `qwen-plus` | 对话模型 |
| `QWEN_EMBEDDING_MODEL` | `text-embedding-v3` | 向量模型 |
| `RAG_DATA_DIR` | `./data` | 知识库、文档、切片、追踪记录，以 JSON 文件保存 |
| `PORT` | `8080` | HTTP 端口 |

知识库的元数据在 `RAG_DATA_DIR`，向量在 Qdrant，备份时两处都要备份。

## 常见问题

| 现象 | 原因与处理 |
| --- | --- |
| 上传的文档全部「失败」，报错里是连接 6333 端口失败 | Qdrant 没有启动，或 `QDRANT_URL` 指错了。用上面的 `curl` 命令检查。 |
| 概览页提示未检测到模型 API Key | 启动服务的那个终端里没有设置 `QWEN_API_KEY`。设置后重启。 |
| 改了 `RAG_VECTOR_DRIVER`，已有知识库还在用原来的向量库 | 向量库在创建知识库时就确定了。请新建一个知识库。 |
| 回答看起来像模板 | 服务是带着 `RAG_MOCK=1` 启动的，此时概览页会显示 Mock 提示。 |

## 从业务系统调用

在「API 集成」页面生成 API Key，然后：

```bash
curl -X POST 'http://127.0.0.1:8080/api/v1/knowledge-bases/<id>/chat' \
  -H 'Content-Type: application/json' \
  -H 'X-API-Key: YOUR_API_KEY' \
  -d '{"question":"配置是如何分层的？","includeSources":true}'
```

全部接口见 [docs/api.md](docs/api.md) 与 [docs/openapi.yaml](docs/openapi.yaml)。

## 在线演示

<https://fsiaonma.github.io/elpis-rag/demo/> 是同一套界面的静态版本，接口由运行在你浏览器里的代码代替：

- 预置一个知识库：5 份 Elpis 官方文档 PDF，142 个切片，由真实流程解析和切分。
- 10 个示例问题返回的回答和引用，是事先在真实环境（千问 + Qdrant）里录制的。
- 其他问题只返回浏览器内关键词匹配到的片段，不调用模型。
- 你新建、上传的内容只保存在自己的浏览器里，顶部的「重置数据」可以恢复初始状态。

自己构建：`npm run build:demo`（产物在 `dist-demo/`）。`npm run demo:record` 会对着本机运行中的真实实例重新录制示例回答。

## 已知限制

- 管理界面没有登录。不要原样暴露到公网；只有 `/api/v1` 受 API Key 保护。
- 界面目前只有中文。
- 切片策略里的「recursive」和「fixed」目前行为相同（定长滑动窗口）。PDF 另外支持按页切分。
- 从 PDF 提取的文本可能带有少量多余空格。

## 更多

- [架构](docs/architecture.md)
- [部署](docs/deploy.md)
- [接入 elpis-eval 评测](docs/eval-integration.md)
- [更新记录](CHANGELOG.md)

## 许可

MIT
