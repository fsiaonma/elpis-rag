import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { RagStore } from '../../store/rag.store';

@Injectable()
export class ApiKeyGuard implements CanActivate {
  constructor(private readonly store: RagStore) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | undefined>;
      apiKey?: unknown;
    }>();
    const header = req.headers['x-api-key'] ?? req.headers.authorization?.replace(/^Bearer\s+/i, '');
    if (!header) {
      throw unauthorized('API key required');
    }
    const record = await this.store.findApiKey(header);
    if (!record) {
      throw unauthorized('Invalid API key');
    }
    req.apiKey = record;
    return true;
  }
}

/**
 * Elpis 的全局异常过滤器只会原样透传带 `code` 字段的响应体，
 * 其余异常一律变成「网络异常」。这里带上 code，调用方才能看到真实原因。
 */
function unauthorized(message: string): HttpException {
  return new HttpException({ success: false, code: 401, message }, HttpStatus.UNAUTHORIZED);
}
