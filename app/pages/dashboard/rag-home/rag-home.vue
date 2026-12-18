<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">{{ t('home.title') }}</h1>
				<p class="rg-page-desc">{{ t('home.desc') }}</p>
			</div>
			<div class="rg-page-actions">
				<el-button :icon="Refresh" :loading="loading" @click="load">{{ t('common.refresh') }}</el-button>
				<el-button type="primary" :icon="Plus" @click="navigate('knowledgeBases', { create: '1' })">
					{{ t('common.createKb') }}
				</el-button>
			</div>
		</div>

		<div v-if="stats?.demoMode" class="notice notice--warning">
			<el-icon><WarningFilled /></el-icon>
			<span>
				{{ t('home.notice.demoBefore') }}<strong>{{ t('home.notice.demoStrong') }}</strong>{{ t('home.notice.demoAfter') }}
			</span>
		</div>
		<div v-else-if="stats?.mockMode" class="notice notice--warning">
			<el-icon><WarningFilled /></el-icon>
			<span>
				{{ t('home.notice.mockBefore') }}<strong>{{ t('home.notice.mockStrong') }}</strong>{{ t('home.notice.mockAfter') }}
			</span>
		</div>
		<div v-else-if="stats && !stats.runtime?.modelKeyConfigured" class="notice notice--danger">
			<el-icon><WarningFilled /></el-icon>
			<span>
				{{ t('home.notice.noKeyBefore') }}<code>config/config.local.js</code>{{ t('home.notice.noKeyMid')
				}}<code>QWEN_API_KEY</code>{{ t('home.notice.noKeyAfter') }}
			</span>
		</div>

		<div class="stats">
			<div v-for="item in statCards" :key="item.label" class="rg-card stat">
				<div class="stat-top">
					<span class="stat-label">{{ item.label }}</span>
					<span class="stat-icon" :class="`stat-icon--${item.tone}`">
						<el-icon><component :is="item.icon" /></el-icon>
					</span>
				</div>
				<div class="stat-value">{{ item.value }}</div>
				<div class="stat-hint">{{ item.hint }}</div>
			</div>
		</div>

		<div class="columns">
			<div class="rg-card">
				<div class="rg-card-head">
					<h2 class="rg-card-title">{{ t('home.kb.title') }}</h2>
					<span class="rg-link" @click="navigate('knowledgeBases')">{{ t('home.kb.viewAll') }}</span>
				</div>
				<div v-if="knowledgeBases.length" class="kb-list">
					<div
						v-for="kb in knowledgeBases"
						:key="kb.id"
						class="kb-row"
						@click="navigate('documents', { kbId: kb.id })"
					>
						<div class="kb-avatar">{{ (kb.name || '?').slice(0, 1) }}</div>
						<div class="kb-main">
							<div class="kb-name">{{ kb.name }}</div>
							<div class="kb-desc">{{ kb.description || t('common.noDesc') }}</div>
						</div>
						<div class="kb-figures">
							<span>{{ t('home.kb.docs', { count: formatNumber(kb.documentCount) }) }}</span>
							<span>{{ t('home.kb.chunks', { count: formatNumber(kb.chunkCount) }) }}</span>
						</div>
						<span :class="badgeClass(knowledgeBaseStatus(kb.status))">
							{{ knowledgeBaseStatus(kb.status).text }}
						</span>
					</div>
				</div>
				<div v-else class="rg-empty">
					<div class="rg-empty-icon">
						<el-icon><Collection /></el-icon>
					</div>
					<div class="rg-empty-title">{{ t('noKb.title') }}</div>
					<div class="rg-empty-desc">{{ t('home.kb.emptyDesc') }}</div>
					<el-button type="primary" @click="navigate('knowledgeBases', { create: '1' })">
						{{ t('common.createKb') }}
					</el-button>
				</div>
			</div>

			<div class="side">
				<div class="rg-card">
					<div class="rg-card-head">
						<h2 class="rg-card-title">{{ t('home.env.title') }}</h2>
						<span
							v-if="stats"
							:class="['rg-badge', stats.demoMode || stats.mockMode ? 'rg-badge--warning' : 'rg-badge--success']"
						>
							{{ stats.demoMode ? t('home.env.demo') : stats.mockMode ? t('home.env.mock') : t('home.env.live') }}
						</span>
					</div>
					<div class="rg-card-body env">
						<div class="env-row">
							<span class="env-key">{{ t('home.env.llm') }}</span>
							<span class="rg-mono">{{ llmLabel }}</span>
						</div>
						<div class="env-row">
							<span class="env-key">{{ t('home.env.embedding') }}</span>
							<span class="rg-mono">{{ embeddingLabel }}</span>
						</div>
						<div class="env-row">
							<span class="env-key">{{ t('home.env.vector') }}</span>
							<span class="rg-mono">{{ vectorLabel }}</span>
						</div>
						<div v-if="stats?.runtime?.vectorUrl" class="env-row">
							<span class="env-key">{{ t('home.env.vectorUrl') }}</span>
							<span class="rg-mono">{{ stats.runtime.vectorUrl }}</span>
						</div>
					</div>
				</div>

				<div class="rg-card">
					<div class="rg-card-head">
						<h2 class="rg-card-title">{{ t('home.steps.title') }}</h2>
					</div>
					<div class="rg-card-body steps">
						<div v-for="(step, index) in steps" :key="step.page" class="step" @click="navigate(step.page)">
							<span class="step-index">{{ index + 1 }}</span>
							<div>
								<div class="step-title">{{ step.title }}</div>
								<div class="step-desc">{{ step.desc }}</div>
							</div>
							<el-icon class="step-arrow"><ArrowRight /></el-icon>
						</div>
					</div>
				</div>
			</div>
		</div>

		<div class="rg-card tasks">
			<div class="rg-card-head">
				<h2 class="rg-card-title">{{ t('home.tasks.title') }}</h2>
				<span class="rg-card-sub">{{ t('home.tasks.sub') }}</span>
			</div>
			<el-table v-if="tasks.length" :data="tasks">
				<el-table-column :label="t('home.tasks.colDoc')" min-width="280">
					<template #default="{ row }">
						<div class="doc-cell">
							<span :class="fileTypeClass(row.extension)">{{ fileTypeLabel(row.extension) }}</span>
							<span class="doc-name">{{ row.name }}</span>
						</div>
					</template>
				</el-table-column>
				<el-table-column :label="t('home.tasks.colKb')" min-width="160">
					<template #default="{ row }">
						<span class="rg-link" @click="navigate('documents', { kbId: row.knowledgeBaseId })">
							{{ row.knowledgeBaseName }}
						</span>
					</template>
				</el-table-column>
				<el-table-column :label="t('home.tasks.colStatus')" width="130">
					<template #default="{ row }">
						<span :class="badgeClass(documentStatus(row.status))">{{ documentStatus(row.status).text }}</span>
					</template>
				</el-table-column>
				<el-table-column :label="t('home.tasks.colChunks')" width="100" align="right">
					<template #default="{ row }">{{ formatNumber(row.chunkCount) }}</template>
				</el-table-column>
				<el-table-column :label="t('home.tasks.colUpdated')" width="150" align="right">
					<template #default="{ row }">{{ formatRelative(row.updatedAt) }}</template>
				</el-table-column>
			</el-table>
			<div v-else class="rg-empty">
				<div class="rg-empty-icon">
					<el-icon><Document /></el-icon>
				</div>
				<div class="rg-empty-title">{{ t('home.tasks.emptyTitle') }}</div>
				<div class="rg-empty-desc">{{ t('home.tasks.emptyDesc') }}</div>
			</div>
		</div>
	</div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue';
