import fs from 'fs';
import path from 'path';
import type { KbVectorHit, KbVectorIndex, KbVectorQueryOptions, KbVectorRecord } from './kb-vector.types';

export type { KbVectorHit, KbVectorRecord };

function cosineSimilarity(left: number[], right: number[]): number {
  if (left.length === 0 || right.length === 0 || left.length !== right.length) {
    return 0;
  }
  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;
  for (let i = 0; i < left.length; i += 1) {
    dot += left[i] * right[i];
    leftNorm += left[i] * left[i];
    rightNorm += right[i] * right[i];
  }
  if (leftNorm === 0 || rightNorm === 0) {
    return 0;
  }
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

/** Per–knowledge-base file vector index (same semantics as Elpis FileVectorStore). */
export class KbVectorStore implements KbVectorIndex {
  private readonly indexPath: string;

  constructor(rootDir: string, knowledgeBaseId: string) {
    const dir = path.join(rootDir, 'vector', knowledgeBaseId);
    fs.mkdirSync(dir, { recursive: true });
    this.indexPath = path.join(dir, 'index.json');
  }

  async upsert(records: KbVectorRecord[]): Promise<void> {
    if (records.length === 0) {
      return;
    }
    const current = await this.loadIndex();
    for (const record of records) {
      current.set(record.id, record);
    }
    await this.saveIndex(current);
  }

  async deleteIds(ids: string[]): Promise<void> {
    if (ids.length === 0) {
      return;
    }
    const current = await this.loadIndex();
    for (const id of ids) {
      current.delete(id);
    }
    await this.saveIndex(current);
  }

  async deleteByDocument(documentId: string): Promise<void> {
    const current = await this.loadIndex();
    for (const [id, record] of current.entries()) {
      const metaDoc = record.meta?.documentId;
      if (record.docId === documentId || metaDoc === documentId) {
        current.delete(id);
      }
    }
    await this.saveIndex(current);
  }

  async query(embedding: number[], topK: number, options?: KbVectorQueryOptions): Promise<KbVectorHit[]> {
    const current = await this.loadIndex();
    let hits = [...current.values()].map((record) => ({
      id: record.id,
      docId: record.docId,
      text: record.text,
      score: cosineSimilarity(embedding, record.embedding),
      meta: record.meta,
    }));

    if (options?.indexVersion !== undefined) {
      hits = hits.filter((h) => h.meta?.indexVersion === options.indexVersion);
    }

    if (options?.metadataFilter) {
      hits = hits.filter((h) => {
        const meta = h.meta ?? {};
        return Object.entries(options.metadataFilter!).every(([key, value]) => meta[key] === value);
      });
    }

    if (options?.scoreThreshold !== undefined) {
      hits = hits.filter((h) => h.score >= options.scoreThreshold!);
    }

    return hits.sort((a, b) => b.score - a.score).slice(0, Math.max(topK, 0));
  }

  async count(): Promise<number> {
    return (await this.loadIndex()).size;
  }

  private async loadIndex(): Promise<Map<string, KbVectorRecord>> {
    try {
      const raw = await fs.promises.readFile(this.indexPath, 'utf-8');
      const parsed = JSON.parse(raw) as KbVectorRecord[];
      return new Map(parsed.map((record) => [record.id, record]));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        return new Map();
      }
      throw error;
    }
  }

  private async saveIndex(index: Map<string, KbVectorRecord>): Promise<void> {
    const records = [...index.values()];
    await fs.promises.writeFile(this.indexPath, JSON.stringify(records), 'utf-8');
  }
}