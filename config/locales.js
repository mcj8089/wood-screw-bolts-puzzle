/* ============================================================
 * 多语言文案：en / zh
 * 语言由 config/game.config.js 的 language 字段控制（en 默认）
 * 同一页面只渲染单一语言，禁止混排
 * ============================================================ */
window.WS_LOCALES = {
  en: {
    /* 开屏 */
    splash_tagline: 'Pipygames presents',
    splash_hint: 'Screwing things up...',

    /* 主菜单 */
    play: 'PLAY',
    howto: 'HOW TO PLAY',
    share: 'SHARE',
    resetSave: 'Reset progress',
    level: 'Level',
    bestLevel: 'Progress',

    /* 教程 / 引导 */
    tapToUnscrew: 'Tap a screw to select it',
    tapToPlace: 'Tap a hole to move it there',
    letPlanksFall: 'Let all the planks fall down',
    guideSkip: 'Skip',
    placeFirst: 'Pick an empty hole for the screw!',
    howto1: 'Tap a screw to select it — no need to unscrew.',
    howto2: 'Tap an empty hole — the screw flies over and the plank loses it.',
    howto3: 'A plank with no screws left falls down — that is the goal!',
    howto4: 'Holes hidden under planks cannot be used. No hole for a screw = game over!',
    howto5: 'Clear every plank before the timer runs out to win.',

    /* HUD */
    coins: 'Coins',
    paused: 'PAUSED',
    resumeGame: 'RESUME',
    restart: 'RESTART',
    quitToMenu: 'MAIN MENU',
    soundOn: 'Sound: ON',
    soundOff: 'Sound: OFF',
    undo: 'Undo',

    /* 结算 */
    levelCompleted: 'LEVEL COMPLETED',
    timeBonus: 'Time bonus',
    rewardCoins: '+{n} coins',
    nextLevel: 'NEXT LEVEL',
    levelFailed: 'LEVEL FAILED',
    outOfTime: 'Out of time!',
    noMovesLeft: 'No moves left!',
    noHolesLeft: 'No empty hole for the screw!',
    retry: 'RETRY',
    continue30: 'CONTINUE +30s',
    continueHint: 'for {n} coins',
    notEnoughCoins: 'Not enough coins',
    noMoreUndo: 'No undo left — {n} coins to refill',
    undoRefilled: 'Undo refilled!',

    /* 分享 */
    shareTitle: 'SHARE & CHALLENGE',
    shareNickname: 'Your nickname',
    shareGo: 'SHARE',
    shareText: 'invites you to play Wood Screw: Bolts Puzzle!',
    shareCopied: 'Link copied!',
    shareCardTip: 'Share card saved! Paste the link to your post.',
    shareNativeTip: 'Thanks for sharing!',

    /* 域名锁 */
    domainMsg: 'This game can only be played on pipygames.com',

    /* 通用 */
    ok: 'OK',
    cancel: 'CANCEL',
    back: 'BACK',
    tapAnywhere: 'Tap anywhere to continue',
  },

  zh: {
    splash_tagline: 'Pipygames 出品',
    splash_hint: '螺丝拧起来了……',

    play: '开始游戏',
    howto: '玩法说明',
    share: '分享',
    resetSave: '重置进度',
    level: '第',
    bestLevel: '进度',

    tapToUnscrew: '点击螺丝选中它',
    tapToPlace: '点击空孔把螺丝移过去',
    letPlanksFall: '让所有木板都掉下去',
    guideSkip: '跳过',
    placeFirst: '给螺丝选一个空孔！',
    howto1: '点击螺丝选中它——无需拧动动画。',
    howto2: '点击一个空孔，螺丝飞过去，木板随即失去它。',
    howto3: '没有螺丝固定的木板会掉下去——这正是目标！',
    howto4: '被木板盖住的孔无法使用。螺丝没有孔可放就输了！',
    howto5: '在倒计时结束前清空所有木板即可过关。',

    coins: '金币',
    paused: '已暂停',
    resumeGame: '继续游戏',
    restart: '重新开始',
    quitToMenu: '返回主页',
    soundOn: '音效：开',
    soundOff: '音效：关',
    undo: '撤销',

    levelCompleted: '关卡完成',
    timeBonus: '时间奖励',
    rewardCoins: '+{n} 金币',
    nextLevel: '下一关',
    levelFailed: '关卡失败',
    outOfTime: '时间到！',
    noMovesLeft: '没有可拧的螺丝了！',
    noHolesLeft: '没有空孔可以放螺丝了！',
    retry: '重新挑战',
    continue30: '续玩 +30秒',
    continueHint: '消耗 {n} 金币',
    notEnoughCoins: '金币不足',
    noMoreUndo: '撤销次数已用完——{n} 金币可补充',
    undoRefilled: '撤销已补充！',

    shareTitle: '分享挑战',
    shareNickname: '你的昵称',
    shareGo: '分享',
    shareText: '邀请你来玩 Wood Screw: Bolts Puzzle！',
    shareCopied: '链接已复制！',
    shareCardTip: '分享卡片已保存！把链接粘贴到帖子即可。',
    shareNativeTip: '感谢分享！',

    domainMsg: '本游戏仅能在 pipygames.com 游玩',

    ok: '确定',
    cancel: '取消',
    back: '返回',
    tapAnywhere: '点击任意处继续',
  },
};
