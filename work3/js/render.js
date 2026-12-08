/**
 * render.js —— 渲染模块（Canvas 2D 绘制层）
 * ---------------------------------------------------------------------------
 * 只负责"画"，不含任何游戏逻辑。所有图形均用 Canvas 程序化绘制，
 * 不使用任何外部图片素材，因此零版权风险。
 *
 * 绘制顺序（从下到上）：
 *   地板 → 硬墙 / 软砖 → 道具 → 炸弹 → 角色 → 火焰（最上层，体现冲击力）
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;
  var T = C.TILE;
  var COL = C.COLORS;
  var W = C.CANVAS_W;
  var H = C.CANVAS_H;

  /* ======================= 通用工具函数 ======================= */

  /** 圆角矩形路径 */
  function rr(ctx, x, y, w, h, r) {
    var radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
  }

  /** 把 #rrggbb 颜色按 amt 调亮 / 调暗 */
  function shade(hex, amt) {
    var n = parseInt(hex.replace('#', ''), 16);
    var r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  /* ======================= 地板 ======================= */

  function drawFloor(ctx) {
    for (var y = 0; y < C.ROWS; y++) {
      for (var x = 0; x < C.COLS; x++) {
        var px = x * T;
        var py = y * T;
        // 棋盘格交错的地砖（两色差异足够玩家辨认格子，不额外画线，
        // 否则画布缩放时的像素插值会在每格边缘产生发亮的细边）
        ctx.fillStyle = (x + y) % 2 === 0 ? COL.floorA : COL.floorB;
        ctx.fillRect(px, py, T, T);
      }
    }
  }

  /* ======================= 硬墙 ======================= */

  function drawWall(ctx, px, py) {
    // 底部阴影
    ctx.fillStyle = COL.wallShadow;
    rr(ctx, px + 2, py + 2, T - 4, T - 4, 7);
    ctx.fill();

    // 主体
    ctx.fillStyle = COL.wall;
    rr(ctx, px + 2, py + 2, T - 4, T - 10, 7);
    ctx.fill();

    // 顶部高光
    ctx.fillStyle = COL.wallTop;
    rr(ctx, px + 6, py + 5, T - 12, 7, 3);
    ctx.fill();
  }

  /* ======================= 软砖块 ======================= */

  function drawBrick(ctx, px, py) {
    var pad = 3;
    var w = T - pad * 2;
    var h = T - pad * 2;

    // 底座
    ctx.fillStyle = COL.brickDark;
    rr(ctx, px + pad, py + pad, w, h, 5);
    ctx.fill();

    // 砖面
    ctx.fillStyle = COL.brick;
    rr(ctx, px + pad, py + pad, w, h - 2, 5);
    ctx.fill();

    // 砖缝（两横三竖，竖向错位，做出砌砖感）
    ctx.fillStyle = COL.brickDark;
    ctx.fillRect(px + pad, py + pad + h * 0.34, w, 2);
    ctx.fillRect(px + pad, py + pad + h * 0.68, w, 2);
    ctx.fillRect(px + pad + w * 0.5, py + pad, 2, h * 0.34);
    ctx.fillRect(px + pad + w * 0.25, py + pad + h * 0.34, 2, h * 0.34);
    ctx.fillRect(px + pad + w * 0.75, py + pad + h * 0.34, 2, h * 0.34);
    ctx.fillRect(px + pad + w * 0.5, py + pad + h * 0.68, 2, h * 0.32);

    // 上方高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
    rr(ctx, px + pad + 2, py + pad + 2, w - 4, 4, 2);
    ctx.fill();
  }

  /* ======================= 道具 ======================= */

  function drawItem(ctx, item, time) {
    var cx = (item.cx + 0.5) * T;
    var cy = (item.cy + 0.5) * T;

    var floatY = Math.sin(time * 3 + item.cx * 1.3 + item.cy) * 2; // 上下浮动
    var s = T * 0.56;
    var color = item.type === 'bomb' ? COL.itemBomb
      : item.type === 'fire' ? COL.itemFire
        : COL.itemSpeed;

    // 外发光
    var glow = ctx.createRadialGradient(cx, cy + floatY, 1, cx, cy + floatY, s * 0.95);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28 + Math.sin(time * 4) * 0.06;
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy + floatY, s * 0.95, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    // 底座
    ctx.fillStyle = 'rgba(9, 13, 20, 0.88)';
    rr(ctx, cx - s / 2, cy - s / 2 + floatY, s, s, 6);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.stroke();

    // 内部图标
    ctx.fillStyle = color;
    var ix = cx;
    var iy = cy + floatY;

    if (item.type === 'bomb') {
      // 小炸弹：圆 + 引信
      ctx.beginPath();
      ctx.arc(ix, iy + 1.5, s * 0.22, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(ix + s * 0.12, iy - s * 0.2);
      ctx.quadraticCurveTo(ix + s * 0.24, iy - s * 0.3, ix + s * 0.18, iy - s * 0.34);
      ctx.stroke();
    } else if (item.type === 'fire') {
      // 小火苗：水滴形三角
      ctx.beginPath();
      ctx.moveTo(ix, iy - s * 0.3);
      ctx.quadraticCurveTo(ix + s * 0.26, iy - s * 0.02, ix, iy + s * 0.28);
      ctx.quadraticCurveTo(ix - s * 0.26, iy - s * 0.02, ix, iy - s * 0.3);
      ctx.fill();
    } else {
      // 速度：双箭头
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = color;
      ctx.lineCap = 'round';
      [-0.12, 0.1].forEach(function (off) {
        ctx.beginPath();
        ctx.moveTo(ix - s * 0.2 + off * s, iy - s * 0.16);
        ctx.lineTo(ix + s * 0.08 + off * s, iy);
        ctx.lineTo(ix - s * 0.2 + off * s, iy + s * 0.16);
        ctx.stroke();
      });
    }
  }

  /* ======================= 炸弹 ======================= */

  function drawBomb(ctx, bomb, time) {
    var cx = (bomb.cx + 0.5) * T;
    var cy = (bomb.cy + 0.5) * T;
    var r = T * 0.32;
    var ratio = bomb.ratio();

    // 引信快烧完时，整体脉动变红，给玩家压迫感
    var pulse = 0.5 + 0.5 * Math.sin(time * (ratio > 0.6 ? 26 : 10));

    // 地面阴影
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.9, r * 0.9, r * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();

    // 危险光圈
    if (ratio > 0.4) {
      ctx.globalAlpha = (ratio - 0.4) * 0.55 * pulse;
      ctx.strokeStyle = COL.fireEdge;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, r + 4 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // 炸弹主体
    var g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r * 1.05);
    g.addColorStop(0, COL.bombLight);
    g.addColorStop(0.55, COL.bomb);
    g.addColorStop(1, '#05070b');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // 高光点
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.34, cy - r * 0.36, r * 0.18, 0, Math.PI * 2);
    ctx.fill();

    // 引信
    ctx.strokeStyle = '#6b5233';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.28, cy - r * 0.82);
    ctx.quadraticCurveTo(cx + r * 0.7, cy - r * 1.25, cx + r * 0.42, cy - r * 1.42);
    ctx.stroke();

    // 引信火花
    ctx.fillStyle = COL.fuse;
    ctx.globalAlpha = 0.7 + pulse * 0.3;
    ctx.beginPath();
    ctx.arc(cx + r * 0.42, cy - r * 1.42, 2.2 + pulse * 1.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  /* ======================= 玩家 ======================= */

  function drawPlayer(ctx, p, time) {
    if (p.dead) return;

    var pos = p.pixel();
    var r = T * 0.34;

    // 受伤无敌期间闪烁
    var alpha = 1;
    if (p.invincible > 0) {
      alpha = Math.floor(time * 14) % 2 === 0 ? 0.32 : 1;
    }

    ctx.save();
    ctx.globalAlpha = alpha;

    // 阴影
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + r * 0.92, r * 0.82, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();

    // 身体
    var g = ctx.createRadialGradient(
      pos.x - r * 0.35, pos.y - r * 0.45, r * 0.12,
      pos.x, pos.y, r * 1.05
    );
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, p.color);
    g.addColorStop(1, shade(p.color, -70));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // 眼睛（瞳孔朝向移动方向）
    var lx = p.dir.x * r * 0.22;
    var ly = p.dir.y * r * 0.22;
    var eyeR = r * 0.24;

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pos.x - r * 0.33, pos.y - r * 0.12, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + r * 0.33, pos.y - r * 0.12, eyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#10151f';
    ctx.beginPath();
    ctx.arc(pos.x - r * 0.33 + lx, pos.y - r * 0.12 + ly, eyeR * 0.52, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + r * 0.33 + lx, pos.y - r * 0.12 + ly, eyeR * 0.52, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ======================= 敌人 ======================= */

  function drawEnemy(ctx, e, time) {
    if (!e.alive) return;

    var pos = e.pixel();
    var r = T * 0.33;
    var wobble = Math.sin(time * 6 + e.cx + e.cy) * 1.2; // 轻微上下抖动

    ctx.save();
    ctx.globalAlpha = 1;

    // 阴影
    ctx.fillStyle = COL.shadow;
    ctx.beginPath();
    ctx.ellipse(pos.x, pos.y + r * 0.95, r * 0.8, r * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();

    // 身体（带锯齿轮廓的怪物）
    var g = ctx.createRadialGradient(
      pos.x - r * 0.3, pos.y - r * 0.4 + wobble, r * 0.1,
      pos.x, pos.y + wobble, r * 1.05
    );
    g.addColorStop(0, '#d8c4ff');
    g.addColorStop(0.35, COL.enemy);
    g.addColorStop(1, '#5a2fa8');
    ctx.fillStyle = g;

    var spikes = 9;
    ctx.beginPath();
    for (var i = 0; i <= spikes * 2; i++) {
      var ang = (Math.PI * 2 * i) / (spikes * 2) - Math.PI / 2;
      var radius = i % 2 === 0 ? r * 1.02 : r * 0.82;
      var px = pos.x + Math.cos(ang) * radius;
      var py = pos.y + wobble + Math.sin(ang) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // 眼睛
    var eyeR = r * 0.26;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(pos.x - r * 0.32, pos.y - r * 0.1 + wobble, eyeR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + r * 0.32, pos.y - r * 0.1 + wobble, eyeR, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#2b0f4d';
    var ex = e.dir.x * r * 0.14;
    var ey = e.dir.y * r * 0.14;
    ctx.beginPath();
    ctx.arc(pos.x - r * 0.32 + ex, pos.y - r * 0.1 + ey + wobble, eyeR * 0.55, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(pos.x + r * 0.32 + ex, pos.y - r * 0.1 + ey + wobble, eyeR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  /* ======================= 火焰 ======================= */

  function drawExplosions(ctx, explosions) {
    for (var i = 0; i < explosions.length; i++) {
      var ex = explosions[i];
      var k = ex.ratio(); // 0 → 1 生命周期进度

      // 出现阶段迅速铺满（前 15%），后段淡出
      var grow = Math.min(1, k / 0.15);
      var fade = k < 0.65 ? 1 : 1 - (k - 0.65) / 0.35;

      // 尺寸略大于一格，保证相邻火焰格重叠，连成完整的十字管道
      var outerHalf = (T * (0.86 + 0.16 * grow)) / 2;
      var midHalf = (T * 0.62) / 2;
      var coreHalf = (T * 0.3) / 2;

      ctx.save();
      ctx.globalAlpha = Math.max(0, fade);

      // ---- 第一层：外焰（实心，相邻格相连） ----
      ctx.fillStyle = COL.fireEdge;
      ex.cells.forEach(function (key) {
        var p = key.split(',');
        var cx = (parseInt(p[0], 10) + 0.5) * T;
        var cy = (parseInt(p[1], 10) + 0.5) * T;
        rr(ctx, cx - outerHalf, cy - outerHalf, outerHalf * 2, outerHalf * 2, T * 0.16);
        ctx.fill();
      });

      // ---- 第二层：内焰 ----
      ctx.fillStyle = COL.fireMid;
      ex.cells.forEach(function (key) {
        var p = key.split(',');
        var cx = (parseInt(p[0], 10) + 0.5) * T;
        var cy = (parseInt(p[1], 10) + 0.5) * T;
        rr(ctx, cx - midHalf, cy - midHalf, midHalf * 2, midHalf * 2, T * 0.14);
        ctx.fill();
      });

      // ---- 第三层：高温亮核 ----
      ctx.fillStyle = COL.fireCore;
      ex.cells.forEach(function (key) {
        var p = key.split(',');
        var cx = (parseInt(p[0], 10) + 0.5) * T;
        var cy = (parseInt(p[1], 10) + 0.5) * T;
        rr(ctx, cx - coreHalf, cy - coreHalf, coreHalf * 2, coreHalf * 2, T * 0.12);
        ctx.fill();
      });

      // ---- 第四层：外围光晕，让火焰"发光" ----
      ctx.globalAlpha = Math.max(0, fade) * 0.4;
      ex.cells.forEach(function (key) {
        var p = key.split(',');
        var cx = (parseInt(p[0], 10) + 0.5) * T;
        var cy = (parseInt(p[1], 10) + 0.5) * T;
        var glow = ctx.createRadialGradient(cx, cy, T * 0.08, cx, cy, T * 1.0);
        glow.addColorStop(0, COL.fireMid);
        glow.addColorStop(1, 'rgba(255, 77, 46, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, T * 1.0, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }
  }

  /* ======================= 对外接口 ======================= */

  BNB.Render = {
    /**
     * 绘制整个游戏画面
     * @param {CanvasRenderingContext2D} ctx
     * @param {BNB.Game} game
     */
    draw: function (ctx, game) {
      var time = game.time;
      var map = BNB.Map;

      // 清屏（防止拖影）
      ctx.clearRect(0, 0, W, H);

      // 1. 地板
      drawFloor(ctx);

      // 2. 硬墙与软砖块
      for (var y = 0; y < C.ROWS; y++) {
        for (var x = 0; x < C.COLS; x++) {
          var cell = map.grid[y][x];
          if (cell === 1) drawWall(ctx, x * T, y * T);
          else if (cell === 2) drawBrick(ctx, x * T, y * T);
        }
      }

      // 3. 道具
      for (var i = 0; i < game.items.length; i++) {
        drawItem(ctx, game.items[i], time);
      }

      // 4. 炸弹
      for (var b = 0; b < game.bombs.length; b++) {
        var bomb = game.bombs[b];
        if (!bomb.exploded) drawBomb(ctx, bomb, time);
      }

      // 5. 敌人
      for (var e = 0; e < game.enemies.length; e++) {
        drawEnemy(ctx, game.enemies[e], time);
      }

      // 6. 玩家
      for (var p = 0; p < game.players.length; p++) {
        drawPlayer(ctx, game.players[p], time);
      }

      // 7. 火焰（最上层）
      drawExplosions(ctx, game.explosions);
    }
  };
})(window.BNB = window.BNB || {});
