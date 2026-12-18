<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">{{ t('kb.title') }}</h1>
				<p class="rg-page-desc">{{ t('kb.desc') }}</p>
			</div>
			<div class="rg-page-actions">
				<el-input
					v-model="keyword"
					:prefix-icon="Search"
					:placeholder="t('kb.searchPlaceholder')"
					clearable
					class="search"
				/>
				<el-button type="primary" :icon="Plus" @click="openCreate">{{ t('common.createKb') }}</el-button>
			</div>
		</div>

		<div v-if="filtered.length" class="grid">
			<div v-for="kb in filtered" :key="kb.id" class="rg-card kb">
				<div class="kb-head">
					<div class="kb-avatar">{{ (kb.name || '?').slice(0, 1) }}</div>
					<div class="kb-title">
						<div class="kb-name" :title="kb.name">{{ kb.name }}</div>
						<div class="kb-id rg-mono" :title="t('kb.copyIdTitle')" @click="copyText(kb.id, t('kb.idCopied'))">
							{{ kb.id }}
						</div>
					</div>
					<el-dropdown trigger="click" @command="(command) => onCommand(command, kb)">
						<el-button text :icon="MoreFilled" class="kb-more" />
						<template #dropdown>
							<el-dropdown-menu>
								<el-dropdown-item command="edit" :icon="Setting">{{ t('kb.action.settings') }}</el-dropdown-item>
								<el-dropdown-item command="api" :icon="Key">{{ t('kb.action.api') }}</el-dropdown-item>
								<el-dropdown-item command="delete" :icon="Delete" divided class="danger-item">
									{{ t('common.delete') }}
								</el-dropdown-item>
							</el-dropdown-menu>
						</template>
					</el-dropdown>
				</div>

				<p class="kb-desc">{{ kb.description || t('common.noDesc') }}</p>

				<div class="kb-tags">
					<span :class="badgeClass(knowledgeBaseStatus(kb.status))">{{ knowledgeBaseStatus(kb.status).text }}</span>
					<span v-for="tag in kb.tags || []" :key="tag" class="rg-tag">{{ tag }}</span>
				</div>

				<div class="kb-figures">
					<div>
						<div class="figure-value">{{ formatNumber(kb.documentCount) }}</div>
						<div class="figure-label">{{ t('kb.figure.docs') }}</div>
					</div>
					<div>
						<div class="figure-value">{{ formatNumber(kb.chunkCount) }}</div>
						<div class="figure-label">{{ t('kb.figure.chunks') }}</div>
					</div>
					<div>
						<div class="figure-value">{{ kb.config?.retrieval?.topK ?? '—' }}</div>
						<div class="figure-label">{{ t('kb.figure.topK') }}</div>
					</div>
					<div>
						<div class="figure-value">{{ kb.config?.chunking?.size ?? '—' }}</div>
						<div class="figure-label">{{ t('kb.figure.chunkSize') }}</div>
					</div>
				</div>

				<div class="kb-foot">
					<span class="rg-muted">{{ t('kb.updatedAt', { time: formatRelative(kb.updatedAt) }) }}</span>
					<div class="kb-actions">
						<el-button size="small" @click="navigate('documents', { kbId: kb.id })">{{ t('kb.action.docs') }}</el-button>
						<el-button size="small" @click="navigate('retrieval', { kbId: kb.id })">
							{{ t('kb.action.retrieve') }}
						</el-button>
						<el-button size="small" type="primary" plain @click="navigate('chat', { kbId: kb.id })">
							{{ t('kb.action.chat') }}
						</el-button>
					</div>
				</div>
			</div>
		</div>

		<div v-else-if="loaded" class="rg-card">
			<div class="rg-empty">
				<div class="rg-empty-icon">
					<el-icon><Collection /></el-icon>
				</div>
				<template v-if="list.length">
					<div class="rg-empty-title">{{ t('kb.empty.noMatchTitle') }}</div>
					<div class="rg-empty-desc">{{ t('kb.empty.noMatchDesc') }}</div>
				</template>
				<template v-else>
					<div class="rg-empty-title">{{ t('kb.empty.title') }}</div>
					<div class="rg-empty-desc">{{ t('kb.empty.desc') }}</div>
					<el-button type="primary" :icon="Plus" @click="openCreate">{{ t('common.createKb') }}</el-button>
				</template>
			</div>
		</div>

		<el-dialog
			v-model="dialog.visible"
			:title="dialog.id ? t('kb.dialog.editTitle') : t('kb.dialog.createTitle')"
			width="640px"
			:close-on-click-modal="false"
			destroy-on-close
		>
			<el-form ref="formRef" :model="form" :rules="rules" label-position="top">
				<el-form-item :label="t('kb.form.name')" prop="name">
					<el-input v-model="form.name" maxlength="60" :placeholder="t('kb.form.namePlaceholder')" />
				</el-form-item>
				<el-form-item :label="t('kb.form.desc')">
					<el-input
						v-model="form.description"
						type="textarea"
						:rows="2"
						maxlength="300"
						:placeholder="t('kb.form.descPlaceholder')"
					/>
				</el-form-item>
				<el-form-item :label="t('kb.form.tags')">
					<el-select
						v-model="form.tags"
						multiple
						filterable
						allow-create
						default-first-option
						:reserve-keyword="false"
						:placeholder="t('kb.form.tagsPlaceholder')"
						style="width: 100%"
					/>
				</el-form-item>

				<div class="section-title">{{ t('kb.form.chunking') }}</div>
				<div class="row">
					<el-form-item :label="t('kb.form.strategy')">
						<el-select v-model="form.strategy" style="width: 100%">
							<el-option :label="t('kb.form.strategyFixed')" value="fixed" />
							<el-option :label="t('kb.form.strategyStructure')" value="structure" />
						</el-select>
					</el-form-item>
					<el-form-item :label="t('kb.form.chunkSize')">
						<el-input-number v-model="form.size" :min="100" :max="4000" :step="100" controls-position="right" />
					</el-form-item>
					<el-form-item :label="t('kb.form.overlap')">
						<el-input-number v-model="form.overlap" :min="0" :max="1000" :step="50" controls-position="right" />
					</el-form-item>
				</div>
				<p v-if="dialog.id" class="hint">{{ t('kb.form.chunkHint') }}</p>

				<div class="section-title">{{ t('kb.form.retrieval') }}</div>
				<div class="row row--two">
					<el-form-item :label="t('kb.form.topK')">
						<el-input-number v-model="form.topK" :min="1" :max="20" controls-position="right" />
					</el-form-item>
					<el-form-item :label="t('kb.form.threshold')">
						<el-input-number
							v-model="form.scoreThreshold"
							:min="0"
							:max="1"
							:step="0.05"
							:precision="2"
							:placeholder="dialog.id ? '' : t('common.default')"
							controls-position="right"
						/>
					</el-form-item>
				</div>

				<template v-if="dialog.id">
					<div class="section-title">{{ t('kb.form.prompts') }}</div>
					<el-form-item :label="t('kb.form.systemPrompt')">
						<el-input v-model="form.systemPrompt" type="textarea" :rows="5" />
					</el-form-item>
					<el-form-item :label="t('kb.form.contextTemplate')">
						<el-input v-model="form.contextTemplate" type="textarea" :rows="3" />
						<p class="hint">
							{{ t('kb.form.contextHintBefore') }}<code v-pre>{{context}}</code>{{ t('kb.form.contextHintAfter') }}
						</p>
					</el-form-item>
				</template>
			</el-form>
			<template #footer>
				<el-button @click="dialog.visible = false">{{ t('common.cancel') }}</el-button>
				<el-button type="primary" :loading="dialog.saving" @click="submit">
					{{ dialog.id ? t('common.save') : t('common.create') }}
				</el-button>
			</template>
		</el-dialog>
	</div>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { Collection, Delete, Key, MoreFilled, Plus, Search, Setting } from '@element-plus/icons-vue';
