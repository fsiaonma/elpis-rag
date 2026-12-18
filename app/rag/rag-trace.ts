import { randomUUID } from 'crypto';
import type { RagTrace, RagTraceStep } from '../domain/types';

export class RagTraceBuilder {
  readonly traceId = randomUUID();
  readonly requestId = randomUUID();
  private readonly steps: RagTraceStep[] = [];
  private stepIndex = 0;

  constructor(
    readonly knowledgeBaseId: string,
    readonly kind: RagTrace['kind'],
  ) {}

  async runStep<T>(
    name: string,
    input: unknown,
    fn: () => Promise<T>,
  ): Promise<T> {
    const stepId = `step-${this.stepIndex += 1}`;
    const start = Date.now();
    const startTime = new Date(start).toISOString();
    try {
      const output = await fn();
      const end = Date.now();
      this.steps.push({
        stepId,
        name,
        startTime,
        endTime: new Date(end).toISOString(),
        durationMs: end - start,
        input,
        output,
        status: 'ok',
      });
      return output;
    } catch (error) {
      const end = Date.now();
      this.steps.push({
        stepId,
        name,
        startTime,
        endTime: new Date(end).toISOString(),
        durationMs: end - start,
        input,
        status: 'error',
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  build(): RagTrace {
    return {
      traceId: this.traceId,
      knowledgeBaseId: this.knowledgeBaseId,
      kind: this.kind,
      requestId: this.requestId,
      steps: this.steps,
      createdAt: new Date().toISOString(),
    };
  }
}