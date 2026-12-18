// 复制为 config/config.local.js（勿提交密钥）
// 真实链路：Qdrant + 千问 Embedding/LLM，并确保未设置 RAG_MOCK=1

module.exports = {
  rag: {
    vector: {
      defaultDriver: 'qdrant',
      qdrant: { url: 'http://127.0.0.1:6333' },
    },
  },
  ai: {
    llm: {
      models: {
        qwen: {
          apiKey: process.env.QWEN_API_KEY || '',
          model: 'qwen-plus',
        },
      },
    },
    embedding: {
      models: {
        qwen: {
          apiKey: process.env.QWEN_API_KEY || '',
          // 向量化模型（非「切片模型」；切片为规则切分 + 下列 embedding）
          model: 'text-embedding-v3',
        },
      },
    },
    rag: {
      chunk: { size: 800, overlap: 100 },
    },
  },
};