const { cloud } = require('./utils/cloud');

try {
  require('@tencent-ai/workbuddy-analytics').init({ applicationId: '__WORKBUDDY_APPLICATION_ID__' });
} catch (_) {}

App({
  globalData: {
    appName: '中国象棋',
    session: null,
  },

  // 缓存会话 Promise，登录/退出后重置
  ensureSession() {
    if (!this.sessionPromise) {
      this.sessionPromise = cloud.auth.getSession();
    }
    return this.sessionPromise;
  },

  resetSession() {
    this.sessionPromise = null;
    this.globalData.session = null;
  },

  onLaunch() {
    // 统计 SDK 在 App 之前已初始化，这里不做额外处理
  },
});
