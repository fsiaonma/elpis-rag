import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { RagStore } from '../store/rag.store';
import { buildChunks, hashContent } from './chunk-document';
import { embedTexts, getEmbedder } from './elpis-ai';
import type { KbVectorIndex } from './kb-vector.types';
import { parseDocumentFile } from './parse-document';
import { resolveKbVectorIndex } from './vector-store.factory';
import type { DocumentRecord, KnowledgeBase } from '../domain/types';

@Injectable()
export class IngestPipeline {
  constructor(
    private readonly store: RagStore,
    private readonly configService: ConfigService,
  ) {}

  async vectorForKb(knowledgeBaseId: string): Promise<KbVectorIndex> {
    const kb = await this.store.getKnowledgeBase(knowledgeBaseId);
    if (!kb) {
      throw new Error(`Knowledge base not found: ${knowledgeBaseId}`);
    }
    return resolveKbVectorIndex(this.configService, this.store.dataDir, kb);
  }

  vectorForKbSync(kb: KnowledgeBase): KbVectorIndex {
    return resolveKbVectorIndex(this.configService, this.store.dataDir, kb);
  }

  async ingestDocument(documentId: string): Promise<{ chunks: number }> {
    const doc = await this.store.getDocument(documentId);
    if (!doc) {
      throw new Error(`Document not found: ${documentId}`);
    }
    const kb = await this.store.getKnowledgeBase(doc.knowledgeBaseId);
    if (!kb) {
      throw new Error(`Knowledge base not found: ${doc.knowledgeBaseId}`);
    }

    const filePath = await this.findUploadedFile(documentId);
    if (!filePath) {
      throw new Error('Upload file missing');
    }

    const updateStatus = async (status: DocumentRecord['status'], extra?: Partial<DocumentRecord>) => {
      doc.status = status;
      Object.assign(doc, extra);
      await this.store.saveDocument(doc);
    };

    await updateStatus('parsing');
    const parsed = await parseDocumentFile(filePath, doc.extension);
    await this.store.saveParsedText(documentId, parsed.text);
    doc.contentHash = hashContent(parsed.text);

    await updateStatus('chunking');
    const chunks = buildChunks({
      knowledgeBaseId: kb.id,
      documentId,
      documentName: doc.name,
      text: parsed.text,
      strategy: kb.config.chunking.strategy,
      size: kb.config.chunking.size,
      overlap: kb.config.chunking.overlap,
      indexVersion: doc.indexVersion,
      pages: parsed.pages,
    });
    await this.store.saveChunks(documentId, chunks);

    await updateStatus('embedding');
    const embedder = getEmbedder(this.configService, kb.config.embeddingModelKey);
    const embeddings = await embedTexts(embedder, chunks.map((c) => c.content));

    await updateStatus('indexing');
    const vector = this.vectorForKbSync(kb);
    await vector.deleteByDocument(documentId);
    const records = chunks.map((chunk, i) => ({
      id: chunk.chunkId,
      docId: documentId,
      text: chunk.content,
      embedding: embeddings[i],
      meta: {
        documentId,
        documentName: doc.name,
        chunkIndex: chunk.chunkIndex,
        page: chunk.page,
        section: chunk.section,
        indexVersion: doc.indexVersion,
        knowledgeBaseId: kb.id,
      },
    }));
    await vector.upsert(records);

    doc.chunkCount = chunks.length;
    doc.status = 'completed';
    doc.error = undefined;
    await this.store.saveDocument(doc);

    const docs = await this.store.listDocuments(kb.id);
    kb.documentCount = docs.length;
    kb.chunkCount = docs.reduce((sum, d) => sum + (d.chunkCount || 0), 0);
    kb.status = 'ready';
    await this.store.saveKnowledgeBase(kb);

    return { chunks: chunks.length };
  }

  private async findUploadedFile(documentId: string): Promise<string | null> {
    const fs = await import('fs/promises');
    const dir = this.store.uploadDir(documentId);
    try {
      const files = await fs.readdir(dir);
      if (!files.length) return null;
      const path = await import('path');
      return path.join(dir, files[0]);
    } catch {
      return null;
    }
  }
}