// 全局唯一的云服务客户端：数据库 / 登录共用同一个实例
const { createMiniProgramWorkBuddyCloud } = require('@tencent-ai/workbuddy-cloud-sdk/miniprogram');
const { createDiagnosticWx } = require('./workbuddy-cloud-diagnostics');

// publicConfig 来自云服务开通结果，endpoint 与 publishableKey 均为前端可公开配置
const publicConfig = {
  endpoint: 'https://mp-api.app.workbuddy.host',
  publishableKey: 'wbpk_qjlyxxFgYXf4J70sZdy5Hb_log345u26XTbNKeoVnB6UHFIurggMOpJ',
};

const cloud = createMiniProgramWorkBuddyCloud({
  endpoint: publicConfig.endpoint,
  publishableKey: publicConfig.publishableKey,
  wx: createDiagnosticWx(wx),
});

module.exports = { cloud };
