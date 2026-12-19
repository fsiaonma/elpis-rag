// 全局主题：本文件是业务侧唯一一定会被 dashboard 入口加载的模块，样式从这里引入。
import './styles/theme.css';
import './common/i18n.js';
import './common/brand-home.js';

const FAVICON =
	"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23f0a92e'/%3E%3Cg fill='none' stroke='%231a1200' stroke-width='2.5' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M7.5 9h17'/%3E%3Cpath d='M7.5 15h3.8'/%3E%3Cpath d='M7.5 21h5'/%3E%3Ccircle cx='19.2' cy='17.5' r='4.2'/%3E%3Cpath d='M22.2 20.5 25 23.3'/%3E%3C/g%3E%3C/svg%3E";

if (typeof document !== 'undefined') {
	const icon = document.querySelector('link[rel~="icon"]');
	if (icon) {
		icon.href = FAVICON;
		icon.type = 'image/svg+xml';
	}
}

// 页面挂在侧边栏视图下：/view/dashboard/sider/<path>?key=main&sider_key=<菜单 key>。
// path 不能带 api：Elpis 的签名守卫会把任何包含 /api 的路径当作接口拦截。
const PAGES = [
	{ path: 'rag-home', key: 'ragDashboard', component: () => import('./rag-home/rag-home.vue') },
	{ path: 'knowledge-bases', key: 'knowledgeBases', component: () => import('./knowledge-bases/knowledge-bases.vue') },
	{ path: 'documents', key: 'documents', component: () => import('./documents/documents.vue') },
	{
		path: 'retrieval-playground',
		key: 'retrievalPlayground',
		component: () => import('./retrieval-playground/retrieval-playground.vue'),
	},
	{ path: 'chat-playground', key: 'chatPlayground', component: () => import('./chat-playground/chat-playground.vue') },
	{ path: 'integration', key: 'apiIntegration', component: () => import('./api-integration/api-integration.vue') },
	{ path: 'traces', key: 'traces', component: () => import('./traces/traces.vue') },
];

export default ({ routes, siderRoutes }) => {
	for (const { path, key, component } of PAGES) {
		siderRoutes.push({ path, component });
		// 导航移到侧边栏之前的地址（/view/dashboard/<path>）跳到新地址，旧链接不失效。
		routes.push({
			path: `/view/dashboard/${path}`,
			redirect: (to) => ({
				path: `/view/dashboard/sider/${path}`,
				query: { ...to.query, key: 'main', sider_key: key },
			}),
		});
	}
};
