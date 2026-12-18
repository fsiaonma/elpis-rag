// 顶部导航按使用顺序分为四段：建库与入库 → 验证效果 → 接入业务 → 排查问题。
// 页面的 key 与路由保持不变，分组只影响导航的层级。
const page = (key, name, path) => ({
  key,
  name,
  menuType: 'module',
  moduleType: 'custom',
  customConfig: { path },
});

module.exports = {
  model: 'dashboard',
  name: 'elpis-rag',
  menu: [
    page('ragDashboard', '概览', '/rag-home'),
    {
      key: 'knowledgeGroup',
      name: '知识库',
      menuType: 'group',
      subMenu: [
        page('knowledgeBases', '知识库列表', '/knowledge-bases'),
        page('documents', '文档管理', '/documents'),
      ],
    },
    {
      key: 'playgroundGroup',
      name: '效果测试',
      menuType: 'group',
      subMenu: [
        page('retrievalPlayground', '检索测试', '/retrieval-playground'),
        page('chatPlayground', '对话测试', '/chat-playground'),
      ],
    },
    page('apiIntegration', 'API 集成', '/integration'),
    page('traces', '调用追踪', '/traces'),
  ],
};
