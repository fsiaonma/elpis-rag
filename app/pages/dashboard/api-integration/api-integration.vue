<template>
	<div class="rg-page">
		<div class="rg-page-head">
			<div>
				<h1 class="rg-page-title">API 集成</h1>
				<p class="rg-page-desc">为知识库生成 API Key，业务系统即可通过 HTTP 接口进行检索与问答。</p>
			</div>
			<div class="rg-page-actions">
				<kb-select :model-value="kbId" :list="list" :loading="kbLoading" @update:model-value="select" />
			</div>
		</div>

		<no-kb v-if="loaded && !list.length" hint="API Key 与知识库绑定。先创建知识库，再回到这里生成 Key。" />

		<template v-else-if="kbId">
			<div v-if="isDemo" class="demo-tip">
				当前为静态演示模式：此处生成的 API Key（<code>sk_demo_</code> 开头）仅保存在本浏览器，无法对外提供真实 HTTP 接口调用。
			</div>
			<div class="top">
				<div class="rg-card">
					<div class="rg-card-head">
						<h2 class="rg-card-title">接入信息</h2>
					</div>
					<div class="rg-card-body info">
						<div class="info-row">
							<span class="rg-label">Base URL</span>
							<div class="info-value">
								<span class="rg-mono">{{ baseUrl }}</span>
								<el-button text size="small" :icon="CopyDocument" @click="copyText(baseUrl)" />
							</div>
						</div>
						<div class="info-row">
							<span class="rg-label">知识库 ID</span>
							<div class="info-value">
								<span class="rg-mono">{{ kbId }}</span>
								<el-button text size="small" :icon="CopyDocument" @click="copyText(kbId)" />
							</div>
						</div>
						<div class="info-row">
							<span class="rg-label">认证方式</span>
							<div class="info-value">
								<span class="rg-mono">X-API-Key: &lt;key&gt;</span>
								<span class="rg-muted">或</span>
								<span class="rg-mono">Authorization: Bearer &lt;key&gt;</span>
							</div>
						</div>
					</div>
				</div>

				<div class="rg-card">
					<div class="rg-card-head">
						<h2 class="rg-card-title">API Key</h2>
						<el-button type="primary" size="small" :icon="Plus" @click="openCreate">生成 Key</el-button>
					</div>
					<el-table v-if="keys.length" :data="keys">
						<el-table-column label="名称" prop="name" min-width="120" />
						<el-table-column label="Key" min-width="150">
							<template #default="{ row }">
								<span class="rg-mono">{{ row.keyPrefix }}••••••••</span>
							</template>
						</el-table-column>
						<el-table-column label="创建时间" width="150">
							<template #default="{ row }">{{ formatTime(row.createdAt) }}</template>
						</el-table-column>
						<el-table-column label="状态" width="100">
							<template #default="{ row }">
								<span :class="['rg-badge', row.revokedAt ? '' : 'rg-badge--success']">
									{{ row.revokedAt ? '已吊销' : '有效' }}
								</span>
							</template>
						</el-table-column>
						<el-table-column width="80" align="right">
							<template #default="{ row }">
								<el-button v-if="!row.revokedAt" link type="danger" @click="revoke(row)">吊销</el-button>
							</template>
						</el-table-column>
					</el-table>
					<div v-else class="rg-empty keys-empty">
						<div class="rg-empty-title">还没有 API Key</div>
						<div class="rg-empty-desc">Key 只能访问当前知识库，完整内容仅在生成时显示一次。</div>
					</div>
				</div>
			</div>

			<div class="rg-card">
				<div class="rg-card-head">
					<h2 class="rg-card-title">调用示例</h2>
					<el-radio-group v-model="language" size="small">
						<el-radio-button value="curl">cURL</el-radio-button>
						<el-radio-button value="node">Node.js</el-radio-button>
						<el-radio-button value="python">Python</el-radio-button>
					</el-radio-group>
				</div>
				<div class="rg-card-body examples">
					<div v-for="example in examples" :key="example.title" class="example">
						<div class="example-head">
							<div>
								<span class="method">POST</span>
								<span class="rg-mono">{{ example.path }}</span>
								<span class="rg-muted example-title">{{ example.title }}</span>
							</div>
							<el-button text size="small" :icon="CopyDocument" @click="copyText(example.code, '示例已复制')">
								复制
							</el-button>
						</div>
						<pre class="rg-code rg-code--nowrap">{{ example.code }}</pre>
					</div>
					<p class="rg-muted note">
						示例中的 <code>YOUR_API_KEY</code> 需要替换为生成的 Key。Key 只在生成时显示一次，这里不会回填。
					</p>
				</div>
			</div>

			<div class="rg-card reference">
				<div class="rg-card-head">
					<h2 class="rg-card-title">接口列表</h2>
					<span class="rg-card-sub">完整字段说明见 docs/api.md 与 docs/openapi.yaml</span>
				</div>
				<el-table :data="endpoints">
					<el-table-column label="方法" width="100">
						<template #default="{ row }">
							<span :class="['method', `method--${row.method.toLowerCase()}`]">{{ row.method }}</span>
						</template>
					</el-table-column>
					<el-table-column label="路径" min-width="360">
						<template #default="{ row }">
							<span class="rg-mono">{{ row.path }}</span>
						</template>
					</el-table-column>
					<el-table-column label="说明" prop="desc" min-width="240" />
					<el-table-column label="认证" width="110">
						<template #default="{ row }">{{ row.auth ? 'API Key' : '无需' }}</template>
					</el-table-column>
				</el-table>
			</div>
		</template>

		<el-dialog v-model="dialog.visible" :title="dialog.created ? 'API Key 已生成' : '生成 API Key'" width="520px">
			<template v-if="dialog.created">
				<p class="created-tip">请立即复制并妥善保存。关闭后无法再次查看完整的 Key。</p>
				<div class="created-key">
					<span class="rg-mono">{{ dialog.created }}</span>
					<el-button type="primary" size="small" :icon="CopyDocument" @click="copyText(dialog.created, 'API Key 已复制')">
						复制
					</el-button>
				</div>
			</template>
			<el-form v-else label-position="top" @submit.prevent="create">
				<el-form-item label="名称">
					<el-input v-model="dialog.name" maxlength="40" placeholder="例如：客服系统" />
				</el-form-item>
			</el-form>
			<template #footer>
				<el-button v-if="dialog.created" type="primary" @click="dialog.visible = false">我已保存</el-button>
				<template v-else>
					<el-button @click="dialog.visible = false">取消</el-button>
					<el-button type="primary" :loading="dialog.saving" @click="create">生成</el-button>
				</template>
			</template>
		</el-dialog>
	</div>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue';
