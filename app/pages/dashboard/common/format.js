import { ElMessage } from 'element-plus';
import { t, tOr } from './i18n.js';

export function formatTime(iso) {
	if (!iso) return '—';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '—';
	const pad = (n) => String(n).padStart(2, '0');
	return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatRelative(iso) {
	if (!iso) return '—';
	const time = new Date(iso).getTime();
	if (Number.isNaN(time)) return '—';
	const seconds = Math.max(0, Math.round((Date.now() - time) / 1000));
	if (seconds < 60) return t('time.justNow');
	if (seconds < 3600) return t('time.minutesAgo', { n: Math.floor(seconds / 60) });
	if (seconds < 86400) return t('time.hoursAgo', { n: Math.floor(seconds / 3600) });
	if (seconds < 86400 * 30) return t('time.daysAgo', { n: Math.floor(seconds / 86400) });
	return formatTime(iso);
}

export function formatBytes(bytes) {
	const value = Number(bytes);
	if (!Number.isFinite(value) || value <= 0) return '—';
	if (value < 1024) return `${value} B`;
	if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
	return `${(value / 1024 / 1024).toFixed(2)} MB`;
}

export function formatNumber(value) {
	const n = Number(value);
	return Number.isFinite(n) ? n.toLocaleString('en-US') : '0';
}

export function formatDuration(ms) {
	const value = Number(ms);
	if (!Number.isFinite(value)) return '—';
	if (value < 1000) return `${Math.round(value)} ms`;
	return `${(value / 1000).toFixed(2)} s`;
}

export function formatScore(score) {
	const value = Number(score);
	return Number.isFinite(value) ? value.toFixed(3) : '—';
}

/** 相似度分数换算成条形图宽度（0–100）。 */
export function scorePercent(score) {
	const value = Number(score);
	if (!Number.isFinite(value)) return 0;
	return Math.max(4, Math.min(100, Math.round(value * 100)));
}

const DOCUMENT_STATUS = {
	pending: { tone: 'info', busy: true },
	parsing: { tone: 'info', busy: true },
	chunking: { tone: 'info', busy: true },
	embedding: { tone: 'violet', busy: true },
	indexing: { tone: 'violet', busy: true },
	completed: { tone: 'success', busy: false },
	failed: { tone: 'danger', busy: false },
};

export function documentStatus(status) {
	const meta = DOCUMENT_STATUS[status] ?? { tone: '', busy: false };
	return { ...meta, text: tOr(`status.doc.${status}`, status || t('common.unknown')) };
}

const KB_STATUS = {
	ready: { tone: 'success', busy: false },
	indexing: { tone: 'info', busy: true },
	error: { tone: 'danger', busy: false },
};

export function knowledgeBaseStatus(status) {
	const meta = KB_STATUS[status] ?? { tone: '', busy: false };
	return { ...meta, text: tOr(`status.kb.${status}`, status || t('common.unknown')) };
}

export function badgeClass(meta) {
	return ['rg-badge', meta.tone ? `rg-badge--${meta.tone}` : '', meta.busy ? 'rg-badge--pulse' : ''];
}

export function fileTypeLabel(extension) {
	return String(extension || '').replace('.', '').slice(0, 4).toUpperCase() || 'FILE';
}

export function fileTypeClass(extension) {
	const ext = String(extension || '').replace('.', '').toLowerCase();
	if (ext === 'pdf') return 'rg-filetype rg-filetype--pdf';
	if (ext === 'md' || ext === 'markdown') return 'rg-filetype rg-filetype--md';
	if (ext === 'txt') return 'rg-filetype rg-filetype--txt';
	if (ext === 'html' || ext === 'htm') return 'rg-filetype rg-filetype--html';
	return 'rg-filetype';
}

export function prettyJson(value) {
	if (value === undefined) return '';
	try {
		return JSON.stringify(value, null, 2);
	} catch {
		return String(value);
	}
}

export async function copyText(text, successMessage) {
	try {
		await navigator.clipboard.writeText(text);
		ElMessage.success(successMessage || t('common.copied'));
	} catch {
		ElMessage.warning(t('common.copyFailed'));
	}
}

function escapeHtml(text) {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

/**
 * 把模型回答渲染成 HTML。先整体转义，再只还原加粗、行内代码、列表与引用编号，
 * 因此回答或文档片段里的任何 HTML 都不会被执行。
 */
export function renderAnswer(text, maxCitation = 0) {
	const lines = escapeHtml(text || '').split('\n');
	const html = [];
	let listOpen = false;

	const inline = (line) =>
		line
			.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
			.replace(/`([^`]+)`/g, '<code>$1</code>')
			.replace(/\[(\d{1,2})\]/g, (match, n) =>
				Number(n) >= 1 && Number(n) <= maxCitation
					? `<span class="rg-cite" data-cite="${n}">${n}</span>`
					: match,
			);

	for (const raw of lines) {
		const line = raw.trimEnd();
		const bullet = line.match(/^\s*(?:[-*•]|\d+[.、)])\s+(.*)$/);
		if (bullet) {
			if (!listOpen) {
				html.push('<ul>');
				listOpen = true;
			}
			html.push(`<li>${inline(bullet[1])}</li>`);
			continue;
		}
		if (listOpen) {
			html.push('</ul>');
			listOpen = false;
		}
		const heading = line.match(/^#{1,6}\s+(.*)$/);
		if (heading) {
			html.push(`<p><strong>${inline(heading[1])}</strong></p>`);
		} else if (line.trim()) {
			html.push(`<p>${inline(line)}</p>`);
		}
	}
	if (listOpen) html.push('</ul>');
	return html.join('');
}
