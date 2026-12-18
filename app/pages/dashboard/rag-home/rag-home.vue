<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">概览</h1>
				<p class="rg-page-desc">知识库、文档索引与问答调用的整体情况。</p>
			</div>
			<div class="rg-page-actions">
				<el-button :icon="Refresh" :loading="loading" @click="load">刷新</el-button>
				<el-button type="primary" :icon="Plus" @click="navigate('knowledgeBases', { create: '1' })">
					创建知识库
				</el-button>
			</div>
		</div>

		<div v-if="stats?.demoMode" class="notice notice--warning">
			<el-icon><WarningFilled /></el-icon>
			<span>
				当前为<strong>在线演示</strong>：没有后端服务，页面数据是预置的 Elpis 文档知识库。示例问题的回答是事先用真实模型录制的，
				其他问题只返回关键词检索到的片段；你的新建、上传等操作只保存在本浏览器。
			</span>
		</div>
		<div v-else-if="stats?.mockMode" class="notice notice--warning">
			<el-icon><WarningFilled /></el-icon>
			<span>
				当前为 <strong>Mock 模式</strong>：向量与回答由本地规则生成，不调用真实模型，结果仅用于验证流程。
			</span>
		</div>
		<div v-else-if="stats && !stats.runtime?.modelKeyConfigured" class="notice notice--danger">
			<el-icon><WarningFilled /></el-icon>
			<span>
				未检测到模型 API Key，文档向量化与问答会失败。请在 <code>config/config.local.js</code> 或环境变量
				<code>QWEN_API_KEY</code> 中配置后重启服务。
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
					<h2 class="rg-card-title">知识库</h2>
					<span class="rg-link" @click="navigate('knowledgeBases')">查看全部</span>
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
							<div class="kb-desc">{{ kb.description || '暂无描述' }}</div>
						</div>
						<div class="kb-figures">
							<span>{{ formatNumber(kb.documentCount) }} 文档</span>
							<span>{{ formatNumber(kb.chunkCount) }} 切片</span>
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
					<div class="rg-empty-title">还没有知识库</div>
					<div class="rg-empty-desc">创建知识库、上传文档，即可开始检索与问答。</div>
					<el-button type="primary" @click="navigate('knowledgeBases', { create: '1' })">创建知识库</el-button>
				</div>
			</div>

			<div class="side">
				<div class="rg-card">
					<div class="rg-card-head">
						<h2 class="rg-card-title">运行环境</h2>
						<span
							v-if="stats"
							:class="['rg-badge', stats.demoMode || stats.mockMode ? 'rg-badge--warning' : 'rg-badge--success']"
						>
							{{ stats.demoMode ? '在线演示' : stats.mockMode ? 'Mock' : '真实模型' }}
						</span>
					</div>
					<div class="rg-card-body env">
						<div class="env-row">
							<span class="env-key">对话模型</span>
							<span class="rg-mono">{{ stats?.runtime?.llmModel || '—' }}</span>
						</div>
						<div class="env-row">
							<span class="env-key">向量模型</span>
							<span class="rg-mono">{{ stats?.runtime?.embeddingModel || '—' }}</span>
						</div>
						<div class="env-row">
							<span class="env-key">向量库</span>
							<span class="rg-mono">{{ vectorLabel }}</span>
						</div>
						<div v-if="stats?.runtime?.vectorUrl" class="env-row">
							<span class="env-key">向量库地址</span>
							<span class="rg-mono">{{ stats.runtime.vectorUrl }}</span>
						</div>
					</div>
				</div>

				<div class="rg-card">
					<div class="rg-card-head">
						<h2 class="rg-card-title">快速开始</h2>
					</div>
					<div class="rg-card-body steps">
						<div v-for="(step, index) in steps" :key="step.title" class="step" @click="navigate(step.page)">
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
				<h2 class="rg-card-title">最近处理的文档</h2>
				<span class="rg-card-sub">每个知识库最近 5 篇</span>
			</div>
			<el-table v-if="tasks.length" :data="tasks">
				<el-table-column label="文档" min-width="280">
					<template #default="{ row }">
						<div class="doc-cell">
							<span :class="fileTypeClass(row.extension)">{{ fileTypeLabel(row.extension) }}</span>
							<span class="doc-name">{{ row.name }}</span>
						</div>
					</template>
				</el-table-column>
				<el-table-column label="知识库" min-width="160">
					<template #default="{ row }">
						<span class="rg-link" @click="navigate('documents', { kbId: row.knowledgeBaseId })">
							{{ row.knowledgeBaseName }}
						</span>
					</template>
				</el-table-column>
				<el-table-column label="状态" width="130">
					<template #default="{ row }">
						<span :class="badgeClass(documentStatus(row.status))">{{ documentStatus(row.status).text }}</span>
					</template>
				</el-table-column>
				<el-table-column label="切片" width="100" align="right">
					<template #default="{ row }">{{ formatNumber(row.chunkCount) }}</template>
				</el-table-column>
				<el-table-column label="更新时间" width="150" align="right">
					<template #default="{ row }">{{ formatRelative(row.updatedAt) }}</template>
				</el-table-column>
			</el-table>
			<div v-else class="rg-empty">
				<div class="rg-empty-icon">
					<el-icon><Document /></el-icon>
				</div>
				<div class="rg-empty-title">暂无文档</div>
				<div class="rg-empty-desc">上传文档后，解析、切片与向量化的进度会显示在这里。</div>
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
import { useNavigate } from '../common/use-knowledge-bases.js';

const navigate = useNavigate();

const stats = ref(null);
const loading = ref(false);

const knowledgeBases = computed(() => stats.value?.recentKnowledgeBases ?? []);
const tasks = computed(() => stats.value?.recentTasks ?? []);

const vectorLabel = computed(() => {
	const driver = stats.value?.runtime?.vectorDriver;
	if (driver === 'qdrant') return 'Qdrant';
	if (driver === 'file') return '本地文件索引';
	return driver || '—';
});

const statCards = computed(() => {
	const s = stats.value || {};
	const documents = Number(s.documentCount || 0);
	const indexed = Number(s.indexedDocumentCount || 0);
	return [
		{
			label: '知识库',
			value: formatNumber(s.knowledgeBaseCount),
			hint: '相互隔离的独立索引',
			icon: Collection,
			tone: 'blue',
		},
		{
			label: '文档',
			value: formatNumber(documents),
			hint: documents ? `${formatNumber(indexed)} 篇已完成索引` : '尚未上传',
			icon: Files,
			tone: 'green',
		},
		{
			label: '切片',
			value: formatNumber(s.chunkCount),
			hint: '已写入向量库的文本块',
			icon: Grid,
			tone: 'violet',
		},
		{
			label: '近期问答',
			value: formatNumber(s.recentChatRuns),
			hint: Number(s.recentFailures) ? `${s.recentFailures} 个步骤失败` : '最近 20 次调用内',
			icon: ChatDotRound,
			tone: Number(s.recentFailures) ? 'red' : 'amber',
		},
	];
});

const steps = [
	{ title: '创建知识库', desc: '设置切片大小与检索参数', page: 'knowledgeBases' },
	{ title: '上传文档', desc: '支持 PDF、DOCX、Markdown、TXT、HTML', page: 'documents' },
	{ title: '检索与对话测试', desc: '查看命中片段、引用与耗时', page: 'chat' },
	{ title: '接入业务系统', desc: '生成 API Key，通过 HTTP 调用', page: 'api' },
];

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
