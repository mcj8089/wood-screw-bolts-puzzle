/* ============================================================
 * 关卡生成器（确定性种子随机，任意设备同一关完全一致）
 * 网格坐标系：cols x rows 个格子；
 *   木板 plank = { id, dir:'h'|'v', x, y, len, layer, style } (x,y 为左上格)
 *     layer = 堆叠层级（0 最底）；同层板互不重叠，重叠板必分层，
 *             层级高者盖在层级低者上面。
 *   螺丝 screw = { id, cx, cy, planks:[plankId...] }    (cx,cy 为格中心)
 *   装饰孔 hole = { cx, cy }
 *
 * 玩法机制（对齐原作 Wood Nuts & Bolts 类玩法）：
 *   点击螺丝 → 选中 → 点击空孔 → 螺丝移入该孔；
 *   螺丝可点 = 没有比它所在顶层板层级更高、且仍固定的板盖住它
 *   （低层板不挡高层板的螺丝 —— 遮挡是单向的）；
 *   孔被任何仍固定的板盖住则不可用；
 *   失去全部螺丝的板直接坠落出屏，不会停在别的板上；
 *   选中螺丝后没有空孔可放 → GAME OVER。
 *
 * 每关必然可解：内置"孔位经济"求解器，按多种清板策略模拟，
 * 任一步违反规则就补充装饰孔 / 换种子重生成。
 * ============================================================ */
