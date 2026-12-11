/* ============================================================
 * 入口：域名锁 → 开屏动画 → 音频/SDK → 主菜单 / 游戏
 * ============================================================ */
import { Engine } from './game/engine.js';
import { ui } from './ui/ui.js';
import { sdk } from './sdk/sdk.js';
import { audio } from './core/audio.js';
import { storage } from './core/storage.js';
import { i18n } from './core/i18n.js';
import { drawSplash } from './art/splash.js';

const CFG = window.WS_CONFIG;
const canvas = document.getElementById('game-canvas');
const stage = document.getElementById('stage');
const splashCv = document.getElementById('splash-canvas');

/* ---------- 尺寸适配（固定 16:9 横屏，等比缩放居中） ---------- */
function resize() {
  const vw = window.innerWidth, vh = window.innerHeight;
  const s = Math.min(vw / CFG.designWidth, vh / CFG.designHeight);
  const w = Math.floor(CFG.designWidth * s), h = Math.floor(CFG.designHeight * s);
  stage.style.width = w + 'px';
  stage.style.height = h + 'px';
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  if (engine) { engine.scale = s; engine.dpr = dpr; }
  if (splashAnim) splashAnim.scale = s;
}

/* ---------- 引擎 & UI ---------- */
const engine = new Engine(canvas, {
  onWin: (t) => ui.onWin(t),
  onFail: (r) => ui.onFail(r),
  onTutorial: (tut, n) => ui.onTutorial(tut, n),
  onHint: (k) => ui.onHint(k),
  onFrame: () => ui.refreshHud(),
  onUndoDenied: () => {},
});
window.__WS = { engine, ui };   // QA 调试句柄

/* ---------- 画布点击 → 拧螺丝 ---------- */
canvas.addEventListener('pointerdown', (e) => {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) / engine.scale;
  const py = (e.clientY - rect.top) / engine.scale;
  engine.onTap(px, py);
});

/* ---------- 跳过引导 ---------- */
document.getElementById('tut-skip').addEventListener('click', () => {
  audio.play('ui_click');
  engine.skipTutorial();
});

/* ---------- 开屏动画 ---------- */
let splashAnim = { scale: 1, raf: null, t0: performance.now(), ready: false, minShow: 2600 };

function splashLoop(now) {
  splashAnim.raf = requestAnimationFrame(splashLoop);
  const t = (now - splashAnim.t0) / 1000;
  const x = splashCv.getContext('2d');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (splashCv.width !== 560 * dpr) { splashCv.width = 560 * dpr; splashCv.height = 320 * dpr; }
  x.setTransform(dpr, 0, 0, dpr, 0, 0);
  drawSplash(x, 560, 320, t, splashAnim.ready ? 1 : Math.min(0.92, t / 2.4));
  if (splashAnim.ready && t > splashAnim.minShow / 1000) {
    cancelAnimationFrame(splashAnim.raf);
    enterMenu();
  }
}

function enterMenu() {
  document.getElementById('splash').classList.add('hidden');
  document.getElementById('menu').classList.remove('hidden');
  ui.updateMenuCoins();
  audio.bgm('bgm_menu');
}

/* ---------- 启动 ---------- */
async function boot() {
  resize();
  window.addEventListener('resize', resize);

  storage.load();
  audio.enabled = storage.data.settings.sound !== false;

  const ok = await sdk.boot();          // 域名锁 + i18n + 广告 SDK
  if (!ok) return;                      // 非白名单域名：遮罩 + 跳转
  ui.init(engine);
  ui.applyText();
  ui.updateSoundBtn();
  audio.init();

  engine.start();                       // 引擎渲染循环（先只画背景）
  splashAnim.raf = requestAnimationFrame(splashLoop);
  splashAnim.ready = true;              // 本地资源量小，音频后台加载不阻塞
}

boot();
