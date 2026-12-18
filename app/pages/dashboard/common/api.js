import $curl from '$elpisCommon/curl.js';
import { t } from './i18n.js';

/**
 * 对 Elpis `$curl` 的薄封装。
 *
 * `$curl` 是单个函数：`$curl({ url, method, query, data })`，成功时得到
 * `{ success: true, data, metadata }`，失败时得到 `{ success: false, code, message }`
 * 并已经弹出错误提示。这里统一成 `{ ok, data, metadata, code, message }`，
 * 页面只需要判断 `ok`。
 */
async function request(method, url, options = {}) {
	const { query, data, timeout, errorMessage } = options;
	const payload = { method, url };
	if (query) payload.query = query;
	if (data) payload.data = data;
	if (timeout) payload.timeout = timeout;
	if (errorMessage) payload.errorMessage = errorMessage;

	const res = await $curl(payload);
	if (res && res.success) {
		return { ok: true, data: res.data, metadata: res.metadata };
	}
	return {
		ok: false,
		code: res?.code,
		message: res?.message || t('common.requestFailed'),
	};
}

// 模型调用可能较慢：检索、问答、重建索引用更长的超时。
const LONG_TIMEOUT = 180000;

export const api = {
	stats: () => request('get', '/api/proj/rag-dashboard/stats'),

	listKnowledgeBases: () => request('get', '/api/proj/knowledge-base/list'),
	getKnowledgeBase: (id) => request('get', `/api/proj/knowledge-base/${id}`),
	createKnowledgeBase: (data) => request('post', '/api/proj/knowledge-base', { data }),
	updateKnowledgeBase: (id, data) => request('put', `/api/proj/knowledge-base/${id}`, { data }),
	deleteKnowledgeBase: (id) => request('delete', `/api/proj/knowledge-base/${id}`),

	listApiKeys: (kbId) => request('get', `/api/proj/knowledge-base/${kbId}/api-keys`),
	createApiKey: (kbId, name) => request('post', `/api/proj/knowledge-base/${kbId}/api-keys`, { data: { name } }),
	revokeApiKey: (kbId, keyId) => request('post', `/api/proj/knowledge-base/${kbId}/api-keys/${keyId}/revoke`),

	listDocuments: (kbId) => request('get', `/api/proj/document/kb/${kbId}/list`),
	getDocument: (id) => request('get', `/api/proj/document/${id}`),
	deleteDocument: (id) => request('delete', `/api/proj/document/${id}`),
	reindexDocument: (id) => request('post', `/api/proj/document/${id}/reindex`, { timeout: 600000 }),
	uploadDocument: (kbId, file, overwrite = false) => {
		const form = new FormData();
		form.append('file', file);
		if (overwrite) form.append('overwrite', 'true');
		return request('post', `/api/proj/document/kb/${kbId}/upload`, {
			data: form,
			timeout: LONG_TIMEOUT,
			errorMessage: t('docs.upload.incomplete', { name: file.name }),
		});
	},

	retrieve: (data) => request('post', '/api/proj/playground/retrieve', { data, timeout: LONG_TIMEOUT }),
	chat: (data) => request('post', '/api/proj/playground/chat', { data, timeout: LONG_TIMEOUT }),

	listTraces: (limit = 100) => request('get', '/api/proj/playground/traces', { query: { limit } }),
	getTrace: (traceId) => request('get', `/api/proj/playground/trace-detail/${traceId}`),
};

/** 后端返回的「同一文件已存在」错误码，见 document.controller.ts。 */
export const DUPLICATE_DOCUMENT_CODE = 50001;
