import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { api } from './api.js';

const STORAGE_KEY = 'elpis-rag:kbId';

/** 各功能页的菜单 key 与路由，对应 model/rag/model.js 中的菜单定义。 */
export const PAGES = {
	overview: { key: 'ragDashboard', path: '/view/dashboard/sider/rag-home' },
	knowledgeBases: { key: 'knowledgeBases', path: '/view/dashboard/sider/knowledge-bases' },
	documents: { key: 'documents', path: '/view/dashboard/sider/documents' },
	retrieval: { key: 'retrievalPlayground', path: '/view/dashboard/sider/retrieval-playground' },
	chat: { key: 'chatPlayground', path: '/view/dashboard/sider/chat-playground' },
	api: { key: 'apiIntegration', path: '/view/dashboard/sider/integration' },
	traces: { key: 'traces', path: '/view/dashboard/sider/traces' },
};

/** 页面间跳转：保留 proj_key，并带上目标菜单 key（sider_key）让侧边栏高亮正确。 */
export function useNavigate() {
	const router = useRouter();
	const route = useRoute();
	return (page, query = {}) => {
		const target = PAGES[page];
		if (!target) return;
		router.push({
			path: target.path,
			query: { key: 'main', sider_key: target.key, proj_key: route.query.proj_key, ...query },
		});
	};
}

function rememberedKbId() {
	try {
		return window.localStorage.getItem(STORAGE_KEY) || '';
	} catch {
		return '';
	}
}

function remember(id) {
	try {
		if (id) window.localStorage.setItem(STORAGE_KEY, id);
	} catch {
		// 隐私模式下 localStorage 不可用，仅失去「记住上次选择」。
	}
}

/**
 * 知识库列表与「当前知识库」。当前知识库依次取自：地址栏 kbId、上次选择、列表第一项，
 * 并回写到地址栏，刷新或分享链接后仍停留在同一个知识库。
 */
export function useKnowledgeBases() {
	const route = useRoute();
	const router = useRouter();

	const list = ref([]);
	const loading = ref(false);
	const loaded = ref(false);
	const kbId = ref('');

	const current = computed(() => list.value.find((kb) => kb.id === kbId.value) || null);

	function select(id) {
		kbId.value = id || '';
		remember(kbId.value);
		if (String(route.query.kbId || '') !== kbId.value) {
			const query = { ...route.query };
			if (kbId.value) query.kbId = kbId.value;
			else delete query.kbId;
			router.replace({ path: route.path, query });
		}
	}

	async function load() {
		loading.value = true;
		const res = await api.listKnowledgeBases();
		loading.value = false;
		loaded.value = true;
		list.value = res.ok && Array.isArray(res.data) ? res.data : [];

		const exists = (id) => Boolean(id) && list.value.some((kb) => kb.id === id);
		const fromRoute = String(route.query.kbId || '');
		const next = [fromRoute, kbId.value, rememberedKbId()].find(exists) || list.value[0]?.id || '';
		select(next);
		return list.value;
	}

	return { list, loading, loaded, kbId, current, select, load };
}
