/* ============================================================
 * 开屏加载动画：旋转的螺丝拧出木板 + 弹跳的螺帽 + 木纹横幅
 * 与游戏本体同风格（暖木色 + 黄铜金属）
 * ============================================================ */
import { drawScrew, drawPlank, drawHole, roundRect } from './wood.js';

/**
 * 在 splash canvas 上绘制一帧
 * progress: 0..1 加载进度
 */
export function drawSplash(ctx, W, H, time, progress) {
  ctx.clearRect(0, 0, W, H);
  const cx = W / 2, cy = H / 2 + 6;

  // 背景木卡板
  const bw = W * 0.72, bh = H * 0.62;
  const bx = cx - bw / 2, by = cy - bh / 2;
  ctx.save();
  ctx.shadowColor = 'rgba(20,8,0,0.5)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 10;
  const g = ctx.createLinearGradient(0, by, 0, by + bh);
  g.addColorStop(0, '#e8c489'); g.addColorStop(1, '#c99f5b');
  ctx.fillStyle = g;
  roundRect(ctx, bx, by, bw, bh, 16);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(120,72,22,0.6)';
  ctx.lineWidth = 2;
  roundRect(ctx, bx, by, bw, bh, 16);
  ctx.stroke();

  // 左右两块斜放木板（装饰）
  ctx.save();
  ctx.translate(bx + bw * 0.22, by + bh * 0.5);
  ctx.rotate(-0.5 + Math.sin(time * 1.4) * 0.04);
  drawPlank(ctx, bw * 0.30, 26, 'natural', 3);
  ctx.restore();
  ctx.save();
  ctx.translate(bx + bw * 0.78, by + bh * 0.5);
  ctx.rotate(0.5 - Math.sin(time * 1.4 + 1) * 0.04);
  drawPlank(ctx, bw * 0.30, 26, 'green', 5);
  ctx.restore();

  // 中央大螺丝：循环拧出动画
  const cyc = (time * 0.55) % 1;
  const prog = cyc < 0.6 ? cyc / 0.6 : Math.max(0, 1 - (cyc - 0.6) / 0.25);
  const spin = time * 7;
  const bob = Math.sin(time * 2.2) * 4;
  drawHole(ctx, cx, cy + 44 + bob, 12);
  drawScrew(ctx, cx, cy - 18 + bob, 30, prog * 0.9, spin, true);

  // 底部进度木条
  const pw = bw * 0.66, px = cx - pw / 2, py = by + bh - 30;
  ctx.fillStyle = 'rgba(60,30,6,0.55)';
  roundRect(ctx, px, py, pw, 12, 6);
  ctx.fill();
  if (progress > 0) {
    const pg = ctx.createLinearGradient(px, 0, px + pw, 0);
    pg.addColorStop(0, '#ffd23c'); pg.addColorStop(1, '#ff9838');
    ctx.fillStyle = pg;
    roundRect(ctx, px + 2, py + 2, Math.max(8, (pw - 4) * Math.min(1, progress)), 8, 4);
    ctx.fill();
    // 进度条头部高光螺丝钉
    const hx = px + 2 + Math.max(8, (pw - 4) * Math.min(1, progress)) - 4;
    ctx.fillStyle = '#fff2c8';
    ctx.beginPath(); ctx.arc(hx, py + 6, 4, 0, Math.PI * 2); ctx.fill();
  }
}
