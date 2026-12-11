/* 本地存档：关卡进度、金币、设置（localStorage + SDK 云存档兜底） */
const CFG = window.WS_CONFIG;

function defaults() {
  return {
    progress: 1,                       // 已解锁到的关卡（1 起）
    coins: CFG.economy.startCoins,     // 金币
    settings: { sound: true },
    tutorialSeen: false,
  };
}

export const storage = {
  data: null,

  load() {
    let raw = null;
    try { raw = localStorage.getItem(CFG.save.key); } catch (e) { /* 隐私模式 */ }
    if (!raw && window.PipySDK && window.PipySDK.data && window.PipySDK.data.get) {
      try { raw = window.PipySDK.data.get(CFG.save.key); } catch (e) { /* ignore */ }
    }
    this.data = Object.assign(defaults(), raw ? safeParse(raw) : {});
    // 深合并 settings
    this.data.settings = Object.assign({ sound: true }, this.data.settings || {});
    return this.data;
  },

  save() {
    const raw = JSON.stringify(this.data);
    try { localStorage.setItem(CFG.save.key, raw); } catch (e) { /* ignore */ }
    if (window.PipySDK && window.PipySDK.data && window.PipySDK.data.set) {
      try { window.PipySDK.data.set(CFG.save.key, raw); } catch (e) { /* ignore */ }
    }
  },

  addCoins(n) { this.data.coins = Math.max(0, this.data.coins + n); this.save(); },

  completeLevel(levelId) {
    if (levelId >= this.data.progress && levelId < window.WS_LEVELS.TOTAL) this.data.progress = levelId + 1;
    this.save();
  },

  reset() { this.data = defaults(); this.save(); },
};

function safeParse(raw) {
  try { return typeof raw === 'string' ? JSON.parse(raw) : raw; } catch (e) { return null; }
}
