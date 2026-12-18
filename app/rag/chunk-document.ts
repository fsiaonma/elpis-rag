import { createHash } from 'crypto';
import { requireElpisDist } from './elpis-dist';

const { chunkText } = requireElpisDist<{
  chunkText: (
    text: string,
    options: { size: number; overlap: number },
    meta?: Record<string, unknown>,
    docId?: string,
  ) => Array<{ id: string; docId: string; text: string; meta?: Record<string, unknown> }>;
}>('ai/rag/chunker.js');
import type { ChunkingStrategy, DocumentChunk } from '../domain/types';
import { createPageLocator } from './parse-document';

export function hashContent(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

export function buildChunks(params: {
  knowledgeBaseId: string;
  documentId: string;
  documentName: string;
  text: string;
  strategy: ChunkingStrategy;
  size: number;
  overlap: number;
  indexVersion: number;
  pages?: Array<{ page: number; text: string }>;
}): DocumentChunk[] {
  const { knowledgeBaseId, documentId, documentName, text, strategy, size, overlap, indexVersion, pages } =
    params;

  if (strategy === 'structure' && pages && pages.length > 0) {
    const chunks: DocumentChunk[] = [];
    pages.forEach((pageBlock) => {
      const parts = chunkText(
        pageBlock.text,
        { size, overlap },
        { documentId, documentName, page: pageBlock.page, indexVersion },
        `${documentId}#p${pageBlock.page}`,
      );
      parts.forEach((part, index) => {
        chunks.push({
          chunkId: `${documentId}#p${pageBlock.page}#${index}`,
          documentId,
          knowledgeBaseId,
          content: part.text,
          chunkIndex: chunks.length,
          page: pageBlock.page,
          metadata: {
            documentName,
            ...part.meta,
          },
          contentHash: hashContent(part.text),
          indexVersion,
        });
      });
    });
    return chunks;
  }

  const parts = chunkText(
    text,
    { size, overlap },
    { documentId, documentName, indexVersion },
    documentId,
  );

  // 有分页信息（PDF）时，按切片在全文中的起始位置反查页码，引用里才能给出「第 N 页」。
  const locatePage = pages && pages.length > 0 ? createPageLocator(pages) : null;
  const normalized = text.replace(/\r\n/g, '\n').trim();
  let cursor = 0;

  return parts.map((part, index) => {
    let page: number | undefined;
    if (locatePage) {
      const found = normalized.indexOf(part.text, cursor);
      if (found >= 0) {
        cursor = found + 1;
        page = locatePage(found);
      }
    }
    return {
      chunkId: `${documentId}#${index}`,
      documentId,
      knowledgeBaseId,
      content: part.text,
      chunkIndex: index,
      page,
      metadata: {
        documentName,
        ...part.meta,
        ...(page ? { page } : {}),
      },
      contentHash: hashContent(part.text),
      indexVersion,
    };
  });
}
