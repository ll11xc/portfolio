/**
 * config.js —— 全局常量配置
 * ---------------------------------------------------------------------------
 * 所有"手感"参数集中在这里，想调难度 / 速度 / 掉落率，只改本文件即可。
 * 挂载到 window.BNB 命名空间，避免污染全局变量。
 */
(function (BNB) {
  'use strict';

  var CONFIG = {
    // ---------------- 棋盘尺寸 ----------------
    COLS: 15,   // 横向格子数（含四周外墙）
    ROWS: 13,   // 纵向格子数（含四周外墙）
    TILE: 40,   // 单个格子边长（逻辑像素），画布尺寸 = COLS*TILE x ROWS*TILE

    // ---------------- 时间（毫秒） ----------------
    BOMB_TIMER: 2500,       // 炸弹从放下到爆炸的引信时间
    EXPLOSION_TIME: 460,    // 火焰存在时长
    INVINCIBLE_TIME: 1300,  // 玩家受伤后的无敌时间

    // ---------------- 移动速度（单位：格/秒） ----------------
    PLAYER_SPEED: 5.2,      // 玩家基础速度
    ENEMY_SPEED: 2.7,       // 敌人基础速度
    SPEED_STEP: 0.7,        // 每颗加速道具提升的格/秒
    SPEED_MAX: 9.0,         // 速度上限

    // ---------------- 属性上限 ----------------
    BOMB_MAX: 8,            // 同时存在的炸弹数上限
    POWER_MAX: 8,           // 火力（爆炸延伸格数）上限

    // ---------------- 概率 ----------------
    BRICK_DENSITY: 0.72,    // 软砖块生成密度（0~1）
    ITEM_DROP_CHANCE: 0.34, // 软砖被炸毁后掉落道具的概率

    // ---------------- 开局配置 ----------------
    P1_START: { cx: 1, cy: 1 },                                   // 玩家 1 出生格
    P2_START: { cx: 13, cy: 11 },                                 // 玩家 2 出生格
    ENEMY_SPAWNS: [{ cx: 13, cy: 1 }, { cx: 1, cy: 11 }, { cx: 13, cy: 9 }], // 单人模式敌人出生点
    PLAYER_LIVES: 3,        // 单人模式生命
    DUEL_LIVES: 1,          // 对战模式生命（一击定胜负）

    // ---------------- 配色表 ----------------
    COLORS: {
      floorA: '#1b2233',      // 地砖 A
      floorB: '#192030',      // 地砖 B（棋盘格交错）
      wall: '#33415f',        // 硬墙主体
      wallTop: '#46587f',     // 硬墙高光面
      wallShadow: '#1a2236',  // 硬墙阴影
      brick: '#b96a3e',       // 软砖主体
      brickDark: '#8a4a28',   // 软砖缝隙
      bomb: '#151922',        // 炸弹主体
      bombLight: '#2c3444',   // 炸弹高光
      fuse: '#ffb020',        // 引信火花
      fireCore: '#fff6c2',    // 火焰内核
      fireMid: '#ffb020',     // 火焰中层
      fireEdge: '#ff4d2e',    // 火焰外缘
      itemBomb: '#ffcf5c',    // 道具：炸弹数
      itemFire: '#ff6b9d',    // 道具：火力
      itemSpeed: '#57e08d',   // 道具：速度
      player1: '#4ea8ff',
      player2: '#ff6b9d',
      enemy: '#a06bff',
      shadow: 'rgba(0, 0, 0, 0.35)'
    }
  };

  // 画布逻辑尺寸（渲染坐标系固定用它，再通过 CSS 缩放适配屏幕）
  CONFIG.CANVAS_W = CONFIG.COLS * CONFIG.TILE; // 600
  CONFIG.CANVAS_H = CONFIG.ROWS * CONFIG.TILE; // 520

  // 单人模式敌人数量
  CONFIG.ENEMY_COUNT = CONFIG.ENEMY_SPAWNS.length;

  BNB.CONFIG = CONFIG;
})(window.BNB = window.BNB || {});
