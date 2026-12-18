<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">{{ t('docs.title') }}</h1>
				<p class="rg-page-desc">{{ t('docs.desc') }}</p>
			</div>
			<div class="rg-page-actions">
				<kb-select :model-value="kbId" :list="list" :loading="kbLoading" @update:model-value="select" />
				<el-button :icon="Refresh" :disabled="!kbId" @click="loadDocuments()">{{ t('common.refresh') }}</el-button>
			</div>
		</div>

		<no-kb v-if="loaded && !list.length" :hint="t('docs.noKbHint')" />

		<template v-else-if="kbId">
			<el-upload
				drag
				multiple
				:show-file-list="false"
				:accept="ACCEPT"
				:http-request="upload"
				:before-upload="beforeUpload"
				class="uploader"
			>
				<div class="upload-inner">
					<el-icon class="upload-icon"><UploadFilled /></el-icon>
					<div>
						<div class="upload-title">
							{{ t('docs.upload.titleBefore') }}<em>{{ t('docs.upload.titleEm') }}</em>
						</div>
						<div class="upload-hint">{{ t('docs.upload.hint') }}</div>
					</div>
				</div>
			</el-upload>

			<div class="rg-card">
				<div class="rg-card-head">
					<div class="summary">
						<h2 class="rg-card-title">{{ current?.name }}</h2>
						<span class="rg-card-sub">
							{{ t('docs.summary', { docs: documents.length, chunks: formatNumber(totalChunks) }) }}
							<template v-if="busyCount">{{ t('docs.summaryBusy', { count: busyCount }) }}</template>
						</span>
					</div>
					<el-input
						v-model="keyword"
						:prefix-icon="Search"
						:placeholder="t('docs.searchPlaceholder')"
						clearable
						class="search"
					/>
				</div>

				<el-table v-if="filtered.length" :data="filtered" row-key="id">
					<el-table-column :label="t('docs.col.doc')" min-width="300">
						<template #default="{ row }">
							<div class="doc-cell" @click="openDetail(row)">
								<span :class="fileTypeClass(row.extension)">{{ fileTypeLabel(row.extension) }}</span>
								<div class="doc-main">
									<div class="doc-name" :title="row.name">{{ row.name }}</div>
									<div class="doc-meta">
										{{ formatBytes(row.size) }} · {{ t('docs.meta.version', { version: row.indexVersion }) }}
									</div>
								</div>
							</div>
						</template>
					</el-table-column>
					<el-table-column :label="t('docs.col.status')" width="150">
						<template #default="{ row }">
							<el-tooltip v-if="row.status === 'failed' && row.error" :content="row.error" placement="top">
								<span :class="badgeClass(documentStatus(row.status))">{{ documentStatus(row.status).text }}</span>
							</el-tooltip>
							<span v-else :class="badgeClass(documentStatus(row.status))">
								{{ documentStatus(row.status).text }}
							</span>
						</template>
					</el-table-column>
					<el-table-column :label="t('docs.col.chunks')" width="100" align="right">
						<template #default="{ row }">{{ formatNumber(row.chunkCount) }}</template>
					</el-table-column>
					<el-table-column :label="t('docs.col.updated')" width="170">
						<template #default="{ row }">{{ formatTime(row.updatedAt) }}</template>
					</el-table-column>
					<el-table-column :label="t('docs.col.actions')" width="210" align="right">
						<template #default="{ row }">
							<el-button link type="primary" @click="openDetail(row)">{{ t('docs.action.detail') }}</el-button>
							<el-button link type="primary" :loading="reindexing[row.id]" @click="reindex(row)">
								{{ t('docs.action.reindex') }}
							</el-button>
							<el-button link type="danger" @click="remove(row)">{{ t('common.delete') }}</el-button>
						</template>
					</el-table-column>
				</el-table>

				<div v-else class="rg-empty">
					<div class="rg-empty-icon">
						<el-icon><Document /></el-icon>
					</div>
					<div class="rg-empty-title">
						{{ documents.length ? t('docs.empty.noMatchTitle') : t('docs.empty.title') }}
					</div>
					<div class="rg-empty-desc">
						{{ documents.length ? t('docs.empty.noMatchDesc') : t('docs.empty.desc') }}
					</div>
				</div>
			</div>
		</template>

		<el-drawer v-model="drawer.visible" size="720px" :title="drawer.doc?.name || t('docs.drawer.title')">
			<div v-loading="drawer.loading" class="detail">
				<template v-if="drawer.doc">
					<div class="detail-grid">
						<div class="detail-item">
							<span class="rg-label">{{ t('docs.drawer.status') }}</span>
							<span :class="badgeClass(documentStatus(drawer.doc.status))">
								{{ documentStatus(drawer.doc.status).text }}
							</span>
						</div>
						<div class="detail-item">
							<span class="rg-label">{{ t('docs.drawer.size') }}</span>
							<span>{{ formatBytes(drawer.doc.size) }}</span>
						</div>
						<div class="detail-item">
							<span class="rg-label">{{ t('docs.drawer.chunks') }}</span>
							<span>{{ formatNumber(drawer.doc.chunkCount) }}</span>
						</div>
						<div class="detail-item">
							<span class="rg-label">{{ t('docs.drawer.version') }}</span>
							<span>{{ drawer.doc.indexVersion }}</span>
						</div>
						<div class="detail-item detail-item--wide">
							<span class="rg-label">{{ t('docs.drawer.docId') }}</span>
							<span class="rg-mono">{{ drawer.doc.id }}</span>
						</div>
						<div class="detail-item detail-item--wide">
							<span class="rg-label">{{ t('docs.drawer.uploadedAt') }}</span>
							<span>{{ formatTime(drawer.doc.uploadedAt) }}</span>
						</div>
					</div>

					<div v-if="drawer.doc.error" class="detail-error">
						<div class="rg-label">{{ t('docs.drawer.error') }}</div>
						<div>{{ drawer.doc.error }}</div>
					</div>

					<el-tabs v-model="drawer.tab">
						<el-tab-pane :label="t('docs.drawer.tabChunks', { count: chunks.length })" name="chunks">
							<div v-if="chunks.length" class="chunks">
								<div v-for="chunk in visibleChunks" :key="chunk.chunkId" class="chunk">
									<div class="chunk-head">
										<span class="chunk-index">#{{ chunk.chunkIndex + 1 }}</span>
										<span v-if="chunk.page" class="rg-tag">{{ t('common.page', { page: chunk.page }) }}</span>
										<span class="rg-muted">{{ t('common.chars', { count: chunk.content.length }) }}</span>
									</div>
									<div class="chunk-body">{{ chunk.content }}</div>
								</div>
								<el-button v-if="chunks.length > chunkLimit" class="more" @click="chunkLimit += 50">
									{{ t('docs.drawer.showMore', { count: chunks.length - chunkLimit }) }}
								</el-button>
							</div>
							<div v-else class="rg-empty">
								<div class="rg-empty-title">{{ t('docs.drawer.noChunksTitle') }}</div>
								<div class="rg-empty-desc">{{ t('docs.drawer.noChunksDesc') }}</div>
							</div>
						</el-tab-pane>
						<el-tab-pane :label="t('docs.drawer.tabText')" name="text">
							<pre v-if="drawer.doc.parsedText" class="rg-code parsed">{{ parsedPreview }}</pre>
							<div v-else class="rg-empty">
								<div class="rg-empty-title">{{ t('docs.drawer.noTextTitle') }}</div>
							</div>
							<p v-if="parsedTruncated" class="rg-muted truncated">
								{{
									t('docs.drawer.truncated', {
										shown: formatNumber(PARSED_PREVIEW),
										total: formatNumber(drawer.doc.parsedText.length),
									})
								}}
							</p>
						</el-tab-pane>
					</el-tabs>
				</template>
			</div>
		</el-drawer>
	</div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Document, Refresh, Search, UploadFilled } from '@element-plus/icons-vue';
