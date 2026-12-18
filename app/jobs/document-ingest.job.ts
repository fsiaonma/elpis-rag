import type { JobDefinition } from '@fsiaonma/elpis';
import { IngestPipeline } from '../rag/ingest.pipeline';
import { RagStore } from '../store/rag.store';

interface IngestInput {
  documentId: string;
}

const documentIngest: JobDefinition<IngestInput> = {
  name: 'document-ingest',
  async run(ctx) {
    const input = ctx.input as IngestInput;
    const pipeline = ctx.get(IngestPipeline);
    const store = ctx.get(RagStore);
    const doc = await store.getDocument(input.documentId);
    if (!doc) {
      throw new Error(`Document ${input.documentId} not found`);
    }
    try {
      return await pipeline.ingestDocument(input.documentId);
    } catch (error) {
      doc.status = 'failed';
      doc.error = error instanceof Error ? error.message : String(error);
      await store.saveDocument(doc);
      throw error;
    }
  },
};

export default documentIngest;