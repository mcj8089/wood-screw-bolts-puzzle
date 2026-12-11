/* ============================================================
 * 引导用矢量图形：新手引导手指（白色卡通手套指针 + 点击涟漪）
 * ============================================================ */
import { easeOutCubic } from '../core/utils.js';

/**
 * 绘制引导手指（白手套食指，立体光影），pulsate 用于呼吸缩放
 */
export function drawFinger(ctx, x, y, scale = 1, press = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale * (1 - press * 0.12), scale * (1 - press * 0.12));
  ctx.rotate(-0.5);

  // 投影
  ctx.save();
  ctx.translate(6, 10);
  ctx.fillStyle = 'rgba(20,8,0,0.35)';
  hand(ctx, true);
  ctx.restore();

  // 手套主体（白→灰渐变）
  const g = ctx.createLinearGradient(-18, -30, 14, 26);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#f2eee6');
  g.addColorStop(1, '#cfc8ba');
  ctx.fillStyle = g;
  hand(ctx, false);

  // 描边
  ctx.strokeStyle = 'rgba(90,70,40,0.55)';
  ctx.lineWidth = 2;
  hand(ctx, false, true);

  // 袖口
  const cg = ctx.createLinearGradient(0, 18, 0, 34);
  cg.addColorStop(0, '#ffd23c');
  cg.addColorStop(1, '#e09a10');
  ctx.fillStyle = cg;
  roundRectP(ctx, -13, 18, 27, 15, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,80,10,0.6)';
  ctx.lineWidth = 1.6;
  roundRectP(ctx, -13, 18, 27, 15, 6);
  ctx.stroke();
  ctx.restore();
}

/** 点击涟漪圈 */
export function drawRipple(ctx, x, y, t, dur = 0.8) {
  const k = easeOutCubic(Math.min(1, t / dur));
  ctx.save();
  ctx.globalAlpha = (1 - k) * 0.75;
  ctx.strokeStyle = '#ffd23c';
  ctx.lineWidth = 4 - 2.6 * k;
  ctx.beginPath();
  ctx.arc(x, y, 14 + k * 34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* ---- 手套形状（食指伸出） ---- */
function hand(ctx, shadowOnly, strokeOnly = false) {
  ctx.beginPath();
  // 食指
  ctx.moveTo(-4, -34);
  ctx.quadraticCurveTo(3, -37, 7, -30);
  ctx.lineTo(9, -4);
  // 拳头右侧
  ctx.quadraticCurveTo(20, -2, 20, 8);
  ctx.quadraticCurveTo(20, 20, 10, 21);
  ctx.lineTo(-10, 21);
  ctx.quadraticCurveTo(-19, 19, -18, 8);
  ctx.quadraticCurveTo(-17, -2, -9, -5);
  ctx.closePath();
  if (strokeOnly) { ctx.stroke(); return; }
  ctx.fill();
}

function roundRectP(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
