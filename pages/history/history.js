const { cloud, games, summarize } = require('../../utils/game-store');

const DIFF_LABEL = { easy: '入门', normal: '进阶', hard: '高手' };
const RESULT_LABEL = { win: '胜', lose: '负', draw: '和' };

function formatTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const pad = n => (n < 10 ? '0' + n : '' + n);
  return (d.getMonth() + 1) + '月' + d.getDate() + '日 ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
}

Page({
  data: {
    viewState: 'loading', // loading | empty | error | ready
    authState: 'checking',
    records: [],
    stats: { total: 0, wins: 0, losses: 0, draws: 0, currentStreak: 0, bestStreak: 0 },
    errorMsg: '',
    userNick: '',
  },

  async onShow() {
    await this.restore();
  },

  async restore() {
    this.setData({ authState: 'checking', viewState: 'loading' });
    try {
      const session = await getApp().ensureSession();
      if (!session) {
        getApp().resetSession();
        this.setData({ authState: 'signed-out', viewState: 'ready', records: [] });
        return;
      }
      getApp().globalData.session = session;
      this.setData({
        authState: 'signed-in',
        userNick: (session.user && session.user.name) || '棋友',
      });
      await this.load();
    } catch (err) {
      this.setData({ authState: 'signed-out', viewState: 'error', errorMsg: '会话获取失败' });
    }
  },

  async load() {
    this.setData({ viewState: 'loading' });
    const { data, error } = await games.list();
    if (error) {
      this.setData({ viewState: 'error', errorMsg: error.message || '加载失败' });
      return;
    }
    const records = (data || []).map(r => ({
      id: r.id,
      result: r.result,
      resultLabel: RESULT_LABEL[r.result] || r.result,
      difficulty: DIFF_LABEL[r.difficulty] || r.difficulty,
      moveCount: r.moveCount || 0,
      durationText: Math.max(1, Math.round((r.durationSeconds || 0) / 60)) + ' 分钟',
      timeText: formatTime(r.createdAt),
    }));
    this.setData({
      records: records,
      stats: summarize(data),
      viewState: records.length ? 'ready' : 'empty',
    });
  },

  onRetry() {
    this.load();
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

  goPlay() {
    wx.navigateBack();
  },
});
