/**
 * main.js —— 游戏主控模块
 * ---------------------------------------------------------------------------
 * 职责：
 *   1. 组装游戏对象（玩家 / 敌人 / 炸弹 / 火焰 / 道具）
 *   2. 驱动固定逻辑的主循环（requestAnimationFrame）
 *   3. 处理菜单、结算界面与状态切换
 *   4. 处理画布自适应与 HUD 刷新
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  // ---------------- 按键映射 ----------------
  var CONTROLS = {
    p1: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', bomb: 'Space' },
    p2: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight', bomb: 'Enter' }
  };

  /** 按 id 取元素的简写 */
  function $(id) {
    return document.getElementById(id);
  }

  /* ==========================================================================
     游戏主控
     ========================================================================== */
  function Game() {
    // ---- 画布 ----
    this.canvas = $('game');
    this.ctx = this.canvas.getContext('2d');

    // ---- 输入 ----
    this.input = new BNB.Input();
    this.input.bindKeyboard();
    this.input.bindTouch($('touch'));

    // ---- 状态 ----
    this.state = 'menu';   // 'menu' | 'playing' | 'over'
    this.mode = 'solo';    // 'solo' | 'duel'
    this.time = 0;         // 全局时间（秒），用于动画
    this.result = null;

    // ---- 实体容器 ----
    this.players = [];
    this.enemies = [];
    this.bombs = [];
    this.explosions = [];
    this.items = [];

    // ---- 爆炸危险区缓存（惰性计算，避免每帧重算） ----
    this.blastDirty = true;
    this._blast = new Set();

    // ---- DOM 引用 ----
    this.ui = {
      hud: $('hud'),
      overlay: $('overlay'),
      panelMenu: $('panel-menu'),
      panelResult: $('panel-result'),
      resultTitle: $('result-title'),
      resultDesc: $('result-desc'),
      cardP2: $('card-p2'),
      mode: $('hud-mode'),
      extra: $('hud-extra'),
      p1: {
        lives: $('p1-lives'), bombs: $('p1-bombs'),
        power: $('p1-power'), speed: $('p1-speed')
      },
      p2: {
        lives: $('p2-lives'), bombs: $('p2-bombs'),
        power: $('p2-power'), speed: $('p2-speed')
      }
    };

    // 菜单背景先铺一张随机地图，避免空屏
    BNB.Map.generate();

    this.setupCanvas();
    this.bindUI();

    this.lastTs = performance.now();
    this._loop = this.loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  /* ------------------------- 画布与自适应 ------------------------- */

  Game.prototype.setupCanvas = function () {
    // 按设备像素比放大后备缓冲，保证高分屏清晰
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.canvas.width = C.CANVAS_W * dpr;
    this.canvas.height = C.CANVAS_H * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.fit();
    window.addEventListener('resize', this.fit.bind(this));
    window.addEventListener('orientationchange', this.fit.bind(this));
  };

  /**
   * 计算合适的显示尺寸：在可用空间内等比缩放，逻辑坐标始终是 600x520
   */
  Game.prototype.fit = function () {
    var hudH = this.ui.hud ? this.ui.hud.offsetHeight : 46;
    var touchEl = $('touch');
    var touchH = 0;
    if (touchEl && window.getComputedStyle(touchEl).display !== 'none') {
      touchH = touchEl.offsetHeight;
    }

    var availW = window.innerWidth - 24;
    var availH = window.innerHeight - hudH - touchH - 44;

    var scale = Math.min(availW / C.CANVAS_W, availH / C.CANVAS_H, 1.5);
    scale = Math.max(scale, 0.35);

    this.canvas.style.width = Math.round(C.CANVAS_W * scale) + 'px';
    this.canvas.style.height = Math.round(C.CANVAS_H * scale) + 'px';
  };

  /* ------------------------- 界面事件绑定 ------------------------- */

  Game.prototype.bindUI = function () {
    var self = this;

    // 菜单里的两个模式按钮
    Array.prototype.forEach.call(
      document.querySelectorAll('[data-mode]'),
      function (btn) {
        btn.addEventListener('click', function () {
          self.start(btn.getAttribute('data-mode'));
        });
      }
    );

    $('btn-again').addEventListener('click', function () {
      self.start(self.mode);
    });

    $('btn-menu').addEventListener('click', function () {
      self.backToMenu();
    });
  };

  /* ------------------------- 开局 / 结束 / 回菜单 ------------------------- */

  /**
   * 开始新一局
   * @param {string} mode 'solo' 单人闯关 | 'duel' 双人对战
   */
  Game.prototype.start = function (mode) {
    this.mode = mode;

    // 全新地图与实体
    BNB.Map.generate();
    this.bombs = [];
    this.explosions = [];
    this.items = [];
    this.enemies = [];
    this.players = [];
    this.blastDirty = true;
    this._blast = new Set();
    this.time = 0;
    this.result = null;
    this._hudCache = [];    // 清空 HUD 缓存，保证新一局一定会重新写一次数值
    this._extraCache = null;

    var lives = mode === 'duel' ? C.DUEL_LIVES : C.PLAYER_LIVES;

    // 玩家 1
    this.players.push(new BNB.Player({
      id: 0,
      name: 'P1',
      color: C.COLORS.player1,
      controls: CONTROLS.p1,
      lives: lives,
      cx: C.P1_START.cx,
      cy: C.P1_START.cy
    }));

    if (mode === 'duel') {
      // 玩家 2
      this.players.push(new BNB.Player({
        id: 1,
        name: 'P2',
        color: C.COLORS.player2,
        controls: CONTROLS.p2,
        lives: lives,
        cx: C.P2_START.cx,
        cy: C.P2_START.cy
      }));
    } else {
      // 单人模式：按预设点生成敌人
      for (var i = 0; i < C.ENEMY_SPAWNS.length; i++) {
        var s = C.ENEMY_SPAWNS[i];
        this.enemies.push(new BNB.Enemy(s.cx, s.cy));
      }
    }

    this.state = 'playing';

    // 界面状态
    this.ui.overlay.hidden = true;
    this.ui.panelMenu.hidden = true;
    this.ui.panelResult.hidden = true;
    this.ui.hud.classList.remove('inactive');
    this.ui.cardP2.classList.toggle('hidden', mode !== 'duel');
    this.ui.mode.textContent = mode === 'duel' ? '双人对战' : '单人闯关';
    this.ui.extra.textContent = mode === 'duel'
      ? '谁先被炸到谁输'
      : ('剩余敌人 ' + this.enemies.length);

    if (BNB.Sfx) BNB.Sfx.init();

    this.fit();
    this.updateHud();
  };

  /**
   * 结束本局
   * @param {boolean} win 是否胜利
   * @param {string} title 标题
   * @param {string} desc 描述
   */
  Game.prototype.endGame = function (win, title, desc) {
    if (this.state === 'over') return;
    this.state = 'over';
    this.result = { win: win };

    this.ui.resultTitle.textContent = title;
    this.ui.resultTitle.style.color = win ? '#57e08d' : '#ff6b6b';
    this.ui.resultDesc.textContent = desc;
    this.ui.panelResult.hidden = false;
    this.ui.panelMenu.hidden = true;
    this.ui.overlay.hidden = false;

    if (BNB.Sfx) {
      if (win) BNB.Sfx.win();
      else BNB.Sfx.lose();
    }
  };

  /** 返回菜单 */
  Game.prototype.backToMenu = function () {
    this.state = 'menu';
    BNB.Map.generate();
    this.players = [];
    this.enemies = [];
    this.bombs = [];
    this.explosions = [];
    this.items = [];
    this.blastDirty = true;
    this._blast = new Set();

    this.ui.overlay.hidden = false;
    this.ui.panelMenu.hidden = false;
    this.ui.panelResult.hidden = true;
    this.ui.hud.classList.add('inactive');
    this.ui.cardP2.classList.add('hidden');
    this.ui.extra.textContent = '';
  };

  /* ------------------------- 查询辅助方法 ------------------------- */

  /** 该格上是否有未爆炸的炸弹 */
  Game.prototype.bombAt = function (x, y) {
    for (var i = 0; i < this.bombs.length; i++) {
      var b = this.bombs[i];
      if (!b.exploded && b.cx === x && b.cy === y) return b;
    }
    return null;
  };

  /** 该格当前是否有火焰 */
  Game.prototype.isFire = function (x, y) {
    for (var i = 0; i < this.explosions.length; i++) {
      if (this.explosions[i].has(x, y)) return true;
    }
    return false;
  };

  /**
   * 所有未爆炸炸弹的爆炸覆盖集合（惰性缓存）
   * 敌人靠它判断"哪里即将爆炸"
   */
  Game.prototype.getBlast = function () {
    if (this.blastDirty || !this._blast) {
      var set = new Set();
      for (var i = 0; i < this.bombs.length; i++) {
        var b = this.bombs[i];
        if (b.exploded) continue;
        var cells = BNB.Map.computeBlast(b.cx, b.cy, b.power);
        cells.forEach(function (k) { set.add(k); });
      }
      this._blast = set;
      this.blastDirty = false;
    }
    return this._blast;
  };

  /** 某格是否位于"即将爆炸"的危险区内 */
  Game.prototype.isBlastZone = function (x, y) {
    return this.getBlast().has(x + ',' + y);
  };

  /** 找到距离给定格最近的存活玩家（曼哈顿距离） */
  Game.prototype.nearestPlayer = function (cx, cy) {
    var best = null;
    var bestD = Infinity;

    for (var i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (p.dead) continue;
      var d = Math.abs(p.cx - cx) + Math.abs(p.cy - cy);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  };

  /* ------------------------- 炸弹与爆炸 ------------------------- */

  /** 放置炸弹 */
  Game.prototype.addBomb = function (x, y, power, ownerId) {
    this.bombs.push(new BNB.Bomb(x, y, power, ownerId));
    this.blastDirty = true;
    if (BNB.Sfx) BNB.Sfx.place();
  };

  /**
   * 引爆一颗炸弹
   * 处理内容：计算火焰范围 → 炸毁软砖（概率掉道具）→ 连锁引爆 → 生成火焰实体
   */
  Game.prototype.detonate = function (bomb) {
    if (bomb.exploded) return;
    bomb.exploded = true;

    var cells = BNB.Map.computeBlast(bomb.cx, bomb.cy, bomb.power);
    var self = this;

    // 1. 炸毁范围内的软砖块（注意：必须在计算完范围之后销毁）
    cells.forEach(function (key) {
      var parts = key.split(',');
      var x = parseInt(parts[0], 10);
      var y = parseInt(parts[1], 10);

      if (BNB.Map.isBrick(x, y)) {
        BNB.Map.destroyBrick(x, y);
        if (Math.random() < C.ITEM_DROP_CHANCE) {
          self.items.push(new BNB.Item(x, y, BNB.Item.randomType()));
        }
      }
    });

    // 2. 连锁引爆：范围内其它未爆炸的炸弹
    var chain = [];
    for (var i = 0; i < this.bombs.length; i++) {
      var o = this.bombs[i];
      if (o === bomb || o.exploded) continue;
      if (cells.has(o.cx + ',' + o.cy)) chain.push(o);
    }

    // 3. 生成火焰视觉实体
    this.explosions.push(new BNB.Explosion(cells));
    this.blastDirty = true;
    if (BNB.Sfx) BNB.Sfx.boom();

    // 4. 递归引爆（连锁）
    for (var k = 0; k < chain.length; k++) {
      this.detonate(chain[k]);
    }
  };

  /* ------------------------- 每帧更新 ------------------------- */

  /**
   * 主更新入口
   * @param {number} dt 距上一帧的秒数（已做上限保护）
   */
  Game.prototype.update = function (dt) {
    this.time += dt;

    if (this.state === 'playing') {
      this.updatePlaying(dt);
    } else if (this.state === 'over') {
      // 结算后让残余火焰自然熄灭，避免画面瞬间冻结
      this.updateEffects(dt);
    }
  };

  Game.prototype.updatePlaying = function (dt) {
    var i;

    // 1. 玩家
    for (i = 0; i < this.players.length; i++) {
      this.players[i].update(dt, this.input, this);
    }

    // 2. 敌人
    for (i = 0; i < this.enemies.length; i++) {
      this.enemies[i].update(dt, this);
    }

    // 3. 炸弹倒计时与引爆
    this.updateBombs(dt);

    // 4. 火焰生命周期
    this.updateEffects(dt);

    // 5. 道具浮动动画 + 拾取判定
    for (i = 0; i < this.items.length; i++) this.items[i].update(dt);
    this.collectItems();

    // 6. 火焰伤害判定
    this.applyDamage();

    // 7. 胜负判定
    this.checkEnd();

    // 8. 刷新顶部状态栏
    this.updateHud();
  };

  /** 推进炸弹引信，到点的立即引爆 */
  Game.prototype.updateBombs = function (dt) {
    var ready = [];
    var i;

    for (i = 0; i < this.bombs.length; i++) {
      var b = this.bombs[i];
      if (b.exploded) continue;
      if (b.update(dt)) ready.push(b);
    }

    for (i = 0; i < ready.length; i++) {
      this.detonate(ready[i]);
    }

    // 清理已爆炸的炸弹
    if (ready.length > 0) {
      this.bombs = this.bombs.filter(function (b) { return !b.exploded; });
    }
  };

  /** 推进火焰存活时间，移出生命周期结束的火焰 */
  Game.prototype.updateEffects = function (dt) {
    for (var i = this.explosions.length - 1; i >= 0; i--) {
      var ex = this.explosions[i];
      ex.update(dt);
      if (!ex.alive()) this.explosions.splice(i, 1);
    }
  };

  /** 玩家拾取道具 */
  Game.prototype.collectItems = function () {
    for (var i = this.items.length - 1; i >= 0; i--) {
      var it = this.items[i];
      var taken = false;

      for (var j = 0; j < this.players.length; j++) {
        var p = this.players[j];
        if (p.dead) continue;
        if (p.occupiesCell(it.cx, it.cy)) {
          this.applyItem(p, it);
          taken = true;
          break;
        }
      }

      if (taken) this.items.splice(i, 1);
    }
  };

  /** 应用道具效果（含上限保护） */
  Game.prototype.applyItem = function (p, it) {
    if (it.type === 'bomb') {
      p.bombs = Math.min(C.BOMB_MAX, p.bombs + 1);
    } else if (it.type === 'fire') {
      p.power = Math.min(C.POWER_MAX, p.power + 1);
    } else {
      p.speed = Math.min(C.SPEED_MAX, p.speed + C.SPEED_STEP);
    }
    if (BNB.Sfx) BNB.Sfx.pickup();
  };

  /** 火焰伤害判定：玩家掉血，敌人直接消失 */
  Game.prototype.applyDamage = function () {
    var i;
    var j;

    // ---- 玩家 ----
    for (i = 0; i < this.players.length; i++) {
      var p = this.players[i];
      if (p.dead) continue;

      for (j = 0; j < this.explosions.length; j++) {
        var ex = this.explosions[j];
        if (ex.has(p.cx, p.cy) || (p.moving && ex.has(p.tx, p.ty))) {
          p.takeHit();
          break;
        }
      }
    }

    // ---- 敌人 ----
    for (i = 0; i < this.enemies.length; i++) {
      var e = this.enemies[i];
      if (!e.alive) continue;

      for (j = 0; j < this.explosions.length; j++) {
        var fx = this.explosions[j];
        if (fx.has(e.cx, e.cy) || (e.moving && fx.has(e.tx, e.ty))) {
          e.alive = false;
          break;
        }
      }
    }
  };

  /** 胜负判定 */
  Game.prototype.checkEnd = function () {
    if (this.state !== 'playing') return;

    if (this.mode === 'duel') {
      var alive = this.players.filter(function (p) { return !p.dead; });

      if (alive.length <= 1) {
        if (alive.length === 1) {
          this.endGame(true, alive[0].name + ' 获胜！', '对手被你的炸弹送走了');
        } else {
          this.endGame(false, '平局', '两位玩家同时被炸，握手言和');
        }
      }
      return;
    }

    // ---- 单人模式 ----
    var me = this.players[0];
    var left = 0;
    for (var i = 0; i < this.enemies.length; i++) {
      if (this.enemies[i].alive) left++;
    }
    if (this._extraCache !== left) {
      this._extraCache = left;
      this.ui.extra.textContent = '剩余敌人 ' + left;
    }

    if (me.dead) {
      this.endGame(false, '挑战失败', '生命耗尽，再来一次吧');
    } else if (left === 0) {
      this.endGame(true, '挑战成功！', '你清空了所有敌人');
    }
  };

  /** 刷新顶部状态栏（只在数值变化时写 DOM，避免每帧无谓的样式重算） */
  Game.prototype.updateHud = function () {
    if (!this._hudCache) this._hudCache = [];

    for (var i = 0; i < this.players.length && i < 2; i++) {
      var p = this.players[i];
      var ui = i === 0 ? this.ui.p1 : this.ui.p2;
      var key = p.lives + '|' + p.bombs + '|' + p.power + '|' + p.speed.toFixed(1);
      if (this._hudCache[i] === key) continue;
      this._hudCache[i] = key;

      ui.lives.textContent = p.lives;
      ui.bombs.textContent = p.bombs;
      ui.power.textContent = p.power;
      ui.speed.textContent = p.speed.toFixed(1);
    }
  };

  /* ------------------------- 主循环 ------------------------- */

  Game.prototype.loop = function (now) {
    // dt 上限保护：切后台回来时不会出现"瞬移"
    var dt = (now - this.lastTs) / 1000;
    this.lastTs = now;
    if (!isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    this.update(dt);
    BNB.Render.draw(this.ctx, this);

    // 每帧末尾清理"本帧刚按下"的记录
    this.input.endFrame();

    requestAnimationFrame(this._loop);
  };

  /* ------------------------- 启动 ------------------------- */

  function boot() {
    BNB.game = new Game();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }

  BNB.Game = Game;
})(window.BNB = window.BNB || {});
