# Wood Screw · 拧螺丝拆木板

**在线体验 / Play online:** https://pipygames.com/games/wood-screw-bolts-puzzle-unscrew-screws-drop-all-planks-uc5t

拧螺丝这个品类今年一直是混休赛道的现金牛：`Screwdom` 靠它单月流水破过亿、累计接近 11 亿，`Happy Screw Trip 3D` 月流水做到两千多万人民币，国内的《打个螺丝》也冲上过微信小游戏畅玩榜前四。玩法简单到一句话能说完——把螺丝拧下来，木板自己掉下去。

这款是这个品类里最"轻"的一种做法：**零依赖、1.6MB、纯 Canvas 2D**，而且还能塞进一个 HTML 文件里。

![poster](./post.jpg)

## 技术上值得看的几处

### 1. 遮挡是单向的，这条规则决定了一切

```js
/* 堆叠规则（对齐原作 Wood Nuts & Bolts 类玩法）：
 *   - 木板带层级 layer：层级高者盖在层级低者上面，同层互不重叠
 *   - 遮挡是单向的：螺丝可点 = 没有【层级高于它顶层板】且仍固定
 *     的板盖住它（低层板不挡高层板的螺丝）
 *   - 孔被任何仍固定的板盖住则不可用
 *   - 失去全部螺丝的板直接坠落出屏（重力 + 摇摆），不会停在别的板上
 */
```

整套玩法就建在这四条上。注意第二条：遮挡是**单向**的，低层板永远不会挡住高层板的螺丝。如果不这么写，玩家会遇到"明明看得见却点不动"的憋屈，而这个品类的用户就是来解压的。

第四条也很关键——板子掉下去就直接掉出屏幕，不会停在别的板上堆成新障碍。少一条这样的约束，关卡就会自己长出无解的堆叠。

### 2. 它不是"点螺丝就消"，是"把螺丝搬到空孔"

大多数同类产品是点击即消除。这版多了一步：点螺丝只是**选中**，再点一个空孔才真正搬过去拧入。

```js
/* 判定规则：
 *   - 点击螺丝 → 仅选中（无动画，抬起高亮），可换选/再点取消
 *   - 点击空孔 → 播放动画把螺丝移过去拧入；螺丝离开原位后，
 *     失去全部螺丝的木板立即坠落
 *   - 被木板盖住的孔不可用；选中螺丝后没有空孔可放 → GAME OVER
 *   - 全部木板掉出画面 = 胜利；超时 / 无孔可放 / 死局 = 失败
 */
```

多这一步，游戏从"找螺丝"变成了"规划孔位"：空孔是稀缺资源，挪错一次可能就把自己堵死（`没有空孔可放 → GAME OVER`）。难度不是靠加木板数量，而是靠孔位变紧。

### 3. 木板和螺丝全是画出来的

```js
/* 核心美术：软木板 / 木板（4 种风格精绘） / 金属螺丝 / 螺孔
 * 全部程序化绘制：渐变、木纹、树结、倒角、投影、金属质感 */
export const PLANK_STYLES = {
  natural: { top: '#e2b06a', bottom: '#bd8a42', grain: 'rgba(120,74,22,0.55)', ... },
  walnut:  { top: '#9a6636', bottom: '#71431d', grain: 'rgba(56,30,8,0.60)',  ... },
  ...
};
```

没有一张木纹贴图。四种木材风格各是一组色值（顶面 / 底面 / 木纹 / 亮纹 / 端面 / 边线），画的时候按风格取色，再叠树结和投影。所以换一套木头只改这张表，包体也不会因为多一套皮肤而变大——这对 1.6MB 的体量来说不是小事。

### 4. 还能打成一个单文件

仓库根目录有个 `single.html`，573KB，把 CSS、引擎、美术、关卡、SDK 全内联进一个 HTML。双击就能玩，也能直接丢到任何支持单文件托管的地方。对于这类"点开就玩三分钟"的产品，发行路径越短越好。

## 技术栈 · Tech stack

- 引擎 / Engine: **原生 Canvas 2D**（无第三方引擎、无构建步骤、零 npm 依赖）
- 语言 / Language: **JavaScript（原生 ES Modules）+ HTML + CSS**，中英双语（`src/core/i18n.js`）
- 美术: 全程序化绘制（`src/art/wood.js` 木板四风格 + 螺丝/螺孔），零木纹贴图
- 玩法: `src/game/engine.js`（层级遮挡、选中-放置、坠落物理、死局判定、撤销、引导状态机）
- 发行: 目录版（`index.html`）+ 单文件版（`single.html`）
- 平台: `src/core/sdk.js`、`core/ads.js`、`core/analytics.js`、`core/domain-guard.js`

## 目录 · Layout

```
index.html            目录版入口
single.html           单文件版（全部内联，573KB）
config/               game.config.js · levels.js · locales.js · ads.config.js · domains.config.js
src/game/engine.js    玩法引擎：堆叠、遮挡、放置、坠落、胜负
src/art/              wood 木板与螺丝 · background · particles · icons · splash
src/core/             audio · ads · analytics · i18n · storage · utils · domain-guard
src/ui/ui.js          HUD、关卡选择、结算
assets/               音效与必要图片
```

## 开源协议 · License

**MIT License**，见 [LICENSE](./LICENSE)。

**使用时请注明来源 / Attribution required.** 复制、分发、修改、二次发布（含商用）都必须保留版权与许可声明，并注明来源：

- 项目 / Project: Wood Screw: Bolts Puzzle
- 作者 / Author: PipyGames（mcj8089）
- 原仓库 / Source: https://github.com/mcj8089/wood-screw-bolts-puzzle
- 在线体验 / Play: https://pipygames.com/games/wood-screw-bolts-puzzle-unscrew-screws-drop-all-planks-uc5t

去除版权声明、作者署名或来源链接的使用方式不被授权。
Removing the copyright notice, author credit or source link is not permitted.

## 本地运行 · Run locally

```bash
python -m http.server 8080
# 打开 http://localhost:8080
```

或者直接双击 `single.html`——那份是不需要服务器的。

> 不想搭环境就去 https://pipygames.com/games/wood-screw-bolts-puzzle-unscrew-screws-drop-all-planks-uc5t 直接玩。