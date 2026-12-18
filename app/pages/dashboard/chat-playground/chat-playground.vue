<template>
	<div class="chat-page">
		<div class="chat-bar">
			<div class="chat-bar-left">
				<h1 class="chat-title">{{ t('chat.title') }}</h1>
				<kb-select :model-value="kbId" :list="list" :loading="kbLoading" @update:model-value="select" />
			</div>
			<div class="chat-bar-right">
				<div class="option">
					<span class="rg-muted">{{ t('chat.topK') }}</span>
					<el-input-number v-model="topK" :min="1" :max="20" size="small" controls-position="right" class="topk" />
				</div>
				<div class="option">
					<span class="rg-muted">{{ t('chat.debug') }}</span>
					<el-switch v-model="debug" size="small" />
				</div>
				<el-button :icon="Plus" :disabled="!messages.length" @click="reset">{{ t('chat.newChat') }}</el-button>
			</div>
		</div>

		<div v-if="loaded && !list.length" class="chat-empty-wrap">
			<no-kb />
		</div>

		<div v-else class="chat-body">
			<section class="thread">
				<div ref="scroller" class="messages">
					<div v-if="!messages.length" class="rg-empty welcome">
						<div class="rg-empty-icon">
							<el-icon><ChatDotRound /></el-icon>
						</div>
						<div class="rg-empty-title">
							{{ t('chat.welcomeTitle', { name: current?.name || t('chat.welcomeFallback') }) }}
						</div>
						<div class="rg-empty-desc">{{ t('chat.welcomeDesc') }}</div>
						<!-- 仅在线演示的预置知识库带示例问题；正常部署没有这个字段，不会显示。 -->
						<div v-if="current?.sampleQuestions?.length" class="samples">
							<button
								v-for="question in current.sampleQuestions"
								:key="question"
								type="button"
								class="sample"
								@click="ask(question)"
							>
								{{ question }}
							</button>
						</div>
					</div>

					<div v-for="(message, index) in messages" :key="index" :class="['message', `message--${message.role}`]">
						<div class="avatar">{{ message.role === 'user' ? t('chat.avatarUser') : t('chat.avatarAi') }}</div>
						<div class="bubble-wrap">
							<div v-if="message.role === 'user'" class="bubble bubble--user">{{ message.content }}</div>

							<template v-else>
								<div v-if="message.pending" class="bubble bubble--assistant typing">
									<i></i><i></i><i></i>
								</div>
								<div v-else-if="message.error" class="bubble bubble--error">{{ message.error }}</div>
								<div
									v-else
									:class="['bubble', 'bubble--assistant', { 'bubble--active': index === activeIndex }]"
									@click="onAnswerClick($event, index)"
								>
									<div class="answer" v-html="renderAnswer(message.content, message.sources.length)"></div>
								</div>

								<div v-if="!message.pending && !message.error" class="meta">
									<span class="rg-link" @click="activeIndex = index">
										{{ t('chat.citations', { count: message.sources.length }) }}
									</span>
									<span>{{ t('chat.retrieveMs', { time: formatDuration(message.timings?.retrievalMs) }) }}</span>
									<span>{{ t('chat.generateMs', { time: formatDuration(message.timings?.generationMs) }) }}</span>
									<span v-if="message.usage?.totalTokens">
										{{ t('chat.tokens', { count: formatNumber(message.usage.totalTokens) }) }}
									</span>
									<span class="rg-link" @click="navigate('traces', { traceId: message.traceId })">
										{{ t('chat.trace') }}
									</span>
									<span class="rg-link" @click="copyText(message.content, t('chat.copied'))">
										{{ t('common.copy') }}
									</span>
								</div>
							</template>
						</div>
					</div>
				</div>

				<div class="composer">
					<div class="composer-box">
						<el-input
							v-model="input"
							type="textarea"
							:autosize="{ minRows: 1, maxRows: 6 }"
							resize="none"
							:disabled="!kbId"
							:placeholder="t('chat.placeholder')"
							@keydown.enter.exact.prevent="send"
						/>
						<el-button
							type="primary"
							:icon="Promotion"
							circle
							:loading="sending"
							:disabled="!kbId || !input.trim()"
							@click="send"
						/>
					</div>
				</div>
			</section>

			<aside class="sources">
				<div class="sources-head">
					<span class="rg-card-title">{{ t('chat.sources.title') }}</span>
					<span v-if="active" class="rg-card-sub">{{ t('chat.sources.turn', { turn: activeTurn }) }}</span>
				</div>
				<div ref="sourceScroller" class="sources-body">
					<template v-if="active">
						<div v-if="!active.sources.length" class="rg-empty">
							<div class="rg-empty-title">{{ t('chat.sources.noHitsTitle') }}</div>
							<div class="rg-empty-desc">{{ t('chat.sources.noHitsDesc') }}</div>
						</div>
						<div
							v-for="source in active.sources"
							:key="source.chunkId"
							:class="['source', { 'source--flash': flash === source.citation }]"
							:data-citation="source.citation"
						>
							<div class="source-head">
								<span class="rg-cite">{{ source.citation }}</span>
								<span class="source-doc" :title="source.documentName">{{ source.documentName }}</span>
								<span v-if="source.page" class="rg-tag">{{ t('common.page', { page: source.page }) }}</span>
							</div>
							<div class="source-body">{{ source.content }}</div>
							<div class="rg-score">
								<span class="rg-score-bar"><i :style="{ width: `${scorePercent(source.score)}%` }"></i></span>
								{{ formatScore(source.score) }}
							</div>
						</div>

						<template v-if="active.debug">
							<div class="rg-label debug-label">{{ t('chat.sources.debugPrompt') }}</div>
							<pre class="rg-code debug">{{ prettyJson(active.debug.prompt) }}</pre>
						</template>
					</template>
					<div v-else class="rg-empty">
						<div class="rg-empty-icon">
							<el-icon><Document /></el-icon>
						</div>
						<div class="rg-empty-title">{{ t('chat.sources.emptyTitle') }}</div>
						<div class="rg-empty-desc">{{ t('chat.sources.emptyDesc') }}</div>
					</div>
				</div>
			</aside>
		</div>
	</div>
