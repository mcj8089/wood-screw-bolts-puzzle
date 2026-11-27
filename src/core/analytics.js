/* 埋点：包装 pipysdk 的 analytics 能力，独立模块便于统一替换 */
const CFG = window.WS_ADS || {};

export const analytics = {
  enabled: !!(CFG.analytics && CFG.analytics.enabled),

  event(name, params) {
    if (!this.enabled) return;
    try {
      if (window.PipyGames && window.PipyGames.track) window.PipyGames.track(name, params || {});
      else if (window.PipySDK && window.PipySDK.track) window.PipySDK.track(name, params || {});
      else if (window.PipySDK && window.PipySDK.analytics && window.PipySDK.analytics.event) window.PipySDK.analytics.event(name, params || {});
    } catch (e) { /* 埋点失败不影响游戏 */ }
    if (CFG.analytics && CFG.analytics.debug) console.log('[track]', name, params || '');
  },

  pageView(page) { this.event('page_view', { page }); },
  gameStart(level) { this.event('game_start', { level }); },
  gameEnd(level, win, timeLeft) { this.event('game_end', { level, win, timeLeft }); },
  levelSelect(level) { this.event('level_select', { level }); },
  share(channel) { this.event('share', { channel }); },
  adShown(slot) { this.event('ad_shown', { slot }); },
  undoUsed(level) { this.event('undo_used', { level }); },
};
