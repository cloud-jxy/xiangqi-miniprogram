const xiangqi = require('../../utils/xiangqi');
const { cloud, games, summarize } = require('../../utils/game-store');

const DIFFICULTY_LABEL = { easy: '入门', normal: '进阶', hard: '高手' };

// 把一维棋盘转换成 WXML 可渲染的二维点阵（10 行 x 9 列）
function buildGrid(board, selected, targets, lastMove) {
  const grid = [];
  for (let y = 0; y < xiangqi.HEIGHT; y++) {
    const row = [];
    for (let x = 0; x < xiangqi.WIDTH; x++) {
      const p = board[xiangqi.idx(x, y)];
      const isTarget = targets.some(t => t.x === x && t.y === y);
      const isLast = lastMove && (
        (lastMove.from[0] === x && lastMove.from[1] === y) ||
        (lastMove.to[0] === x && lastMove.to[1] === y)
      );
      row.push({
        x: x,
        y: y,
        piece: p,
        text: p ? xiangqi.PIECE_TEXT[p.side][p.type] : '',
        isRed: p ? p.side === 'r' : false,
        selected: !!(selected && selected.x === x && selected.y === y),
        isTarget: isTarget,
        isCapture: isTarget && !!p,
        isLast: !!isLast,
      });
    }
    grid.push(row);
  }
  return grid;
}