import { api } from '../common/api.js';
import { badgeClass, copyText, formatNumber, formatRelative, knowledgeBaseStatus } from '../common/format.js';
import { t } from '../common/i18n.js';
import { useNavigate } from '../common/use-knowledge-bases.js';

const route = useRoute();
const router = useRouter();
const navigate = useNavigate();

const list = ref([]);
const loaded = ref(false);
const keyword = ref('');

const filtered = computed(() => {
	const text = keyword.value.trim().toLowerCase();
	if (!text) return list.value;
	return list.value.filter((kb) =>
		[kb.name, kb.description, ...(kb.tags || [])].some((field) => String(field || '').toLowerCase().includes(text)),
	);
});

const formRef = ref(null);
const dialog = reactive({ visible: false, id: '', saving: false });
const form = reactive(emptyForm());
const rules = computed(() => ({
	name: [{ required: true, message: t('kb.form.nameRequired'), trigger: 'blur' }],
}));

function emptyForm() {
	return {
		name: '',
		description: '',
		tags: [],
		strategy: 'fixed',
		size: 800,
		overlap: 100,
		topK: 5,
		scoreThreshold: undefined,
		systemPrompt: '',
		contextTemplate: '',
	};
}

async function load() {
	const res = await api.listKnowledgeBases();
	loaded.value = true;
	list.value = res.ok && Array.isArray(res.data) ? res.data : [];
}

