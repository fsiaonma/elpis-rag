<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">{{ t('retrieval.title') }}</h1>
				<p class="rg-page-desc">{{ t('retrieval.desc') }}</p>
			</div>
			<div class="rg-page-actions">
				<kb-select :model-value="kbId" :list="list" :loading="kbLoading" @update:model-value="select" />
			</div>
		</div>

		<no-kb v-if="loaded && !list.length" />

		<div v-else class="layout">
			<div class="rg-card panel">
				<div class="rg-card-body">
					<div class="rg-label field-label">{{ t('retrieval.query') }}</div>
					<el-input
						v-model="query"
						type="textarea"
						:rows="5"
						resize="none"
						:placeholder="t('retrieval.queryPlaceholder')"
						@keydown.enter.exact.prevent="run"
					/>

					<div class="field">
						<div class="field-head">
							<span class="rg-label">{{ t('retrieval.topK') }}</span>
							<span class="rg-mono">{{ topK }}</span>
						</div>
						<el-slider v-model="topK" :min="1" :max="20" />
					</div>

					<div class="field">
						<div class="field-head">
							<span class="rg-label">{{ t('retrieval.threshold') }}</span>
							<span class="rg-mono">{{ scoreThreshold.toFixed(2) }}</span>
						</div>
						<el-slider v-model="scoreThreshold" :min="0" :max="1" :step="0.01" />
					</div>

					<p class="defaults">
						{{
							t('retrieval.defaults', {
								topK: current?.config?.retrieval?.topK ?? '—',
								threshold: current?.config?.retrieval?.scoreThreshold ?? '—',
							})
						}}
						<span class="rg-link" @click="resetParams">{{ t('retrieval.reset') }}</span>
					</p>

					<el-button
						type="primary"
						class="run"
						:icon="Search"
						:loading="running"
						:disabled="!kbId || !query.trim()"
						@click="run"
					>
						{{ t('retrieval.run') }}
					</el-button>
				</div>
			</div>

			<div class="rg-card results">
				<div class="rg-card-head">
					<h2 class="rg-card-title">{{ t('retrieval.results') }}</h2>
					<div v-if="result" class="result-meta">
						<span>{{ t('retrieval.hitCount', { count: result.hits.length }) }}</span>
						<span>{{ formatDuration(result.retrievalMs) }}</span>
						<span class="rg-link" @click="navigate('traces', { traceId: result.traceId })">
							{{ t('retrieval.viewTrace') }}
						</span>
					</div>
				</div>

				<div v-if="result && result.hits.length" class="hits">
					<div v-for="(hit, index) in result.hits" :key="hit.chunkId" class="hit">
						<div class="hit-head">
							<span class="hit-rank">{{ index + 1 }}</span>
							<span class="hit-doc" :title="hit.documentName">{{ hit.documentName }}</span>
							<span v-if="hit.page" class="rg-tag">{{ t('common.page', { page: hit.page }) }}</span>
							<span class="rg-score">
								<span class="rg-score-bar"><i :style="{ width: `${scorePercent(hit.score)}%` }"></i></span>
								{{ formatScore(hit.score) }}
							</span>
						</div>
						<div :class="['hit-body', { 'hit-body--open': expanded[hit.chunkId] }]">{{ hit.content }}</div>
						<div class="hit-foot">
							<span class="rg-mono rg-muted">{{ hit.chunkId }}</span>
							<span v-if="hit.content.length > 260" class="rg-link" @click="expanded[hit.chunkId] = !expanded[hit.chunkId]">
								{{ expanded[hit.chunkId] ? t('retrieval.collapse') : t('retrieval.expand') }}
							</span>
						</div>
					</div>
				</div>

				<div v-else-if="result" class="rg-empty">
					<div class="rg-empty-icon">
						<el-icon><Search /></el-icon>
					</div>
					<div class="rg-empty-title">{{ t('retrieval.empty.noHitsTitle') }}</div>
					<div class="rg-empty-desc">
						{{ t('retrieval.empty.noHitsDesc', { threshold: lastThreshold.toFixed(2) }) }}
					</div>
				</div>

				<div v-else class="rg-empty">
					<div class="rg-empty-icon">
						<el-icon><Aim /></el-icon>
					</div>
					<div class="rg-empty-title">{{ t('retrieval.empty.initTitle') }}</div>
					<div class="rg-empty-desc">{{ t('retrieval.empty.initDesc') }}</div>
				</div>
			</div>
		</div>
	</div>
