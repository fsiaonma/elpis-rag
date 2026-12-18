import { createHash } from 'crypto';
import type { KbVectorHit, KbVectorIndex, KbVectorQueryOptions, KbVectorRecord } from './kb-vector.types';

function stablePointId(recordId: string): string {
  const bytes = createHash('sha256').update(recordId, 'utf8').digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    hex.slice(12, 16),
    hex.slice(16, 20),
    hex.slice(20, 32),
  ].join('-');
}

function normalizeUrl(url: string): string {
  return url.replace(/\/+$/, '');
}

export function qdrantCollectionName(knowledgeBaseId: string): string {
  const safe = knowledgeBaseId.replace(/[^a-zA-Z0-9]/g, '_').slice(0, 48);
  return `elpis_rag_${safe}`;
}

/**
 * Incremental Qdrant index per knowledge base (Elpis 自带 QdrantStore 每次 upsert 会删库重建，不适合本产品)。
 */
export class QdrantKbVectorStore implements KbVectorIndex {
  private readonly baseUrl: string;

  constructor(url: string, private readonly collection: string) {
    this.baseUrl = normalizeUrl(url);
  }

  async upsert(records: KbVectorRecord[]): Promise<void> {
    if (records.length === 0) {
      return;
    }
    await this.ensureCollection(records[0].embedding.length);
    const points = records.map((record) => ({
      id: stablePointId(record.id),
      vector: record.embedding,
      payload: {
        id: record.id,
        docId: record.docId,
        text: record.text,
        documentId: record.meta?.documentId,
        documentName: record.meta?.documentName,
        chunkIndex: record.meta?.chunkIndex,
        page: record.meta?.page,
        indexVersion: record.meta?.indexVersion,
        knowledgeBaseId: record.meta?.knowledgeBaseId,
        meta: record.meta ?? {},
      },
    }));

    await this.request('PUT', `/collections/${encodeURIComponent(this.collection)}/points?wait=true`, {
      points,
    });
  }

  async deleteByDocument(documentId: string): Promise<void> {
    try {
      await this.request('POST', `/collections/${encodeURIComponent(this.collection)}/points/delete?wait=true`, {
        filter: {
          must: [{ key: 'documentId', match: { value: documentId } }],
        },
      });
    } catch (error) {
      // 首次入库前 collection 还不存在，按「该文档尚无向量」处理即可。
      if (error instanceof Error && error.message.includes('(404)')) {
        return;
      }
      throw error;
    }
  }

  async query(embedding: number[], topK: number, options?: KbVectorQueryOptions): Promise<KbVectorHit[]> {
    const limit = Math.max(topK, 0);
    if (limit === 0) {
      return [];
    }

    const must: Array<Record<string, unknown>> = [];
    if (options?.indexVersion !== undefined) {
      must.push({ key: 'indexVersion', match: { value: options.indexVersion } });
    }
    if (options?.metadataFilter) {
      for (const [key, value] of Object.entries(options.metadataFilter)) {
        must.push({ key: `meta.${key}`, match: { value } });
      }
    }

    const body: Record<string, unknown> = {
      vector: embedding,
      limit,
      with_payload: true,
      score_threshold: options?.scoreThreshold,
    };
    if (must.length > 0) {
      body.filter = { must };
    }

    let response: { result?: Array<{ id: string | number; score: number; payload?: Record<string, unknown> }> };
    try {
      response = await this.request('POST', `/collections/${encodeURIComponent(this.collection)}/points/search`, body);
    } catch (error) {
      if (error instanceof Error && error.message.includes('(404)')) {
        return [];
      }
      throw error;
    }

    const results = response.result ?? [];
    return results.map((hit) => {
      const payload = hit.payload ?? {};
      const meta =
        payload.meta && typeof payload.meta === 'object'
          ? (payload.meta as Record<string, unknown>)
          : (payload as Record<string, unknown>);
      return {
        id: String(payload.id ?? hit.id),
        docId: String(payload.docId ?? ''),
        text: String(payload.text ?? ''),
        score: hit.score,
        meta,
      };
    });
  }

  async dropCollection(): Promise<void> {
    const response = await fetch(`${this.baseUrl}/collections/${encodeURIComponent(this.collection)}`, {
      method: 'DELETE',
    });
    if (response.status === 404) {
      return;
    }
    if (!response.ok) {
      const body = await response.text();
      throw new Error(`Qdrant delete collection failed (${response.status}): ${body}`);
    }
  }

  private async ensureCollection(vectorSize: number): Promise<void> {
    const get = await fetch(`${this.baseUrl}/collections/${encodeURIComponent(this.collection)}`);
    if (get.ok) {
      return;
    }
    if (get.status !== 404) {
      const body = await get.text();
      throw new Error(`Qdrant get collection failed (${get.status}): ${body}`);
    }
    await this.request('PUT', `/collections/${encodeURIComponent(this.collection)}`, {
      vectors: { size: vectorSize, distance: 'Cosine' },
    });
  }

  private async request<T>(method: string, pathname: string, body?: unknown): Promise<T> {
    const response = await fetch(`${this.baseUrl}${pathname}`, {
      method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) {
      const errorBody = await response.text();
      throw new Error(`Qdrant ${method} ${pathname} failed (${response.status}): ${errorBody}`);
    }
    if (response.status === 204) {
      return {} as T;
    }
    const text = await response.text();
    return (text.trim() === '' ? {} : JSON.parse(text)) as T;
  }
}