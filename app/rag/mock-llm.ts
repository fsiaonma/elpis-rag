import type { LlmMessage, LlmProvider, LlmChatOptions } from '@fsiaonma/elpis/nest';

function lastUserMessage(messages: LlmMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    if (messages[i].role === 'user') {
      return messages[i].content;
    }
  }
  return '';
}

function extractContext(messages: LlmMessage[]): string {
  const user = lastUserMessage(messages);
  const marker = '用户问题：';
  const idx = user.indexOf(marker);
  if (idx === -1) {
    return '';
  }
  const before = user.slice(0, idx);
  return before.replace(/^[\s\S]*参考资料[^：]*：/m, '').trim();
}

/** Rule-based answers for fixture docs when RAG_MOCK=1. */
export class MockLlm implements LlmProvider {
  async chat(messages: LlmMessage[], _options?: LlmChatOptions): Promise<LlmMessage> {
    const question = lastUserMessage(messages);
    const context = extractContext(messages);
    const q = question.replace(/用户问题：[\s\S]*/m, '').trim();

    const lower = `${q} ${context}`.toLowerCase();
    let answer = '未在知识库中找到相关信息。';

    if (lower.includes('年假') || lower.includes('annual leave')) {
      if (context.includes('10') || lower.includes('10')) {
        answer = '员工每年享有 10 天带薪年假。[1]';
      }
    } else if (lower.includes('报销') && lower.includes('上限')) {
      answer = '单次差旅报销上限为 5000 元。[1]';
    } else if (lower.includes('远程') || lower.includes('remote')) {
      answer = '每周最多 2 天远程办公。[1]';
    } else if (context.trim().length > 40) {
      const snippet = context.split('\n').find((line) => line.trim().length > 10)?.trim();
      if (snippet) {
        answer = `根据知识库：${snippet.slice(0, 200)} [1]`;
      }
    }

    return {
      role: 'assistant',
      content: answer,
    };
  }
}