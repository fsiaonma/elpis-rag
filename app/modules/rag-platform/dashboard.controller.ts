import { Controller, Get } from '@nestjs/common';
import { BaseController, ConfigService } from '@fsiaonma/elpis/nest';
import { RagStore } from '../../store/rag.store';

@Controller('api/proj/rag-dashboard')
export class DashboardController extends BaseController {
  constructor(
    private readonly store: RagStore,
    private readonly configService: ConfigService,
  ) {
    super();
  }

  @Get('stats')
  async stats() {
    const kbs = await this.store.listKnowledgeBases();
    let documents = 0;
    let indexedDocuments = 0;
    let chunks = 0;
    const recentTasks: Array<{ documentId: string; name: string; status: string; knowledgeBaseId: string; knowledgeBaseName: string; extension: string; chunkCount: number; updatedAt: string }> =
      [];

    for (const kb of kbs) {
      const docs = await this.store.listDocuments(kb.id);
      documents += docs.length;
      chunks += docs.reduce((s, d) => s + (d.chunkCount || 0), 0);
      indexedDocuments += docs.filter((d) => d.status === 'completed').length;
      for (const d of docs.slice(0, 5)) {
        recentTasks.push({
          documentId: d.id,
          name: d.name,
          status: d.status,
          knowledgeBaseId: kb.id,
          knowledgeBaseName: kb.name,
          extension: d.extension,
          chunkCount: d.chunkCount || 0,
          updatedAt: d.updatedAt,
        });
      }
    }

    const traces = await this.store.listTraces(20);
    const recentChats = traces.filter((t) => t.kind === 'chat').length;
    const recentFailures = traces.flatMap((t) => t.steps.filter((s) => s.status === 'error')).length;

    recentTasks.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return this.success({
      knowledgeBaseCount: kbs.length,
      documentCount: documents,
      indexedDocumentCount: indexedDocuments,
      chunkCount: chunks,
      recentChatRuns: recentChats,
      recentFailures,
      recentTasks: recentTasks.slice(0, 10),
      recentKnowledgeBases: kbs.slice(0, 5).map((k) => ({
        id: k.id,
        name: k.name,
        description: k.description,
        status: k.status,
        documentCount: k.documentCount,
        chunkCount: k.chunkCount,
        updatedAt: k.updatedAt,
      })),
      mockMode: Boolean(this.configService.get('rag.mockMode')),
      runtime: this.runtime(),
    });
  }

  /** 当前生效的模型与向量库配置，只给出名称与地址，不包含任何密钥。 */
  private runtime() {
    const ai = (this.configService.get('ai') ?? {}) as {
      llm?: { default?: string; models?: Record<string, { model?: string; apiKey?: string }> };
      embedding?: { default?: string; models?: Record<string, { model?: string; apiKey?: string }> };
    };
    const vector = (this.configService.get('rag.vector') ?? {}) as {
      defaultDriver?: string;
      qdrant?: { url?: string };
    };
    const mockMode = Boolean(this.configService.get('rag.mockMode'));
    const llmKey = ai.llm?.default ?? '';
    const embeddingKey = ai.embedding?.default ?? '';
    const llm = ai.llm?.models?.[llmKey];
    const embedding = ai.embedding?.models?.[embeddingKey];
    const vectorDriver = mockMode ? 'file' : (vector.defaultDriver ?? 'file');
    return {
      mockMode,
      llmModel: mockMode ? 'mock' : (llm?.model ?? llmKey),
      embeddingModel: mockMode ? 'mock' : (embedding?.model ?? embeddingKey),
      modelKeyConfigured: mockMode ? true : Boolean(llm?.apiKey && embedding?.apiKey),
      vectorDriver,
      vectorUrl: vectorDriver === 'qdrant' ? (vector.qdrant?.url ?? '') : '',
    };
  }
}
