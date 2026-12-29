import assert from 'node:assert/strict';
import { describe, it, before, after } from 'node:test';
import fs from 'fs/promises';
import path from 'path';
import { jobStart } from '@fsiaonma/elpis';
import { requireElpisDist } from './elpis-dist';
import { RagStore } from '../store/rag.store';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { RetrievalService } from './retrieval.service';
import { ChatService } from './chat.service';
import { IngestPipeline } from './ingest.pipeline';

// Bootstraps Nest services without HTTP — uses on-disk store under data-test.

async function bootstrapServices() {
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = requireElpisDist<{ AppModule: { register: (o: object, m: string) => unknown } }>(
    'app.module.js',
  );
  const root = AppModule.register({}, 'job') as Parameters<typeof NestFactory.createApplicationContext>[0];
  const app = await NestFactory.createApplicationContext(root, {
    abortOnError: false,
  });
  return app;
}

describe('elpis-rag MVP pipeline (mock)', () => {
  let app: Awaited<ReturnType<typeof bootstrapServices>>;
  let store: RagStore;
  let kbId: string;
  let documentId: string;

  before(async () => {
    app = await bootstrapServices();
    store = app.get(RagStore);
    await store.ensureDirs();
    const kb = await store.createKnowledgeBase({ name: 'Fixture KB', description: 'test' });
    kbId = kb.id;
    documentId = `doc-test-${Date.now()}`;
    const fixture = path.join(process.cwd(), 'fixtures/employee-handbook/employee-handbook.md');
    const buffer = await fs.readFile(fixture);
    await fs.mkdir(store.uploadDir(documentId), { recursive: true });
    await fs.writeFile(store.uploadPath(documentId, 'employee-handbook.md'), buffer);
    await store.createDocument({
      id: documentId,
      knowledgeBaseId: kbId,
      name: 'employee-handbook.md',
      mimeType: 'text/markdown',
      extension: '.md',
      size: buffer.length,
      fileHash: 'fixture',
      contentHash: '',
      status: 'pending',
      chunkCount: 0,
      indexVersion: 1,
    });
    await jobStart('document-ingest', { input: { documentId } });
  });

  after(async () => {
    await app.close();
  });

  it('indexes document and retrieves annual leave fact', async () => {
    const doc = await store.getDocument(documentId);
    assert.equal(doc?.status, 'completed');
    assert.ok((doc?.chunkCount ?? 0) > 0);

    const retrieval = app.get(RetrievalService);
    const result = await retrieval.retrieve(kbId, '公司的年假有多少天？', { topK: 3 });
    assert.ok(result.hits.length > 0);
    assert.ok(result.hits[0].content.includes('10'));
  });

  it('does not leak indexed hits into an empty or missing knowledge base', async () => {
    const retrieval = app.get(RetrievalService);
    const other = await store.createKnowledgeBase({ name: 'Empty fixture', description: 'test' });
    const question = '公司的年假有多少天？';
    const empty = await retrieval.retrieve(other.id, question, { topK: 3 });
    assert.deepEqual(empty.hits, []);
    await assert.rejects(retrieval.retrieve('missing-fixture', question), /Knowledge base not found/);
  });

  it('answers chat with citation-friendly content', async () => {
    const chat = app.get(ChatService);
    const out = await chat.chat({
      knowledgeBaseId: kbId,
      question: '公司的年假有多少天？',
      includeSources: true,
    });
    assert.match(out.answer, /10/);
    assert.ok(out.sources.length > 0);
    assert.ok(out.sources.every(source => source.documentId === documentId));
    assert.ok(out.traceId);
  });
});
