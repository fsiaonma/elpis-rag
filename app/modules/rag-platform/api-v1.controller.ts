import {
  Body,
  Controller,
  Delete,
  Get,
  HttpException,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { ChatService } from '../../rag/chat.service';
import { RetrievalService } from '../../rag/retrieval.service';
import { RagStore } from '../../store/rag.store';
import { ApiKeyGuard } from './api-key.guard';
import type { ApiKeyRecord } from '../../domain/types';
import { resolveKbVectorIndex } from '../../rag/vector-store.factory';
import { ConfigService } from '@fsiaonma/elpis/nest';

type AuthedRequest = { apiKey: ApiKeyRecord };

@Controller('api/v1')
export class ApiV1Controller extends BaseController {
  constructor(
    private readonly store: RagStore,
    private readonly configService: ConfigService,
    private readonly retrieval: RetrievalService,
    private readonly chatService: ChatService,
  ) {
    super();
  }

  @Get('health')
  health() {
    return { status: 'ok', service: 'elpis-rag', time: new Date().toISOString() };
  }

  @UseGuards(ApiKeyGuard)
  @Get('knowledge-bases')
  async listKnowledgeBases(@Req() req: AuthedRequest) {
    const kb = await this.store.getKnowledgeBase(req.apiKey.knowledgeBaseId);
    return { data: kb ? [this.publicKb(kb)] : [] };
  }

  @UseGuards(ApiKeyGuard)
  @Get('knowledge-bases/:id')
  async getKnowledgeBase(@Param('id') id: string, @Req() req: AuthedRequest) {
    this.assertKbScope(id, req.apiKey);
    const kb = await this.store.getKnowledgeBase(id);
    if (!kb) {
      return { error: 'not_found' };
    }
    return { data: this.publicKb(kb) };
  }

  @Post('knowledge-bases')
  async createKnowledgeBase() {
    return { error: 'use_web_ui', message: 'Create knowledge bases via the elpis-rag dashboard.' };
  }

  @UseGuards(ApiKeyGuard)
  @Delete('knowledge-bases/:id')
  async deleteKnowledgeBase(@Param('id') id: string, @Req() req: AuthedRequest) {
    this.assertKbScope(id, req.apiKey);
    await this.store.deleteKnowledgeBase(id);
    return { data: { id } };
  }

  @UseGuards(ApiKeyGuard)
  @Get('knowledge-bases/:id/documents')
  async listDocuments(@Param('id') id: string, @Req() req: AuthedRequest) {
    this.assertKbScope(id, req.apiKey);
    const docs = await this.store.listDocuments(id);
    return { data: docs };
  }

  @UseGuards(ApiKeyGuard)
  @Get('documents/:id')
  async getDocument(@Param('id') id: string, @Req() req: AuthedRequest) {
    const doc = await this.store.getDocument(id);
    if (!doc) {
      return { error: 'not_found' };
    }
    this.assertKbScope(doc.knowledgeBaseId, req.apiKey);
    return { data: doc };
  }

  @UseGuards(ApiKeyGuard)
  @Delete('documents/:id')
  async deleteDocument(@Param('id') id: string, @Req() req: AuthedRequest) {
    const doc = await this.store.getDocument(id);
    if (!doc) {
      return { error: 'not_found' };
    }
    this.assertKbScope(doc.knowledgeBaseId, req.apiKey);
    const kb = await this.store.getKnowledgeBase(doc.knowledgeBaseId);
    await this.store.deleteDocument(id);
    if (kb) {
      await resolveKbVectorIndex(this.configService, this.store.dataDir, kb).deleteByDocument(id);
    }
    return { data: { id } };
  }

  @UseGuards(ApiKeyGuard)
  @Post('documents/:id/reindex')
  async reindex(@Param('id') id: string, @Req() req: AuthedRequest) {
    const doc = await this.store.getDocument(id);
    if (!doc) {
      return { error: 'not_found' };
    }
    this.assertKbScope(doc.knowledgeBaseId, req.apiKey);
    doc.indexVersion += 1;
    doc.status = 'pending';
    await this.store.saveDocument(doc);
    const { jobStart } = await import('@fsiaonma/elpis');
    await jobStart('document-ingest', { input: { documentId: id } });
    return { data: doc };
  }

  @UseGuards(ApiKeyGuard)
  @Post('knowledge-bases/:id/retrieve')
  async retrieve(
    @Param('id') id: string,
    @Body() body: { query: string; topK?: number; scoreThreshold?: number },
    @Req() req: AuthedRequest,
  ) {
    this.assertKbScope(id, req.apiKey);
    const result = await this.retrieval.retrieve(id, body.query, {
      topK: body.topK,
      scoreThreshold: body.scoreThreshold,
    });
    return { data: result };
  }

  @UseGuards(ApiKeyGuard)
  @Post('knowledge-bases/:id/chat')
  async chat(
    @Param('id') id: string,
    @Body()
    body: {
      question: string;
      conversationId?: string;
      topK?: number;
      includeSources?: boolean;
      debug?: boolean;
    },
    @Req() req: AuthedRequest,
  ) {
    this.assertKbScope(id, req.apiKey);
    const result = await this.chatService.chat({
      knowledgeBaseId: id,
      question: body.question,
      conversationId: body.conversationId,
      topK: body.topK,
      includeSources: body.includeSources ?? true,
      debug: body.debug ?? false,
    });
    return { data: result };
  }

  private assertKbScope(knowledgeBaseId: string, key: ApiKeyRecord): void {
    if (key.knowledgeBaseId !== knowledgeBaseId) {
      // 不用 403：Elpis 的全局异常过滤器遇到 403 不会写出响应。
      throw new HttpException(
        { success: false, code: 404, message: 'Knowledge base not found for this API key' },
        HttpStatus.NOT_FOUND,
      );
    }
  }

  private publicKb(kb: Awaited<ReturnType<RagStore['getKnowledgeBase']>>) {
    if (!kb) return null;
    return {
      id: kb.id,
      name: kb.name,
      description: kb.description,
      tags: kb.tags,
      status: kb.status,
      documentCount: kb.documentCount,
      chunkCount: kb.chunkCount,
      updatedAt: kb.updatedAt,
    };
  }
}