import { createHash } from 'crypto';
import type { EmbeddingProvider } from '@fsiaonma/elpis/nest';

const DIMENSIONS = 128;

function vectorForText(text: string): number[] {
  const out = new Array<number>(DIMENSIONS).fill(0);
  const normalized = text.replace(/\s+/g, '').toLowerCase();
  for (let i = 0; i < normalized.length; i += 1) {
    const code = normalized.charCodeAt(i);
    out[code % DIMENSIONS] += 1;
  }
  const hash = createHash('sha256').update(normalized).digest();
  for (let i = 0; i < DIMENSIONS; i += 1) {
    out[i] += hash[i % hash.length] / 512;
  }
  const norm = Math.sqrt(out.reduce((sum, v) => sum + v * v, 0)) || 1;
  return out.map((v) => v / norm);
}

/** Deterministic local embeddings for automated tests (RAG_MOCK=1). */
export class MockEmbedding implements EmbeddingProvider {
  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((t) => vectorForText(t));
  }
}

export { DIMENSIONS as MOCK_EMBEDDING_DIMENSIONS };