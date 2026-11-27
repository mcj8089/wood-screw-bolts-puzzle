/* ============================================================
 * Wood Screw: Bolts Puzzle — 全局配置
 * 所有可调参数集中在此，修改后刷新即生效
 * ============================================================ */
window.WS_CONFIG = {
  /* ---- 基础信息 ---- */
  gameId: 'wood-screw-bolts-puzzle',
  gameName: 'Wood Screw: Bolts Puzzle',
  /* 语言：'en' 英文 / 'zh' 中文（游戏内无切换按钮，统一由此控制） */
  language: 'en',
  shareUrl: 'https://pipygames.com/game/wood-screw-bolts-puzzle',

  /* ---- 画布 ---- */
  designWidth: 1280,          // 设计分辨率（固定横屏 16:9）
  designHeight: 720,
  background: '#5a3a1e',      // body 底色（letterbox 区域）

  /* ---- 存档 ---- */
  save: { key: 'ws_bolts_save_v1' },

  /* ---- 经济 ---- */
  economy: {
    startCoins: 100,          // 初始金币
    rewardPerLevel: 20,       // 每通关 1 关奖励金币
    perfectBonus: 15,         // 剩余时间 > 50% 额外奖励
    continueCost: 100,        // 失败后 +30 秒续玩价格
    undoCost: 50,             // 撤销次数不足时购买价格
  },

  /* ---- 玩法调参 ---- */
  gameplay: {
    unscrewTime: 0.55,        // 拧出一颗螺丝耗时（秒）
    gravity: 4200,            // 木板下落加速度 px/s^2（坠出画面约 0.6s）
    maxFallSpeed: 2400,
    wobbleAmp: 0.16,          // 下落时摇摆幅度（弧度）
    restCoverGrace: 1.4,      // 死局判定缓冲（秒）
    noholeGrace: 1.6,         // 悬浮螺丝无孔可放的失败缓冲（秒）
    flyTime: 0.42,            // 螺丝飞向新孔耗时（秒）
    undoChargesPerLevel: 2,   // 每关免费撤销次数
    timeBonusOnContinue: 30,  // 续玩加时（秒）
    lowTimeWarnAt: 10,        // 剩余秒数 <= 该值时红字警告 + 滴答声
  },
};
