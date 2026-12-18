const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const DATA_DIR = path.resolve(ROOT, process.env.RAG_DATA_DIR || 'data');
const OUT_FILE = path.resolve(ROOT, 'demo/seed.json');
const SERVER_URL = process.env.RAG_SERVER_URL || 'http://127.0.0.1:8080';
const SIGN_KEY = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';
const SHOULD_RECORD = process.argv.includes('--record');

const SAMPLE_QUESTIONS = [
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
];

function cleanText(text) {
  if (typeof text !== 'string') return '';
  return text.replace(/\u0001/g, ' ').replace(/\r\n/g, '\n');
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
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

async function recordQuestion(kbId, question) {
  const res = await fetch(`${SERVER_URL}/api/proj/playground/chat`, {
    method: 'POST',
    headers: signedHeaders(),
    body: JSON.stringify({
      knowledgeBaseId: kbId,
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

async function main() {
  const kbDir = path.join(DATA_DIR, 'knowledge-bases');
  const kbFiles = fs.readdirSync(kbDir).filter((f) => f.endsWith('.json'));
  if (!kbFiles.length) {
    throw new Error(`No knowledge bases found in ${kbDir}`);
  }

  // Pick the first ready KB (the user's Elpis docs KB)
  const rawKbs = kbFiles.map((f) => readJson(path.join(kbDir, f)));
  const primaryKb = rawKbs.find((k) => k.documentCount > 0) || rawKbs[0];

  const kb = {
    id: 'kb-elpis-docs',
    name: primaryKb.name === 'elpis' ? 'Elpis 官方文档' : primaryKb.name,
    description:
      primaryKb.description || '预置的 Elpis Framework 5 份官方文档 PDF，包含快速开始、服务端、前端配置化与 AI 能力。',
    tags: primaryKb.tags?.length ? primaryKb.tags : ['Elpis', '官方文档', '预置'],
    status: 'ready',
    sampleQuestions: SAMPLE_QUESTIONS,
    config: {
      embeddingModelKey: 'qwen',
      llmModelKey: 'qwen',
      vectorStore: {
        driver: 'qdrant',
        url: 'http://127.0.0.1:6333',
        collection: 'elpis_rag_demo',
      },
      chunking: primaryKb.config?.chunking || { strategy: 'fixed', size: 800, overlap: 100 },
      retrieval: primaryKb.config?.retrieval || { topK: 5, scoreThreshold: 0.35 },
      prompts: primaryKb.config?.prompts || {
        system: '你是企业知识库助手。仅依据「参考资料」中的内容回答问题。',
        contextTemplate: '参考资料（每条末尾标注来源编号）：\n{{context}}',
      },
    },
    documentCount: 0,
    chunkCount: 0,
    createdAt: primaryKb.createdAt,
    updatedAt: primaryKb.updatedAt,
  };

  const docsDir = path.join(DATA_DIR, 'documents');
  const docIds = fs
    .readdirSync(docsDir)
    .filter((id) => fs.existsSync(path.join(docsDir, id, 'meta.json')));

  const documents = [];
  const documentDetails = {};

  for (const id of docIds) {
    const meta = readJson(path.join(docsDir, id, 'meta.json'));
    if (meta.knowledgeBaseId !== primaryKb.id) continue;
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

    const doc = {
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
    };

    documents.push(doc);
    documentDetails[id] = {
      parsedText: parsedText.slice(0, 40000),
      chunks,
    };
  }

  documents.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));
  kb.documentCount = documents.length;
  kb.chunkCount = documents.reduce((s, d) => s + d.chunkCount, 0);

  let recordedQa = [];
  if (SHOULD_RECORD) {
    console.log(`Recording ${SAMPLE_QUESTIONS.length} questions against ${SERVER_URL} (kb=${primaryKb.id})...`);
    for (let i = 0; i < SAMPLE_QUESTIONS.length; i += 1) {
      const q = SAMPLE_QUESTIONS[i];
      process.stdout.write(`  [${i + 1}/${SAMPLE_QUESTIONS.length}] ${q} ... `);
      const item = await recordQuestion(primaryKb.id, q);
      recordedQa.push(item);
      console.log(`ok (${item.answer.length} chars, ${item.sources.length} sources)`);
    }
  } else if (fs.existsSync(OUT_FILE)) {
    const existing = readJson(OUT_FILE);
    recordedQa = Array.isArray(existing.recordedQa) ? existing.recordedQa : [];
    console.log(`Reusing ${recordedQa.length} previously recorded Q&A items.`);
  }

  const tracesDir = path.join(DATA_DIR, 'rag-traces');
  const traces = [];
  if (fs.existsSync(tracesDir)) {
    const traceFiles = fs.readdirSync(tracesDir).filter((f) => f.endsWith('.json'));
    const recordedTraceIds = new Set(recordedQa.map((q) => q.traceId).filter(Boolean));
    for (const f of traceFiles) {
      const t = readJson(path.join(tracesDir, f));
      if (t.knowledgeBaseId !== primaryKb.id) continue;
      // Keep the traces referenced by recordedQa + up to a few initial traces
      if (recordedTraceIds.size && !recordedTraceIds.has(t.traceId) && traces.length >= 3) continue;
      t.knowledgeBaseId = kb.id;
      traces.push(sanitizeTrace(t));
    }
    traces.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  }

  // Keep payload compact: retain top 12 traces (covering all recorded Q&A)
  const keptTraces = traces.slice(0, 12);

  const seed = {
    version: 1,
    generatedAt: new Date().toISOString(),
    knowledgeBases: [kb],
    documents,
    documentDetails,
    recordedQa,
    traces: keptTraces,
    apiKeys: [
      {
        id: 'key-demo-sample',
        knowledgeBaseId: kb.id,
        name: '演示示例 Key（不可真实调用）',
        keyPrefix: 'sk_demo_elpi',
        createdAt: kb.createdAt,
        revokedAt: null,
      },
    ],
  };

  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(OUT_FILE, JSON.stringify(seed));
  const kbSize = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(
    `Wrote ${OUT_FILE} (${kbSize} KB): ${documents.length} docs, ${kb.chunkCount} chunks, ${recordedQa.length} Q&A, ${keptTraces.length} traces.`,
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
