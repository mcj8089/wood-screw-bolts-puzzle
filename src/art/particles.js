/* ============================================================
 * 粒子特效：木屑尘雾 / 木板碎裂 / 胜利彩带 / 金币闪光 / 飘字
 * ============================================================ */
import { rand, randInt } from '../core/utils.js';

const CONFETTI_COLORS = ['#ff5a5a', '#ffc93c', '#43d17a', '#4aa3ff', '#e959d1', '#ff8a3c'];

export class Particles {
  constructor() { this.list = []; }

  /** 拧螺丝时喷出的木屑 */
  dust(x, y, n = 12, color = '#caa05e') {
    for (let i = 0; i < n; i++) {
      const a = rand(-Math.PI, 0) + rand(-0.6, 0.6);
      const sp = rand(50, 190);
      this.list.push({
        kind: 'dust', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 40,
        g: 320, r: rand(1.6, 4.2), life: rand(0.35, 0.75), t: 0,
        color, rot: rand(0, 6.3), vr: rand(-6, 6),
      });
    }
  }

  /** 木板掉出画面的飘散微粒 */
  fallBits(x, y) {
    for (let i = 0; i < 6; i++) {
      this.list.push({
        kind: 'dust', x: x + rand(-20, 20), y,
        vx: rand(-30, 30), vy: rand(-10, 30), g: 240,
        r: rand(1.4, 3), life: rand(0.4, 0.8), t: 0,
        color: 'rgba(200,150,80,0.8)', rot: 0, vr: 0,
      });
    }
  }

  /** 胜利彩带（全屏） */
  confetti(w, h) {
    for (let i = 0; i < 90; i++) {
      this.list.push({
        kind: 'confetti',
        x: rand(0, w), y: rand(-h * 0.4, -10),
        vx: rand(-40, 40), vy: rand(80, 220), g: 60,
        w: rand(7, 13), hh: rand(4, 8),
        rot: rand(0, 6.3), vr: rand(-5, 5),
        life: rand(2.6, 4.2), t: 0,
        color: CONFETTI_COLORS[randInt(0, CONFETTI_COLORS.length - 1)],
        sway: rand(1.5, 4), ph: rand(0, 6.3),
      });
    }
  }

  /** 金币收集闪光 */
  sparkle(x, y) {
    for (let i = 0; i < 8; i++) {
      const a = rand(0, Math.PI * 2), sp = rand(40, 150);
      this.list.push({
        kind: 'spark', x, y,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0,
        r: rand(1.5, 3), life: rand(0.3, 0.6), t: 0, color: '#ffe27a',
      });
    }
  }

  /** 飘字（+20 金币等） */
  text(x, y, str, color = '#ffd23c', size = 30) {
    this.list.push({ kind: 'text', x, y, vy: -60, str, color, size, life: 1.1, t: 0 });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.t += dt;
      if (p.t >= p.life) { this.list.splice(i, 1); continue; }
      if (p.kind === 'text') { p.y += p.vy * dt; continue; }
      p.vy += (p.g || 0) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'confetti') { p.x += Math.sin(p.t * p.sway + p.ph) * 36 * dt; p.rot += p.vr * dt; }
      if (p.kind === 'dust') p.rot += p.vr * dt;
    }
  }

  draw(ctx) {
    for (const p of this.list) {
      const k = 1 - p.t / p.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.6);
      if (p.kind === 'dust') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(0, 0, p.r * (0.6 + k * 0.6), 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'confetti') {
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(1, Math.abs(Math.sin(p.t * 5 + p.ph)) * 0.8 + 0.2);  // 翻面效果
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.hh / 2, p.w, p.hh);
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r * k, 0, Math.PI * 2); ctx.fill();
      } else if (p.kind === 'text') {
        ctx.font = '900 ' + p.size + 'px Arial';
        ctx.textAlign = 'center';
        ctx.lineWidth = 5;
        ctx.strokeStyle = 'rgba(60,30,0,0.85)';
        ctx.strokeText(p.str, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.str, p.x, p.y);
      }
      ctx.restore();
    }
  }

  clear() { this.list.length = 0; }
}