import {
	ArrowRight,
	ChatDotRound,
	Collection,
	Document,
	Files,
	Grid,
	Plus,
	Refresh,
	WarningFilled,
} from '@element-plus/icons-vue';
import { api } from '../common/api.js';
import {
	badgeClass,
	documentStatus,
	fileTypeClass,
	fileTypeLabel,
	formatNumber,
	formatRelative,
	knowledgeBaseStatus,
} from '../common/format.js';
import { t } from '../common/i18n.js';
import { useNavigate } from '../common/use-knowledge-bases.js';

const navigate = useNavigate();

const stats = ref(null);
const loading = ref(false);

const knowledgeBases = computed(() => stats.value?.recentKnowledgeBases ?? []);
const tasks = computed(() => stats.value?.recentTasks ?? []);

const llmLabel = computed(() => {
	if (stats.value?.demoMode) return t('home.env.demoLlm');
	return stats.value?.runtime?.llmModel || '—';
});

const embeddingLabel = computed(() => {
	if (stats.value?.demoMode) return t('home.env.demoEmbedding');
	return stats.value?.runtime?.embeddingModel || '—';
});

const vectorLabel = computed(() => {
	if (stats.value?.demoMode) return t('home.env.demoVector');
	const driver = stats.value?.runtime?.vectorDriver;
	if (driver === 'qdrant') return 'Qdrant';
	if (driver === 'file') return t('home.env.vectorFile');
	return driver || '—';
});

const statCards = computed(() => {
	const s = stats.value || {};
	const documents = Number(s.documentCount || 0);
	const indexed = Number(s.indexedDocumentCount || 0);
	return [
		{
			label: t('home.stat.kb'),
			value: formatNumber(s.knowledgeBaseCount),
			hint: t('home.stat.kbHint'),
			icon: Collection,
			tone: 'blue',
		},
		{
			label: t('home.stat.docs'),
			value: formatNumber(documents),
			hint: documents ? t('home.stat.docsIndexed', { count: formatNumber(indexed) }) : t('home.stat.docsEmpty'),
			icon: Files,
			tone: 'green',
		},
		{
			label: t('home.stat.chunks'),
			value: formatNumber(s.chunkCount),
			hint: t('home.stat.chunksHint'),
			icon: Grid,
			tone: 'violet',
		},
		{
			label: t('home.stat.chats'),
			value: formatNumber(s.recentChatRuns),
			hint: Number(s.recentFailures)
				? t('home.stat.chatsFailed', { count: s.recentFailures })
				: t('home.stat.chatsHint'),
			icon: ChatDotRound,
			tone: Number(s.recentFailures) ? 'red' : 'amber',
		},
	];
});