function openCreate() {
	Object.assign(form, emptyForm());
	dialog.id = '';
	dialog.visible = true;
}

function openEdit(kb) {
	Object.assign(form, emptyForm(), {
		name: kb.name,
		description: kb.description || '',
		tags: [...(kb.tags || [])],
		// 后端的 recursive 与 fixed 目前是同一种实现（定长滑动窗口），界面上合并显示。
		strategy: kb.config?.chunking?.strategy === 'structure' ? 'structure' : 'fixed',
		size: kb.config?.chunking?.size ?? 800,
		overlap: kb.config?.chunking?.overlap ?? 100,
		topK: kb.config?.retrieval?.topK ?? 5,
		scoreThreshold: kb.config?.retrieval?.scoreThreshold,
		systemPrompt: kb.config?.prompts?.system ?? '',
		contextTemplate: kb.config?.prompts?.contextTemplate ?? '',
	});
	dialog.id = kb.id;
	dialog.visible = true;
}

async function submit() {
	const valid = await formRef.value?.validate().catch(() => false);
	if (!valid) return;
	if (form.overlap >= form.size) {
		ElMessage.warning(t('kb.form.overlapError'));
		return;
	}

	const payload = {
		name: form.name.trim(),
		description: form.description.trim(),
		tags: form.tags,
		config: {
			chunking: { strategy: form.strategy, size: form.size, overlap: form.overlap },
		},
	};
	// 新建时阈值可以留空，由服务端按当前运行模式给出默认值（真实模型与 Mock 的分数范围不同）。
	payload.config.retrieval = { topK: form.topK };
	if (typeof form.scoreThreshold === 'number') {
		payload.config.retrieval.scoreThreshold = form.scoreThreshold;
	}
	if (dialog.id) {
		payload.config.prompts = { system: form.systemPrompt, contextTemplate: form.contextTemplate };
	}

	dialog.saving = true;
	const res = dialog.id
		? await api.updateKnowledgeBase(dialog.id, payload)
		: await api.createKnowledgeBase(payload);
	dialog.saving = false;
	if (!res.ok) return;

	const created = !dialog.id;
	dialog.visible = false;
	ElMessage.success(created ? t('kb.toast.created') : t('kb.toast.saved'));
	await load();
	if (created && res.data?.id) {
		navigate('documents', { kbId: res.data.id });
	}
}

