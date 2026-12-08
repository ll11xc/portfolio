/**
 * explosion.js —— 爆炸火焰模块
 * ---------------------------------------------------------------------------
 * 一次爆炸由若干格子组成，存活 EXPLOSION_TIME 毫秒。
 * 火焰期间对站在格子上的玩家 / 敌人造成伤害。
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  /**
   * @param {Set<string>} cells 覆盖的格子集合（key 形如 "3,5"）
   */
  function Explosion(cells) {
    this.cells = cells;
    this.maxLife = C.EXPLOSION_TIME;
    this.life = C.EXPLOSION_TIME;
  }

  /** 推进火焰存活时间 */
  Explosion.prototype.update = function (dt) {
    this.life -= dt * 1000;
  };

  /** 是否仍然存活 */
  Explosion.prototype.alive = function () {
    return this.life > 0;
  };

  /** 生命周期比例 0→1，用于火焰的放大与淡出动画 */
  Explosion.prototype.ratio = function () {
    return 1 - this.life / this.maxLife;
  };

  /** 判断某格是否被本次火焰覆盖 */
  Explosion.prototype.has = function (x, y) {
    return this.cells.has(x + ',' + y);
  };

  BNB.Explosion = Explosion;
})(window.BNB = window.BNB || {});