import KbSelect from '../components/kb-select.vue';
import NoKb from '../components/no-kb.vue';
import { api, DUPLICATE_DOCUMENT_CODE } from '../common/api.js';
import {
	badgeClass,
	documentStatus,
	fileTypeClass,
	fileTypeLabel,
	formatBytes,
	formatNumber,
	formatTime,
} from '../common/format.js';
import { t } from '../common/i18n.js';
import { useKnowledgeBases } from '../common/use-knowledge-bases.js';

const ACCEPT = '.pdf,.docx,.txt,.md,.markdown,.html,.htm';
const ALLOWED = ACCEPT.split(',');
const MAX_BYTES = 20 * 1024 * 1024;
const POLL_MS = 2000;
const PARSED_PREVIEW = 20000;

const { list, loading: kbLoading, loaded, kbId, current, select, load: loadKnowledgeBases } = useKnowledgeBases();

const documents = ref([]);
const keyword = ref('');
const reindexing = reactive({});

const filtered = computed(() => {
	const text = keyword.value.trim().toLowerCase();
	if (!text) return documents.value;
	return documents.value.filter((doc) => String(doc.name).toLowerCase().includes(text));
});
const totalChunks = computed(() => documents.value.reduce((sum, doc) => sum + (doc.chunkCount || 0), 0));
const busyCount = computed(() => documents.value.filter((doc) => documentStatus(doc.status).busy).length);

