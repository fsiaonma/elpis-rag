# 实施计划

1. 在隔离副本用原锁文件执行 `npm ci` 并建立基线。
2. 精确固定框架版本，由 npm 更新锁文件，复跑 `npm run build && npm test`。用临时 RAG_DATA_DIR 和 mock 验证文档索引、检索与问答，检查生产模板引用的脚本均存在。
3. 核对正式包内容和工作区差异，在框架仓库执行 `npm run compat -- --project elpis-rag`。若升级失败，恢复原清单、锁文件和依赖目录。