const steps = computed(() => [
	{ title: t('home.steps.1.title'), desc: t('home.steps.1.desc'), page: 'knowledgeBases' },
	{ title: t('home.steps.2.title'), desc: t('home.steps.2.desc'), page: 'documents' },
	{ title: t('home.steps.3.title'), desc: t('home.steps.3.desc'), page: 'chat' },
	{ title: t('home.steps.4.title'), desc: t('home.steps.4.desc'), page: 'api' },
]);

async function load() {
	loading.value = true;
	const res = await api.stats();
	loading.value = false;
	if (res.ok) stats.value = res.data;
}

onMounted(load);
</script>

<style scoped>
.notice {
	display: flex;
	align-items: center;
	gap: 10px;
	margin-bottom: 16px;
	padding: 10px 14px;
	border-radius: var(--rg-radius-sm);
	font-size: 13px;
	line-height: 1.6;
}

.notice code {
	padding: 1px 5px;
	border-radius: 4px;
	font-family: var(--rg-mono);
	font-size: 12px;
	background: rgba(255, 255, 255, 0.08);
}

.notice--warning {
	color: var(--rg-warning);
	background: var(--rg-warning-soft);
	border: 1px solid var(--rg-warning-line);
}

.notice--danger {
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
	border: 1px solid var(--rg-danger-line);
}

.stats {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 16px;
	margin-bottom: 16px;
}

.stat {
	padding: 18px 20px;
}

.stat-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
}

.stat-label {
	font-size: 13px;
	color: var(--rg-text-2);
}

.stat-icon {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 30px;
	height: 30px;
	border-radius: 8px;
	font-size: 15px;
}

.stat-icon--blue {
	color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.stat-icon--green {
	color: var(--rg-success);
	background: var(--rg-success-soft);
}

.stat-icon--violet {
	color: var(--rg-violet);
	background: var(--rg-violet-soft);
}

.stat-icon--amber {
	color: var(--rg-warning);
	background: var(--rg-warning-soft);
}

.stat-icon--red {
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
}

.stat-value {
	margin-top: 10px;
	font-size: 30px;
	font-weight: 650;
	letter-spacing: -0.02em;
	line-height: 1.15;
	color: var(--rg-text);
	font-variant-numeric: tabular-nums;
}

.stat-hint {
	margin-top: 6px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.columns {
	display: grid;
	grid-template-columns: minmax(0, 1.7fr) minmax(0, 1fr);
	gap: 16px;
	align-items: start;
	margin-bottom: 16px;
}

.side {
	display: grid;
	gap: 16px;
}

.kb-row {
	display: flex;
	align-items: center;
	gap: 14px;
	padding: 14px 18px;
	cursor: pointer;
	border-bottom: 1px solid var(--rg-border);
	transition: background 0.15s ease;
}

.kb-row:last-child {
	border-bottom: 0;
	border-radius: 0 0 var(--rg-radius) var(--rg-radius);
}

.kb-row:hover {
	background: var(--rg-surface-2);
}

.kb-avatar {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 36px;
	height: 36px;
	flex-shrink: 0;
	border-radius: 9px;
	font-size: 15px;
	font-weight: 600;
	color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.kb-main {
	flex: 1;
	min-width: 0;
}

.kb-name {
	font-size: 14px;
	font-weight: 550;
	color: var(--rg-text);
}

.kb-desc {
	margin-top: 2px;
	overflow: hidden;
	font-size: 12px;
	color: var(--rg-text-3);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.kb-figures {
	display: flex;
	gap: 14px;
	flex-shrink: 0;
	font-size: 12px;
	color: var(--rg-text-2);
	font-variant-numeric: tabular-nums;
}

.env {
	display: grid;
	gap: 12px;
}

.env-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16px;
}

.env-key {
	color: var(--rg-text-3);
}

.steps {
	display: grid;
	gap: 4px;
	padding: 8px;
}

.step {
	display: flex;
	align-items: center;
	gap: 12px;
	padding: 10px;
	border-radius: 8px;
	cursor: pointer;
	transition: background 0.15s ease;
}

.step:hover {
	background: var(--rg-surface-2);
}

.step-index {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 22px;
	height: 22px;
	flex-shrink: 0;
	border-radius: 50%;
	font-size: 12px;
	font-weight: 600;
	color: var(--rg-text-2);
	border: 1px solid var(--rg-border-strong);
}

.step-title {
	font-size: 13px;
	font-weight: 550;
	color: var(--rg-text);
}

.step-desc {
	margin-top: 1px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.step-arrow {
	margin-left: auto;
	color: var(--rg-text-3);
}

.doc-cell {
	display: flex;
	align-items: center;
	gap: 12px;
}

.doc-name {
	overflow: hidden;
	color: var(--rg-text);
	text-overflow: ellipsis;
	white-space: nowrap;
}
</style>