import { ElMessage, ElMessageBox } from 'element-plus';
import { CopyDocument, Plus } from '@element-plus/icons-vue';
import KbSelect from '../components/kb-select.vue';
import NoKb from '../components/no-kb.vue';
import { api } from '../common/api.js';
import { copyText, formatTime } from '../common/format.js';
import { useKnowledgeBases } from '../common/use-knowledge-bases.js';

const { list, loading: kbLoading, loaded, kbId, select, load } = useKnowledgeBases();

const isDemo = Boolean(window.__ELPIS_DEMO__);
const baseUrl = `${window.location.origin}/api/v1`;
const keys = ref([]);
const language = ref('curl');
const dialog = reactive({ visible: false, name: '', saving: false, created: '' });

async function loadKeys() {
	keys.value = [];
	if (!kbId.value) return;
	const id = kbId.value;
	const res = await api.listApiKeys(id);
	if (id === kbId.value && res.ok) keys.value = Array.isArray(res.data) ? res.data : [];
}

function openCreate() {
	dialog.name = '';
	dialog.created = '';
	dialog.visible = true;
}

async function create() {
	dialog.saving = true;
	const res = await api.createApiKey(kbId.value, dialog.name.trim() || 'default');
	dialog.saving = false;
	if (!res.ok) return;
	dialog.created = res.data?.apiKey || '';
	await loadKeys();
}

async function revoke(row) {
	try {
		await ElMessageBox.confirm(`吊销后，使用「${row.name}」的调用方会立即失去访问权限。`, '吊销 API Key', {
			type: 'warning',
			confirmButtonText: '吊销',
			cancelButtonText: '取消',
			confirmButtonClass: 'el-button--danger',
		});
	} catch {
		return;
	}
	const res = await api.revokeApiKey(kbId.value, row.id);
	if (res.ok) {
		ElMessage.success('已吊销');
		await loadKeys();
	}
}

