import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { ChatService } from '../../rag/chat.service';
import { RetrievalService } from '../../rag/retrieval.service';
import { RagStore } from '../../store/rag.store';

@Controller('api/proj/playground')
export class PlaygroundController extends BaseController {
  constructor(
    private readonly retrieval: RetrievalService,
    private readonly chatService: ChatService,
    private readonly store: RagStore,
  ) {
    super();
  }

  @Post('retrieve')
  async retrieve(
    @Body()
    body: {
      knowledgeBaseId: string;
      query: string;
      topK?: number;
      scoreThreshold?: number;
      metadataFilter?: Record<string, unknown>;
    },
  ) {
    if (!body?.knowledgeBaseId || !body?.query) {
      return this.fail('knowledgeBaseId and query are required', 50000);
    }
    try {
      const result = await this.retrieval.retrieve(body.knowledgeBaseId, body.query, {
        topK: body.topK,
        scoreThreshold: body.scoreThreshold,
        metadataFilter: body.metadataFilter,
      });
      return this.success(result);
    } catch (error) {
      return this.fail(`检索失败：${errorText(error)}`, 50000);
    }
  }

  @Post('chat')
  async chat(
    @Body()
    body: {
      knowledgeBaseId: string;
      question: string;
      conversationId?: string;
      topK?: number;
      debug?: boolean;
    },
  ) {
    if (!body?.knowledgeBaseId || !body?.question) {
      return this.fail('knowledgeBaseId and question are required', 50000);
    }
    try {
      const result = await this.chatService.chat({
        knowledgeBaseId: body.knowledgeBaseId,
        question: body.question,
        conversationId: body.conversationId,
        topK: body.topK,
        includeSources: true,
        debug: body.debug,
      });
      return this.success(result);
    } catch (error) {
      return this.fail(`问答失败：${errorText(error)}`, 50000);
    }
  }

  @Get('traces')
  async traces(@Query('limit') limit?: string) {
    const n = Number(limit);
    const list = await this.store.listTraces(Number.isFinite(n) ? n : 50);
    return this.success(list);
  }

}

/** 把底层错误（模型、向量库）转成可以直接展示给使用者的一句话，不带堆栈。 */
function errorText(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.length > 300 ? `${message.slice(0, 300)}…` : message;
}