</template>

<script setup>
import { onMounted, reactive, ref, watch } from 'vue';
import { Aim, Search } from '@element-plus/icons-vue';
import KbSelect from '../components/kb-select.vue';
import NoKb from '../components/no-kb.vue';
import { api } from '../common/api.js';
import { formatDuration, formatScore, scorePercent } from '../common/format.js';
import { t } from '../common/i18n.js';
import { useKnowledgeBases, useNavigate } from '../common/use-knowledge-bases.js';

const navigate = useNavigate();
const { list, loading: kbLoading, loaded, kbId, current, select, load } = useKnowledgeBases();

const query = ref('');
const topK = ref(5);
const scoreThreshold = ref(0.35);
const lastThreshold = ref(0.35);
const running = ref(false);
const result = ref(null);
const expanded = reactive({});

function resetParams() {
	topK.value = Number(current.value?.config?.retrieval?.topK ?? 5);
	scoreThreshold.value = Number(current.value?.config?.retrieval?.scoreThreshold ?? 0.35);
}

async function run() {
	if (!kbId.value || !query.value.trim() || running.value) return;
	running.value = true;
	lastThreshold.value = scoreThreshold.value;
	const res = await api.retrieve({
		knowledgeBaseId: kbId.value,
		query: query.value.trim(),
		topK: topK.value,
		scoreThreshold: scoreThreshold.value,
	});
	running.value = false;
	if (!res.ok) return;
	Object.keys(expanded).forEach((key) => delete expanded[key]);
	result.value = { ...res.data, hits: Array.isArray(res.data?.hits) ? res.data.hits : [] };
}

// 切换知识库：参数回到该知识库的默认值，清空上一次的结果。
watch(
	() => current.value?.id,
	() => {
		resetParams();
		result.value = null;
	},
);

onMounted(load);
</script>

<style scoped>
.layout {
	display: grid;
	grid-template-columns: 340px minmax(0, 1fr);
	gap: 16px;
	align-items: start;
}

.panel {
	position: sticky;
	top: 16px;
}

.field-label {
	margin-bottom: 8px;
}

.field {
	margin-top: 18px;
}

.field-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	color: var(--rg-text);
}

.field :deep(.el-slider) {
	padding: 0 6px;
	box-sizing: border-box;
}

.defaults {
	margin: 14px 0 16px;
	font-size: 12px;
	line-height: 1.6;
	color: var(--rg-text-3);
}

.run {
	width: 100%;
}

.results {
	min-height: 420px;
}

.result-meta {
	display: flex;
	align-items: center;
	gap: 16px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.hits {
	display: grid;
	gap: 12px;
	padding: 16px;
}

.hit {
	border: 1px solid var(--rg-border);
	border-radius: 8px;
	background: var(--rg-surface-2);
}

.hit-head {
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 10px 14px;
	border-bottom: 1px solid var(--rg-border);
}

.hit-rank {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 20px;
	height: 20px;
	flex-shrink: 0;
	border-radius: 5px;
	font-size: 11px;
	font-weight: 700;
	color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.hit-doc {
	min-width: 0;
	overflow: hidden;
	font-weight: 550;
	color: var(--rg-text);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.hit-head .rg-score {
	margin-left: auto;
	flex-shrink: 0;
}

.hit-body {
	display: -webkit-box;
	margin: 12px 14px 0;
	overflow: hidden;
	font-size: 13px;
	line-height: 1.75;
	color: var(--rg-text-2);
	white-space: pre-wrap;
	word-break: break-word;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 5;
}

.hit-body--open {
	display: block;
}

.hit-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 10px 14px 12px;
	font-size: 12px;
}
</style>