const examples = computed(() => {
	const retrievePath = `/knowledge-bases/${kbId.value}/retrieve`;
	const chatPath = `/knowledge-bases/${kbId.value}/chat`;
	const retrieveBody = { query: '年假有多少天？', topK: 5 };
	const chatBody = { question: '年假有多少天？', includeSources: true };

	const build = (path, body) => {
		const url = `${baseUrl}${path}`;
		if (language.value === 'node') {
			return [
				`const res = await fetch('${url}', {`,
				`  method: 'POST',`,
				`  headers: {`,
				`    'Content-Type': 'application/json',`,
				`    'X-API-Key': process.env.ELPIS_RAG_API_KEY, // YOUR_API_KEY`,
				`  },`,
				`  body: JSON.stringify(${JSON.stringify(body)}),`,
				`});`,
				`const { data } = await res.json();`,
				`console.log(data);`,
			].join('\n');
		}
		if (language.value === 'python') {
			return [
				`import requests`,
				``,
				`res = requests.post(`,
				`    "${url}",`,
				`    headers={"X-API-Key": "YOUR_API_KEY"},`,
				`    json=${JSON.stringify(body).replace(/true/g, 'True').replace(/false/g, 'False')},`,
				`    timeout=120,`,
				`)`,
				`print(res.json()["data"])`,
			].join('\n');
		}
		return [
			`curl -X POST '${url}' \\`,
			`  -H 'Content-Type: application/json' \\`,
			`  -H 'X-API-Key: YOUR_API_KEY' \\`,
			`  -d '${JSON.stringify(body)}'`,
		].join('\n');
	};

	return [
		{ title: '向量检索，返回命中片段', path: `/api/v1${retrievePath}`, code: build(retrievePath, retrieveBody) },
		{ title: '知识库问答，返回回答与引用', path: `/api/v1${chatPath}`, code: build(chatPath, chatBody) },
	];
});

const endpoints = [
	{ method: 'GET', path: '/api/v1/health', desc: '服务健康检查', auth: false },
	{ method: 'GET', path: '/api/v1/knowledge-bases', desc: 'Key 可访问的知识库', auth: true },
	{ method: 'GET', path: '/api/v1/knowledge-bases/{id}', desc: '知识库详情', auth: true },
	{ method: 'GET', path: '/api/v1/knowledge-bases/{id}/documents', desc: '文档列表', auth: true },
	{ method: 'POST', path: '/api/v1/knowledge-bases/{id}/retrieve', desc: '向量检索', auth: true },
	{ method: 'POST', path: '/api/v1/knowledge-bases/{id}/chat', desc: '知识库问答（支持多轮）', auth: true },
	{ method: 'GET', path: '/api/v1/documents/{id}', desc: '文档详情', auth: true },
	{ method: 'POST', path: '/api/v1/documents/{id}/reindex', desc: '重建文档索引', auth: true },
	{ method: 'DELETE', path: '/api/v1/documents/{id}', desc: '删除文档', auth: true },
];

watch(kbId, loadKeys);
onMounted(load);
</script>

<style scoped>
.demo-tip {
	margin-bottom: 16px;
	padding: 10px 14px;
	border-radius: var(--rg-radius-sm);
	border: 1px solid var(--rg-warning-line);
	background: var(--rg-warning-soft);
	color: var(--rg-warning);
	font-size: 13px;
	line-height: 1.6;
}

.top {
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr);
	gap: 16px;
	align-items: start;
	margin-bottom: 16px;
}

.info {
	display: grid;
	gap: 16px;
}

.info-row {
	display: grid;
	gap: 6px;
}

.info-value {
	display: flex;
	flex-wrap: wrap;
	align-items: center;
	gap: 8px;
	min-height: 24px;
	color: var(--rg-text);
	word-break: break-all;
}

.keys-empty {
	padding: 36px 24px;
}

.examples {
	display: grid;
	gap: 18px;
}

.example-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	margin-bottom: 8px;
	color: var(--rg-text);
}

.example-title {
	margin-left: 12px;
	font-size: 12px;
}

.method {
	display: inline-block;
	margin-right: 8px;
	padding: 2px 7px;
	border-radius: 4px;
	font-family: var(--rg-mono);
	font-size: 11px;
	font-weight: 700;
	color: var(--rg-success);
	background: var(--rg-success-soft);
}

.method--get {
	color: var(--rg-primary);
	background: var(--rg-primary-soft);
}

.method--delete {
	color: var(--rg-danger);
	background: var(--rg-danger-soft);
}

.note {
	margin: 0;
	font-size: 12px;
}

.note code {
	padding: 1px 5px;
	border-radius: 4px;
	font-family: var(--rg-mono);
	background: var(--rg-surface-3);
}

.reference {
	margin-top: 16px;
}

.created-tip {
	margin: 0 0 12px;
	line-height: 1.6;
	color: var(--rg-warning);
}

.created-key {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12px;
	padding: 12px 14px;
	border: 1px solid var(--rg-border-strong);
	border-radius: 8px;
	background: var(--rg-surface-2);
	color: var(--rg-text);
	word-break: break-all;
}
</style>
