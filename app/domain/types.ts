export type DocumentStatus =
  | 'pending'
  | 'parsing'
  | 'chunking'
  | 'embedding'
  | 'indexing'
  | 'completed'
  | 'failed';

export type KnowledgeBaseStatus = 'ready' | 'indexing' | 'error';

export type ChunkingStrategy = 'fixed' | 'recursive' | 'structure';

export interface KnowledgeBaseConfig {
  embeddingModelKey: string;
  llmModelKey: string;
  vectorStore: {
    driver: 'file' | 'qdrant';
    collection?: string;
    url?: string;
  };
  chunking: {
    strategy: ChunkingStrategy;
    size: number;
    overlap: number;
  };
  retrieval: {
    topK: number;
    scoreThreshold: number;
  };
  prompts: {
    system: string;
    contextTemplate: string;
  };
}

export interface KnowledgeBase {
  id: string;
  name: string;
  description: string;
  tags: string[];
  status: KnowledgeBaseStatus;
  config: KnowledgeBaseConfig;
  documentCount: number;
  chunkCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface DocumentRecord {
  id: string;
  knowledgeBaseId: string;
  name: string;
  mimeType: string;
  extension: string;
  size: number;
  fileHash: string;
  contentHash: string;
  status: DocumentStatus;
  chunkCount: number;
  indexVersion: number;
  error?: string;
  uploadedAt: string;
  updatedAt: string;
}

export interface DocumentChunk {
  chunkId: string;
  documentId: string;
  knowledgeBaseId: string;
  content: string;
  chunkIndex: number;
  page?: number;
  section?: string;
  metadata: Record<string, unknown>;
  contentHash: string;
  indexVersion: number;
}

export interface ApiKeyRecord {
  id: string;
  knowledgeBaseId: string;
  name: string;
  keyPrefix: string;
  keyHash: string;
  createdAt: string;
  revokedAt?: string;
}

export interface ConversationRecord {
  id: string;
  knowledgeBaseId: string;
  messages: Array<{ role: 'user' | 'assistant'; content: string; at: string }>;
  updatedAt: string;
}

export interface RagTraceStep {
  stepId: string;
  name: string;
  startTime: string;
  endTime: string;
  durationMs: number;
  input?: unknown;
  output?: unknown;
  status: 'ok' | 'error';
  error?: string;
}

export interface RagTrace {
  traceId: string;
  knowledgeBaseId: string;
  kind: 'retrieval' | 'chat';
  requestId: string;
  steps: RagTraceStep[];
  createdAt: string;
}