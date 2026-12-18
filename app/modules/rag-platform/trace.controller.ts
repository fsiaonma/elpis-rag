import { Controller, Get, Param } from '@nestjs/common';
import { BaseController } from '@fsiaonma/elpis/nest';
import { RagStore } from '../../store/rag.store';

@Controller('api/proj/playground/trace-detail')
export class TraceController extends BaseController {
  constructor(private readonly store: RagStore) {
    super();
  }

  @Get(':traceId')
  async get(@Param('traceId') traceId: string) {
    const trace = await this.store.getTrace(traceId);
    if (!trace) {
      return this.fail('Trace not found', 40404);
    }
    return this.success(trace);
  }
}