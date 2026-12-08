/**
 * map.js —— 地图模块
 * ---------------------------------------------------------------------------
 * 职责：
 *   1. 随机生成棋盘（外墙 / 固定柱 / 软砖块）
 *   2. 提供格子查询（墙、砖、空地）
 *   3. 计算炸弹的十字爆炸范围（含墙体阻挡、砖块截断）
 *
 * 格子编码：0 = 空地，1 = 硬墙（不可破坏），2 = 软砖块（可炸毁）
 */
(function (BNB) {
  'use strict';

  var C = BNB.CONFIG;

  var MapModule = {
    /** 二维网格：grid[y][x] */
    grid: [],

    /** 把坐标拼成 Set 的 key，避免嵌套 Set */
    key: function (x, y) {
      return x + ',' + y;
    },

    /** 坐标是否在棋盘内 */
    inBounds: function (x, y) {
      return x >= 0 && y >= 0 && x < C.COLS && y < C.ROWS;
    },

    /** 是否为硬墙（越界也视为墙，防止实体走出去） */
    isWall: function (x, y) {
      if (!this.inBounds(x, y)) return true;
      return this.grid[y][x] === 1;
    },

    /** 是否为可炸毁的软砖块 */
    isBrick: function (x, y) {
      return this.inBounds(x, y) && this.grid[y][x] === 2;
    },

    /** 是否为空地（实体可站立的基础条件） */
    isFree: function (x, y) {
      return this.inBounds(x, y) && this.grid[y][x] === 0;
    },

    /**
     * 直接把某格清空（用于出生点安全区处理）
     * 注意：最外圈外墙永远不允许清空，否则会破坏地图边界，
     *       角色可能走出画面之外，因此这里做了边界保护。
     */
    clearCell: function (x, y) {
      if (!this.inBounds(x, y)) return;
      if (x === 0 || y === 0 || x === C.COLS - 1 || y === C.ROWS - 1) return; // 外墙保护
      this.grid[y][x] = 0;
    },

    /** 炸毁一块软砖，成功返回 true */
    destroyBrick: function (x, y) {
      if (this.isBrick(x, y)) {
        this.grid[y][x] = 0;
        return true;
      }
      return false;
    },

    /**
     * 生成新地图
     * 规则：
     *   - 最外圈永远是不可破坏的外墙
     *   - x、y 同时为偶数的位置是固定柱（经典炸弹人布局）
     *   - 其余位置按 BRICK_DENSITY 概率放软砖块
     *   - 所有出生点及其四邻强制清空，保证开局不会被卡死
     */
    generate: function () {
      this.grid = [];

      for (var y = 0; y < C.ROWS; y++) {
        var row = [];
        for (var x = 0; x < C.COLS; x++) {
          var isBorder = (x === 0 || y === 0 || x === C.COLS - 1 || y === C.ROWS - 1);
          var isPillar = (x % 2 === 0 && y % 2 === 0);

          if (isBorder || isPillar) {
            row.push(1); // 硬墙
          } else {
            row.push(Math.random() < C.BRICK_DENSITY ? 2 : 0); // 软砖或空地
          }
        }
        this.grid.push(row);
      }

      // ---- 出生点安全区：中心格 + 上下左右四格，全部清空 ----
      var safePoints = [C.P1_START, C.P2_START].concat(C.ENEMY_SPAWNS);
      var self = this;
      safePoints.forEach(function (p) {
        self.clearCell(p.cx, p.cy);
        self.clearCell(p.cx - 1, p.cy);
        self.clearCell(p.cx + 1, p.cy);
        self.clearCell(p.cx, p.cy - 1);
        self.clearCell(p.cx, p.cy + 1);
      });
    },

    /**
     * 计算炸弹的爆炸覆盖格集合
     * 规则：
     *   - 以炸弹格为中心，向上下左右各延伸 power 格
     *   - 碰到硬墙立刻停止（火焰被挡住）
     *   - 碰到软砖块则包含该格后停止（砖被炸毁，火焰不穿透）
     * @param {number} cx 炸弹所在列
     * @param {number} cy 炸弹所在行
     * @param {number} power 火力等级
     * @returns {Set<string>} 覆盖到的格子集合（key 形如 "3,5"）
     */
    computeBlast: function (cx, cy, power) {
      var cells = new Set();
      cells.add(this.key(cx, cy));

      var dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];

      for (var d = 0; d < dirs.length; d++) {
        var dx = dirs[d][0];
        var dy = dirs[d][1];

        for (var i = 1; i <= power; i++) {
          var nx = cx + dx * i;
          var ny = cy + dy * i;

          if (!this.inBounds(nx, ny)) break;   // 出界
          if (this.grid[ny][nx] === 1) break;  // 硬墙阻断，且火焰不显示在墙上

          cells.add(this.key(nx, ny));

          if (this.grid[ny][nx] === 2) break;  // 软砖：本格有火，但不继续延伸
        }
      }

      return cells;
    }
  };

  BNB.Map = MapModule;
})(window.BNB = window.BNB || {});
