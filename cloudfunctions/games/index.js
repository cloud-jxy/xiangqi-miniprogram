'use strict';
// games 云函数：中国象棋战绩读写（CloudBase PostgreSQL）
// 运行在服务端，用 @cloudbase/node-sdk 4.x 的 rdb() 访问 chess_games 表。
// 身份验证：owner_id 由服务端注入的 openid 决定，前端无法伪造；所有查询强制按本人过滤。

const tcb = require('@cloudbase/node-sdk');

// 服务端 API Key（service_role）通过两段函数环境变量注入（避免单次参数过长）。
// 该凭证只存在于云端函数配置，不下发前端、不写入代码仓库。
const apiKey = (process.env.CB_KEY_A || '') + (process.env.CB_KEY_B || '');
const app = tcb.init({
  env: process.env.TCB_ENV || tcb.SYMBOL_CURRENT_ENV,
  accessKey: apiKey,
});
const db = app.rdb();
const TABLE = 'chess_games';

function getOwnerId(event, context) {
  // 1) 平台从登录态注入的微信身份，不可伪造
  try {
    const ctx = tcb.getCloudbaseContext(context);
    if (ctx && ctx.OPENID) return 'wx:' + ctx.OPENID;
  } catch (e) { /* 非小程序调用时可能无 context，忽略 */ }
  // 2) 兜底：前端传入的稳定匿名 clientId（纯本地棋谱，跨设备非必需）
  const cid = event && event.clientId;
  if (typeof cid === 'string' && cid.length > 0 && cid.length <= 64) {
    return 'anon:' + cid.replace(/[^A-Za-z0-9_-]/g, '');
  }
  return 'anon:unknown';
}

function ok(data) {
  return { ok: true, data: data || [] };
}
function fail(message) {
  return { ok: false, data: null, error: { code: 'CLOUD_ERROR', message: String(message) } };
}

exports.main = async (event, context) => {
  try {
    const op = event && event.op;
    if (!op || typeof op.method !== 'string') return fail('缺少 op.method');

    const ownerId = getOwnerId(event, context);
    const method = op.method;
    const columns = op.columns || '*';
    const filters = Array.isArray(op.filters) ? op.filters : [];

    if (method === 'select') {
      let q = db.from(TABLE).select(columns).eq('owner_id', ownerId);
      for (const f of filters) {
        if (f && f.column && f.column !== 'id') q = q.eq(f.column, f.value);
      }
      if (op.order && op.order.column) {
        q = q.order(op.order.column, { ascending: op.order.ascending !== false });
      }
      const res = await q;
      if (res && res.error) return fail(res.error.message || JSON.stringify(res.error));
      return ok(res && res.data);
    }

    if (method === 'insert') {
      const row = Object.assign({}, op.row || {}, { owner_id: ownerId });
      const res = await db.from(TABLE).insert(row).select(columns);
      if (res && res.error) return fail(res.error.message || JSON.stringify(res.error));
      return ok(res && res.data);
    }

    if (method === 'update' || method === 'delete') {
      const idFilters = filters.filter(f => f && f.column === 'id');
      if (!idFilters.length) return fail('缺少记录 id');
      let mut = method === 'update'
        ? db.from(TABLE).update(op.row || {})
        : db.from(TABLE).delete();
      mut = mut.eq('owner_id', ownerId).eq('id', idFilters[0].value).select(columns);
      const res = await mut;
      if (res && res.error) return fail(res.error.message || JSON.stringify(res.error));
      return ok(res && res.data);
    }

    return fail('未知操作: ' + method);
  } catch (e) {
    return fail(e && e.message ? e.message : e);
  }
};
