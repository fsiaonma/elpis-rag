import type { ConfigService } from '@fsiaonma/elpis/nest';
import type { LlmMessage } from '@fsiaonma/elpis/nest';
import { requireElpisDist } from './elpis-dist';

type Embedder = { embed(texts: string[]): Promise<number[][]> };

/** 阿里云 text-embedding 等接口单次最多 10 条，整篇文档的切片需分批调用。 */
export async function embedTexts(
  embedder: Embedder,
  texts: string[],
  batchSize = 10,
): Promise<number[][]> {
  const vectors: number[][] = [];
  for (let i = 0; i < texts.length; i += batchSize) {
    const part = await embedder.embed(texts.slice(i, i + batchSize));
    vectors.push(...part);
  }
  return vectors;
}

export function getEmbedder(configService: ConfigService, modelKey?: string): Embedder {
  const mod = requireElpisDist<{ resolveEmbedder: (c: ConfigService, m?: string) => Embedder }>(
    'ai/rag/internal/load-embedding-config.js',
  );
  return mod.resolveEmbedder(configService, modelKey);
}

export async function chatWithLlm(
  configService: ConfigService,
  messages: LlmMessage[],
  modelKey?: string,
): Promise<{ content: string; usage: { promptTokens: number | null; completionTokens: number | null; totalTokens: number | null } }> {
  const mod = requireElpisDist<{ resolveLlm: (c: ConfigService, m?: string) => unknown }>(
    'ai/runtime/internal/load-llm-config.js',
  );
  const resolved = mod.resolveLlm(configService, modelKey) as
    | { kind: 'custom'; provider: { chat: (m: LlmMessage[]) => Promise<LlmMessage & { usage?: { inputTokens?: number; outputTokens?: number; totalTokens?: number } }> } }
    | { kind: 'langchain'; model: { invoke: (m: Array<{ role: string; content: string }>) => Promise<{ content: unknown; usage_metadata?: { input_tokens?: number; output_tokens?: number; total_tokens?: number } }> } };
  if (resolved.kind === 'custom') {
    const msg = await resolved.provider.chat(messages);
    const usage = msg.usage;
    return {
      content: msg.content,
      usage: {
        promptTokens: usage?.inputTokens ?? null,
        completionTokens: usage?.outputTokens ?? null,
        totalTokens: usage?.totalTokens ?? null,
      },
    };
  }
  const response = await resolved.model.invoke(
    messages.map((m) => ({ role: m.role, content: m.content })),
  );
  const usage = response.usage_metadata;
  return {
    content: typeof response.content === 'string' ? response.content : JSON.stringify(response.content),
    usage: {
      promptTokens: usage?.input_tokens ?? null,
      completionTokens: usage?.output_tokens ?? null,
      totalTokens: usage?.total_tokens ?? null,
    },
  };
}