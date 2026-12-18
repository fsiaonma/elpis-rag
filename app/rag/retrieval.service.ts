import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import { RagStore } from '../store/rag.store';
import { getEmbedder } from './elpis-ai';
import { IngestPipeline } from './ingest.pipeline';
import { RagTraceBuilder } from './rag-trace';

export interface RetrievalHit {
  chunkId: string;
  documentId: string;
  documentName: string;
  content: string;
  score: number;
  page?: number;
  metadata: Record<string, unknown>;
}

export interface RetrievalResult {
  query: string;
  hits: RetrievalHit[];
  traceId: string;
  retrievalMs: number;
}

@Injectable()
export class RetrievalService {
  constructor(
    private readonly store: RagStore,
    private readonly configService: ConfigService,
    private readonly ingest: IngestPipeline,
  ) {}

  async retrieve(
    knowledgeBaseId: string,
    query: string,
    options?: {
      topK?: number;
      scoreThreshold?: number;
      metadataFilter?: Record<string, unknown>;
      saveTrace?: boolean;
    },
  ): Promise<RetrievalResult> {
    const kb = await this.store.getKnowledgeBase(knowledgeBaseId);
    if (!kb) {
      throw new Error('Knowledge base not found');
    }

    const trace = new RagTraceBuilder(knowledgeBaseId, 'retrieval');
    const started = Date.now();

    const hits = await trace.runStep(
      'Vector Retrieval',
      { query, options },
      async () => {
        const embedder = getEmbedder(this.configService, kb.config.embeddingModelKey);
        const [embedding] = await embedder.embed([query]);
        const vector = await this.ingest.vectorForKb(knowledgeBaseId);
        const topK = options?.topK ?? kb.config.retrieval.topK;
        const scoreThreshold = options?.scoreThreshold ?? kb.config.retrieval.scoreThreshold;
        const raw = await vector.query(embedding, topK, {
          scoreThreshold,
          metadataFilter: options?.metadataFilter,
        });
        return raw.map((h) => ({
          chunkId: h.id,
          documentId: String(h.meta?.documentId ?? h.docId),
          documentName: String(h.meta?.documentName ?? h.docId),
          content: h.text,
          score: h.score,
          page: typeof h.meta?.page === 'number' ? h.meta.page : undefined,
          metadata: h.meta ?? {},
        }));
      },
    );

    const retrievalMs = Date.now() - started;
    if (options?.saveTrace !== false) {
      await this.store.saveTrace(trace.build());
    }

    return {
      query,
      hits,
      traceId: trace.traceId,
      retrievalMs,
    };
  }
}