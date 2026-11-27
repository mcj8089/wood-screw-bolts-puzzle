/* ============================================================
 * 核心美术：软木板 / 木板（4 种风格精绘） / 金属螺丝 / 螺孔
 * 全部程序化绘制：渐变、木纹、树结、倒角、投影、金属质感
 * ============================================================ */
import { rand } from '../core/utils.js';

/* ---------- 风格配色表 ---------- */
export const PLANK_STYLES = {
  natural: { top: '#e2b06a', bottom: '#bd8a42', grain: 'rgba(120,74,22,0.55)', grainLight: 'rgba(255,232,180,0.30)', cap: '#a9783a', edge: '#8f6526' },
  walnut:  { top: '#9a6636', bottom: '#71431d', grain: 'rgba(56,30,8,0.60)',  grainLight: 'rgba(210,160,100,0.22)', cap: '#5f3817', edge: '#4c2c10' },
  green:   { top: '#57a844', bottom: '#3b7d2c', grain: 'rgba(24,70,18,0.50)',  grainLight: 'rgba(200,255,170,0.22)', cap: '#2f6322', edge: '#25511b' },
  red:     { top: '#cd6a44', bottom: '#a34726', grain: 'rgba(90,30,10,0.50)',  grainLight: 'rgba(255,210,170,0.22)', cap: '#8c3a1e', edge: '#733017' },
};

/* 木板圆角 */
const PR = 7;

/** 木板投影（画在板之下、板面之前） */
export function drawPlankShadow(ctx, x, y, w, h, angle = 0) {
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2);
  ctx.rotate(angle);
  ctx.shadowColor = 'rgba(30,12,0,0.5)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 7;
  ctx.fillStyle = 'rgba(0,0,0,0.01)';
  roundRect(ctx, -w / 2, -h / 2, w, h, PR);
  ctx.fill();
  ctx.restore();
}

/**
 * 绘制一块木板（局部原点=板中心，调用方负责 translate/rotate）
 * w: 长  h: 厚  style: 风格名  seed: 纹理种子
 */
