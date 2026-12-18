<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">{{ t('traces.title') }}</h1>
				<p class="rg-page-desc">{{ t('traces.desc') }}</p>
			</div>
			<div class="rg-page-actions">
				<el-radio-group v-model="kind">
					<el-radio-button value="">{{ t('common.all') }}</el-radio-button>
					<el-radio-button value="chat">{{ t('traces.kind.chat') }}</el-radio-button>
					<el-radio-button value="retrieval">{{ t('traces.kind.retrieval') }}</el-radio-button>
				</el-radio-group>
				<el-button :icon="Refresh" :loading="loading" @click="load">{{ t('common.refresh') }}</el-button>
			</div>
		</div>

		<div class="rg-card">
			<el-table v-if="filtered.length" :data="filtered" row-key="traceId" class="clickable" @row-click="open">
				<el-table-column :label="t('traces.col.time')" width="170">
					<template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
				</el-table-column>
				<el-table-column :label="t('traces.col.type')" width="100">
					<template #default="{ row }">
						<span :class="['rg-badge', 'rg-badge--plain', row.kind === 'chat' ? 'rg-badge--violet' : 'rg-badge--info']">
							{{ row.kind === 'chat' ? t('traces.kind.chat') : t('traces.kind.retrieval') }}
						</span>
					</template>
				</el-table-column>
				<el-table-column :label="t('traces.col.request')" min-width="280">
					<template #default="{ row }">
						<span class="request">{{ requestText(row) }}</span>
					</template>
				</el-table-column>
				<el-table-column :label="t('traces.col.kb')" min-width="140">
					<template #default="{ row }">{{ kbName(row.knowledgeBaseId) }}</template>
				</el-table-column>
				<el-table-column :label="t('traces.col.steps')" width="80" align="right">
					<template #default="{ row }">{{ row.steps.length }}</template>
				</el-table-column>
				<el-table-column :label="t('traces.col.duration')" width="110" align="right">
					<template #default="{ row }">
						<span class="rg-mono">{{ formatDuration(totalMs(row)) }}</span>
					</template>
				</el-table-column>
				<el-table-column :label="t('traces.col.result')" width="100">
					<template #default="{ row }">
						<span :class="['rg-badge', hasError(row) ? 'rg-badge--danger' : 'rg-badge--success']">
							{{ hasError(row) ? t('traces.result.failed') : t('traces.result.ok') }}
						</span>
					</template>
				</el-table-column>
			</el-table>
			<div v-else class="rg-empty">
				<div class="rg-empty-icon">
					<el-icon><Operation /></el-icon>
				</div>
				<div class="rg-empty-title">{{ t('traces.empty.title') }}</div>
				<div class="rg-empty-desc">{{ t('traces.empty.desc') }}</div>
			</div>
		</div>

		<el-drawer v-model="drawer.visible" size="760px" :title="t('traces.drawer.title')">
			<div v-loading="drawer.loading">
				<template v-if="drawer.trace">
					<div class="summary">
						<div class="summary-item">
							<span class="rg-label">{{ t('traces.drawer.type') }}</span>
							<span>{{ drawer.trace.kind === 'chat' ? t('traces.kind.chat') : t('traces.kind.retrieval') }}</span>
						</div>
						<div class="summary-item">
							<span class="rg-label">{{ t('traces.drawer.total') }}</span>
							<span>{{ formatDuration(totalMs(drawer.trace)) }}</span>
						</div>
						<div class="summary-item">
							<span class="rg-label">{{ t('traces.drawer.kb') }}</span>
							<span>{{ kbName(drawer.trace.knowledgeBaseId) }}</span>
						</div>
						<div class="summary-item">
							<span class="rg-label">{{ t('traces.drawer.time') }}</span>
							<span>{{ formatTime(drawer.trace.createdAt) }}</span>
						</div>
						<div class="summary-item summary-item--wide">
							<span class="rg-label">{{ t('traces.drawer.traceId') }}</span>
							<span class="rg-mono">{{ drawer.trace.traceId }}</span>
						</div>
					</div>

					<div class="steps">
						<div v-for="(step, index) in drawer.trace.steps" :key="step.stepId" class="step">
							<div class="step-rail">
								<span :class="['step-dot', { 'step-dot--error': step.status === 'error' }]">{{ index + 1 }}</span>
								<span v-if="index < drawer.trace.steps.length - 1" class="step-line"></span>
							</div>
							<div class="step-main">
								<div class="step-head" @click="toggle(step.stepId)">
									<span class="step-name">{{ step.name }}</span>
									<span class="step-bar">
										<i :style="{ width: `${stepPercent(step, drawer.trace)}%` }"></i>
									</span>
									<span class="rg-mono step-ms">{{ formatDuration(step.durationMs) }}</span>
									<el-icon :class="['step-caret', { 'step-caret--open': opened[step.stepId] }]">
										<ArrowRight />
									</el-icon>
								</div>
								<div v-if="step.error" class="step-error">{{ step.error }}</div>
								<div v-if="opened[step.stepId]" class="step-detail">
									<div class="rg-label">{{ t('traces.drawer.input') }}</div>
									<pre class="rg-code io">{{ prettyJson(step.input) || '—' }}</pre>
									<template v-if="step.output !== undefined">
										<div class="rg-label">{{ t('traces.drawer.output') }}</div>
										<pre class="rg-code io">{{ prettyJson(step.output) }}</pre>
									</template>
								</div>
							</div>
						</div>
					</div>
				</template>
			</div>
		</el-drawer>
	</div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute } from 'vue-router';
