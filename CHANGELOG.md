# Changelog

## Unreleased

- 界面重做：统一深色主题；概览、知识库（卡片 + 创建 / 设置）、文档管理（拖拽上传、进度轮询、切片详情）、检索测试、对话测试（引用面板）、API 集成、调用追踪。
- 修复：所有自定义页面此前调用了不存在的 `curl.get/post`，请求从未发出；现统一通过 Elpis `$curl`。
- 修复：`/api/v1` 被 Elpis 页面签名守卫拦截（445），外部调用方现在只需 API Key；鉴权失败返回 401 / 404 及原因。
- 修复：中文文件名上传后乱码；PDF 此前拿不到真实页码，现逐页解析，切片与引用带页码。
- 修复：`npm start` / `npm run serve`（production）不读取 `config/config.local.js`。
- 修复：Mock 模式下新建知识库固定使用本地文件索引，不再写入 Qdrant。
- 检索 / 问答出错时返回真实原因（模型、向量库），不再统一显示「网络异常」。
- 新增 `npm run fixtures:elpis-pdf` 与 `fixtures/elpis-docs-pdf/`（Elpis 官方文档 PDF 测试语料）。

## 0.1.0 — 2025-12-18

- 基于 Elpis 的首个 MVP：知识库、文档摄取 Job、向量检索、RAG 对话、Trace、Dashboard 页面、`/api/v1`。
- Mock 模式（`RAG_MOCK=1`）用于自动化测试。