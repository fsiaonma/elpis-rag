const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT, process.env.RAG_DATA_DIR || 'data');
const OUT_FILE = path.resolve(ROOT, 'demo/seed.json');
const SERVER_URL = process.env.RAG_SERVER_URL || 'http://127.0.0.1:8080';
const SIGN_KEY = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
const SEED_VERSION = 2;
const SHOULD_RECORD = process.argv.includes('--record');
const SHOULD_RECORD_ALL = process.argv.includes('--record-all');

const KB_PRESETS = [
  {
    matchName: 'elpis',
    id: 'kb-elpis-docs',
    name: 'Elpis 官方文档',
    description:
      '预置的 Elpis Framework 5 份官方文档 PDF，包含快速开始、服务端、前端配置化与 AI 能力。',
    tags: ['Elpis', '官方文档', '预置'],
    collection: 'elpis_rag_demo',
    apiKey: {
      id: 'key-demo-sample',
      name: '演示示例 Key（不可真实调用）',
      keyPrefix: 'sk_demo_elpi',
    },
    sampleQuestions: [
      'Elpis 是什么框架？服务端和前端分别基于什么技术？',
      'Elpis 的配置文件是如何分层的？',
      'Elpis 的请求链路和常见错误码有哪些？',
      '如何开发并运行一个一次性任务 Job？',
      '如何在 model 中配置菜单和分组菜单？',
      '前端页面里怎么使用 $curl 发请求？',
      '如何在 Elpis 中接入和配置 LLM？',
      'Elpis 的 Agent、Skill、Tool 之间是什么关系？',
      'Elpis 的 RAG 知识库包含哪些核心步骤？',
      'Elpis 支持哪些 Guardrail 输入安全与 Trace 能力？',
    ],
  },
  {
    matchName: 'ai-radar',
    id: 'kb-ai-radar',
    name: 'ai-radar 知识库',
    description:
      'fsiaonma/ai-radar 仓库的代码库与工程知识库 PDF（由 elpis-repomap 与 Elpis Context 生成），涵盖架构、采集流水线、排序规则、Agent 与部署。',
    tags: ['ai-radar', '代码库', '预置'],
    collection: 'elpis_rag_demo_ai_radar',
    apiKey: {
      id: 'key-demo-ai-radar',
      name: '演示示例 Key（不可真实调用）',
      keyPrefix: 'sk_demo_radr',
    },
    sampleQuestions: [
      'ai-radar 是什么项目？主要面向谁，有哪些核心功能？',
      'ai-radar 使用了哪些技术栈和外部依赖？',
      'ai-radar 的定期采集流水线是如何工作的？',
      'ai-radar 如何对资讯进行排序与推荐打分？',
      '行业日报和 GitHub 开源热榜是如何生成与更新的？',
      'industry-analyst 行业分析师 Agent 的作用是什么？',
      'ai-radar 的数据存储结构（lib/store.mjs 等）是如何设计的？',
      '如何本地启动 ai-radar 并部署到 GitHub Pages？',
    ],
  },
];