let pollTimer = null;

function stopPolling() {
	if (pollTimer) {
		clearTimeout(pollTimer);
		pollTimer = null;
	}
}

// 有文档还在处理时每 2 秒刷新一次，全部结束后停止。
function schedulePolling() {
	stopPolling();
	if (busyCount.value > 0) {
		pollTimer = setTimeout(() => loadDocuments(), POLL_MS);
	}
}

async function loadDocuments() {
	stopPolling();
	const id = kbId.value;
	if (!id) {
		documents.value = [];
		return;
	}
	const res = await api.listDocuments(id);
	if (id !== kbId.value) return;
	if (res.ok) {
		documents.value = Array.isArray(res.data) ? res.data : [];
	}
	schedulePolling();
}

function beforeUpload(file) {
	const extension = `.${String(file.name).split('.').pop().toLowerCase()}`;
	if (!ALLOWED.includes(extension)) {
		ElMessage.warning(t('docs.upload.unsupported', { name: file.name }));
		return false;
	}
	if (file.size > MAX_BYTES) {
		ElMessage.warning(t('docs.upload.tooLarge', { name: file.name }));
		return false;
	}
	return true;
}

async function upload({ file }) {
	const targetKb = kbId.value;
	let res = await api.uploadDocument(targetKb, file);

	if (!res.ok && res.code === DUPLICATE_DOCUMENT_CODE) {
		try {
			await ElMessageBox.confirm(t('docs.upload.dupConfirm', { name: file.name }), t('docs.upload.dupTitle'), {
				type: 'warning',
				confirmButtonText: t('docs.upload.overwrite'),
				cancelButtonText: t('docs.upload.skip'),
			});
		} catch {
			return;
		}
		res = await api.uploadDocument(targetKb, file, true);
	}

	if (res.ok) {
		ElMessage.success(t('docs.upload.success', { name: file.name }));
		await loadDocuments();
	}
}

async function reindex(row) {
	reindexing[row.id] = true;
	// 立即把状态显示为处理中，并开始轮询进度；接口在索引结束后才返回。
	row.status = 'pending';
	schedulePolling();
	const res = await api.reindexDocument(row.id);
	reindexing[row.id] = false;
	if (res.ok) ElMessage.success(t('docs.reindex.success', { name: row.name }));
	await loadDocuments();
}