</template>

<script setup>
import { computed, nextTick, onMounted, ref, watch } from 'vue';
import { ChatDotRound, Document, Plus, Promotion } from '@element-plus/icons-vue';
import KbSelect from '../components/kb-select.vue';
import NoKb from '../components/no-kb.vue';
import { api } from '../common/api.js';
import {
	copyText,
	formatDuration,
	formatNumber,
	formatScore,
	prettyJson,
	renderAnswer,
	scorePercent,
} from '../common/format.js';
import { t } from '../common/i18n.js';
import { useKnowledgeBases, useNavigate } from '../common/use-knowledge-bases.js';

const navigate = useNavigate();
const { list, loading: kbLoading, loaded, kbId, current, select, load } = useKnowledgeBases();

const messages = ref([]);
const input = ref('');
const sending = ref(false);
const conversationId = ref('');
const topK = ref(5);
const debug = ref(false);
const activeIndex = ref(-1);
const flash = ref(0);
const scroller = ref(null);
const sourceScroller = ref(null);

const active = computed(() => {
	const message = messages.value[activeIndex.value];
	return message && message.role === 'assistant' && !message.pending && !message.error ? message : null;
});
const activeTurn = computed(
	() => messages.value.slice(0, activeIndex.value + 1).filter((message) => message.role === 'assistant').length,
);

function reset() {
	messages.value = [];
	conversationId.value = '';
	activeIndex.value = -1;
}

async function scrollToBottom() {
	await nextTick();
	if (scroller.value) scroller.value.scrollTop = scroller.value.scrollHeight;
}

async function send() {
	const question = input.value.trim();
	if (!question || !kbId.value || sending.value) return;

	input.value = '';
	sending.value = true;
	messages.value.push({ role: 'user', content: question });
	messages.value.push({ role: 'assistant', pending: true, content: '', sources: [] });
	const index = messages.value.length - 1;
	scrollToBottom();

	const payload = { knowledgeBaseId: kbId.value, question, topK: topK.value, debug: debug.value };
	if (conversationId.value) payload.conversationId = conversationId.value;
	const res = await api.chat(payload);
	sending.value = false;

	// 等待期间用户可能已经点了「新对话」或切换了知识库。
	if (!messages.value[index]?.pending) return;

	if (!res.ok) {
		messages.value[index] = {
			role: 'assistant',
			error: res.message || t('common.requestFailed'),
			content: '',
			sources: [],
		};
	} else {
		const data = res.data || {};
		conversationId.value = data.conversationId || conversationId.value;
		messages.value[index] = {
			role: 'assistant',
			content: data.answer || '',
			sources: Array.isArray(data.sources) ? data.sources : [],
			timings: data.timings,
			usage: data.usage,
			traceId: data.traceId,
			debug: data.debug,
		};
		activeIndex.value = index;
	}
	scrollToBottom();
}

