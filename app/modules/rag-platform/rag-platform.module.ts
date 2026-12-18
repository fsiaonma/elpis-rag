import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { RagModule } from '@fsiaonma/elpis/nest';
import { ChatService } from '../../rag/chat.service';
import { IngestPipeline } from '../../rag/ingest.pipeline';
import { RetrievalService } from '../../rag/retrieval.service';
import { RagStore } from '../../store/rag.store';
import { ApiKeyGuard } from './api-key.guard';
import { ApiV1Controller } from './api-v1.controller';
import { ApiV1SignMiddleware } from './api-v1-sign.middleware';
import { DashboardController } from './dashboard.controller';
import { DocumentController } from './document.controller';
import { KnowledgeBaseController } from './knowledge-base.controller';
import { PlaygroundController } from './playground.controller';
import { TraceController } from './trace.controller';

@Module({
  imports: [RagModule],
  controllers: [
    KnowledgeBaseController,
    DocumentController,
    PlaygroundController,
    TraceController,
    DashboardController,
    ApiV1Controller,
  ],
  providers: [RagStore, IngestPipeline, RetrievalService, ChatService, ApiKeyGuard],
  exports: [RagStore, IngestPipeline, RetrievalService, ChatService],
})
export class RagPlatformModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(ApiV1SignMiddleware).forRoutes(ApiV1Controller);
  }
}