import { ArrowRight, Operation, Refresh } from '@element-plus/icons-vue';
import { api } from '../common/api.js';
import { formatDuration, formatTime, prettyJson } from '../common/format.js';
import { t } from '../common/i18n.js';

const route = useRoute();

const traces = ref([]);
const knowledgeBases = ref([]);
const loading = ref(false);
const kind = ref('');

const filtered = computed(() => (kind.value ? traces.value.filter((trace) => trace.kind === kind.value) : traces.value));

const drawer = reactive({ visible: false, loading: false, trace: null });
const opened = reactive({});

function kbName(id) {
	return knowledgeBases.value.find((kb) => kb.id === id)?.name || id || '—';
}

function totalMs(trace) {
	return (trace.steps || []).reduce((sum, step) => sum + (step.durationMs || 0), 0);
}

function hasError(trace) {
	return (trace.steps || []).some((step) => step.status === 'error');
}

/** 请求内容：问答取问题，检索取查询词，都来自第一步的输入。 */
function requestText(trace) {
	const input = trace.steps?.[0]?.input || {};
	return input.question || input.query || '—';
}

function stepPercent(step, trace) {
	const longest = Math.max(1, ...trace.steps.map((item) => item.durationMs || 0));
	return Math.max(2, Math.round(((step.durationMs || 0) / longest) * 100));
}

function toggle(stepId) {
	opened[stepId] = !opened[stepId];
}

async function load() {
	loading.value = true;
	const [traceRes, kbRes] = await Promise.all([api.listTraces(200), api.listKnowledgeBases()]);
	loading.value = false;
	if (traceRes.ok) traces.value = Array.isArray(traceRes.data) ? traceRes.data : [];
	if (kbRes.ok) knowledgeBases.value = Array.isArray(kbRes.data) ? kbRes.data : [];
}

async function open(row) {
	Object.keys(opened).forEach((key) => delete opened[key]);
	drawer.visible = true;
	drawer.loading = true;
	drawer.trace = row.steps ? row : null;
	const res = await api.getTrace(row.traceId);
	drawer.loading = false;
	if (res.ok) drawer.trace = res.data;
}

onMounted(async () => {
	await load();
	// 从检索 / 对话页面点「追踪」跳转过来时，直接打开对应记录。
	if (route.query.traceId) open({ traceId: String(route.query.traceId) });
});
</script>

<style scoped>
.clickable :deep(.el-table__row) {
	cursor: pointer;
}

.request {
	display: block;
	overflow: hidden;
	color: var(--rg-text);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.summary {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 16px;
	margin-bottom: 22px;
	padding: 16px;
	border-radius: 8px;
	background: var(--rg-surface-2);
}

.summary-item {
	display: flex;
	flex-direction: column;
	gap: 6px;
	min-width: 0;
	color: var(--rg-text);
}

.summary-item--wide {
	grid-column: span 4;
}

.step {
	display: flex;
	gap: 14px;
}

.step-rail {
	display: flex;
	flex-direction: column;
	align-items: center;
	flex-shrink: 0;
}

.step-dot {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 24px;
	height: 24px;
	border-radius: 50%;
	font-size: 11px;
	font-weight: 700;
	color: var(--rg-success);
	background: var(--rg-success-soft);
}

.step-dot--error {
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
}

.step-line {
	flex: 1;
	width: 1px;
	min-height: 14px;
	margin: 4px 0;
	background: var(--rg-border-strong);
}

.step-main {
	flex: 1;
	min-width: 0;
	padding-bottom: 14px;
}

.step-head {
	display: flex;
	align-items: center;
	gap: 12px;
	min-height: 24px;
	cursor: pointer;
}

.step-name {
	width: 170px;
	flex-shrink: 0;
	font-weight: 550;
	color: var(--rg-text);
}

.step-bar {
	flex: 1;
	height: 6px;
	overflow: hidden;
	border-radius: 3px;
	background: var(--rg-surface-3);
}

.step-bar > i {
	display: block;
	height: 100%;
	border-radius: 3px;
	background: var(--rg-primary);
}

.step-ms {
	width: 76px;
	flex-shrink: 0;
	text-align: right;
	color: var(--rg-text-2);
}

.step-caret {
	color: var(--rg-text-3);
	transition: transform 0.15s ease;
}

.step-caret--open {
	transform: rotate(90deg);
}

.step-error {
	margin-top: 8px;
	padding: 8px 12px;
	border-radius: 6px;
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
	word-break: break-word;
}

.step-detail {
	display: grid;
	gap: 8px;
	margin-top: 12px;
}

.io {
	max-height: 320px;
}
</style>
