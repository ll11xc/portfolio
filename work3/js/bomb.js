/**
 * bomb.js —— 炸弹模块
 * ---------------------------------------------------------------------------
 * 炸弹放在格子交点上（占据一个完整格子），引爆前会倒计时。
 * 玩家 / 敌人都无法穿过炸弹所在格子，但刚放下炸弹的角色可以走出去（走出去后不能再回来）。
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  /**
   * @param {number} cx 所在列
   * @param {number} cy 所在行
   * @param {number} power 火力等级（爆炸延伸格数）
   * @param {number} ownerId 放置者 id（用于限制同时存在的炸弹数）
   */
  function Bomb(cx, cy, power, ownerId) {
    this.cx = cx;
    this.cy = cy;
    this.power = power;
    this.ownerId = ownerId;
    this.timer = C.BOMB_TIMER; // 剩余引信时间（毫秒）
    this.exploded = false;     // 是否已经爆炸（防止重复触发）
  }

  /**
   * 推进引信倒计时
   * @returns {boolean} 是否已到引爆时间
   */
  Bomb.prototype.update = function (dt) {
    this.timer -= dt * 1000;
    return this.timer <= 0;
  };

  /** 引信进度 0→1，用于渲染闪烁节奏 */
  Bomb.prototype.ratio = function () {
    return 1 - this.timer / C.BOMB_TIMER;
  };

  BNB.Bomb = Bomb;
})(window.BNB = window.BNB || {});
