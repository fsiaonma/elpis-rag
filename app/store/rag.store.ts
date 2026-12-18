import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { createHash, randomBytes } from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import type {
  ApiKeyRecord,
  ConversationRecord,
  DocumentChunk,
  DocumentRecord,
  KnowledgeBase,
  KnowledgeBaseConfig,
  RagTrace,
} from '../domain/types';
import { defaultVectorStoreConfig, resolveKbVectorIndex } from '../rag/vector-store.factory';

function nowIso(): string {
  return new Date().toISOString();
}

function newId(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}${pad(d.getSeconds())}`;
  return `${stamp}-${randomBytes(3).toString('hex')}`;
}

@Injectable()
export class RagStore {
  readonly dataDir: string;
  private readonly kbDir: string;
  private readonly docsDir: string;
  private readonly uploadsDir: string;
  private readonly traceDir: string;

  constructor(private readonly configService: ConfigService) {
    const configured = (this.configService.get('rag.dataDir') as string | undefined) ?? './data';
    this.dataDir = path.resolve(process.cwd(), configured);
    this.kbDir = path.join(this.dataDir, 'knowledge-bases');
    this.docsDir = path.join(this.dataDir, 'documents');
    this.uploadsDir = path.join(this.dataDir, 'uploads');
    this.traceDir = path.join(this.dataDir, 'rag-traces');
  }

  async ensureDirs(): Promise<void> {
    await Promise.all([
      fs.mkdir(this.kbDir, { recursive: true }),
      fs.mkdir(this.docsDir, { recursive: true }),
      fs.mkdir(this.uploadsDir, { recursive: true }),
      fs.mkdir(this.traceDir, { recursive: true }),
      fs.mkdir(path.join(this.dataDir, 'vector'), { recursive: true }),
    ]);
  }

  defaultConfig(): KnowledgeBaseConfig {
    const rag = this.configService.get('rag') as {
      defaultSystemPrompt?: string;
      defaultContextTemplate?: string;
    };
    const aiRag = (this.configService.get('ai') as { rag?: { chunk?: { size: number; overlap: number }; topK?: number } })
      ?.rag;
    const mockMode = Boolean(this.configService.get('rag.mockMode'));
    const scoreThreshold = mockMode ? 0.05 : 0.35;
    const tempId = 'default';
    return {
      embeddingModelKey: mockMode ? 'mock' : 'qwen',
      llmModelKey: mockMode ? 'mock' : 'qwen',
      vectorStore: defaultVectorStoreConfig(this.configService, tempId),
      chunking: {
        strategy: 'recursive',
        size: aiRag?.chunk?.size ?? 800,
        overlap: aiRag?.chunk?.overlap ?? 100,
      },
      retrieval: {
        topK: aiRag?.topK ?? 5,
        scoreThreshold,
      },
      prompts: {
        system: rag?.defaultSystemPrompt ?? '',
        contextTemplate: rag?.defaultContextTemplate ?? '{{context}}',
      },
    };
  }

  async createKnowledgeBase(input: {
    name: string;
    description?: string;
    tags?: string[];
    config?: Partial<KnowledgeBaseConfig>;
  }): Promise<KnowledgeBase> {
    await this.ensureDirs();
    const id = newId();
    const base = this.defaultConfig();
    base.vectorStore = defaultVectorStoreConfig(this.configService, id);
    const kb: KnowledgeBase = {
      id,
      name: input.name.trim(),
      description: input.description?.trim() ?? '',
      tags: input.tags ?? [],
      status: 'ready',
      // 逐段合并：调用方只给出部分字段时，其余字段保留默认值。
      config: {
        ...base,
        ...input.config,
        vectorStore: { ...base.vectorStore, ...input.config?.vectorStore },
        chunking: { ...base.chunking, ...input.config?.chunking },
        retrieval: { ...base.retrieval, ...input.config?.retrieval },
        prompts: { ...base.prompts, ...input.config?.prompts },
      },
      documentCount: 0,
      chunkCount: 0,
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    await this.writeJson(path.join(this.kbDir, `${id}.json`), kb);
    return kb;
  }

  async listKnowledgeBases(): Promise<KnowledgeBase[]> {
    await this.ensureDirs();
    const files = await fs.readdir(this.kbDir);
    const items: KnowledgeBase[] = [];
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      items.push(await this.readJson(path.join(this.kbDir, file)));
    }
    return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  }

  async getKnowledgeBase(id: string): Promise<KnowledgeBase | null> {
    try {
      return await this.readJson(path.join(this.kbDir, `${id}.json`));
    } catch {
      return null;
    }
  }

  async saveKnowledgeBase(kb: KnowledgeBase): Promise<void> {
    kb.updatedAt = nowIso();
    await this.writeJson(path.join(this.kbDir, `${kb.id}.json`), kb);
  }

  async deleteKnowledgeBase(id: string): Promise<void> {
    const kb = await this.getKnowledgeBase(id);
    if (kb?.config.vectorStore.driver === 'qdrant') {
      const index = resolveKbVectorIndex(this.configService, this.dataDir, kb);
      await index.dropCollection?.();
    }
    await fs.rm(path.join(this.kbDir, `${id}.json`), { force: true });
    await fs.rm(path.join(this.dataDir, 'vector', id), { recursive: true, force: true });
    const docs = await this.listDocuments(id);
    for (const doc of docs) {
      await this.deleteDocument(doc.id);
    }
  }

  documentDir(documentId: string): string {
    return path.join(this.docsDir, documentId);
  }

  uploadDir(documentId: string): string {
    return path.join(this.uploadsDir, documentId);
  }

  uploadPath(documentId: string, fileName: string): string {
    return path.join(this.uploadsDir, documentId, fileName);
  }

  async createDocument(meta: Omit<DocumentRecord, 'uploadedAt' | 'updatedAt'>): Promise<DocumentRecord> {
    await this.ensureDirs();
    const record: DocumentRecord = {
      ...meta,
      uploadedAt: nowIso(),
      updatedAt: nowIso(),
    };
    await fs.mkdir(this.documentDir(record.id), { recursive: true });
    await this.writeJson(path.join(this.documentDir(record.id), 'meta.json'), record);
    return record;
  }

  async getDocument(documentId: string): Promise<DocumentRecord | null> {
    try {
      return await this.readJson(path.join(this.documentDir(documentId), 'meta.json'));
    } catch {
      return null;
    }
  }

  async saveDocument(doc: DocumentRecord): Promise<void> {
    doc.updatedAt = nowIso();
    await this.writeJson(path.join(this.documentDir(doc.id), 'meta.json'), doc);
  }

  async listDocuments(knowledgeBaseId: string): Promise<DocumentRecord[]> {
    await this.ensureDirs();
    let entries: string[] = [];
    try {
      entries = await fs.readdir(this.docsDir);
    } catch {
      return [];
    }
    const docs: DocumentRecord[] = [];
    for (const entry of entries) {
      const metaPath = path.join(this.docsDir, entry, 'meta.json');
      try {
        const doc = await this.readJson<DocumentRecord>(metaPath);
        if (doc.knowledgeBaseId === knowledgeBaseId) {
          docs.push(doc);
        }
      } catch {
        // skip
      }
    }
    return docs.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  }

  async deleteDocument(documentId: string): Promise<void> {
    await fs.rm(this.documentDir(documentId), { recursive: true, force: true });
    await fs.rm(path.join(this.uploadsDir, documentId), { recursive: true, force: true });
  }

  async saveParsedText(documentId: string, text: string): Promise<void> {
    await fs.writeFile(path.join(this.documentDir(documentId), 'parsed.txt'), text, 'utf-8');
  }

  async loadParsedText(documentId: string): Promise<string | null> {
    try {
      return await fs.readFile(path.join(this.documentDir(documentId), 'parsed.txt'), 'utf-8');
    } catch {
      return null;
    }
  }

  async saveChunks(documentId: string, chunks: DocumentChunk[]): Promise<void> {
    await this.writeJson(path.join(this.documentDir(documentId), 'chunks.json'), chunks);
  }

  async loadChunks(documentId: string): Promise<DocumentChunk[]> {
    try {
      return await this.readJson(path.join(this.documentDir(documentId), 'chunks.json'));
    } catch {
      return [];
    }
  }

  hashApiKey(raw: string): string {
    return createHash('sha256').update(raw).digest('hex');
  }

  async createApiKey(knowledgeBaseId: string, name: string): Promise<{ record: ApiKeyRecord; rawKey: string }> {
    await this.ensureDirs();
    const rawKey = `rag_${randomBytes(24).toString('base64url')}`;
    const record: ApiKeyRecord = {
      id: newId(),
      knowledgeBaseId,
      name,
      keyPrefix: rawKey.slice(0, 12),
      keyHash: this.hashApiKey(rawKey),
      createdAt: nowIso(),
    };
    const dir = path.join(this.dataDir, 'api-keys', knowledgeBaseId);
    await fs.mkdir(dir, { recursive: true });
    await this.writeJson(path.join(dir, `${record.id}.json`), record);
    return { record, rawKey };
  }

  async listApiKeys(knowledgeBaseId: string): Promise<ApiKeyRecord[]> {
    const dir = path.join(this.dataDir, 'api-keys', knowledgeBaseId);
    try {
      const files = await fs.readdir(dir);
      const keys: ApiKeyRecord[] = [];
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        keys.push(await this.readJson(path.join(dir, file)));
      }
      return keys.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  async findApiKey(rawKey: string): Promise<ApiKeyRecord | null> {
    const hash = this.hashApiKey(rawKey);
    await this.ensureDirs();
    const root = path.join(this.dataDir, 'api-keys');
    let kbDirs: string[] = [];
    try {
      kbDirs = await fs.readdir(root);
    } catch {
      return null;
    }
    for (const kbId of kbDirs) {
      const dir = path.join(root, kbId);
      const files = await fs.readdir(dir);
      for (const file of files) {
        if (!file.endsWith('.json')) continue;
        const record: ApiKeyRecord = await this.readJson(path.join(dir, file));
        if (record.keyHash === hash && !record.revokedAt) {
          return record;
        }
      }
    }
    return null;
  }

  async revokeApiKey(knowledgeBaseId: string, keyId: string): Promise<void> {
    const file = path.join(this.dataDir, 'api-keys', knowledgeBaseId, `${keyId}.json`);
    const record: ApiKeyRecord = await this.readJson(file);
    record.revokedAt = nowIso();
    await this.writeJson(file, record);
  }

  async saveTrace(trace: RagTrace): Promise<void> {
    await fs.mkdir(this.traceDir, { recursive: true });
    await this.writeJson(path.join(this.traceDir, `${trace.traceId}.json`), trace);
  }

  async getTrace(traceId: string): Promise<RagTrace | null> {
    try {
      return await this.readJson(path.join(this.traceDir, `${traceId}.json`));
    } catch {
      return null;
    }
  }

  async listTraces(limit = 50): Promise<RagTrace[]> {
    try {
      const files = await fs.readdir(this.traceDir);
      const traces: RagTrace[] = [];
      for (const file of files.slice(-limit)) {
        if (!file.endsWith('.json')) continue;
        traces.push(await this.readJson(path.join(this.traceDir, file)));
      }
      return traces.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    } catch {
      return [];
    }
  }

  async getConversation(id: string): Promise<ConversationRecord | null> {
    try {
      return await this.readJson(path.join(this.dataDir, 'conversations', `${id}.json`));
    } catch {
      return null;
    }
  }

  async saveConversation(conversation: ConversationRecord): Promise<void> {
    const dir = path.join(this.dataDir, 'conversations');
    await fs.mkdir(dir, { recursive: true });
    conversation.updatedAt = nowIso();
    await this.writeJson(path.join(dir, `${conversation.id}.json`), conversation);
  }

  private async readJson<T>(file: string): Promise<T> {
    const raw = await fs.readFile(file, 'utf-8');
    return JSON.parse(raw) as T;
  }

  private async writeJson(file: string, data: unknown): Promise<void> {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const temp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
    await fs.writeFile(temp, JSON.stringify(data, null, 2), 'utf-8');
    await fs.rename(temp, file);
  }
}