export function drawPlank(ctx, w, h, styleName, seed = 1) {
  const st = PLANK_STYLES[styleName] || PLANK_STYLES.natural;
  const hw = w / 2, hh = h / 2;

  // 1) 主体：沿长度方向的渐变 + 端头略暗
  const g = ctx.createLinearGradient(0, -hh, 0, hh);
  g.addColorStop(0, st.top);
  g.addColorStop(0.45, mix(st.top, st.bottom, 0.25));
  g.addColorStop(1, st.bottom);
  ctx.fillStyle = g;
  roundRect(ctx, -hw, -hh, w, h, PR);
  ctx.fill();

  // 2) 木纹（裁剪进板内）：波浪纹理线，长度方向
  ctx.save();
  roundRect(ctx, -hw, -hh, w, h, PR);
  ctx.clip();
  const rng = mulberry(seed);
  const nLine = Math.max(4, Math.floor(h / 6));
  for (let i = 0; i < nLine; i++) {
    const ly = -hh + (h * (i + 0.5)) / nLine + rand2(rng, -2, 2);
    const dark = rand2(rng, 0.5, 1);
    ctx.strokeStyle = st.grain;
    ctx.globalAlpha = 0.35 + dark * 0.4;
    ctx.lineWidth = rand2(rng, 0.8, 1.8);
    ctx.beginPath();
    ctx.moveTo(-hw - 4, ly);
    const seg = Math.max(3, Math.floor(w / 46));
    for (let s = 1; s <= seg; s++) {
      const sx = -hw + (w * s) / seg;
      ctx.quadraticCurveTo(sx - w / seg / 2, ly + rand2(rng, -3.4, 3.4), sx, ly + rand2(rng, -1.6, 1.6));
    }
    ctx.stroke();
  }
  // 亮木纹（错位）
  for (let i = 0; i < nLine - 2; i++) {
    const ly = -hh + (h * (i + 0.8)) / nLine + 2;
    ctx.strokeStyle = st.grainLight;
    ctx.globalAlpha = 0.30;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-hw + 6, ly);
    ctx.quadraticCurveTo(0, ly + rand2(rng, -3, 3), hw - 6, ly + rand2(rng, -2, 2));
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 3) 树结 1-2 个
  const knots = seed % 3 === 0 ? 2 : 1;
  for (let k = 0; k < knots; k++) {
    const kx = rand2(rng, -hw + 18, hw - 18);
    const ky = rand2(rng, -hh + 5, hh - 5);
    const kr = rand2(rng, 2.6, 4.4);
    const kg = ctx.createRadialGradient(kx, ky, 0.5, kx, ky, kr * 2.2);
    kg.addColorStop(0, 'rgba(30,14,2,0.75)');
    kg.addColorStop(0.6, 'rgba(30,14,2,0.28)');
    kg.addColorStop(1, 'rgba(30,14,2,0)');
    ctx.fillStyle = kg;
    ctx.beginPath(); ctx.ellipse(kx, ky, kr * 2, kr * 1.3, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,14,2,0.5)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(kx, ky, kr, kr * 0.62, 0.4, 0, Math.PI * 2); ctx.stroke();
  }

  // 4) 顶部受光 + 底部反光（体积感）
  const sheen = ctx.createLinearGradient(0, -hh, 0, hh);
  sheen.addColorStop(0, 'rgba(255,255,235,0.34)');
  sheen.addColorStop(0.22, 'rgba(255,255,235,0.06)');
  sheen.addColorStop(0.75, 'rgba(0,0,0,0)');
  sheen.addColorStop(1, 'rgba(40,16,0,0.30)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-hw, -hh, w, h);
  ctx.restore();

  // 5) 端头木纹截面（左右两端略暗）
  ctx.fillStyle = st.cap;
  ctx.globalAlpha = 0.30;
  roundRect(ctx, -hw, -hh, 7, h, PR); ctx.fill();
  roundRect(ctx, hw - 7, -hh, 7, h, PR); ctx.fill();
  ctx.globalAlpha = 1;

  // 6) 外描边
  ctx.strokeStyle = st.edge;
  ctx.globalAlpha = 0.9;
  ctx.lineWidth = 1.6;
  roundRect(ctx, -hw, -hh, w, h, PR);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

/* ---------- 螺孔（空孔） ---------- */
export function drawHole(ctx, x, y, r = 9) {
  ctx.save();
  ctx.translate(x, y);
  // 孔洞暗心
  const g = ctx.createRadialGradient(0, -r * 0.2, r * 0.2, 0, 0, r);
  g.addColorStop(0, '#1c0d02');
  g.addColorStop(0.7, '#2e1806');
  g.addColorStop(1, '#4a2c0e');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  // 上缘内阴影
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.arc(0, 0, r - 0.6, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
  // 下缘受光
  ctx.strokeStyle = 'rgba(255,226,160,0.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(0, 0, r - 0.4, Math.PI * 0.12, Math.PI * 0.88); ctx.stroke();
  ctx.restore();
}

/* ---------- 金属螺丝 ----------
 * progress: 0=完全拧入  1=完全弹出（弹出时露出螺杆+螺纹）
 * spin: 拧动动画的旋转角
 */
export function drawScrew(ctx, x, y, r, progress = 0, spin = 0, brass = true) {
  ctx.save();
  ctx.translate(x, y);

  // 弹出的螺杆（带螺纹）
  if (progress > 0.02) {
    const shaft = r * 2.2 * progress;
    ctx.save();
    ctx.rotate(spin * 0.35);
    const sg = ctx.createLinearGradient(-r * 0.5, 0, r * 0.5, 0);
    sg.addColorStop(0, brass ? '#7a5510' : '#5a5a5e');
    sg.addColorStop(0.5, brass ? '#e8c46a' : '#c8c8cc');
    sg.addColorStop(1, brass ? '#8a6214' : '#6a6a70');
    ctx.fillStyle = sg;
    roundRect(ctx, -r * 0.42, 0, r * 0.84, shaft, r * 0.3);
    ctx.fill();
    // 螺纹线
    ctx.strokeStyle = brass ? 'rgba(90,60,8,0.75)' : 'rgba(50,50,55,0.75)';
    ctx.lineWidth = 1.3;
    for (let ty = 3; ty < shaft - 1; ty += 3.4) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.40, ty);
      ctx.lineTo(r * 0.40, ty + 1.6);
      ctx.stroke();
    }
    // 杆尖
    ctx.fillStyle = brass ? '#5f430c' : '#4a4a50';
    ctx.beginPath();
    ctx.moveTo(-r * 0.34, shaft);
    ctx.lineTo(r * 0.34, shaft);
    ctx.lineTo(0, shaft + r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // 头部投影
  ctx.shadowColor = 'rgba(20,8,0,0.6)';
  ctx.shadowBlur = 5;
  ctx.shadowOffsetY = 2.5;

  // 头部主体：金属径向渐变
  ctx.rotate(spin);
  const hg = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.15, 0, 0, r);
  if (brass) { hg.addColorStop(0, '#ffeeb0'); hg.addColorStop(0.55, '#e0b04e'); hg.addColorStop(1, '#a87818'); }
  else { hg.addColorStop(0, '#f0f0f4'); hg.addColorStop(0.55, '#b8bcc4'); hg.addColorStop(1, '#787c86'); }
  ctx.fillStyle = hg;
  ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowColor = 'transparent';

  // 边缘一圈"拧动齿"刻痕
  ctx.strokeStyle = brass ? 'rgba(110,72,10,0.8)' : 'rgba(60,62,70,0.8)';
  ctx.lineWidth = 1.1;
  const teeth = 12;
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(0, 0, r - 1.4, a, a + 0.16);
    ctx.stroke();
  }
  // 外圈亮环
  ctx.strokeStyle = 'rgba(255,244,200,0.65)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(0, 0, r - 0.5, Math.PI * 0.8, Math.PI * 1.7); ctx.stroke();

  // 十字槽（菲利普斯）
  const slot = r * 0.62;
  ctx.fillStyle = brass ? 'rgba(94,62,8,0.9)' : 'rgba(52,54,60,0.9)';
  ctx.fillRect(-slot, -r * 0.11, slot * 2, r * 0.22);
  ctx.fillRect(-r * 0.11, -slot, r * 0.22, slot * 2);
  // 槽内高光
  ctx.fillStyle = 'rgba(255,240,190,0.25)';
  ctx.fillRect(-slot, -r * 0.03, slot * 2, r * 0.07);
  ctx.fillRect(-r * 0.03, -slot, r * 0.07, slot * 2);

  // 左上高光点
  ctx.fillStyle = 'rgba(255,255,240,0.8)';
  ctx.beginPath(); ctx.arc(-r * 0.38, -r * 0.42, r * 0.14, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/* ---------- 软木板面板 ---------- */
export function drawBoard(ctx, x, y, w, h) {
  ctx.save();
  // 外投影
  ctx.shadowColor = 'rgba(25,10,0,0.55)';
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 16;

  // 面板主体：浅木色圆角矩形
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, '#e8c489');
  g.addColorStop(0.5, '#dfb876');
  g.addColorStop(1, '#cba05c');
  ctx.fillStyle = g;
  roundRect(ctx, x, y, w, h, 18);
  ctx.fill();
  ctx.shadowColor = 'transparent';

  // 面板细纹（浅色垂直纹 + 水平细擦痕）
  ctx.save();
  roundRect(ctx, x, y, w, h, 18);
  ctx.clip();
  const rng = mulberry(77);
  for (let i = 0; i < 26; i++) {
    const gx = x + rand2(rng, 8, w - 8);
    ctx.strokeStyle = 'rgba(150,100,40,' + rand2(rng, 0.05, 0.14).toFixed(3) + ')';
    ctx.lineWidth = rand2(rng, 0.8, 2);
    ctx.beginPath();
    ctx.moveTo(gx, y);
    ctx.quadraticCurveTo(gx + rand2(rng, -8, 8), y + h / 2, gx + rand2(rng, -6, 6), y + h);
    ctx.stroke();
  }
  for (let i = 0; i < 14; i++) {
    const gy = y + rand2(rng, 10, h - 10);
    ctx.strokeStyle = 'rgba(255,238,200,' + rand2(rng, 0.05, 0.12).toFixed(3) + ')';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + rand2(rng, 0, w * 0.3), gy);
    ctx.lineTo(x + rand2(rng, w * 0.6, w), gy + rand2(rng, -3, 3));
    ctx.stroke();
  }
  // 中央柔光
  const cg = ctx.createRadialGradient(x + w / 2, y + h * 0.4, 20, x + w / 2, y + h * 0.5, w * 0.7);
  cg.addColorStop(0, 'rgba(255,240,200,0.20)');
  cg.addColorStop(1, 'rgba(120,70,20,0.16)');
  ctx.fillStyle = cg;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  // 倒角：上亮边 + 下暗边
  ctx.strokeStyle = 'rgba(255,236,190,0.65)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x + 1.5, y + 1.5, w - 3, h - 3, 16);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(120,72,22,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 18);
  ctx.stroke();

  // 四角黄铜装饰钉
  const cd = 11;
  const corners = [[x + 22, y + 22], [x + w - 22, y + 22], [x + 22, y + h - 22], [x + w - 22, y + h - 22]];
  for (const [cx2, cy2] of corners) {
    const cg2 = ctx.createRadialGradient(cx2 - 2, cy2 - 2, 1, cx2, cy2, cd);
    cg2.addColorStop(0, '#ffedad');
    cg2.addColorStop(0.6, '#d9a648');
    cg2.addColorStop(1, '#93661a');
    ctx.fillStyle = cg2;
    ctx.beginPath(); ctx.arc(cx2, cy2, cd / 2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,58,10,0.6)'; ctx.lineWidth = 1;
    ctx.stroke();
  }
  ctx.restore();
}

/* ---------- 小工具 ---------- */
export function roundRect(ctx, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function mix(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return '#' + ((r << 16) | (g << 8) | bl).toString(16).padStart(6, '0');
}

function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function rand2(rng, min, max) { return min + rng() * (max - min); }
