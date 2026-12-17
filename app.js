const { cloud } = require('./utils/cloud');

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
    // CloudBase 客户端在 utils/cloud.js 中按需初始化
  },
});