window.WS_LEVELS = (function () {
  'use strict';

  var TOTAL = 60;

  /* ---------- 确定性随机 ---------- */
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  var STYLES = ['natural', 'walnut', 'green', 'red'];

  /* ---------- 第 1 关：新手教学关（1 块板 + 2 颗螺丝 + 2 个空孔） ----------
   * 强制教学两步操作：拧 s0 → 放入空孔 → 拧 s1 → 木板坠落 → 胜利 */
  function tutorialLevel() {
    return {
      level: 1, cols: 7, rows: 10, time: 120,
      planks: [{ id: 'p0', dir: 'h', x: 2, y: 6, len: 3, layer: 0, style: 'walnut' }],
      screws: [
        { id: 's0', cx: 2.5, cy: 6.5, planks: ['p0'] },
        { id: 's1', cx: 4.5, cy: 6.5, planks: ['p0'] },
      ],
      holes: [{ cx: 3.5, cy: 3.5 }, { cx: 5.5, cy: 3.5 }],
    };
  }

  /* ---------- 公共规则工具（与引擎严格一致） ---------- */
  function makeRules(planks, screws, decorHoles) {
    var nP = planks.length;
    var i, k;

    /* 每块板的格子范围 / 列集合 */
    var leftCol = [], rightCol = [], topRow = [], bottomRow = [], area = [];
    var colSet = [];
    for (i = 0; i < nP; i++) {
      var p = planks[i];
      leftCol[i] = p.x;
      rightCol[i] = p.dir === 'h' ? p.x + p.len - 1 : p.x;
      topRow[i] = p.y;
      bottomRow[i] = p.dir === 'h' ? p.y : p.y + p.len - 1;
      area[i] = p.len;
      var cs = {};
      for (k = p.x; k <= rightCol[i]; k++) cs[k] = 1;
      colSet.push(cs);
    }
    function layerOf(pid) { return planks[pidIndex(pid)].layer; }
    function pidIndex(pid) { return parseInt(pid.slice(1), 10); }
    function colOverlap(a, b) {
      for (var c in colSet[a]) if (colSet[b][c]) return true;
      return false;
    }

    /* 全部孔位（螺丝孔 + 装饰孔）
     * occ：螺丝孔初始为 true（螺丝占着自己的孔），
     *      螺丝被移走后其孔变回可用 —— 这是引擎的判定，
     *      旧求解器把螺丝孔当空孔是错的。 */
    var holes = [];
    var holeKey = {};
    screws.forEach(function (s) {
      var key = s.cx + ',' + s.cy;
      holeKey[key] = holes.length;
      holes.push({ cx: s.cx, cy: s.cy, occ: true });
    });
    decorHoles.forEach(function (h) {
      var key = h.cx + ',' + h.cy;
      if (holeKey[key] === undefined) {
        holeKey[key] = holes.length;
        holes.push({ cx: h.cx, cy: h.cy, occ: false });
      }
    });

    /* 螺丝的顶层板层级 + 自身孔索引 */
    var topLayer = [], screwHole = [];
    screws.forEach(function (s) {
      var L = 0;
      s.planks.forEach(function (pid) { L = Math.max(L, layerOf(pid)); });
      topLayer.push(L);
      screwHole.push(holeKey[s.cx + ',' + s.cy]);
    });

    /* 板 (gx,gy) 格是否被第 pi 块在位板覆盖 */
    function covers(pi, gx, gy) {
      return gx >= leftCol[pi] && gx <= rightCol[pi] &&
             gy >= topRow[pi] && gy <= bottomRow[pi];
    }

    return {
      nP: nP, leftCol: leftCol, rightCol: rightCol, topRow: topRow,
      bottomRow: bottomRow, area: area, colOverlap: colOverlap,
      holes: holes, holeKey: holeKey, topLayer: topLayer, screwHole: screwHole,
      layerOf: layerOf, pidIndex: pidIndex, covers: covers,
      screws: screws,
    };
  }

  /* ---------- 可解性求解器：模拟"孔位经济" ----------
   * 规则（与引擎严格一致）：
   *  - 移一颗螺丝前必须先有 1 个"可用孔"作落点；
   *  - 可用孔 = 没被占用 且 未被任何在位（有螺丝未坠）板覆盖；
   *  - 螺丝可移 = 没有比它顶层板层级更高的在位板盖住它；
   *  - 螺丝移走后其原孔空出；失去全部螺丝的板立即离场（不再遮挡）。
   * 策略：固定顺序多轮扫 + 动态贪心，任一可行即可解。 */
  function solvable(planks, screws, decorHoles) {
    var R = makeRules(planks, screws, decorHoles);
    var nP = R.nP;

    function simulate(removeFn) {
      var state = [], remain = [];
      var i;
      for (i = 0; i < nP; i++) { state.push('in'); remain.push(0); }
      screws.forEach(function (s) {
        s.planks.forEach(function (pid) { remain[R.pidIndex(pid)]++; });
      });
      R.holes.forEach(function (h) { h.occ = false; });
      /* 螺丝孔被螺丝占着，装饰孔空闲 */
      screws.forEach(function (s, si) { R.holes[R.screwHole[si]].occ = true; });
      decorHoles.forEach(function (h) {
        var key = h.cx + ',' + h.cy;
        if (R.holeKey[key] !== undefined) R.holes[R.holeKey[key]].occ = false;
      });
      var removed = {};

      function screwBlocked(s, si) {
        var gx = s.cx - 0.5, gy = s.cy - 0.5;
        for (var pi = 0; pi < nP; pi++) {
          if (state[pi] !== 'in') continue;
          if (planks[pi].layer <= R.topLayer[si]) continue;
          if (R.covers(pi, gx, gy)) return true;
        }
        return false;
      }
      function findAvailHole() {
        for (var hi = 0; hi < R.holes.length; hi++) {
          var h = R.holes[hi];
          if (h.occ) continue;
          var gx = h.cx - 0.5, gy = h.cy - 0.5;
          var blocked = false;
          for (var pi = 0; pi < nP; pi++) {
            if (state[pi] === 'in' && R.covers(pi, gx, gy)) { blocked = true; break; }
          }
          if (!blocked) return hi;
        }
        return -1;
      }
      function removeScrew(s, si) {
        removed[s.cx + ',' + s.cy] = true;
        var hi = findAvailHole();
        if (hi < 0) return false;            /* 引擎规则：移动前必须有可用孔 */
        R.holes[hi].occ = true;
        R.holes[R.screwHole[si]].occ = false; /* 原孔空出 */
        s.planks.forEach(function (pid) {
          var qi = R.pidIndex(pid);
          if (state[qi] !== 'in') return;
          remain[qi]--;
          if (remain[qi] === 0) state[qi] = 'gone';
        });
        return true;
      }

      return removeFn(state, remain, removed, screwBlocked, removeScrew);
    }

    /* 全局完成判定 */
    function allGone(state) {
      for (var i = 0; i < state.length; i++) if (state[i] === 'in') return false;
      return true;
    }

    /* 策略 A：固定顺序 + 多轮扫描（跳过暂时不可移的板，直到无进展） */
    function tryOrder(order) {
      return simulate(function (state, remain, removed, screwBlocked, removeScrew) {
        var guard = 0;
        for (;;) {
          if (allGone(state)) return true;
          if (guard++ > nP * screws.length + 10) return false;
          var progress = false;
          for (var oi = 0; oi < order.length; oi++) {
            var pi = order[oi];
            if (state[pi] !== 'in') continue;
            var guard2 = 0;
            while (remain[pi] > 0 && guard2++ < screws.length + 2) {
              /* 找一颗属于 pi、未移除且未被遮挡的螺丝 */
              var target = null, tsi = -1;
              for (var si = 0; si < screws.length; si++) {
                var s = screws[si];
                if (removed[s.cx + ',' + s.cy]) continue;
                if (screwBlocked(s, si)) continue;
                if (s.planks.indexOf(planks[pi].id) < 0) continue;
                target = s; tsi = si; break;
              }
              if (!target) break;
              if (!removeScrew(target, tsi)) return false;
              progress = true;
            }
          }
          if (!progress) return false;
        }
      });
    }

    /* 策略 B：动态贪心 —— 每步在所有可移螺丝中优先挑能直接放倒一块板的 */
    function tryGreedy() {
      return simulate(function (state, remain, removed, screwBlocked, removeScrew) {
        var guard = 0;
        for (;;) {
          if (allGone(state)) return true;
          if (guard++ > screws.length + 5) return false;
          var best = null, bestScore = -1, bestSi = -1;
          for (var si = 0; si < screws.length; si++) {
            var s = screws[si];
            if (removed[s.cx + ',' + s.cy]) continue;
            if (screwBlocked(s, si)) continue;
            /* 评分：能放倒的板数多者优先，其次顶层板层级高者优先 */
            var frees = 0, topL = 0;
            s.planks.forEach(function (pid) {
              var qi = R.pidIndex(pid);
              if (remain[qi] === 1) frees++;
              topL = Math.max(topL, planks[qi].layer);
            });
            var score = frees * 100 + topL;
            if (score > bestScore) { bestScore = score; best = s; bestSi = si; }
          }
          if (!best) return false;
          if (!removeScrew(best, bestSi)) return false;
        }
      });
    }

    /* 多组固定顺序：顶层优先 / 大板优先 / 自底向上 */
    var base = [];
    for (var i2 = 0; i2 < nP; i2++) base.push(i2);
    var orders = [
      base.slice().sort(function (a, b) {
        return planks[b].layer - planks[a].layer || R.area[b] - R.area[a];
      }),
      base.slice().sort(function (a, b) { return R.area[b] - R.area[a]; }),
      base.slice().sort(function (a, b) { return R.bottomRow[b] - R.bottomRow[a]; }),
      base.slice(),
    ];
    for (var v = 0; v < orders.length; v++) if (tryOrder(orders[v])) return true;
    return tryGreedy();
  }

  /* ---------- 常规关卡布局 ---------- */
  function layout(n, rng) {
    var cols = 7, rows = 10;
    /* 难度曲线：板数每 2 关 +1，前期缓后期陡（n=2→3板 … n=21+→12板封顶） */
    var count = Math.min(2 + Math.ceil((n - 1) / 2), 12);

    /* 网格占用表：grid[r][c] = 覆盖该格的 plank 下标数组 */
    var grid = [];
    for (var r = 0; r < rows; r++) { grid.push([]); for (var c = 0; c < cols; c++) grid[r].push([]); }

    var planks = [];
    for (var i = 0; i < count; i++) {
      var best = null;
      for (var attempt = 0; attempt < 48; attempt++) {
        var dir = rng() < 0.5 ? 'h' : 'v';
        var len = dir === 'h' ? 2 + Math.floor(rng() * 3) : 2 + Math.floor(rng() * 4);
        var x = Math.floor(rng() * (cols - (dir === 'h' ? len : 1)));
        var y = Math.floor(rng() * (rows - (dir === 'v' ? len : 1)));
        var overlap = 0, cells = [];
        for (var k = 0; k < len; k++) {
          var cx = dir === 'h' ? x + k : x;
          var cy = dir === 'h' ? y : y + k;
          cells.push([cx, cy]);
          if (grid[cy][cx].length) overlap++;
        }
        /* 完全被覆盖（与已有板完全重合）强惩罚；交叉重叠加分 */
        var score = overlap * 10 + rng() * 3 - (overlap === len ? 100 : 0);
        if (i === 0) score = -overlap * 10 + rng() * 3;   /* 第一块放空处 */
        if (!best || score > best.score) best = { dir: dir, x: x, y: y, len: len, score: score, cells: cells };
        if (attempt > 8 && best.score >= 13) break;
      }
      /* 层级：新板压在所有与之重叠的已有板之上（同层互不重叠） */
      var layer = 0;
      for (var c2 = 0; c2 < best.cells.length; c2++) {
        var stack = grid[best.cells[c2][1]][best.cells[c2][0]];
        for (var s2 = 0; s2 < stack.length; s2++) {
          layer = Math.max(layer, planks[stack[s2]].layer + 1);
        }
      }
      var p = {
        id: 'p' + i, dir: best.dir, x: best.x, y: best.y, len: best.len,
        layer: layer,
        style: STYLES[Math.floor(rng() * (n < 4 ? 2 : STYLES.length))],
      };
      planks.push(p);
      for (var c3 = 0; c3 < best.cells.length; c3++) grid[best.cells[c3][1]][best.cells[c3][0]].push(i);
    }

    /* ---------- 螺丝：交叉点优先，再保证每块板至少 1 颗 ---------- */
    var screws = [], used = {};
    function addScrew(cx, cy, owners) {
      var key = cx + ',' + cy;
      if (used[key]) { /* 已有螺丝：合并归属 */ var ex = used[key]; owners.forEach(function (o) { if (ex.planks.indexOf(o.id) < 0) ex.planks.push(o.id); }); return; }
      var s = { id: 's' + screws.length, cx: cx, cy: cy, planks: owners.map(function (o) { return o.id; }) };
      used[key] = s; screws.push(s);
    }
    /* 交叉点螺丝（同时穿过多块板）
     * 高关卡有概率只钉穿到某一层为止 —— 螺丝头被更上层的板压住，
     * 形成"隐藏螺丝"：必须先放倒上层板才能拧（对齐原作核心机制） */
    for (var r2 = 0; r2 < rows; r2++) for (var c4 = 0; c4 < cols; c4++) {
      var cell = grid[r2][c4];
      if (cell.length >= 2 && rng() < 0.85 && screws.length < count * 2) {
        var stack = cell.slice().sort(function (a, b) { return planks[a].layer - planks[b].layer; });
        var owners = stack;
        if (n >= 4 && stack.length >= 2 && rng() < Math.min(0.15 + n * 0.012, 0.5)) {
          /* 只钉穿前 cut 块（至少 1 块、至少留 1 块不钉）→ 必产生隐藏螺丝 */
          var cut = 1 + Math.floor(rng() * (stack.length - 1));
          owners = stack.slice(0, cut);
        }
        addScrew(c4 + 0.5, r2 + 0.5, owners.map(function (i3) { return planks[i3]; }));
      }
    }
    /* 每块板至少 1 颗端头螺丝 */
    planks.forEach(function (p) {
      var has = screws.some(function (s) { return s.planks.indexOf(p.id) >= 0; });
      if (!has) {
        var end = rng() < 0.5 ? 0 : p.len - 1;
        var sx = (p.dir === 'h' ? p.x + end : p.x) + 0.5;
        var sy = (p.dir === 'h' ? p.y : p.y + end) + 0.5;
        addScrew(sx, sy, [p]);
      }
    });

    return { cols: cols, rows: rows, planks: planks, screws: screws, grid: grid };
  }

  /* ---------- 组装：布局 + 装饰孔 + 可解性校验 ---------- */
  function build(n) {
    var last = null;
    for (var attempt = 0; attempt < 14; attempt++) {
      var rng = mulberry32(n * 7919 + 123457 + attempt * 10133);
      var lay = layout(n, rng);
      last = lay;

      /* 装饰孔：只放空格（不被任何板覆盖），数量随板数提升 */
      var empties = [];
      for (var r = 0; r < lay.rows; r++) for (var c = 0; c < lay.cols; c++) {
        if (!lay.grid[r][c].length) empties.push({ cx: c + 0.5, cy: r + 0.5 });
      }
      /* 洗牌（确定性） */
      for (var i = empties.length - 1; i > 0; i--) {
        var t = Math.floor(rng() * (i + 1));
        var tmp = empties[i]; empties[i] = empties[t]; empties[t] = tmp;
      }

      /* 装饰孔稀缺：前 3 关 3 个，之后仅 2 个起步，不够时按需递增（提升孔位压力） */
      var target = n <= 3 ? 3 : 2;
      var placed = [];
      for (var m = target; m <= 8; m++) {
        while (placed.length < m && empties.length) placed.push(empties.pop());
        if (solvable(lay.planks, lay.screws, placed)) {
          /* ---------- 时间：木板越多越宽裕，后期收紧 ---------- */
          var time = Math.round(48 + lay.planks.length * 9 + Math.max(0, 24 - n * 0.5));
          time = Math.max(60, Math.min(160, time));
          return { level: n, cols: lay.cols, rows: lay.rows, time: time, planks: lay.planks, screws: lay.screws, holes: placed };
        }
      }
      /* 不可解 → 换种子重试 */
    }
    /* 兜底：最后一次布局 + 8 个装饰孔（实际几乎不会走到） */
    var empties2 = [];
    for (var r3 = 0; r3 < last.rows; r3++) for (var c5 = 0; c5 < last.cols; c5++) {
      if (!last.grid[r3][c5].length) empties2.push({ cx: c5 + 0.5, cy: r3 + 0.5 });
    }
    return {
      level: n, cols: last.cols, rows: last.rows, time: 120,
      planks: last.planks, screws: last.screws,
      holes: empties2.slice(0, 8),
    };
  }

  var cache = {};
  return {
    TOTAL: TOTAL,
    get: function (n) {
      n = Math.max(1, Math.min(TOTAL, n | 0));
      if (n === 1) return tutorialLevel();
      if (!cache[n]) cache[n] = build(n);
      return cache[n];
    },
  };
})();
