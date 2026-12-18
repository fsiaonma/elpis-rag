import { ConfigService } from '@fsiaonma/elpis/nest';
import type { KnowledgeBase } from '../domain/types';
import { KbVectorStore } from './kb-vector.store';
import type { KbVectorIndex } from './kb-vector.types';
import { QdrantKbVectorStore, qdrantCollectionName } from './qdrant-kb-vector.store';

export function resolveKbVectorIndex(
  configService: ConfigService,
  dataDir: string,
  kb: KnowledgeBase,
): KbVectorIndex {
  const driver = kb.config.vectorStore.driver;
  if (driver === 'qdrant') {
    const ragVector = configService.get('rag.vector') as { qdrant?: { url?: string } } | undefined;
    const url = kb.config.vectorStore.url ?? ragVector?.qdrant?.url ?? 'http://127.0.0.1:6333';
    const collection = kb.config.vectorStore.collection ?? qdrantCollectionName(kb.id);
    return new QdrantKbVectorStore(url, collection);
  }
  return new KbVectorStore(dataDir, kb.id);
}

export function defaultVectorStoreConfig(
  configService: ConfigService,
  knowledgeBaseId: string,
): KnowledgeBase['config']['vectorStore'] {
  const ragVector = configService.get('rag.vector') as {
    defaultDriver?: 'file' | 'qdrant';
    qdrant?: { url?: string };
  };
  // Mock 向量不应写进真实的 Qdrant：Mock 模式下固定使用本地文件索引。
  const mockMode = Boolean(configService.get('rag.mockMode'));
  const driver = mockMode ? 'file' : (ragVector?.defaultDriver ?? 'file');
  return {
    driver,
    url: ragVector?.qdrant?.url,
    collection: driver === 'qdrant' ? qdrantCollectionName(knowledgeBaseId) : undefined,
  };
}