// 对局记录数据访问层：封装腾讯云 CloudBase PostgreSQL 的 chess_games 表
const { cloud } = require('./cloud');
const { createTableAccess } = require('./workbuddy-data-access');

const COLUMNS = [
  'id', 'owner_id', 'owner_name', 'result', 'difficulty',
  'player_side', 'moves', 'move_count', 'duration_seconds', 'created_at',
];

const games = createTableAccess(cloud, {
  table: 'chess_games',
  columns: COLUMNS,
  orderBy: { column: 'created_at', ascending: false },
  toRow(payload) {
    // owner_id 由服务端 DEFAULT auth.uid() 填充，前端不传
    const row = {};
    if (payload.result !== undefined) row.result = payload.result;
    if (payload.difficulty !== undefined) row.difficulty = payload.difficulty;
    if (payload.player_side !== undefined) row.player_side = payload.player_side;
    if (payload.moves !== undefined) row.moves = payload.moves;
    if (payload.move_count !== undefined) row.move_count = payload.move_count;
    if (payload.duration_seconds !== undefined) row.duration_seconds = payload.duration_seconds;
    if (payload.owner_name !== undefined) row.owner_name = payload.owner_name;
    return row;
  },
  fromRow(row) {
    return {
      id: row.id,
      result: row.result,
      difficulty: row.difficulty,
      playerSide: row.player_side,
      moves: row.moves,
      moveCount: row.move_count,
      durationSeconds: row.duration_seconds,
      createdAt: row.created_at,
    };
  },
});

function summarize(rows) {
  const stats = { total: 0, wins: 0, losses: 0, draws: 0, currentStreak: 0, bestStreak: 0 };
  const list = rows || [];
  stats.total = list.length;
  let streak = 0;
  // 列表按时间倒序，正向遍历是从最近到最早，统计连胜按最早到最近更直观
  for (let i = list.length - 1; i >= 0; i--) {
    const r = list[i].result;
    if (r === 'win') { stats.wins++; streak++; }
    else if (r === 'lose') { stats.losses++; streak = 0; }
    else { stats.draws++; streak = 0; }
    if (streak > stats.bestStreak) stats.bestStreak = streak;
  }
  // 当前连胜（从最近一场往前）
  for (let i = 0; i < list.length; i++) {
    if (list[i].result === 'win') stats.currentStreak++;
    else break;
  }
  return stats;
}

module.exports = {
  cloud,
  games,
  summarize,
};
