/* ============================================================
 * 玩法引擎：木板/螺丝运行时、选中-放置判定、坠落物理、
 * 层级遮挡、无孔死局、撤销、胜负流程、新手引导状态机
 *
 * 堆叠规则（对齐原作 Wood Nuts & Bolts 类玩法）：
 *   - 木板带层级 layer：层级高者盖在层级低者上面，同层互不重叠
 *   - 遮挡是单向的：螺丝可点 = 没有【层级高于它顶层板】且仍固定
 *     的板盖住它（低层板不挡高层板的螺丝）
 *   - 孔被任何仍固定的板盖住则不可用
 *   - 失去全部螺丝的板直接坠落出屏（重力 + 摇摆），不会停在别的板上
 * 判定规则：
 *   - 点击螺丝 → 仅选中（无动画，抬起高亮），可换选/再点取消
 *   - 点击空孔 → 播放动画把螺丝移过去拧入；螺丝离开原位后，
 *     失去全部螺丝的木板立即坠落
 *   - 被木板盖住的孔不可用；选中螺丝后没有空孔可放 → GAME OVER
 *   - 全部木板掉出画面 = 胜利；超时 / 无孔可放 / 死局 = 失败
 * ============================================================ */
import { drawBackground } from '../art/background.js';
import { drawBoard, drawPlank, drawPlankShadow, drawScrew, drawHole, PLANK_STYLES } from '../art/wood.js';
import { Particles } from '../art/particles.js';
import { drawFinger, drawRipple } from '../art/icons.js';
import { audio } from '../core/audio.js';
import { analytics } from '../core/analytics.js';
import { clamp, rand } from '../core/utils.js';

const CFG = window.WS_CONFIG;
const GP = CFG.gameplay;

const STATE = {
  IDLE: 'idle', PLAYING: 'playing', WIN: 'win', FAIL: 'fail', PAUSED: 'paused',
};