Page({
  data: {
    grid: [],
    selected: null,
    targets: [],
    lastMove: null,
    turn: 'r',
    status: 'ongoing',
    difficulty: 'normal',
    difficultyLabel: '进阶',
    thinking: false,
    moveCount: 0,
    History: [],          // 棋谱文本
    historyText: '',
    startedAt: 0,
    result: '',           // '' | 'win' | 'lose' | 'draw'
    resultText: '',
    gameOver: false,
    checkSide: '',
    authState: 'checking', // checking | signed-out | signed-in
    userNick: '',
    stats: { total: 0, wins: 0, losses: 0, draws: 0, currentStreak: 0 },
    saving: false,
    saveNote: '',
  },

  async onLoad() {
    this.resetGame('normal');
    await this.restore();
  },

  async onShow() {
    // tabBar 之外的页面也保持会话新鲜
    if (this.data.authState === 'checking') await this.restore();
  },

  // ---------- 会话与登录 ----------
  async restore() {
    this.setData({ authState: 'checking' });
    try {
      const session = await getApp().ensureSession();
      if (!session) {
        getApp().resetSession();
        this.setData({ authState: 'signed-out', stats: { total: 0, wins: 0, losses: 0, draws: 0, currentStreak: 0 } });
        return;
      }
      getApp().globalData.session = session;
      this.setData({
        authState: 'signed-in',
        userNick: (session.user && session.user.name) || '棋友',
      });
      await this.loadStats();
    } catch (err) {
      getApp().resetSession();
      this.setData({ authState: 'signed-out' });
    }
  },

  async onWechatLogin() {
    wx.showLoading({ title: '登录中' });
    await new Promise((resolve) => {
      wx.login({
        success: async (res) => {
          try {
            const appid = wx.getAccountInfoSync().miniProgram.appId;
            const result = await cloud.auth.signInWithWechat(res.code, appid);
            if (result.error) {
              wx.showToast({ icon: 'none', title: result.error.message || '登录失败' });
            } else {
              getApp().resetSession();
              await this.restore();
            }
          } catch (e) {
            wx.showToast({ icon: 'none', title: '微信登录失败，请重试' });
          }
          resolve();
        },
        fail: () => {
          wx.showToast({ icon: 'none', title: '微信登录失败' });
          resolve();
        },
      });
    });
    wx.hideLoading();
  },

  async loadStats() {
    const { data, error } = await games.list();
    if (error) return;
    this.setData({ stats: summarize(data) });
  },

  // ---------- 对局控制 ----------
  resetGame(difficulty) {
    const diff = difficulty || this.data.difficulty;
    const board = xiangqi.createInitialBoard();
    this._board = board;
    this._history = [];        // { move, fenNote, side }
    this._startedAt = Date.now();
    this.setData({
      grid: buildGrid(board, null, [], null),
      selected: null,
      targets: [],
      lastMove: null,
      turn: 'r',
      status: 'ongoing',
      difficulty: diff,
      difficultyLabel: DIFFICULTY_LABEL[diff],
      thinking: false,
      moveCount: 0,
      History: [],
      historyText: '',
      result: '',
      resultText: '',
      gameOver: false,
      checkSide: '',
      saveNote: '',
    });
  },

  onNewGame() {
    if (!this.data.gameOver && this.data.moveCount > 0) {
      wx.showModal({
        title: '重新开局',
        content: '当前对局尚未结束，确定要重新开始吗？',
        success: (res) => { if (res.confirm) this.resetGame(this.data.difficulty); },
      });
      return;
    }
    this.resetGame(this.data.difficulty);
  },

  onDifficultyChange(e) {
    const d = e.currentTarget.dataset.diff;
    if (d === this.data.difficulty) return;
    wx.showModal({
      title: '切换难度',
      content: '切换难度将开始一局新对局，确定吗？',
      success: (res) => { if (res.confirm) this.resetGame(d); },
    });
  },

  onUndo() {
    if (this.data.thinking) return;
    if (this.data.gameOver) {
      wx.showToast({ icon: 'none', title: '对局已结束，请重新开局' });
      return;
    }
    if (this._history.length < 2) {
      wx.showToast({ icon: 'none', title: '还没有可以悔的棋' });
      return;
    }
    // 悔棋：撤销 AI 与玩家的各一步（一个回合）
    this._history.pop();
    this._history.pop();
    let board = xiangqi.createInitialBoard();
    for (const item of this._history) board = xiangqi.applyMove(board, item.move);
    this._board = board;
    const last = this._history.length ? this._history[this._history.length - 1].move : null;
    this.setData({
      grid: buildGrid(board, null, [], last),
      selected: null,
      targets: [],
      lastMove: last,
      turn: 'r',
      status: 'ongoing',
      checkSide: '',
      moveCount: this._history.length,
      historyText: this._history.map(h => h.note).join('  '),
    });
    wx.showToast({ icon: 'none', title: '已悔一步' });
  },

  // ---------- 走子交互 ----------
  onCellTap(e) {
    if (this.data.gameOver || this.data.thinking) return;
    if (this.data.turn !== 'r') return;

    const x = Number(e.currentTarget.dataset.x);
    const y = Number(e.currentTarget.dataset.y);
    const p = this._board[xiangqi.idx(x, y)];

    // 已有选中：点击目标点则走子
    if (this.data.selected) {
      const target = this.data.targets.find(t => t.x === x && t.y === y);
      if (target) {
        this.playerMove(this.data.selected.x, this.data.selected.y, x, y);
        return;
      }
      // 点击己方另一棋子则改选
      if (p && p.side === 'r') {
        this.selectPiece(x, y);
        return;
      }
      // 点击其他位置取消选择
      this.setData({ selected: null, targets: [] });
      this.refreshGrid();
      return;
    }

    // 未选中：只能选红方棋子
    if (p && p.side === 'r') {
      this.selectPiece(x, y);
    }
  },

  selectPiece(x, y) {
    const targets = xiangqi.getLegalTargets(this._board, x, y);
    this.setData({ selected: { x, y }, targets: targets });
    this.refreshGrid();
  },

  refreshGrid() {
    this.setData({
      grid: buildGrid(this._board, this.data.selected, this.data.targets, this.data.lastMove),
    });
  },

  playerMove(fx, fy, tx, ty) {
    const piece = this._board[xiangqi.idx(fx, fy)];
    const captured = this._board[xiangqi.idx(tx, ty)];
    const move = { from: [fx, fy], to: [tx, ty], capturedType: captured ? captured.type : null };
    this.applyMoveAndAdvance(move, piece, captured);
  },

  applyMoveAndAdvance(move, piece, captured) {
    const side = piece.side;
    this._board = xiangqi.applyMove(this._board, move);
    const note = xiangqi.PIECE_TEXT[side][piece.type] +
      (move.from[0] === move.to[0] ? move.from[1] + '→' + move.to[1]
        : '(' + move.from[0] + ',' + move.from[1] + ')→(' + move.to[0] + ',' + move.to[1] + ')') +
      (captured ? '×' + xiangqi.PIECE_TEXT[captured.side][captured.type] : '');
    this._history.push({ move, note, side });

    const nextSide = xiangqi.opponent(side);
    const status = xiangqi.getGameStatus(this._board, nextSide);
    const moveCount = this._history.length;
    const checkSide = (status === 'check' || status === 'checkmate') ? nextSide : '';

    this.setData({
      grid: buildGrid(this._board, null, [], move),
      selected: null,
      targets: [],
      lastMove: move,
      turn: nextSide,
      status: status,
      checkSide: checkSide,
      moveCount: moveCount,
      historyText: this._history.map(h => h.note).join('  '),
    });

    if (status === 'checkmate' || status === 'stalemate') {
      // nextSide 无棋可走：若 nextSide 是黑方则红胜，反之红负
      this.finishGame(nextSide === 'b' ? 'win' : 'lose', status);
      return;
    }
    if (nextSide === 'b') {
      this.setData({ thinking: true });
      setTimeout(() => this.aiMove(), 260);
    }
  },

  aiMove() {
    if (this.data.gameOver) return;
    const move = xiangqi.findBestMove(this._board, 'b', this.data.difficulty);
    if (!move) {
      this.setData({ thinking: false });
      this.finishGame('win', 'stalemate');
      return;
    }
    const piece = this._board[xiangqi.idx(move.from[0], move.from[1])];
    const captured = this._board[xiangqi.idx(move.to[0], move.to[1])];
    this.setData({ thinking: false });
    this.applyMoveAndAdvance(move, piece, captured);
  },

  finishGame(result, status) {
    const map = {
      win: { title: '恭喜，红方获胜！', desc: status === 'checkmate' ? '你将死了黑方' : '黑方无棋可走' },
      lose: { title: '黑方获胜', desc: status === 'checkmate' ? '你被将死了，再来一局？' : '红方无棋可走' },
      draw: { title: '和棋', desc: '势均力敌' },
    };
    this.setData({
      gameOver: true,
      result: result,
      resultText: map[result] ? map[result].title : '对局结束',
      status: status,
      checkSide: '',
    });
    wx.showModal({
      title: map[result] ? map[result].title : '对局结束',
      content: map[result] ? map[result].desc : '',
      confirmText: '再来一局',
      cancelText: '查看战绩',
      success: (res) => {
        if (res.confirm) this.resetGame(this.data.difficulty);
        else wx.navigateTo({ url: '/pages/history/history' });
      },
    });
    // 对局结束即异步保存战绩，与弹窗操作互不干扰
    this.saveRecord(result);
  },

  async saveRecord(result) {
    if (this.data.saving || this.data.saveNote === 'saved') return;
    if (this.data.authState !== 'signed-in') {
      this.setData({ saveNote: '登录后可保存战绩' });
      return;
    }
    this.setData({ saving: true });
    const session = getApp().globalData.session;
    const duration = Math.max(1, Math.round((Date.now() - this._startedAt) / 1000));
    const payload = {
      result: result,
      difficulty: this.data.difficulty,
      player_side: 'red',
      moves: JSON.stringify(this._history.map(h => h.move)),
      move_count: this._history.length,
      duration_seconds: duration,
      owner_name: (session && session.user && session.user.name) || null,
    };
    const { error } = await games.create(payload);
    this.setData({ saving: false });
    if (error) {
      this.setData({ saveNote: '战绩保存失败：' + (error.message || '请检查网络') });
      wx.showToast({ icon: 'none', title: '战绩保存失败' });
    } else {
      this.setData({ saveNote: '战绩已保存' });
      await this.loadStats();
    }
  },

  goHistory() {
    wx.navigateTo({ url: '/pages/history/history' });
  },
});
