const assert = require('node:assert/strict');
const sample = 'manual';

async function run(target) {
  assert.equal(target, sample);
  const { buildChunks } = require('../../dist/rag/chunk-document');
  const pages = [2, 7].map(page => ({ page, text: 'Page text' }));
  const chunks = buildChunks({ knowledgeBaseId: 'library', documentId: target, documentName: 'Manual',
    text: pages.map(p => p.text).join('\n'), strategy: 'structure', size: 100, overlap: 0, indexVersion: 1, pages });
  assert.equal(chunks.length, 2);
  assert.equal(chunks[1].chunkId, 'manual#p7#0');
  const { chunkId, documentId, knowledgeBaseId, page, content } = chunks[0];
  return { chunkId, documentId, knowledgeBaseId, page, content };
}

module.exports = { run, sample };
