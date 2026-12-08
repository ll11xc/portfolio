/**
 * player.js —— 玩家角色模块
 * ---------------------------------------------------------------------------
 * 移动模型说明（重要）：
 *   角色始终"占据一个格子"。按下方向键时，若目标格可走，则开始一段
 *   从当前格到目标格的平滑插值动画，动画结束后逻辑格更新。
 *   这样做的好处是永不卡墙角、判定完全基于格子系统，实现简单可靠。
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  /**
   * @param {Object} opts
   *   id       玩家编号（0 或 1）
   *   name     显示名
   *   color    角色颜色
   *   controls 按键映射 { up, down, left, right, bomb }
   *   lives    初始生命
   *   cx, cy   出生格
   */
  function Player(opts) {
    this.id = opts.id;
    this.name = opts.name;
    this.color = opts.color;
    this.controls = opts.controls;
    this.spawn = { cx: opts.cx, cy: opts.cy };
    this.lives = opts.lives;
    this.reset();
  }

  /**
   * 重置角色状态（位置、属性、无敌、死亡标记）
   * 注意：不会重置 lives，生命由构造或外部逻辑管理
   */
  Player.prototype.reset = function () {
    // ---- 位置与移动 ----
    this.cx = this.spawn.cx;       // 当前逻辑格
    this.cy = this.spawn.cy;
    this.tx = this.cx;             // 移动目标格
    this.ty = this.cy;
    this.moving = false;           // 是否正在格间移动
    this.progress = 0;             // 移动插值进度 0→1
    this.dir = { x: 0, y: 1 };     // 朝向（用于绘制眼睛）

    // ---- 属性 ----
    this.bombs = 1;                // 同时可放的炸弹数
    this.power = 1;                // 火力等级
    this.speed = C.PLAYER_SPEED;   // 移动速度（格/秒）

    // ---- 状态 ----
    this.invincible = 0;           // 无敌剩余毫秒
    this.dead = false;
  };

  /**
   * 判断目标格能否进入
   * 条件：地图上是空地，且没有炸弹占据
   */
  Player.prototype.canEnter = function (x, y, game) {
    if (!BNB.Map.isFree(x, y)) return false;
    if (game.bombAt(x, y)) return false;
    return true;
  };

  /** 玩家当前是否占据某格（移动过程中出发格与目标格都算） */
  Player.prototype.occupiesCell = function (x, y) {
    if (this.dead) return false;
    if (this.cx === x && this.cy === y) return true;
    if (this.moving && this.tx === x && this.ty === y) return true;
    return false;
  };

  /**
   * 每帧更新
   * @param {number} dt 距上一帧的秒数
   * @param {BNB.Input} input 输入管理器
   * @param {BNB.Game} game 游戏主控
   */
  Player.prototype.update = function (dt, input, game) {
    if (this.dead) return;

    // ---- 无敌计时 ----
    if (this.invincible > 0) {
      this.invincible = Math.max(0, this.invincible - dt * 1000);
    }

    // ---- 推进格间移动动画 ----
    if (this.moving) {
      this.progress += this.speed * dt; // speed 单位是"格/秒"
      if (this.progress >= 1) {
        // 到达目标格
        this.cx = this.tx;
        this.cy = this.ty;
        this.progress = 0;
        this.moving = false;
      }
    }

    // ---- 处于静止状态时才接受新的移动输入 ----
    if (!this.moving) {
      var dir = input.getDir(this.controls);
      if (dir) {
        this.dir = dir;
        var nx = this.cx + dir.x;
        var ny = this.cy + dir.y;
        if (this.canEnter(nx, ny, game)) {
          this.tx = nx;
          this.ty = ny;
          this.moving = true;
          this.progress = 0;
        }
      }
    }

    // ---- 放置炸弹（边沿触发：按下瞬间只触发一次） ----
    if (input.isJustPressed(this.controls.bomb)) {
      this.placeBomb(game);
    }
  };

  /**
   * 在当前所在格放置炸弹
   * 限制：该格已有炸弹 / 自己的炸弹数已达上限时不可放
   */
  Player.prototype.placeBomb = function (game) {
    if (this.dead) return;

    var x = this.cx;
    var y = this.cy;

    if (game.bombAt(x, y)) return; // 格子上已有炸弹

    // 统计自己尚未爆炸的炸弹数量
    var mine = 0;
    for (var i = 0; i < game.bombs.length; i++) {
      if (game.bombs[i].ownerId === this.id && !game.bombs[i].exploded) mine++;
    }
    if (mine >= this.bombs) return;

    game.addBomb(x, y, this.power, this.id);
  };

  /**
   * 受到伤害
   * 处于无敌状态或已死亡时直接忽略
   */
  Player.prototype.takeHit = function () {
    if (this.dead || this.invincible > 0) return;

    this.lives--;
    if (BNB.Sfx) BNB.Sfx.hurt();

    if (this.lives <= 0) {
      this.lives = 0;
      this.dead = true;
    } else {
      // 未死亡：进入短暂无敌并闪烁
      this.invincible = C.INVINCIBLE_TIME;
    }
  };

  /**
   * 计算当前渲染用的像素坐标（格子中心）
   * @returns {{x:number, y:number}}
   */
  Player.prototype.pixel = function () {
    var gx = this.cx + (this.tx - this.cx) * this.progress;
    var gy = this.cy + (this.ty - this.cy) * this.progress;
    return {
      x: (gx + 0.5) * C.TILE,
      y: (gy + 0.5) * C.TILE
    };
  };

  BNB.Player = Player;
})(window.BNB = window.BNB || {});
