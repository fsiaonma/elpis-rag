export interface KbVectorRecord {
  id: string;
  docId: string;
  text: string;
  embedding: number[];
  meta?: Record<string, unknown>;
}

export interface KbVectorHit {
  id: string;
  docId: string;
  text: string;
  score: number;
  meta?: Record<string, unknown>;
}

export interface KbVectorQueryOptions {
  scoreThreshold?: number;
  metadataFilter?: Record<string, unknown>;
  indexVersion?: number;
}

/** Per–knowledge-base vector index (file or Qdrant). */
export interface KbVectorIndex {
  upsert(records: KbVectorRecord[]): Promise<void>;
  deleteByDocument(documentId: string): Promise<void>;
  query(embedding: number[], topK: number, options?: KbVectorQueryOptions): Promise<KbVectorHit[]>;
  dropCollection?(): Promise<void>;
}