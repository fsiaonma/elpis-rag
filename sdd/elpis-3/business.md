# rag.chunk · 保留分块引用来源

结构化分块按原页码标记文档与知识库。相同内容出现在不同页时引用不能合并。

Keep identical text on separate pages independently citable by document, page and knowledge base.

## Decision

以 [ingest.pipeline.ts](../../app/rag/ingest.pipeline.ts) 调用的 [buildChunks](../../app/rag/chunk-document.ts) 为依据。
[合成样例](../../scripts/business/sample.cjs) 只选择 manual，实际调用本项目业务函数，限定输出字段。
[独立断言](../../scripts/business/check.cjs) 按上述规则固定预期，修改前需复核业务含义。

在仓库根用 Node.js 22.12+ 执行 `npm ci --ignore-scripts`、`npm run build:modules` 和 `npm run verify:business`。
`node_modules/.bin/elpis capability show rag.chunk` 查看声明。check-rag 为验收用 Skill 名称。声明不注册线上接口，离线校验不能证明生产授权或模型质量。
