/**
 * item.js —— 道具模块
 * ---------------------------------------------------------------------------
 * 三种道具：
 *   bomb  ：同时可放置的炸弹数 +1
 *   fire  ：火力（爆炸延伸格数）+1
 *   speed ：移动速度 +SPEED_STEP
 * 道具生成在软砖被炸毁的格子上，不阻挡角色移动。
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  /**
   * 道具实体
   * @param {number} cx 所在列
   * @param {number} cy 所在行
   * @param {string} type 'bomb' | 'fire' | 'speed'
   */
  function Item(cx, cy, type) {
    this.cx = cx;
    this.cy = cy;
    this.type = type;
    this.age = 0; // 存活时间（秒），用于渲染浮动动画
  }

  /** 每帧推进动画计时 */
  Item.prototype.update = function (dt) {
    this.age += dt;
  };

  /** 道具对应的展示名称，用于结算/提示 */
  Item.prototype.label = function () {
    if (this.type === 'bomb') return '炸弹 +1';
    if (this.type === 'fire') return '火力 +1';
    return '速度 +';
  };

  /**
   * 按权重随机生成一种道具类型
   * 炸弹 40% / 火力 40% / 速度 20%
   */
  Item.randomType = function () {
    var r = Math.random();
    if (r < 0.4) return 'bomb';
    if (r < 0.8) return 'fire';
    return 'speed';
  };

  BNB.Item = Item;
})(window.BNB = window.BNB || {});
