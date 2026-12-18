import { Injectable } from '@nestjs/common';
import { ConfigService } from '@fsiaonma/elpis/nest';
import type { LlmMessage } from '@fsiaonma/elpis/nest';
import { RagStore } from '../store/rag.store';
import { chatWithLlm } from './elpis-ai';
import { RagTraceBuilder } from './rag-trace';
import { RetrievalService, type RetrievalHit } from './retrieval.service';
import type { ConversationRecord } from '../domain/types';

function assembleContext(hits: RetrievalHit[], maxChars = 12000): string {
  let used = 0;
  const parts: string[] = [];
  hits.forEach((hit, index) => {
    const label = `[${index + 1}] ${hit.documentName}${hit.page ? ` 第${hit.page}页` : ''}`;
    const block = `${label}\n${hit.content}`;
    if (used + block.length > maxChars) {
      return;
    }
    used += block.length;
    parts.push(block);
  });
  return parts.join('\n\n');
}

function injectTemplate(template: string, context: string): string {
  return template.replace(/\{\{context\}\}/g, context);
}

@Injectable()
export class ChatService {
  constructor(
    private readonly store: RagStore,
    private readonly configService: ConfigService,
    private readonly retrieval: RetrievalService,
  ) {}

  async chat(params: {
    knowledgeBaseId: string;
    question: string;
    conversationId?: string;
    topK?: number;
    includeSources?: boolean;
    debug?: boolean;
  }) {
    const kb = await this.store.getKnowledgeBase(params.knowledgeBaseId);
    if (!kb) {
      throw new Error('Knowledge base not found');
    }

    const trace = new RagTraceBuilder(params.knowledgeBaseId, 'chat');
    const totalStart = Date.now();

    const conversationId = params.conversationId ?? crypto.randomUUID();
    let conversation =
      (await this.store.getConversation(conversationId)) ??
      ({
        id: conversationId,
        knowledgeBaseId: params.knowledgeBaseId,
        messages: [],
        updatedAt: new Date().toISOString(),
      } satisfies ConversationRecord);

  const retrieval = await trace.runStep('Retrieval', { question: params.question }, () =>
      this.retrieval.retrieve(params.knowledgeBaseId, params.question, {
        topK: params.topK,
        saveTrace: false,
      }),
    );

    const context = await trace.runStep('Context Assembly', { hitCount: retrieval.hits.length }, async () =>
      assembleContext(retrieval.hits),
    );

    const history = conversation.messages.slice(-10).flatMap((m) => [
      { role: m.role, content: m.content } as LlmMessage,
    ]);

    const userBlock = `${injectTemplate(kb.config.prompts.contextTemplate, context)}\n\n用户问题：${params.question}`;
    const messages: LlmMessage[] = [
      { role: 'system', content: kb.config.prompts.system },
      ...history,
      { role: 'user', content: userBlock },
    ];

    const promptPreview = await trace.runStep('Prompt Construction', { messageCount: messages.length }, async () =>
      debugPreview(messages, params.debug),
    );

    const generationStart = Date.now();
    const llm = await trace.runStep('LLM Generation', { model: kb.config.llmModelKey }, () =>
      chatWithLlm(this.configService, messages, kb.config.llmModelKey),
    );
    const generationMs = Date.now() - generationStart;

    const sources =
      params.includeSources === false
        ? []
        : retrieval.hits.map((h, i) => ({
            documentId: h.documentId,
            documentName: h.documentName,
            chunkId: h.chunkId,
            content: h.content,
            score: h.score,
            page: h.page,
            citation: i + 1,
          }));

    conversation.messages.push(
      { role: 'user', content: params.question, at: new Date().toISOString() },
      { role: 'assistant', content: llm.content, at: new Date().toISOString() },
    );
    await this.store.saveConversation(conversation);

    const totalMs = Date.now() - totalStart;
    const built = trace.build();
    await this.store.saveTrace(built);

    return {
      requestId: trace.requestId,
      knowledgeBaseId: params.knowledgeBaseId,
      answer: llm.content,
      sources,
      conversationId,
      usage: {
        promptTokens: llm.usage.promptTokens,
        completionTokens: llm.usage.completionTokens,
        totalTokens: llm.usage.totalTokens,
      },
      timings: {
        retrievalMs: retrieval.retrievalMs,
        generationMs,
        totalMs,
      },
      traceId: trace.traceId,
      debug: params.debug
        ? {
            prompt: promptPreview,
            retrieval: retrieval.hits,
            steps: built.steps,
          }
        : undefined,
    };
  }
}

function debugPreview(messages: LlmMessage[], enabled?: boolean): unknown {
  if (!enabled) {
    return { redacted: true };
  }
  return messages.map((m) => ({ role: m.role, content: m.content.slice(0, 4000) }));
}