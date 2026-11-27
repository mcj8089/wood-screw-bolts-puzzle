/* ============================================================
 * 场景背景：木工房木墙（程序化精绘，禁止纯色背景）
 * 静态部分缓存到离屏画布，动态尘埃/光斑逐帧绘制
 * ============================================================ */
import { rand } from '../core/utils.js';

let wallCache = null;
let motes = [];

/** 生成一面带纹理的木工房木板墙（离屏缓存） */
function buildWall(w, h) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  const x = cv.getContext('2d');

  // 基底：暖棕垂直渐变 + 中央径向光晕
  const base = x.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#9a6a35');
  base.addColorStop(0.5, '#b07c3e');
  base.addColorStop(1, '#7d5326');
  x.fillStyle = base;
  x.fillRect(0, 0, w, h);

  const glow = x.createRadialGradient(w / 2, h * 0.42, 40, w / 2, h * 0.42, w * 0.62);
  glow.addColorStop(0, 'rgba(255,214,140,0.50)');
  glow.addColorStop(0.55, 'rgba(255,190,110,0.16)');
  glow.addColorStop(1, 'rgba(60,30,5,0.28)');
  x.fillStyle = glow;
  x.fillRect(0, 0, w, h);

  // 竖向壁板：宽窄随机，色相微差
  let px = 0;
  let i = 0;
  while (px < w) {
    const pw = 86 + ((i * 53) % 46);           // 确定性宽度变化
    const hue = rand(-0.06, 0.06);
    x.save();
    x.beginPath(); x.rect(px, 0, pw, h); x.clip();
    // 板面色差
    x.fillStyle = hue > 0 ? 'rgba(255,220,150,0.10)' : 'rgba(70,40,10,0.14)';
    x.fillRect(px, 0, pw, h);
    // 每块板的纵向木纹：多条波浪暗线 + 细亮线
    const lines = 6 + (i % 4);
    for (let L = 0; L < lines; L++) {
      const gx = px + (pw * (L + 0.5 + rand(-0.2, 0.2))) / lines;
      const dark = rand(0.05, 0.14);
      x.strokeStyle = 'rgba(58,32,8,' + dark + ')';
      x.lineWidth = rand(1, 2.4);
      x.beginPath();
      let yy = -10;
      x.moveTo(gx, yy);
      while (yy < h + 10) {
        yy += rand(26, 64);
        x.quadraticCurveTo(gx + rand(-7, 7), yy - rand(12, 30), gx + rand(-4, 4), yy);
      }
      x.stroke();
    }
    // 偶发树结
    if (i % 3 === 1) {
      const kx = px + pw * rand(0.3, 0.7), ky = h * rand(0.15, 0.9);
      const kr = rand(5, 9);
      const kg = x.createRadialGradient(kx, ky, 1, kx, ky, kr * 2.4);
      kg.addColorStop(0, 'rgba(46,24,6,0.85)');
      kg.addColorStop(0.5, 'rgba(74,42,14,0.45)');
      kg.addColorStop(1, 'rgba(74,42,14,0)');
      x.fillStyle = kg;
      x.beginPath(); x.ellipse(kx, ky, kr * 2.2, kr * 1.7, rand(0, 3), 0, Math.PI * 2); x.fill();
      x.strokeStyle = 'rgba(40,20,4,0.5)'; x.lineWidth = 1.2;
      x.beginPath(); x.ellipse(kx, ky, kr, kr * 0.75, 0.4, 0, Math.PI * 2); x.stroke();
    }
    x.restore();
    // 板缝：暗缝 + 右缘高光（立体感）
    x.fillStyle = 'rgba(30,14,2,0.55)';
    x.fillRect(px + pw - 3, 0, 3, h);
    x.fillStyle = 'rgba(255,222,160,0.13)';
    x.fillRect(px + pw, 0, 2, h);
    px += pw + 2;
    i++;
  }

  // 顶部投影 + 底部暗角（层次）
  const vig = x.createRadialGradient(w / 2, h / 2, h * 0.35, w / 2, h / 2, w * 0.75);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(20,8,0,0.45)');
  x.fillStyle = vig;
  x.fillRect(0, 0, w, h);

  return cv;
}

/** 每帧背景：静态墙 + 漂浮尘埃 + 呼吸光 */
export function drawBackground(ctx, w, h, time) {
  if (!wallCache || wallCache.width !== w || wallCache.height !== h) {
    wallCache = buildWall(w, h);
    motes = [];
    for (let i = 0; i < 26; i++) {
      motes.push({ x: rand(0, w), y: rand(0, h), r: rand(1, 3.2), sp: rand(6, 20), ph: rand(0, 6.28), drift: rand(-6, 6) });
    }
  }
  ctx.drawImage(wallCache, 0, 0);

  // 呼吸暖光
  const breath = 0.10 + Math.sin(time * 0.6) * 0.04;
  const g = ctx.createRadialGradient(w / 2, h * 0.4, 30, w / 2, h * 0.4, w * 0.5);
  g.addColorStop(0, 'rgba(255,224,150,' + breath + ')');
  g.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // 漂浮尘埃颗粒
  ctx.save();
  for (const m of motes) {
    const my = (m.y - time * m.sp) % (h + 40);
    const mx = m.x + Math.sin(time * 0.5 + m.ph) * m.drift;
    const a = 0.14 + Math.sin(time + m.ph) * 0.08;
    ctx.fillStyle = 'rgba(255,236,190,' + Math.max(0.03, a) + ')';
    ctx.beginPath();
    ctx.arc((mx + w) % w, (my + h + 40) % (h + 40) - 20, m.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
