/* ============================================================
 * 广告 / 埋点配置（对接 pipygames 官方 SDK）
 * SDK 地址远程优先，加载失败自动回落本地 lib/pipysdk.min.js
 * ============================================================ */
window.WS_ADS = {
  enabled: true,
  sdk: {
    src: 'https://pipygames.com/sdk/pipysdk.min.js',   // 线上 SDK
    localSrc: 'lib/pipysdk.min.js',                    // 本地兜底
    gameId: 'wood-screw-bolts-puzzle',
  },
  analytics: {
    enabled: true,
    debug: false,
  },
  slots: {
    /* 关卡胜利结算前插屏：每 3 关触发一次 */
    interstitialOnLevelEnd: { enabled: true, everyNLevels: 3 },
    /* 失败后 +30s 续玩 / 撤销补货 —— 激励视频（可选，金币不足时引导） */
    rewardedContinue: { enabled: true },
  },
};
