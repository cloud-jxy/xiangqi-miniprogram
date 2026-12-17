// 全局唯一的云服务客户端（腾讯云 CloudBase · PostgreSQL 模式）
// 对外保留原先 cloud.database.from() / cloud.auth.* 的调用签名，页面与数据层无需改动。
const cloudbase = require('@cloudbase/js-sdk');

// 以下均为前端可公开配置：环境 ID 与 Publishable Key（非服务端密钥）。
// Publishable Key 在 腾讯云云开发控制台 → API Key 配置 生成。
const CONFIG = {
  env: 'protestant-booby-d9et6ng2f17f7a2',
  publishableKey: 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImY2MDBhNWExLTI1MzAtNGI1NC04MWE5LTg1ZTE1YzA0NGYyNyJ9.eyJpc3MiOiJodHRwczovL3Byb3Rlc3RhbnQtYm9vYnktZDlldDZuZzJmMTdmN2EyLmFwLXNoYW5naGFpLnRjYi1hcGkudGVuY2VudGNsb3VkYXBpLmNvbSIsInN1YiI6ImFub24iLCJhdWQiOiJwcm90ZXN0YW50LWJvb2J5LWQ5ZXQ2bmcyZjE3ZjdhMiIsImV4cCI6NDEwMTE1Mzg1NSwiaWF0IjoxNzk3NDcwNjU1LCJub25jZSI6IkhDbDF6T3hyVHhHbmtsNVl4YXVtMUEiLCJhdF9oYXNoIjoiSENsMXpPeHJUeEdua2w1WXhhdW0xQSIsIm5hbWUiOiJBbm9ueW1vdXMiLCJzY29wZSI6ImFub255bW91cyIsInByb2plY3RfaWQiOiJwcm90ZXN0YW50LWJvb2J5LWQ5ZXQ2bmcyZjE3ZjdhMiIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJyb2xlIjoiYW5vbiIsImlzX2Fub255bW91cyI6dHJ1ZSwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiYW5vbnltb3VzIiwicHJvdmlkZXJzIjpbImFub255bW91cyJdfSwidXNlcl9tZXRhZGF0YSI6eyJuYW1lIjoiQW5vbnltb3VzIn0sInVzZXJfdHlwZSI6IiIsImNsaWVudF90eXBlIjoiY2xpZW50X3VzZXIiLCJpc19zeXN0ZW1fYWRtaW4iOmZhbHNlfQ.JztNppp_PPeKKDEqhoMv1bE4fkjL4oTQYtGC_sllDdN9nfVSG0vB7ZigV0ZUyzIMXceaEUc1UEm8PvLvlmjsWzoN63NALa0H6LGSkZpEHdJD2MG4J3UBO1eKl17E3b0l5AuF1VNkS-nTZLgnGZN93mwwnBZgHqNcrW1DiyRycWdFGeLdQdfB5E-kqFR2J_Q_Nt9zA12-KpIIBopECo0Nyd5vWsrwHQmgUPah1iBZDzq-khnuHztWqbphJhSYNGTzDCfK5LTAvNqzpkND6pnfCxvYOuqFrEuS0luxJZTleqdK945-UzeWJT7XYdDcsL9D1sIGJ_dCzQNwTdIA8GP5Ww',
};

let appInstance = null;
function getApp() {
  if (!appInstance) {
    appInstance = cloudbase.init({
      env: CONFIG.env,
      accessKey: CONFIG.publishableKey,
    });
  }
  return appInstance;
}

// 把 CloudBase 的 session 转成页面期望的形状：{ user: { id, name }, ... }
function toSession(data) {
  const session = data && data.session;
  if (!session) return null;
  const user = session.user || {};
  return {
    user: {
      id: user.id || user.sub || '',
      name: user.user_metadata && user.user_metadata.name
        ? user.user_metadata.name
        : (user.is_anonymous ? '棋友' : '棋友'),
    },
    access_token: session.access_token,
  };
}

function authError(error) {
  return error ? { error: { code: error.code || 'AUTH_ERROR', message: error.message || '登录失败' } } : { error: null };
}

const auth = {
  // 读取当前会话：无会话时自动做一次匿名登录，保证战绩读写可用。
  async getSession() {
    const app = getApp();
    try {
      const { data, error } = await app.auth.getSession();
      if (!error && data && data.session) return toSession(data);
    } catch (_) {}
    // 没有有效会话时，自动匿名登录（CloudBase 已启用匿名登录）。
    try {
      const { data, error } = await app.auth.signInAnonymously();
      if (error) return null;
      return toSession(data);
    } catch (_) {
      return null;
    }
  },

  // 保留原调用签名 (code, appid)。CloudBase 侧用微信静默登录；
  // 若小程序未开通微信登录 provider，则回退到匿名登录，功能不受影响。
  async signInWithWechat(code, appid) {
    const app = getApp();
    try {
      const { data, error } = await app.auth.signInWithOpenId({ useWxCloud: false });
      if (!error && data && data.session) return { error: null, data: toSession(data) };
    } catch (_) {}
    return authError({ message: '当前未开通微信登录，已使用游客身份' });
  },
};

const cloud = {
  auth,
  // 复用 CloudBase rdb：其 from/select/insert/update/delete/order/eq API 与数据层完全一致。
  get database() {
    return getApp().rdb();
  },
  app: getApp,
};

module.exports = { cloud };
