// 导航在左侧边栏，按使用顺序分为四段：建库与入库 → 验证效果 → 接入与运维。
// Elpis 的侧边栏是「顶部一个入口 + 左侧二级菜单」：顶部只有 main 一个入口（样式里隐藏），
// 所有页面都挂在它的 siderConfig.menu 下，路由为 /view/dashboard/sider<path>。
const page = (key, name, path) => ({
  key,
  name,
  menuType: 'module',
  moduleType: 'custom',
  customConfig: { path },
});

const group = (key, name, subMenu) => ({ key, name, menuType: 'group', subMenu });

module.exports = {
  model: 'dashboard',
  name: 'elpis-rag',
  menu: [
    {
      key: 'main',
      name: 'Workspace',
      menuType: 'module',
      moduleType: 'sider',
      siderConfig: {
        menu: [
          page('ragDashboard', 'Overview', '/rag-home'),
          group('knowledgeGroup', 'Knowledge Base', [
            page('knowledgeBases', 'Knowledge Bases', '/knowledge-bases'),
            page('documents', 'Documents', '/documents'),
          ]),
          group('playgroundGroup', 'Playground', [
            page('retrievalPlayground', 'Retrieval', '/retrieval-playground'),
            page('chatPlayground', 'Chat', '/chat-playground'),
          ]),
          group('operationGroup', 'Integration & Ops', [
            page('apiIntegration', 'API Integration', '/integration'),
            page('traces', 'Traces', '/traces'),
          ]),
        ],
      },
    },
  ],
};
