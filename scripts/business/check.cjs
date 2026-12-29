const assert = require('node:assert/strict');
const { run, sample } = require('./sample.cjs');

// Independent acceptance criteria. The runtime never reads these to produce its answer.
const expected = {
  "chunkId": "manual#p2#0",
  "documentId": "manual",
  "knowledgeBaseId": "library",
  "page": 2,
  "content": "Page text"
};

if (require.main === module) {
  run(sample).then(actual => {
    assert.deepEqual(actual, expected);
    console.log('rag.chunk business checks passed');
  }).catch(error => { console.error(error); process.exitCode = 1; });
}
module.exports = { expected };