function ask(question) {
	input.value = question;
	send();
}

// 点击回答里的引用编号：右侧定位到对应片段并短暂高亮。
async function onAnswerClick(event, index) {
	activeIndex.value = index;
	const citation = Number(event.target?.dataset?.cite);
	if (!citation) return;
	await nextTick();
	const element = sourceScroller.value?.querySelector(`[data-citation="${citation}"]`);
	if (element) element.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
	flash.value = citation;
	setTimeout(() => {
		if (flash.value === citation) flash.value = 0;
	}, 1400);
}

watch(
	() => current.value?.id,
	() => {
		reset();
		topK.value = Number(current.value?.config?.retrieval?.topK ?? 5);
	},
);

onMounted(load);
</script>

<style scoped>
.chat-page {
	display: flex;
	flex-direction: column;
	height: calc(100vh - var(--rg-top));
	min-height: 480px;
}

.chat-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 20px;
	flex-shrink: 0;
	padding: 12px 24px;
	border-bottom: 1px solid var(--rg-border);
	background: var(--rg-surface);
}

.chat-bar-left,
.chat-bar-right {
	display: flex;
	align-items: center;
	gap: 16px;
}

.chat-title {
	margin: 0;
	font-size: 16px;
	font-weight: 650;
	letter-spacing: -0.01em;
	color: var(--rg-text);
}

.option {
	display: flex;
	align-items: center;
	gap: 8px;
	font-size: 12px;
}

.topk {
	width: 84px;
}

.chat-empty-wrap {
	max-width: 720px;
	width: 100%;
	margin: 48px auto;
	padding: 0 24px;
	box-sizing: border-box;
}

.chat-body {
	display: grid;
	grid-template-columns: minmax(0, 1fr) 400px;
	flex: 1;
	min-height: 0;
}

.thread {
	display: flex;
	flex-direction: column;
	min-width: 0;
	min-height: 0;
}

.messages {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	padding: 28px 32px 12px;
}

.welcome {
	height: 100%;
	box-sizing: border-box;
}

.message {
	display: flex;
	gap: 12px;
	max-width: 860px;
	margin: 0 auto 22px;
}

.message--user {
	flex-direction: row-reverse;
}

.avatar {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 30px;
	height: 30px;
	flex-shrink: 0;
	border-radius: 8px;
	font-size: 11px;
	font-weight: 700;
	color: var(--rg-text-2);
	background: var(--rg-surface-3);
}

.samples {
	display: flex;
	flex-wrap: wrap;
	justify-content: center;
	gap: 8px;
	max-width: 640px;
}

.sample {
	padding: 7px 12px;
	border: 1px solid var(--rg-border-strong);
	border-radius: 999px;
	font: inherit;
	font-size: 13px;
	color: var(--rg-text-2);
	background: var(--rg-surface);
	cursor: pointer;
	transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
}

