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
      name: '工作台',
      menuType: 'module',
      moduleType: 'sider',
      siderConfig: {
        menu: [
          page('ragDashboard', '概览', '/rag-home'),
          group('knowledgeGroup', '知识库', [
            page('knowledgeBases', '知识库列表', '/knowledge-bases'),
            page('documents', '文档管理', '/documents'),
          ]),
          group('playgroundGroup', '效果测试', [
            page('retrievalPlayground', '检索测试', '/retrieval-playground'),
            page('chatPlayground', '对话测试', '/chat-playground'),
          ]),
          group('operationGroup', '接入与运维', [
            page('apiIntegration', 'API 集成', '/integration'),
            page('traces', '调用追踪', '/traces'),
          ]),
        ],
      },
    },
  ],
};
