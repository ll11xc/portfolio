/**
 * enemy.js —— 敌人 AI 模块
 * ---------------------------------------------------------------------------
 * AI 策略（简单但有效）：
 *   1. 每到达一个格子做一次决策
 *   2. 如果自己站在炸弹爆炸范围内 → 优先逃向安全格
 *   3. 否则有一定概率朝最近玩家方向靠近
 *   4. 否则保持原方向（惯性），撞墙则随机换向
 * 敌人同样采用"格子 + 插值"的移动模型，与玩家一致。
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  // 四个可移动方向
  var DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]];

  /**
   * @param {number} cx 出生列
   * @param {number} cy 出生行
   */
  function Enemy(cx, cy) {
    this.cx = cx;
    this.cy = cy;
    this.tx = cx;
    this.ty = cy;
    this.moving = false;
    this.progress = 0;

    // 初始随机朝向
    var d = DIRS[Math.floor(Math.random() * DIRS.length)];
    this.dir = { x: d[0], y: d[1] };

    this.speed = C.ENEMY_SPEED;
    this.alive = true;
    this.thinkTimer = 0;     // 决策冷却，避免每帧都算
    this.animTime = Math.random() * 6; // 渲染用的待机动画相位
  }

  /** 从候选数组中随机取一个 */
  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  /**
   * 判断某格是否被火焰或"即将爆炸的范围"覆盖
   * 敌人会主动躲开这些格子
   */
  function isDangerous(game, x, y) {
    if (game.isFire(x, y)) return true;     // 当前有火焰
    if (game.isBlastZone(x, y)) return true; // 在未爆炸炸弹的覆盖范围内
    return false;
  }

  /**
   * 列出当前格可以走的四个方向（排除墙、砖、炸弹、危险格）
   */
  Enemy.prototype.options = function (game) {
    var list = [];
    for (var i = 0; i < DIRS.length; i++) {
      var dx = DIRS[i][0];
      var dy = DIRS[i][1];
      var nx = this.cx + dx;
      var ny = this.cy + dy;

      if (!BNB.Map.isFree(nx, ny)) continue; // 墙或砖
      if (game.bombAt(nx, ny)) continue;     // 炸弹
      if (isDangerous(game, nx, ny)) continue; // 火焰 / 爆炸范围
      list.push({ x: dx, y: dy });
    }
    return list;
  };

  /**
   * 做一次移动决策
   */
  Enemy.prototype.think = function (game) {
    var opts = this.options(game);
    if (opts.length === 0) return; // 无路可走，原地等待下一次决策

    var chosen = null;

    // ---- 情况 A：自己脚下已处于危险中 → 优先逃命 ----
    if (isDangerous(game, this.cx, this.cy)) {
      chosen = pick(opts);
    } else {
      // ---- 情况 B：有概率朝最近的玩家靠近 ----
      var target = game.nearestPlayer(this.cx, this.cy);
      var toward = [];

      if (target) {
        if (target.cx > this.cx) toward.push({ x: 1, y: 0 });
        else if (target.cx < this.cx) toward.push({ x: -1, y: 0 });
        if (target.cy > this.cy) toward.push({ x: 0, y: 1 });
        else if (target.cy < this.cy) toward.push({ x: 0, y: -1 });
      }

      // 只保留当前可走的方向
      var towardOK = toward.filter(function (d) {
        return opts.some(function (o) { return o.x === d.x && o.y === d.y; });
      });

      if (towardOK.length > 0 && Math.random() < 0.55) {
        chosen = pick(towardOK);
      } else {
        // ---- 情况 C：保持惯性，70% 继续原方向 ----
        var same = opts.filter(function (d) {
          return d.x === this.dir.x && d.y === this.dir.y;
        }, this)[0];

        if (same && Math.random() < 0.7) chosen = same;
        else chosen = pick(opts);
      }
    }

    if (chosen) {
      this.dir = chosen;
      this.tx = this.cx + chosen.x;
      this.ty = this.cy + chosen.y;
      this.moving = true;
      this.progress = 0;
    }
  };

  /**
   * 每帧更新
   */
  Enemy.prototype.update = function (dt, game) {
    if (!this.alive) return;
    this.animTime += dt;

    if (this.moving) {
      // 推进插值动画
      this.progress += this.speed * dt;
      if (this.progress >= 1) {
        this.cx = this.tx;
        this.cy = this.ty;
        this.progress = 0;
        this.moving = false;
      }
    } else {
      // 静止时按冷却频率做决策
      this.thinkTimer -= dt;
      if (this.thinkTimer <= 0) {
        this.thinkTimer = 0.12;
        this.think(game);
      }
    }
  };

  /** 敌人当前占据某格（移动中出发格与目标格都算） */
  Enemy.prototype.occupiesCell = function (x, y) {
    if (!this.alive) return false;
    if (this.cx === x && this.cy === y) return true;
    if (this.moving && this.tx === x && this.ty === y) return true;
    return false;
  };

  /** 渲染用像素坐标（格子中心） */
  Enemy.prototype.pixel = function () {
    var gx = this.cx + (this.tx - this.cx) * this.progress;
    var gy = this.cy + (this.ty - this.cy) * this.progress;
    return {
      x: (gx + 0.5) * C.TILE,
      y: (gy + 0.5) * C.TILE
    };
  };

  BNB.Enemy = Enemy;
})(window.BNB = window.BNB || {});
