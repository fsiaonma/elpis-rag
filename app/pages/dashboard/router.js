// 全局主题：本文件是业务侧唯一一定会被 dashboard 入口加载的模块，样式从这里引入。
import './styles/theme.css';

export default ({ routes }) => {
	routes.push({
		path: '/view/dashboard/rag-home',
		component: () => import('./rag-home/rag-home.vue'),
	});
	routes.push({
		path: '/view/dashboard/knowledge-bases',
		component: () => import('./knowledge-bases/knowledge-bases.vue'),
	});
	routes.push({
		path: '/view/dashboard/documents',
		component: () => import('./documents/documents.vue'),
	});
	routes.push({
		path: '/view/dashboard/retrieval-playground',
		component: () => import('./retrieval-playground/retrieval-playground.vue'),
	});
	routes.push({
		path: '/view/dashboard/chat-playground',
		component: () => import('./chat-playground/chat-playground.vue'),
	});
	routes.push({
		// 路径不能带 /api：Elpis 的签名守卫会把任何包含 /api 的路径当作接口拦截。
		path: '/view/dashboard/integration',
		component: () => import('./api-integration/api-integration.vue'),
	});
	routes.push({
		path: '/view/dashboard/traces',
		component: () => import('./traces/traces.vue'),
	});
};