.sample:hover {
	color: var(--rg-primary);
	border-color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.message--assistant .avatar {
	color: var(--rg-on-primary);
	background: var(--rg-brand-gradient);
}

.bubble-wrap {
	display: flex;
	flex-direction: column;
	min-width: 0;
	max-width: calc(100% - 84px);
}

.message--user .bubble-wrap {
	align-items: flex-end;
}

.bubble {
	padding: 11px 15px;
	border-radius: 12px;
	font-size: 14px;
	line-height: 1.75;
	word-break: break-word;
}

.bubble--user {
	color: var(--rg-on-primary);
	background: var(--rg-primary);
	border-top-right-radius: 4px;
	white-space: pre-wrap;
}

.bubble--assistant {
	color: var(--rg-text);
	background: var(--rg-surface);
	border: 1px solid var(--rg-border);
	border-top-left-radius: 4px;
	cursor: pointer;
	transition: border-color 0.15s ease;
}

.bubble--active {
	border-color: var(--rg-primary-line);
}

.bubble--error {
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
	border: 1px solid var(--rg-danger-line);
	border-top-left-radius: 4px;
}

.answer :deep(p) {
	margin: 0 0 8px;
}

.answer :deep(p:last-child),
.answer :deep(ul:last-child) {
	margin-bottom: 0;
}

.answer :deep(ul) {
	margin: 0 0 8px;
	padding-left: 20px;
}

.answer :deep(li) {
	margin: 2px 0;
}

.answer :deep(code) {
	padding: 1px 5px;
	border-radius: 4px;
	font-family: var(--rg-mono);
	font-size: 12px;
	background: var(--rg-surface-3);
}

.answer :deep(.rg-cite) {
	margin: 0 2px;
	cursor: pointer;
	vertical-align: 1px;
}

.rg-cite,
.answer :deep(.rg-cite) {
	display: inline-flex;
	align-items: center;
	justify-content: center;
	min-width: 18px;
	height: 18px;
	padding: 0 4px;
	box-sizing: border-box;
	border-radius: 5px;
	font-size: 11px;
	font-weight: 700;
	line-height: 1;
	color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.answer :deep(.rg-cite:hover) {
	color: var(--rg-on-primary);
	background: var(--rg-primary);
}

.meta {
	display: flex;
	flex-wrap: wrap;
	gap: 14px;
	margin-top: 8px;
	padding-left: 2px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.typing {
	display: inline-flex;
	gap: 5px;
	align-items: center;
	height: 24px;
	cursor: default;
}

.typing i {
	width: 6px;
	height: 6px;
	border-radius: 50%;
	background: var(--rg-text-3);
	animation: typing 1.1s ease-in-out infinite;
}

.typing i:nth-child(2) {
	animation-delay: 0.15s;
}

.typing i:nth-child(3) {
	animation-delay: 0.3s;
}

@keyframes typing {
	0%,
	80%,
	100% {
		opacity: 0.25;
		transform: translateY(0);
	}
	40% {
		opacity: 1;
		transform: translateY(-3px);
	}
}

.composer {
	flex-shrink: 0;
	padding: 12px 32px 22px;
}

.composer-box {
	display: flex;
	align-items: flex-end;
	gap: 10px;
	max-width: 860px;
	margin: 0 auto;
	padding: 8px 8px 8px 6px;
	border: 1px solid var(--rg-border-strong);
	border-radius: 14px;
	background: var(--rg-surface);
	transition: border-color 0.15s ease, box-shadow 0.15s ease;
}

.composer-box:focus-within {
	border-color: var(--rg-primary);
	box-shadow: 0 0 0 3px var(--rg-primary-ring);
}

.composer-box :deep(.el-textarea__inner) {
	padding: 6px 10px;
	font-size: 14px;
	line-height: 1.6;
	background: transparent;
	box-shadow: none !important;
}

.composer-box :deep(.el-textarea__inner)::-webkit-scrollbar {
	width: 0;
}

.sources {
	display: flex;
	flex-direction: column;
	min-height: 0;
	border-left: 1px solid var(--rg-border);
	background: var(--rg-surface);
}

.sources-head {
	display: flex;
	align-items: baseline;
	justify-content: space-between;
	flex-shrink: 0;
	padding: 14px 18px;
	border-bottom: 1px solid var(--rg-border);
}

.sources-body {
	flex: 1;
	min-height: 0;
	overflow-y: auto;
	padding: 14px;
}

.source {
	margin-bottom: 10px;
	padding: 12px;
	border: 1px solid var(--rg-border);
	border-radius: 8px;
	background: var(--rg-surface-2);
	transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.source--flash {
	border-color: var(--rg-primary);
	box-shadow: 0 0 0 3px var(--rg-primary-ring);
}

.source-head {
	display: flex;
	align-items: center;
	gap: 8px;
}

.source-doc {
	min-width: 0;
	overflow: hidden;
	font-size: 13px;
	font-weight: 550;
	color: var(--rg-text);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.source-body {
	display: -webkit-box;
	margin: 8px 0 10px;
	overflow: hidden;
	font-size: 12px;
	line-height: 1.7;
	color: var(--rg-text-2);
	white-space: pre-wrap;
	word-break: break-word;
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 6;
}

.debug-label {
	margin: 18px 0 8px;
}

.debug {
	max-height: 360px;
}
</style>
