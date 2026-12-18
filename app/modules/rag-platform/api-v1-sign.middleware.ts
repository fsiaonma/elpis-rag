import { Injectable, NestMiddleware } from '@nestjs/common';
import { createHash } from 'crypto';

/**
 * Elpis 对所有 /api 路径做页面签名校验（s_t / s_sign 请求头），白名单只支持完整路径匹配，
 * 带参数的 /api/v1/knowledge-bases/:id/... 无法加入白名单。
 *
 * /api/v1 是给外部系统调用的接口，调用方不是 Elpis 页面，身份由 API Key 校验
 * （见 ApiKeyGuard）。这里在进入 Elpis 的签名守卫之前为 /api/v1 请求补上页面签名，
 * 使外部调用方只需要携带 API Key。签名常量与 Elpis 前端 curl.js 中公开的常量一致。
 */
const ELPIS_PAGE_SIGN_KEY = 'klx05hb3n1c9ujp8uhxbs2ikkiowp212';

@Injectable()
export class ApiV1SignMiddleware implements NestMiddleware {
  use(req: { headers: Record<string, unknown> }, _res: unknown, next: () => void): void {
    const timestamp = String(Date.now());
    req.headers['s_t'] = timestamp;
    req.headers['s_sign'] = createHash('md5').update(`${ELPIS_PAGE_SIGN_KEY}_${timestamp}`).digest('hex');
    next();
  }
}
