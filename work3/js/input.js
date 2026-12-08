/**
 * input.js —— 输入模块
 * ---------------------------------------------------------------------------
 * 统一处理两类输入源：
 *   1. 键盘（桌面）
 *   2. 触屏虚拟按键（移动端）
 * 对外只暴露两个语义化接口：
 *   isDown(code)        某个键当前是否按住
 *   isJustPressed(code) 某个键是否在本帧被"按下"（边沿触发）
 */
(function (BNB) {
  'use strict';

  // 需要阻止浏览器默认行为的按键（防止方向键滚屏、空格滚页）
  var BLOCKED = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'
  ]);

  function Input() {
    this.keyDown = new Set();    // 键盘按住的物理按键
    this.virtualDown = new Set(); // 触屏按住的虚拟按键
    this.keyPressed = new Set(); // 本帧刚按下的键盘按键
    this.virtualPressed = new Set(); // 本帧刚按下的虚拟按键
  }

  /** 当前是否按住 */
  Input.prototype.isDown = function (code) {
    return this.keyDown.has(code) || this.virtualDown.has(code);
  };

  /** 本帧是否刚刚按下（用于放炸弹这类"一次性"动作） */
  Input.prototype.isJustPressed = function (code) {
    return this.keyPressed.has(code) || this.virtualPressed.has(code);
  };

  /**
   * 读取方向输入
   * @param {{up:string,down:string,left:string,right:string}} controls 按键映射
   * @returns {{x:number,y:number}|null} 归一化方向，无输入时返回 null
   */
  Input.prototype.getDir = function (controls) {
    var x = 0;
    var y = 0;

    if (this.isDown(controls.left)) x -= 1;
    if (this.isDown(controls.right)) x += 1;
    if (this.isDown(controls.up)) y -= 1;
    if (this.isDown(controls.down)) y += 1;

    if (x === 0 && y === 0) return null;

    // 同时按下两个方向时，本作不允许斜着走：优先保留水平方向
    if (x !== 0 && y !== 0) return { x: x, y: 0 };

    return { x: x, y: y };
  };

  /** 每帧末尾调用：清空"本帧刚按下"的记录 */
  Input.prototype.endFrame = function () {
    this.keyPressed.clear();
    this.virtualPressed.clear();
  };

  /** 绑定键盘事件 */
  Input.prototype.bindKeyboard = function () {
    var self = this;

    window.addEventListener('keydown', function (e) {
      if (BLOCKED.has(e.code)) e.preventDefault();
      if (e.repeat) return; // 忽略系统的自动重复，保证边沿触发准确

      self.keyDown.add(e.code);
      self.keyPressed.add(e.code);
    });

    window.addEventListener('keyup', function (e) {
      self.keyDown.delete(e.code);
    });

    // 窗口失焦时清空所有按键，避免"按键卡住"
    window.addEventListener('blur', function () {
      self.keyDown.clear();
      self.virtualDown.clear();
    });
  };

  /**
   * 绑定触屏虚拟按键
   * @param {HTMLElement} root 包含所有 [data-key] 按钮的容器
   */
  Input.prototype.bindTouch = function (root) {
    if (!root) return;
    var self = this;

    var buttons = root.querySelectorAll('[data-key]');

    Array.prototype.forEach.call(buttons, function (btn) {
      var code = btn.getAttribute('data-key');

      var press = function (e) {
        e.preventDefault();
        btn.classList.add('active');
        self.virtualDown.add(code);
        self.virtualPressed.add(code);
      };

      var release = function () {
        btn.classList.remove('active');
        self.virtualDown.delete(code);
      };

      // 用 Pointer 事件统一鼠标 / 触摸 / 触控笔
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
      // 长按不弹出系统菜单
      btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    });
  };

  BNB.Input = Input;
})(window.BNB = window.BNB || {});
