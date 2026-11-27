/* ============================================================
 * UI 层：开屏 / 主菜单 / HUD / 暂停 / 胜负结算 / 分享 / 玩法说明
 * 全部 DOM 覆盖在画布之上，风格与游戏本体统一（暖木 + 黄铜）
 * ============================================================ */
import { i18n } from '../core/i18n.js';
import { storage } from '../core/storage.js';
import { audio } from '../core/audio.js';
import { ads } from '../core/ads.js';
import { analytics } from '../core/analytics.js';
import { sdk, PLATFORMS } from '../sdk/sdk.js';
import { fmtTime } from '../core/utils.js';

const CFG = window.WS_CONFIG;
const ECO = CFG.economy;
const $ = (id) => document.getElementById(id);

function show(id) { $(id).classList.remove('hidden'); }
function hide(id) { $(id).classList.add('hidden'); }

export const ui = {
  engine: null,
  _lastCoins: -1, _lastUndo: -1, _lastTime: -1, _lastProg: -1, _lastLow: null,

  init(engine) {
    this.engine = engine;
    this._wireMenu();
    this._wireHud();
    this._wireModals();
    this._wireShare();
    this.applyText();
  },

  applyText() { i18n.apply(document); },

  /* ================= 主菜单 ================= */

  _wireMenu() {
    $('btn-play').addEventListener('click', () => { audio.unlock(); this.click(); this.startLevel(storage.data.progress); });
    $('btn-howto').addEventListener('click', () => { this.click(); show('howto'); });
    $('btn-share').addEventListener('click', () => { this.click(); this.openShare(); });
    $('btn-sound').addEventListener('click', () => {
      const on = !storage.data.settings.sound;
      storage.data.settings.sound = on; storage.save();
      audio.setSound(on);
      this.updateSoundBtn();
      this.click();
    });
    $('menu-reset').addEventListener('click', () => {
      storage.reset();
      this.updateCoins(true);
      $('menu-level').textContent = i18n.t('level') + ' 1';
      this.click();
    });
    this.updateSoundBtn();
  },

  updateSoundBtn() {
    $('btn-sound').textContent = storage.data.settings.sound
      ? '🔊 ' + i18n.t('soundOn') : '🔇 ' + i18n.t('soundOff');
  },

  updateMenuCoins() {
    $('menu-coins').textContent = storage.data.coins;
    $('menu-level').textContent = i18n.t('level') + ' ' + storage.data.progress;
  },

  /* ================= HUD ================= */

  _wireHud() {
    $('btn-pause').addEventListener('click', () => {
      this.click();
      this.engine.setPaused(true);
      show('pause');
    });
    $('btn-undo').addEventListener('click', () => {
      this.click();
      const ok = this.engine.undo();
      if (!ok) {
        // 次数用尽 → 金币补货（可负担则自动购买）
        if (this.engine.undoStack.length && storage.data.coins >= ECO.undoCost) {
          storage.addCoins(-ECO.undoCost);
          this.engine.buyUndoCharge();
          this.toast(i18n.t('undoRefilled'));
          audio.play('coin');
          this.engine.undo();
        } else {
          this.toast(i18n.t('noMoreUndo', { n: ECO.undoCost }));
        }
      }
    });
    $('btn-help').addEventListener('click', () => { this.click(); show('howto'); });
    $('btn-share-hud').addEventListener('click', () => { this.click(); this.openShare(); });
  },

  /** 每帧刷新 HUD（仅变化时写 DOM） */
  refreshHud() {
    const e = this.engine;
    if (!e.levelData) return;
    if (this._lastTime !== e.timeLeft) {
      this._lastTime = e.timeLeft;
      const el = $('hud-timer');
      el.textContent = fmtTime(e.timeLeft);
      const low = e.timeLeft <= CFG.gameplay.lowTimeWarnAt;
      if (low !== this._lastLow) { this._lastLow = low; el.classList.toggle('low', low); }
    }
    const fallen = e.planks.filter((p) => p.state === 'gone').length;
    const pct = Math.round((fallen / e.planks.length) * 100);
    if (pct !== this._lastProg) {
      this._lastProg = pct;
      $('hud-prog-fill').style.width = pct + '%';
    }
    this.updateCoins();
    this.updateUndo();
  },

  updateCoins(force) {
    const c = storage.data.coins;
    if (!force && c === this._lastCoins) return;
    this._lastCoins = c;
    for (const id of ['hud-coins', 'menu-coins']) {
      const n = $(id);
      if (n) n.textContent = c;
    }
  },

  updateUndo() {
    const v = this.engine.undoCharges;
    if (v === this._lastUndo) return;
    this._lastUndo = v;
    $('undo-badge').textContent = v;
  },

  toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.remove('hidden');
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => t.classList.add('hidden'), 1800);
  },

  /* ================= 关卡流程 ================= */

  startLevel(n) {
    hide('menu'); hide('win'); hide('fail'); hide('pause');
    show('hud');
    $('hud-level').textContent = i18n.t('level') + ' ' + n;
    this._lastProg = -1; this._lastTime = -1;
    this.updateCoins(true);
    this.engine.loadLevel(n);
  },

  onWin(timeLeft) {
    const n = this.engine.levelN;
    const perfect = timeLeft > this.engine.levelData.time * 0.5;
    const reward = ECO.rewardPerLevel + (perfect ? ECO.perfectBonus : 0);
    storage.completeLevel(n);
    storage.addCoins(reward);
    analytics.gameEnd(n, true, timeLeft);
    ads.maybeInterstitialOnLevelEnd(() => {
      $('win-reward').textContent = i18n.t('rewardCoins', { n: reward });
      $('btn-win-share').classList.remove('hidden');
      const last = n >= window.WS_LEVELS.TOTAL;
      $('btn-win-next').textContent = last ? i18n.t('howto') : i18n.t('nextLevel');
      this._lastLevelDone = last;
      show('win');
      this.updateCoins(true);
    });
  },

  onFail(reason) {
    analytics.gameEnd(this.engine.levelN, false, 0);
    const txt = reason === 'time' ? 'outOfTime'
      : reason === 'nohole' ? 'noHolesLeft' : 'noMovesLeft';
    $('fail-reason').textContent = i18n.t(txt);
    // 死局/无孔时续玩无意义，仅超时可加时
    $('btn-fail-continue').classList.toggle('hidden', reason !== 'time');
    $('fail-continue-cost').textContent = i18n.t('continueHint', { n: ECO.continueCost });
    show('fail');
  },

  onHint(key) {
    // 引擎提示：先放悬浮螺丝 / 无孔可放警告
    const map = { placeFirst: 'placeFirst', noHolesLeft: 'noHolesLeft' };
    if (map[key]) this.toast(i18n.t(map[key]));
  },

  onTutorial(tut, levelN) {
    // 仅第 1 关且未跳过时展示；0=选螺丝 1=点孔放置 2=横幅 3+=收尾
    if (tut && levelN === 1) {
      const bubble = $('tut-bubble');
      if (tut.step === 0) {
        bubble.textContent = i18n.t('tapToUnscrew');
        show('tut-bubble'); hide('tut-banner');
      } else if (tut.step === 1) {
        bubble.textContent = i18n.t('tapToPlace');
        show('tut-bubble'); hide('tut-banner');
      } else if (tut.step === 2) {
        hide('tut-bubble'); show('tut-banner');
      } else {
        hide('tut-bubble'); hide('tut-banner');
      }
      show('tut-skip'); hide('btn-help');
      if (tut.step >= 3) { hide('tut-skip'); storage.data.tutorialSeen = true; storage.save(); show('btn-help'); }
    } else {
      hide('tut-bubble'); hide('tut-banner'); hide('tut-skip');
      if (storage.data.tutorialSeen) show('btn-help'); else hide('btn-help');
    }
  },

  /* ================= 暂停 / 结算按钮 ================= */

  _wireModals() {
    $('btn-resume').addEventListener('click', () => { this.click(); hide('pause'); this.engine.setPaused(false); });
    $('btn-restart').addEventListener('click', () => { this.click(); this.startLevel(this.engine.levelN); });
    $('btn-quit').addEventListener('click', () => { this.click(); this.goMenu(); });
    $('pause-sound').addEventListener('click', () => {
      const on = !storage.data.settings.sound;
      storage.data.settings.sound = on; storage.save();
      audio.setSound(on);
      this.updateSoundBtn();
      this.click();
    });

    $('btn-win-next').addEventListener('click', () => {
      this.click();
      if (this._lastLevelDone) { this.goMenu(); return; }
      this.startLevel(this.engine.levelN + 1);
    });
    $('btn-win-menu').addEventListener('click', () => { this.click(); this.goMenu(); });
    $('btn-win-share').addEventListener('click', () => { this.click(); this.openShare(); });

    $('btn-fail-retry').addEventListener('click', () => { this.click(); this.startLevel(this.engine.levelN); });
    $('btn-fail-continue').addEventListener('click', () => {
      this.click();
      if (storage.data.coins < ECO.continueCost) { this.toast(i18n.t('notEnoughCoins')); return; }
      storage.addCoins(-ECO.continueCost);
      hide('fail');
      const e = this.engine;
      e.timeLeft += CFG.gameplay.timeBonusOnContinue;
      e.resultFired = false;
      e.state = 'playing';
      e._tickSec = -1;
      audio.bgm('bgm_game');
      this.updateCoins(true);
    });
    $('btn-fail-menu').addEventListener('click', () => { this.click(); this.goMenu(); });

    $('howto-close').addEventListener('click', () => { this.click(); hide('howto'); });
  },

  goMenu() {
    hide('hud'); hide('pause'); hide('win'); hide('fail');
    hide('tut-bubble'); hide('tut-banner'); hide('tut-skip');
    this.engine.levelData = null;
    this.engine.state = 'idle';
    audio.stopBgm();
    audio.bgm('bgm_menu');
    this.updateMenuCoins();
    show('menu');
  },

  click() { audio.unlock(); audio.play('ui_click'); },

  /* ================= 分享 ================= */

  openShare() {
    $('share-step1').classList.remove('hidden');
    $('share-step2').classList.add('hidden');
    $('share-tip').textContent = '';
    show('share');
  },

  _wireShare() {
    $('share-go').addEventListener('click', () => {
      this.click();
      const nick = ($('share-nick').value || 'Player').trim().slice(0, 16) || 'Player';
      this._nick = nick;
      try { localStorage.setItem('ws_nick', nick); } catch (e) { /* ignore */ }
      $('share-step1').classList.add('hidden');
      $('share-step2').classList.remove('hidden');
      this._buildPlatforms();
    });
    // 记住昵称
    try { $('share-nick').value = localStorage.getItem('ws_nick') || ''; } catch (e) { /* ignore */ }

    $('share-copy').addEventListener('click', async () => {
      this.click();
      await sdk.copyLink(CFG.shareUrl);
      $('share-tip').textContent = i18n.t('shareCopied');
    });

    $('share-back').addEventListener('click', () => { this.click(); hide('share'); });
  },

  _buildPlatforms() {
    const grid = $('share-platforms');
    grid.innerHTML = '';
    for (const p of PLATFORMS) {
      const b = document.createElement('button');
      b.className = 'share-btn';
      b.style.setProperty('--pc', p.color);
      b.innerHTML = '<span class="share-ico">' + p.icon + '</span><span class="share-name">' + p.name + '</span>';
      b.addEventListener('click', () => this._doShare(p));
      grid.appendChild(b);
    }
    // 原生分享（移动端）
    if (navigator.share) {
      const b = document.createElement('button');
      b.className = 'share-btn native';
      b.style.setProperty('--pc', '#3f8f4f');
      b.innerHTML = '<span class="share-ico">⤴</span><span class="share-name">' + i18n.t('shareGo') + '</span>';
      b.addEventListener('click', () => this._doShare(null));
      grid.prepend(b);
    }
  },

  async _doShare(platform) {
    this.click();
    const res = await sdk.share(platform, this._nick || 'Player', this.engine.canvas);
    if (res && res.card) $('share-tip').textContent = i18n.t('shareCardTip');
    else if (res && res.ok && !platform) $('share-tip').textContent = i18n.t('shareNativeTip');
  },
};