function cleanText(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/\u0001/g, ' ').replace(/\r\n/g, '\n');
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function normalizeQuestion(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[？?！!。，,、；;：:\s“”"'`~·()（）【】[\]]+/g, '')
    .trim();
}

function signedHeaders() {
  const st = String(Date.now());
  const sign = crypto.createHash('md5').update(`${SIGN_KEY}_${st}`).digest('hex');
  return {
    'Content-Type': 'application/json',
    s_t: st,
    s_sign: sign,
    proj_key: 'workspace',
  };
}

async function recordQuestion(rawKbId, demoKbId, question) {
  const res = await fetch(`${SERVER_URL}/api/proj/playground/chat`, {
    method: 'POST',
    headers: signedHeaders(),
    body: JSON.stringify({
      knowledgeBaseId: rawKbId,
      question,
      topK: 5,
      debug: false,
    }),
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for "${question}"`);
  }
  const body = await res.json();
  if (!body.success || !body.data) {
    throw new Error(`API error (${body.code}): ${body.message} for "${question}"`);
  }
  const d = body.data;
  return {
    knowledgeBaseId: demoKbId,
    question,
    answer: cleanText(d.answer || ''),
    sources: (d.sources || []).map((s, idx) => ({
      documentId: s.documentId,
      documentName: s.documentName,
      chunkId: s.chunkId,
      content: cleanText(s.content || ''),
      score: typeof s.score === 'number' ? Number(s.score.toFixed(4)) : 0,
      page: typeof s.page === 'number' ? s.page : undefined,
      citation: s.citation || idx + 1,
    })),
    usage: d.usage || { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
    timings: d.timings || { retrievalMs: 0, generationMs: 0, totalMs: 0 },
    traceId: d.traceId || '',
  };
}

function sanitizeTrace(trace) {
  const copy = JSON.parse(JSON.stringify(trace));
  if (Array.isArray(copy.steps)) {
    copy.steps = copy.steps.map((step) => ({
      ...step,
      input: step.input,
      output:
        step.output && typeof step.output === 'object' && !Array.isArray(step.output)
          ? step.output
          : typeof step.output === 'string'
            ? cleanText(step.output).slice(0, 1200)
            : step.output,
    }));
  }
  return copy;
}

function buildKbEntry(preset, rawKb, allDocIds, docsDir) {
  const kb = {
    id: preset.id,
    name: preset.name,
    description: rawKb.description || preset.description,
    tags: rawKb.tags?.length ? rawKb.tags : preset.tags,
    status: 'ready',
    sampleQuestions: preset.sampleQuestions,
    config: {
      embeddingModelKey: 'qwen',
      llmModelKey: 'qwen',
      vectorStore: {
        driver: 'qdrant',
        url: 'http://127.0.0.1:6333',
        collection: preset.collection,
      },
      chunking: rawKb.config?.chunking || { strategy: 'fixed', size: 800, overlap: 100 },
      retrieval: rawKb.config?.retrieval || { topK: 5, scoreThreshold: 0.35 },
      prompts: rawKb.config?.prompts || {
        system: '你是企业知识库助手。仅依据「参考资料」中的内容回答问题。',
        contextTemplate: '参考资料（每条末尾标注来源编号）：\n{{context}}',
      },
    },
    documentCount: 0,
    chunkCount: 0,
    createdAt: rawKb.createdAt,
    updatedAt: rawKb.updatedAt,
  };

  const documents = [];
  const documentDetails = {};

  for (const id of allDocIds) {
    const meta = readJson(path.join(docsDir, id, 'meta.json'));
    if (meta.knowledgeBaseId !== rawKb.id) continue;
    const chunksPath = path.join(docsDir, id, 'chunks.json');
    const parsedPath = path.join(docsDir, id, 'parsed.txt');
    const rawChunks = fs.existsSync(chunksPath) ? readJson(chunksPath) : [];
    const parsedText = fs.existsSync(parsedPath) ? cleanText(fs.readFileSync(parsedPath, 'utf8')) : '';

    const chunks = rawChunks.map((c, idx) => ({
      chunkId: c.chunkId || `${id}#${idx}`,
      documentId: id,
      knowledgeBaseId: kb.id,
      index: typeof c.index === 'number' ? c.index : idx,
      content: cleanText(c.content || ''),
      page: typeof c.page === 'number' ? c.page : c.metadata?.page,
      tokenCount: c.tokenCount,
      contentHash: c.contentHash || '',
      metadata: {
        ...(c.metadata || {}),
        documentId: id,
        documentName: meta.name,
        page: typeof c.page === 'number' ? c.page : c.metadata?.page,
      },
    }));

    documents.push({
      id,
      knowledgeBaseId: kb.id,
      name: meta.name,
      mimeType: meta.mimeType,
      extension: meta.extension,
      size: meta.size,
      fileHash: meta.fileHash,
      contentHash: meta.contentHash,
      status: 'completed',
      chunkCount: chunks.length,
      indexVersion: meta.indexVersion || 1,
      uploadedAt: meta.uploadedAt,
      updatedAt: meta.updatedAt,
    });

    documentDetails[id] = {
      parsedText: parsedText.slice(0, 40000),
      chunks,
    };
  }

  documents.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  kb.documentCount = documents.length;
  kb.chunkCount = documents.reduce((s, d) => s + d.chunkCount, 0);

  return { kb, rawKbId: rawKb.id, documents, documentDetails };
}

