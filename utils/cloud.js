// 全局唯一的云服务客户端（云函数中转架构）
// 小程序通过 wx.cloud.callFunction 调用 games 云函数读写 CloudBase PostgreSQL。
// 该调用走微信内部通道，无需配置 request 合法域名（适配第三方托管域名的场景）。
// 对外保留 cloud.database.from() / cloud.auth.* 调用签名，页面与数据层无需改动。

const ENV = 'protestant-booby-d9et6ng2f17f7a2';
const FUNCTION_NAME = 'games';

let inited = false;
function ensureInit() {
  if (inited) return;
  if (typeof wx !== 'undefined' && wx.cloud) {
    wx.cloud.init({ env: ENV, traceUser: true });
    inited = true;
  }
}

// 云函数调用封装：把查询描述发给 games 云函数，统一返回 { data, error }
function callCloud(op) {
  ensureInit();
  return new Promise((resolve) => {
    if (typeof wx === 'undefined' || !wx.cloud) {
      resolve({ data: null, error: { code: 'NO_WX_CLOUD', message: '请在微信客户端中运行' } });
      return;
    }
    wx.cloud.callFunction({
      name: FUNCTION_NAME,
      data: { op },
      success(res) {
        const result = res && res.result;
        if (result && result.ok) {
          resolve({ data: result.data || [], error: null });
        } else {
          resolve({
            data: null,
            error: (result && result.error) || { code: 'CLOUD_ERROR', message: '云函数返回失败' },
          });
        }
      },
      fail(err) {
        resolve({
          data: null,
          error: { code: 'CLOUD_CALL_FAILED', message: (err && err.errMsg) || '云函数调用失败' },
        });
      },
    });
  });
}

// 链式查询构建器：兼容 workbuddy-data-access 的 from().select().order().eq().insert() 用法
// 支持 thenable，可被 await 直接消费。
function createQuery(table) {
  const state = {
    table,
    method: 'select',
    columns: '*',
    filters: [],
    order: null,
    row: null,
  };

  const builder = {
    select(cols) { state.columns = cols || '*'; return builder; },
    order(column, opt) {
      state.order = { column, ascending: !(opt && opt.ascending === false) };
      return builder;
    },
    eq(column, value) { state.filters.push({ column, value }); return builder; },
    insert(row) { state.method = 'insert'; state.row = row; return builder; },
    update(row) { state.method = 'update'; state.row = row; return builder; },
    delete() { state.method = 'delete'; return builder; },
    then(resolve, reject) {
      return callCloud(state).then(resolve, reject);
    },
  };
  return builder;
}

const SESSION = {
  user: { id: 'wx-user', name: '棋友' },
  access_token: null,
  provider: 'wx-cloud',
};

const auth = {
  // 云函数架构下身份由 wx.cloud 自动携带，会话恒为就绪状态。
  async getSession() {
    ensureInit();
    return SESSION;
  },

  // 保留原调用签名；wx.login 拿到的 code 在此架构下无需后端兑换。
  async signInWithWechat(code, appid) {
    ensureInit();
    return { error: null, data: SESSION };
  },
};

const cloud = {
  auth,
  database: {
    from(table) { return createQuery(table); },
  },
  init: ensureInit,
};

module.exports = { cloud };