async function remove(row) {
	try {
		await ElMessageBox.confirm(t('docs.delete.confirm', { name: row.name }), t('docs.delete.title'), {
			type: 'warning',
			confirmButtonText: t('common.delete'),
			cancelButtonText: t('common.cancel'),
			confirmButtonClass: 'el-button--danger',
		});
	} catch {
		return;
	}
	const res = await api.deleteDocument(row.id);
	if (res.ok) {
		ElMessage.success(t('docs.delete.success'));
		await loadDocuments();
	}
}

const drawer = reactive({ visible: false, loading: false, doc: null, tab: 'chunks' });
const chunkLimit = ref(50);
const chunks = computed(() => drawer.doc?.chunks ?? []);
const visibleChunks = computed(() => chunks.value.slice(0, chunkLimit.value));
const parsedTruncated = computed(() => (drawer.doc?.parsedText?.length ?? 0) > PARSED_PREVIEW);
const parsedPreview = computed(() => (drawer.doc?.parsedText ?? '').slice(0, PARSED_PREVIEW));

async function openDetail(row) {
	drawer.visible = true;
	drawer.loading = true;
	drawer.tab = 'chunks';
	drawer.doc = { ...row, chunks: [], parsedText: '' };
	chunkLimit.value = 50;
	const res = await api.getDocument(row.id);
	drawer.loading = false;
	if (res.ok) drawer.doc = res.data;
}

watch(kbId, () => {
	keyword.value = '';
	documents.value = [];
	loadDocuments();
});

onMounted(loadKnowledgeBases);
onBeforeUnmount(stopPolling);
</script>

<style scoped>
.uploader {
	margin-bottom: 16px;
}

.upload-inner {
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 16px;
	text-align: left;
}

.upload-icon {
	font-size: 34px;
	color: var(--rg-text-3);
}

.upload-title {
	font-size: 14px;
	font-weight: 550;
	color: var(--rg-text);
}

.upload-title em {
	font-style: normal;
	color: var(--rg-primary);
}

.upload-hint {
	margin-top: 4px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.summary {
	display: flex;
	align-items: baseline;
	gap: 12px;
	min-width: 0;
}

.search {
	width: 240px;
}

.doc-cell {
	display: flex;
	align-items: center;
	gap: 12px;
	cursor: pointer;
}

.doc-main {
	min-width: 0;
}

.doc-name {
	overflow: hidden;
	font-weight: 500;
	color: var(--rg-text);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.doc-cell:hover .doc-name {
	color: var(--rg-primary);
}

.doc-meta {
	margin-top: 2px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.detail {
	min-height: 200px;
}

.detail-grid {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 16px;
	margin-bottom: 18px;
	padding: 16px;
	border-radius: 8px;
	background: var(--rg-surface-2);
}

.detail-item {
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
	color: var(--rg-text);
}

.detail-item--wide {
	grid-column: span 2;
}

.detail-error {
	margin-bottom: 18px;
	padding: 12px 14px;
	border-radius: 8px;
	line-height: 1.6;
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
	word-break: break-word;
}

.chunks {
	display: grid;
	gap: 10px;
}

.chunk {
	border: 1px solid var(--rg-border);
	border-radius: 8px;
	background: var(--rg-surface-2);
}

.chunk-head {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 8px 12px;
	border-bottom: 1px solid var(--rg-border);
	font-size: 12px;
}

.chunk-index {
	font-family: var(--rg-mono);
	font-weight: 600;
	color: var(--rg-primary);
}

.chunk-body {
	padding: 12px;
	font-size: 13px;
	line-height: 1.7;
	color: var(--rg-text-2);
	white-space: pre-wrap;
	word-break: break-word;
}

.more {
	justify-self: center;
}

.parsed {
	max-height: calc(100vh - 360px);
}

.truncated {
	margin: 10px 0 0;
	font-size: 12px;
}
</style>
