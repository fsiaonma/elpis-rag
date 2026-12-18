import { Body, Controller, Delete, Get, Param, Post, Put } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { RagStore } from '../../store/rag.store';
import type { KnowledgeBaseConfig } from '../../domain/types';

@Controller('api/proj/knowledge-base')
export class KnowledgeBaseController extends BaseController {
  constructor(private readonly store: RagStore) {
    super();
  }

  @Get('list')
  async list() {
    const list = await this.store.listKnowledgeBases();
    return this.success(list, { total: list.length });
  }

  @Get(':id')
  async get(@Param('id') id: string) {
    const kb = await this.store.getKnowledgeBase(id);
    if (!kb) {
      return this.fail('Knowledge base not found', 40404);
    }
    return this.success(kb);
  }

  @Post()
  async create(
    @Body()
    body: {
      name: string;
      description?: string;
      tags?: string[];
      config?: Partial<KnowledgeBaseConfig>;
    },
  ) {
    if (!body?.name?.trim()) {
      return this.fail('name is required', 50000);
    }
    const kb = await this.store.createKnowledgeBase(body);
    return this.success(kb);
  }

  @Put(':id')
  async update(
    @Param('id') id: string,
    @Body()
    body: {
      name?: string;
      description?: string;
      tags?: string[];
      config?: Partial<KnowledgeBaseConfig>;
    },
  ) {
    const kb = await this.store.getKnowledgeBase(id);
    if (!kb) {
      return this.fail('Knowledge base not found', 40404);
    }
    if (body.name) kb.name = body.name.trim();
    if (body.description !== undefined) kb.description = body.description;
    if (body.tags) kb.tags = body.tags;
    if (body.config) {
      // 逐段合并：只传 retrieval.topK 时不应把 scoreThreshold 等同级字段丢掉。
      const next = body.config;
      kb.config = {
        ...kb.config,
        ...next,
        vectorStore: { ...kb.config.vectorStore, ...next.vectorStore },
        chunking: { ...kb.config.chunking, ...next.chunking },
        retrieval: { ...kb.config.retrieval, ...next.retrieval },
        prompts: { ...kb.config.prompts, ...next.prompts },
      };
    }
    await this.store.saveKnowledgeBase(kb);
    return this.success(kb);
  }

  @Delete(':id')
  async remove(@Param('id') id: string) {
    await this.store.deleteKnowledgeBase(id);
    return this.success({ id });
  }

  @Post(':id/api-keys')
  async createApiKey(@Param('id') id: string, @Body() body: { name?: string }) {
    const kb = await this.store.getKnowledgeBase(id);
    if (!kb) {
      return this.fail('Knowledge base not found', 40404);
    }
    const { record, rawKey } = await this.store.createApiKey(id, body?.name?.trim() || 'default');
    return this.success({
      id: record.id,
      name: record.name,
      keyPrefix: record.keyPrefix,
      apiKey: rawKey,
      createdAt: record.createdAt,
    });
  }

  @Get(':id/api-keys')
  async listApiKeys(@Param('id') id: string) {
    const keys = await this.store.listApiKeys(id);
    return this.success(
      keys.map((k) => ({
        id: k.id,
        name: k.name,
        keyPrefix: k.keyPrefix,
        createdAt: k.createdAt,
        revokedAt: k.revokedAt,
      })),
    );
  }

  @Post(':id/api-keys/:keyId/revoke')
  async revokeKey(@Param('id') id: string, @Param('keyId') keyId: string) {
    await this.store.revokeApiKey(id, keyId);
    return this.success({ revoked: true });
  }
}