async function remove(kb) {
	try {
		await ElMessageBox.confirm(t('kb.delete.confirm', { name: kb.name }), t('kb.delete.title'), {
			type: 'warning',
			confirmButtonText: t('common.delete'),
			cancelButtonText: t('common.cancel'),
			confirmButtonClass: 'el-button--danger',
		});
	} catch {
		return;
	}
	const res = await api.deleteKnowledgeBase(kb.id);
	if (res.ok) {
		ElMessage.success(t('kb.toast.deleted'));
		await load();
	}
}

function onCommand(command, kb) {
	if (command === 'edit') openEdit(kb);
	if (command === 'api') navigate('api', { kbId: kb.id });
	if (command === 'delete') remove(kb);
}

onMounted(async () => {
	await load();
	if (route.query.create) {
		const query = { ...route.query };
		delete query.create;
		router.replace({ path: route.path, query });
		openCreate();
	}
});
</script>

<style scoped>
.search {
	width: 260px;
}

.grid {
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(360px, 1fr));
	gap: 16px;
}

.kb {
	display: flex;
	flex-direction: column;
	padding: 18px 18px 14px;
	transition: border-color 0.15s ease, transform 0.15s ease;
}

.kb:hover {
	border-color: var(--rg-border-strong);
}

.kb-head {
	display: flex;
	align-items: center;
	gap: 12px;
}

.kb-avatar {
	display: flex;
	align-items: center;
	justify-content: center;
	width: 40px;
	height: 40px;
	flex-shrink: 0;
	border-radius: 10px;
	font-size: 17px;
	font-weight: 600;
	color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.kb-title {
	flex: 1;
	min-width: 0;
}

.kb-name {
	overflow: hidden;
	font-size: 15px;
	font-weight: 600;
	color: var(--rg-text);
	text-overflow: ellipsis;
	white-space: nowrap;
}

.kb-id {
	display: inline-block;
	margin-top: 2px;
	color: var(--rg-text-3);
	cursor: pointer;
}

.kb-id:hover {
	color: var(--rg-text-2);
}

.kb-more {
	width: 28px;
	height: 28px;
	padding: 0;
	color: var(--rg-text-3);
}

.kb-desc {
	display: -webkit-box;
	height: 40px;
	margin: 14px 0 12px;
	overflow: hidden;
	font-size: 13px;
	line-height: 20px;
	color: var(--rg-text-2);
	-webkit-box-orient: vertical;
	-webkit-line-clamp: 2;
}

.kb-tags {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 6px;
	min-height: 22px;
}

.kb-figures {
	display: grid;
	grid-template-columns: repeat(4, 1fr);
	gap: 8px;
	margin: 16px 0 14px;
	padding: 12px 14px;
	border-radius: 8px;
	background: var(--rg-surface-2);
}

.figure-value {
	font-size: 17px;
	font-weight: 600;
	color: var(--rg-text);
	font-variant-numeric: tabular-nums;
}

.figure-label {
	margin-top: 2px;
	font-size: 12px;
	color: var(--rg-text-3);
}

.kb-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-top: auto;
	font-size: 12px;
}

.kb-actions {
	display: flex;
}

.kb-actions .el-button + .el-button {
	margin-left: 6px;
}

.section-title {
	margin: 6px 0 12px;
	padding-top: 16px;
	border-top: 1px solid var(--rg-border);
	font-size: 13px;
	font-weight: 600;
	color: var(--rg-text);
}

.row {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 14px;
}

.row--two {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}

.row :deep(.el-input-number) {
	width: 100%;
}

.hint {
	margin: -6px 0 10px;
	font-size: 12px;
	line-height: 1.6;
	color: var(--rg-text-3);
}

.hint code {
	padding: 1px 5px;
	border-radius: 4px;
	font-family: var(--rg-mono);
	background: var(--rg-surface-3);
}
</style>

<style>
.danger-item.el-dropdown-menu__item {
	color: var(--rg-danger);
}
</style>