export class Engine {
  constructor(canvas, hooks) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.hooks = hooks || {};
    this.particles = new Particles();
    this.state = STATE.IDLE;
    this.time = 0;          // 全局时钟（动画用）
    this.shake = 0;
    this.scale = 1;         // design → canvas 变换
    this.dpr = 1;
    this.tutorial = null;   // 新手引导状态
    this.selected = null;   // 当前选中的螺丝
    this._raf = null;
    this._last = 0;
  }

  /* ================= 关卡装载 ================= */

  loadLevel(n) {
    const data = window.WS_LEVELS.get(n);
    this.levelN = n;
    this.levelData = data;
    this.state = STATE.PLAYING;
    this.timeLeft = data.time;
    this.resultFired = false;
    this.stuckTimer = 0;
    this.noholeTimer = 0;
    this.noholeHinted = false;
    this.undoStack = [];
    this.undoCharges = GP.undoChargesPerLevel;
    this.particles.clear();
    this.shake = 0;
    this.selected = null;
    this._tickSec = -1;

    /* 几何：板面居中，留出上下 HUD 空间 */
    const W = CFG.designWidth, H = CFG.designHeight;
    const marginX = 40, marginTop = 108, marginBottom = 34;
    const availW = W - marginX * 2, availH = H - marginTop - marginBottom;
    this.cell = Math.floor(Math.min(availW / data.cols, availH / data.rows));
    const bw = this.cell * data.cols, bh = this.cell * data.rows;
    this.board = { x: (W - bw) / 2, y: marginTop + (availH - bh) / 2, w: bw, h: bh };
    const bx = this.board.x, by = this.board.y;

    /* 木板实体（layer = 堆叠层级，0 最底） */
    const thick = Math.round(this.cell * 0.62);
    this.planks = data.planks.map((p, i) => {
      const wpx = p.dir === 'h' ? p.len * this.cell : thick;
      const hpx = p.dir === 'h' ? thick : p.len * this.cell;
      const ox = p.dir === 'h' ? bx + (p.x + p.len / 2) * this.cell : bx + (p.x + 0.5) * this.cell;
      const oy = p.dir === 'h' ? by + (p.y + 0.5) * this.cell : by + (p.y + p.len / 2) * this.cell;
      /* ---- 格子级坐标（与求解器完全对齐，纯整数判定） ---- */
      return {
        id: p.id, style: p.style, seed: 7 + i * 13,
        w: wpx, h: hpx, ox, oy,
        x: ox, y: oy, angle: 0,
        state: 'attached', vy: 0, rotT: 0,
        screwsLeft: new Set(),
        popT: 0,
        layer: p.layer || 0,
        dir: p.dir,
        grid_topRow: p.y,
        grid_bottomRow: p.dir === 'h' ? p.y : p.y + p.len - 1,
        grid_leftCol: p.x,
        grid_rightCol: p.dir === 'h' ? p.x + p.len - 1 : p.x,
      };
    });
    const plankById = {};
    this.planks.forEach((p) => { plankById[p.id] = p; });
    this.plankById = plankById;
    this.maxLayer = this.planks.reduce((m, p) => Math.max(m, p.layer), 0);

    /* 螺丝实体（gx,gy = 所在格；topLayer = 它穿过的最高层板） */
    const sr = Math.round(this.cell * 0.17) + 3;
    this.screws = data.screws.map((s) => {
      let topLayer = 0;
      s.planks.forEach((pid) => {
        const p = plankById[pid];
        if (p) topLayer = Math.max(topLayer, p.layer);
      });
      const screw = {
        id: s.id,
        gx: s.cx - 0.5, gy: s.cy - 0.5,
        x: bx + s.cx * this.cell, y: by + s.cy * this.cell,
        r: sr, planks: s.planks.slice(),
        state: 'in', t: 0, spin: 0, brass: (this.levelN + s.cx * 7) % 5 !== 0,
        free: false,          // 已被移到空孔的自由螺丝（可再次拿起）
        selected: false,
        hole: null,
        topLayer,
      };
      s.planks.forEach((pid) => { if (plankById[pid]) plankById[pid].screwsLeft.add(s.id); });
      return screw;
    });

    /* 孔位系统 = 螺丝孔 + 装饰孔（deco=true 表示板上原本没有螺丝） */
    this.holes = [];
    const screwById = {};
    this.screws.forEach((s) => { screwById[s.id] = s; });
    data.screws.forEach((s) => {
      const h = { gx: s.cx - 0.5, gy: s.cy - 0.5, x: bx + s.cx * this.cell, y: by + s.cy * this.cell, r: 8, deco: false, screwId: s.id };
      screwById[s.id].hole = h;
      this.holes.push(h);
    });
    data.holes.forEach((h) => {
      this.holes.push({ gx: h.cx - 0.5, gy: h.cy - 0.5, x: bx + h.cx * this.cell, y: by + h.cy * this.cell, r: 9, deco: true, screwId: null });
    });

    /* 新手引导（第 1 关） */
    this.tutorial = (n === 1) ? { step: 0, t: 0, press: 0 } : null;
    if (this.hooks.onTutorial) this.hooks.onTutorial(this.tutorial, n);

    analytics.gameStart(n);
    audio.bgm('bgm_game');
  }

  /* ================= 主循环 ================= */

  start() {
    if (this._raf) return;
    this._last = performance.now();
    const loop = (now) => {
      this._raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - this._last) / 1000);
      this._last = now;
      this.time += dt;
      if (this.state === STATE.PLAYING) this.update(dt);
      this.particles.update(dt);
      this.render();
      if (this.hooks.onFrame) this.hooks.onFrame(dt);
    };
    this._raf = requestAnimationFrame(loop);
  }

  stop() {
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = null;
  }

  setPaused(p) {
    if (p && this.state === STATE.PLAYING) { this.state = STATE.PAUSED; audio.stopBgm(); }
    else if (!p && this.state === STATE.PAUSED) { this.state = STATE.PLAYING; audio.bgm('bgm_game'); }
  }

  /* ================= 判定辅助（纯整数格子 + 层级，与求解器一致） ================= */

  /** 板 p 是否覆盖格 (gx,gy) */
  plankCovers(p, gx, gy) {
    return gx >= p.grid_leftCol && gx <= p.grid_rightCol &&
           gy >= p.grid_topRow && gy <= p.grid_bottomRow;
  }

  /**
   * 螺丝是否被盖住：存在【层级高于螺丝顶层板】且仍固定(attached)的板
   * 覆盖螺丝所在格。低层板不挡高层板的螺丝 —— 遮挡单向。
   * 坠落中的板已离场，不参与遮挡。
   */
  screwCovered(s) {
    for (const p of this.planks) {
      if (p.state !== 'attached') continue;
      if (p.layer <= s.topLayer) continue;
      if (this.plankCovers(p, s.gx, s.gy)) return true;
    }
    return false;
  }

  /** 孔位是否被木板盖住：任何仍固定的板覆盖孔所在格即被盖 */
  holeCovered(h) {
    for (const p of this.planks) {
      if (p.state !== 'attached') continue;
      if (this.plankCovers(p, h.gx, h.gy)) return true;
    }
    return false;
  }

  /** 可用孔：没有螺丝占据且未被任何在位木板盖住 */
  holeAvailable(h) {
    return !h.screwId && !this.holeCovered(h);
  }

  availHoles() {
    return this.holes.filter((h) => this.holeAvailable(h));
  }

  screwTappable(s) {
    return this.state === STATE.PLAYING && s.state === 'in' && !this.screwCovered(s);
  }

  /** 找到点击处可选择的螺丝 */
  pickScrew(px, py) {
    let best = null, bd = 1e9;
    for (const s of this.screws) {
      if (!this.screwTappable(s)) continue;
      const d = Math.hypot(px - s.x, py - s.y);
      if (d < s.r + this.cell * 0.42 && d < bd) { bd = d; best = s; }
    }
    return best;
  }

  /** 找到点击处可用的孔（有选中螺丝时） */
  pickHole(px, py) {
    let best = null, bd = 1e9;
    for (const h of this.holes) {
      if (!this.holeAvailable(h)) continue;
      const d = Math.hypot(px - h.x, py - h.y);
      if (d < this.cell * 0.52 && d < bd) { bd = d; best = h; }
    }
    return best;
  }

  /* ================= 交互 ================= */

  onTap(px, py) {
    if (this.state !== STATE.PLAYING) return false;

    /* 已有选中螺丝：点空孔 → 移动；点其他螺丝 → 换选；再点自己 → 取消 */
    if (this.selected) {
      const sel = this.selected;
      const h = this.pickHole(px, py);
      if (h) { this.startMove(sel, h); return true; }
      const other = this.pickScrew(px, py);
      if (other && other !== sel) {
        sel.selected = false;
        this.selected = other;
        other.selected = true;
        audio.play('unscrew', { vol: 0.5 });
        return true;
      }
      if (other === sel) {
        sel.selected = false;
        this.selected = null;
        audio.play('ui_click', { vol: 0.5 });
        return true;
      }
      /* 点空白处：取消选中 */
      sel.selected = false;
      this.selected = null;
      return true;
    }

    /* 无选中：点螺丝 → 仅选中（无动画） */
    const s = this.pickScrew(px, py);
    if (!s) return false;
    this.selected = s;
    s.selected = true;
    audio.play('unscrew', { vol: 0.5 });
    if (this.tutorial && this.tutorial.step === 0) this.setTutorialStep(1);
    return true;
  }

  /** 撤销快照：全部螺丝状态 + 孔位占用 + 木板状态 */
  pushUndoSnapshot() {
    this.undoStack.push({
      screws: this.screws.map((s) => ({
        id: s.id, state: s.state,
        x: s.x, y: s.y, hole: s.hole ? this.holes.indexOf(s.hole) : -1, free: s.free,
      })),
      planks: this.planks.map((p) => ({ id: p.id, state: p.state, x: p.x, y: p.y, angle: p.angle, vy: p.vy })),
    });
  }

  /** 撤销：恢复上一次移动之前的完整局面 */
  undo() {
    if (this.state !== STATE.PLAYING || !this.undoStack.length) return false;
    if (this.screws.some((s) => s.state === 'flying')) return false;
    if (this.planks.some((p) => p.state === 'falling')) return false;
    if (this.undoCharges <= 0) { this.hooks.onUndoDenied && this.hooks.onUndoDenied(); return false; }
    const snap = this.undoStack.pop();
    for (const rec of snap.screws) {
      const s = this.screws.find((x) => x.id === rec.id);
      if (!s) continue;
      s.state = rec.state; s.t = 0; s.spin = 0;
      s.x = rec.x; s.y = rec.y; s.free = rec.free;
      s.hole = rec.hole >= 0 ? this.holes[rec.hole] : null;
      s.selected = false;
    }
    this.selected = null;
    this.holes.forEach((h) => { h.screwId = null; });
    for (const s of this.screws) {
      if (s.state === 'in' && s.hole) s.hole.screwId = s.id;
    }
    for (const rec of snap.planks) {
      const p = this.plankById[rec.id];
      p.state = rec.state; p.x = rec.x; p.y = rec.y;
      p.angle = rec.angle; p.vy = rec.vy || 0; p.rotT = 0;
    }
    /* 重建每块板的持有螺丝集合（自由螺丝不持有） */
    for (const p of this.planks) p.screwsLeft.clear();
    for (const s of this.screws) {
      if (s.state === 'in' && !s.free) {
        for (const pid of s.planks) {
          const p = this.plankById[pid];
          if (p) p.screwsLeft.add(s.id);
        }
      }
    }
    this.noholeTimer = 0; this.noholeHinted = false;
    this.undoCharges--;
    audio.play('undo');
    analytics.undoUsed(this.levelN);
    return true;
  }

  buyUndoCharge() { this.undoCharges++; }

  /** 螺丝移向目标孔：此刻即视为"从木板上移除"，失去螺丝的木板立刻坠落 */
  startMove(s, hole) {
    this.pushUndoSnapshot();     // 快照在改动前
    s.selected = false;
    this.selected = null;
    s.state = 'flying';
    s.t = 0;
    s.fx = s.x; s.fy = s.y;      // 起点
    if (s.hole) s.hole.screwId = null;   // 原孔空出
    s.hole = hole;               // 目标孔（立即占位，防止两颗螺丝飞向同一孔）
    hole.screwId = s.id;
    /* 螺丝离开木板：失去全部螺丝的板立即坠落（直接坠出画面） */
    for (const pid of s.planks) {
      const p = this.plankById[pid];
      if (!p) continue;
      p.screwsLeft.delete(s.id);
      p.popT = 0.18;
      if (p.screwsLeft.size === 0 && p.state === 'attached') this.detach(p);
    }
    audio.play('whoosh');
    if (this.tutorial && this.tutorial.step === 1) this.setTutorialStep(2);
  }

  /* ================= 更新 ================= */

  update(dt) {
    /* 倒计时 */
    this.timeLeft -= dt;
    if (this.timeLeft <= 0) { this.timeLeft = 0; this.fail('time'); return; }
    const sec = Math.ceil(this.timeLeft);
    if (sec <= GP.lowTimeWarnAt && sec !== this._tickSec) { this._tickSec = sec; audio.play('tick', { vol: 0.7 }); }

    /* 飞行螺丝：弧线飞向目标孔后落定 */
    for (const s of this.screws) {
      if (s.state !== 'flying') continue;
      s.t += dt / GP.flyTime;
      s.spin += dt * 22;
      const t = clamp(s.t, 0, 1);
      const tx = s.hole.x, ty = s.hole.y;
      s.x = s.fx + (tx - s.fx) * t;
      s.y = s.fy + (ty - s.fy) * t - Math.sin(t * Math.PI) * this.cell * 1.1;
      if (s.t >= 1) {
        s.state = 'in';
        s.x = tx; s.y = ty;
        s.free = true;
        audio.play('screw_in');
        this.particles.dust(tx, ty, 8);
        if (this.tutorial && this.tutorial.step === 2) this.setTutorialStep(3);
      }
    }

    /* 木板 pop 微缩动画计时 */
    for (const p of this.planks) if (p.popT > 0) p.popT -= dt;

    /* ---------- 坠落物理：失去螺丝的板加速下坠 + 摇摆，出屏即消失 ----------
     * 原作规则：木板不会停在别的板上，离场后立即不再遮挡。 */
    for (const p of this.planks) {
      if (p.state !== 'falling') continue;
      p.vy = Math.min(GP.maxFallSpeed, p.vy + GP.gravity * dt);
      p.y += p.vy * dt;
      p.rotT += dt;
      p.angle = Math.sin(p.rotT * 5) * GP.wobbleAmp * (p.vy / GP.maxFallSpeed);
      if (p.y - Math.max(p.w, p.h) / 2 > CFG.designHeight + 80) {
        p.state = 'gone';
        audio.play('plank_gone');
        this.particles.fallBits(p.x, this.board.y + this.board.h - 10);
        if (this.tutorial && this.tutorial.step === 2) this.setTutorialStep(3);
        this.checkWin();
      }
    }

    /* 无孔可放判定：选中螺丝后找不到任何可用空孔 → 倒计时后失败 */
    if (this.selected && !this.resultFired) {
      const anyAnim = this.screws.some((s) => s.state === 'flying')
        || this.planks.some((p) => p.state === 'falling');
      if (!anyAnim && this.availHoles().length === 0) {
        if (!this.noholeHinted) {
          this.noholeHinted = true;
          this.hooks.onHint && this.hooks.onHint('noHolesLeft');
        }
        this.noholeTimer += dt;
        if (this.noholeTimer > GP.noholeGrace) { this.fail('nohole'); return; }
      } else {
        this.noholeTimer = 0;
        this.noholeHinted = false;
      }
    }

    /* 死局判定：无选中、所有螺丝均不可操作（被上层板盖住）且无木板坠落 */
    if (!this.selected && !this.resultFired) {
      const anyAnim = this.screws.some((s) => s.state === 'flying')
        || this.planks.some((p) => p.state === 'falling');
      const anyTappable = this.screws.some((s) => this.screwTappable(s));
      const remaining = this.planks.some((p) => p.state === 'attached');
      if (!anyAnim && !anyTappable && remaining) {
        this.stuckTimer += dt;
        if (this.stuckTimer > GP.restCoverGrace) this.fail('nomove');
      } else this.stuckTimer = 0;
    }

    /* 引导收尾 */
    if (this.tutorial && this.tutorial.step >= 3) {
      this.tutorial.t += dt;
      if (this.tutorial.t > 0.8) this.skipTutorial();
    }

    if (this.shake > 0) this.shake = Math.max(0, this.shake - dt * 22);
  }

  /** 木板失去全部螺丝 → 进入坠落（不再参与遮挡） */
  detach(p) {
    p.state = 'falling';
    p.vy = 0;
    p.rotT = 0;
    p.angle = 0;
    audio.play('plank_fall');
  }

  checkWin() {
    if (this.resultFired) return;
    if (this.planks.every((p) => p.state === 'gone')) {
      this.resultFired = true;
      this.state = STATE.WIN;
      /* 场上飞行中的螺丝随木板一起消失 */
      for (const s of this.screws) {
        if (s.state === 'flying') {
          s.state = 'gone';
          this.particles.sparkle(s.x, s.y, 10);
        }
      }
      if (this.selected) { this.selected.selected = false; this.selected = null; }
      this.particles.confetti(CFG.designWidth, CFG.designHeight);
      audio.play('win');
      audio.stopBgm();
      this.hooks.onWin && this.hooks.onWin(this.timeLeft);
    }
  }

  fail(reason) {
    if (this.resultFired) return;
    this.resultFired = true;
    this.state = STATE.FAIL;
    this.failReason = reason;
    audio.play('lose');
    audio.stopBgm();
    this.hooks.onFail && this.hooks.onFail(reason, this.timeLeft);
  }

  /* ================= 新手引导 ================= */

  setTutorialStep(step) {
    if (!this.tutorial) return;
    this.tutorial.step = step;
    this.tutorial.t = 0;
    this.hooks.onTutorial && this.hooks.onTutorial(this.tutorial, this.levelN);
  }

  skipTutorial() {
    if (!this.tutorial) return;
    this.tutorial = null;
    this.hooks.onTutorial && this.hooks.onTutorial(null, this.levelN);
  }

  /* ================= 渲染 ================= */

  render() {
    const ctx = this.ctx;
    const W = CFG.designWidth, H = CFG.designHeight;
    ctx.save();
    ctx.setTransform(this.dpr * this.scale, 0, 0, this.dpr * this.scale, 0, 0);

    drawBackground(ctx, W, H, this.time);

    /* 屏幕震动 */
    if (this.shake > 0.2) ctx.translate(rand(-this.shake, this.shake), rand(-this.shake, this.shake));

    if (this.levelData) {
      drawBoard(ctx, this.board.x, this.board.y, this.board.w, this.board.h);

      const sel = this.state === STATE.PLAYING ? this.selected : null;

      /* 孔位（全部：螺丝孔 + 装饰孔） */
      for (const h of this.holes) {
        if (h.screwId) continue;   // 有螺丝的孔由螺丝自己表现
        drawHole(ctx, h.x, h.y, h.r);
      }

      /* 有选中螺丝时：高亮所有可用空孔，引导玩家放置 */
      if (sel) {
        const pulse = 0.5 + Math.sin(this.time * 5.2) * 0.5;
        for (const h of this.holes) {
          if (!this.holeAvailable(h)) continue;
          ctx.save();
          ctx.strokeStyle = 'rgba(255,214,110,' + (0.45 + pulse * 0.4) + ')';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(h.x, h.y, h.r + 5 + pulse * 3, 0, Math.PI * 2);
          ctx.stroke();
          ctx.globalAlpha = 0.22 + pulse * 0.18;
          ctx.fillStyle = '#ffe9a0';
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r + 2, 0, Math.PI * 2); ctx.fill();
          ctx.restore();
        }
        /* 选中螺丝的脉冲提示环 */
        ctx.save();
        ctx.strokeStyle = 'rgba(255,232,160,' + (0.7 - pulse * 0.45) + ')';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sel.x, sel.y - this.cell * 0.18, sel.r + 8 + pulse * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      /* 按层级从低到高绘制：每层先画该层木板，再画"顶层板是该层"的螺丝，
       * 更高层的木板随后覆盖上来 —— 视觉遮挡与逻辑遮挡完全一致 */
      for (let L = 0; L <= this.maxLayer; L++) {
        for (const p of this.planks) {
          if (p.state !== 'attached' || p.layer !== L) continue;
          this.drawPlankEntity(ctx, p);
        }
        for (const s of this.screws) {
          if (s.state !== 'in' || s.topLayer !== L) continue;
          const lift = s.selected ? this.cell * 0.18 : 0;
          drawScrew(ctx, s.x, s.y - lift, s.r, 0, s.spin, s.brass);
          /* 可选中的螺丝加微光呼吸（无选中时） */
          if (this.state === STATE.PLAYING && !this.screwCovered(s) && !sel) {
            ctx.save();
            ctx.globalAlpha = 0.16 + Math.sin(this.time * 2.6 + s.x) * 0.08;
            ctx.fillStyle = '#ffe9a0';
            ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 5, 0, Math.PI * 2); ctx.fill();
            ctx.restore();
          }
        }
      }

      /* 坠落中的木板（覆盖层，正在离场） */
      for (const p of this.planks) {
        if (p.state === 'falling') this.drawPlankEntity(ctx, p);
      }

      /* 飞行螺丝（弧线 + 地面投影，最上层） */
      for (const s of this.screws) {
        if (s.state !== 'flying') continue;
        const t = clamp(s.t, 0, 1);
        const gy = s.fy + (s.hole.y - s.fy) * t;
        ctx.save();
        ctx.globalAlpha = 0.2 * (1 - Math.sin(t * Math.PI) * 0.6);
        ctx.fillStyle = '#000';
        ctx.beginPath();
        ctx.ellipse(s.x, gy + 4, s.r * 0.8, s.r * 0.35, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        drawScrew(ctx, s.x, s.y, s.r, 0, s.spin, s.brass);
      }
    }

    /* 粒子 */
    this.particles.draw(ctx);

    /* 新手引导手指 */
    if (this.tutorial && this.state === STATE.PLAYING) {
      const t = this.tutorial;
      t.t += 1 / 60;
      const press = (Math.sin(t.t * 4.2) + 1) / 2;
      if (t.step === 0) {
        const s = this.screws.find((x) => x.state === 'in' && x.planks.length);
        if (s) {
          drawRipple(ctx, s.x, s.y, (t.t * 0.9) % 0.9);
          drawFinger(ctx, s.x + 22, s.y + 26, 1.15, press);
        }
      } else if (t.step === 1) {
        /* 放置阶段：手指指向一个可用空孔 */
        if (this.selected) {
          const target = this.holes.find((h) => h.deco && this.holeAvailable(h))
            || this.holes.find((h) => this.holeAvailable(h));
          if (target) {
            drawRipple(ctx, target.x, target.y, (t.t * 0.9) % 0.9);
            drawFinger(ctx, target.x + 22, target.y + 26, 1.15, press);
          }
        }
      }
    }

    ctx.restore();
  }

  drawPlankEntity(ctx, p) {
    const scale = p.popT > 0 ? 1 + Math.sin((0.18 - p.popT) / 0.18 * Math.PI) * 0.045 : 1;
    drawPlankShadow(ctx, p.x, p.y, p.w * scale, p.h * scale, p.angle);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);
    ctx.scale(scale, scale);
    drawPlank(ctx, p.w, p.h, p.style, p.seed);
    ctx.restore();
  }
}

export { STATE };