async function main() {
  const kbDir = path.join(DATA_DIR, 'knowledge-bases');
  const kbFiles = fs.readdirSync(kbDir).filter((f) => f.endsWith('.json'));
  if (!kbFiles.length) {
    throw new Error(`No knowledge bases found in ${kbDir}`);
  }

  const rawKbs = kbFiles.map((f) => readJson(path.join(kbDir, f)));
  const docsDir = path.join(DATA_DIR, 'documents');
  const allDocIds = fs
    .readdirSync(docsDir)
    .filter((id) => fs.existsSync(path.join(docsDir, id, 'meta.json')));

  const existingSeed = fs.existsSync(OUT_FILE) ? readJson(OUT_FILE) : null;
  const existingQaList = Array.isArray(existingSeed?.recordedQa) ? existingSeed.recordedQa : [];
  const existingQaByKey = new Map();
  for (const item of existingQaList) {
    const kbId = item.knowledgeBaseId || 'kb-elpis-docs';
    existingQaByKey.set(`${kbId}::${normalizeQuestion(item.question)}`, {
      ...item,
      knowledgeBaseId: kbId,
    });
  }

  const knowledgeBases = [];
  const documents = [];
  const documentDetails = {};
  const recordedQa = [];
  const apiKeys = [];
  const rawToDemoKbId = new Map();

  for (const preset of KB_PRESETS) {
    const rawKb = rawKbs.find(
      (k) => String(k.name || '').toLowerCase() === preset.matchName.toLowerCase(),
    );
    if (!rawKb) {
      console.warn(`Warning: KB "${preset.matchName}" not found in ${kbDir}, skipping.`);
      continue;
    }

    const built = buildKbEntry(preset, rawKb, allDocIds, docsDir);
    knowledgeBases.push(built.kb);
    documents.push(...built.documents);
    Object.assign(documentDetails, built.documentDetails);
    rawToDemoKbId.set(built.rawKbId, built.kb.id);

    apiKeys.push({
      id: preset.apiKey.id,
      knowledgeBaseId: built.kb.id,
      name: preset.apiKey.name,
      keyPrefix: preset.apiKey.keyPrefix,
      createdAt: built.kb.createdAt,
      revokedAt: null,
    });

    const missing = [];
    for (const q of preset.sampleQuestions) {
      const key = `${built.kb.id}::${normalizeQuestion(q)}`;
      const cached = existingQaByKey.get(key);
      if (cached && !SHOULD_RECORD_ALL) {
        recordedQa.push(cached);
      } else if (SHOULD_RECORD || SHOULD_RECORD_ALL) {
        missing.push(q);
      }
    }

    if (missing.length) {
      console.log(
        `Recording ${missing.length} questions for "${built.kb.name}" against ${SERVER_URL} (kb=${built.rawKbId})...`,
      );
      for (let i = 0; i < missing.length; i += 1) {
        const q = missing[i];
        process.stdout.write(`  [${i + 1}/${missing.length}] ${q} ... `);
        const item = await recordQuestion(built.rawKbId, built.kb.id, q);
        recordedQa.push(item);
        console.log(`ok (${item.answer.length} chars, ${item.sources.length} sources)`);
      }
    } else {
      console.log(`Reusing ${preset.sampleQuestions.length} recorded Q&A items for "${built.kb.name}".`);
    }
  }

  if (!knowledgeBases.length) {
    throw new Error('No matching knowledge bases were exported.');
  }

  const tracesDir = path.join(DATA_DIR, 'rag-traces');
  const traces = [];
  if (fs.existsSync(tracesDir)) {
    const traceFiles = fs.readdirSync(tracesDir).filter((f) => f.endsWith('.json'));
    const recordedTraceIds = new Set(recordedQa.map((q) => q.traceId).filter(Boolean));
    for (const f of traceFiles) {
      const t = readJson(path.join(tracesDir, f));
      const demoKbId = rawToDemoKbId.get(t.knowledgeBaseId);
      if (!demoKbId) continue;
      if (recordedTraceIds.size && !recordedTraceIds.has(t.traceId)) continue;
      t.knowledgeBaseId = demoKbId;
      traces.push(sanitizeTrace(t));
    }
    traces.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  const seed = {
    version: SEED_VERSION,
    generatedAt: new Date().toISOString(),
    knowledgeBases,
    documents,
    documentDetails,
    recordedQa,
    traces,
    apiKeys,
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(seed));
  const kbSize = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  const totalChunks = knowledgeBases.reduce((s, k) => s + k.chunkCount, 0);
  console.log(
    `Wrote ${OUT_FILE} (${kbSize} KB): ${knowledgeBases.length} KBs, ${documents.length} docs, ${totalChunks} chunks, ${recordedQa.length} Q&A, ${traces.length} traces.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
