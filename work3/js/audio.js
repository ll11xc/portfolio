/**
 * audio.js —— 极简音效模块（Web Audio API 程序合成，零素材、零外部文件）
 * ---------------------------------------------------------------------------
 * 所有声音都在运行时用振荡器 / 噪声合成，因此不涉及任何版权素材。
 * 注意：浏览器要求 AudioContext 必须由用户手势触发创建或恢复，
 *       所以 init() 在"点击开始按钮"时调用。
 */
(function (BNB) {
  'use strict';

  var ctx = null;      // AudioContext 实例
  var master = null;   // 总音量节点
  var enabled = true;  // 全局音效开关

  /**
   * 初始化音频上下文（必须由用户手势调用）
   */
  function init() {
    if (!enabled) return;
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) { enabled = false; return; } // 浏览器不支持则静默关闭
      try {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = 0.35;
        master.connect(ctx.destination);
      } catch (e) {
        enabled = false;
        return;
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
  }

  /**
   * 播放一个简单音符
   * @param {number} freq 起始频率
   * @param {number} dur  持续秒数
   * @param {string} type 波形：sine / square / triangle / sawtooth
   * @param {number} vol  峰值音量
   * @param {number} slide 频率滑动的目标值（可选）
   */
  function tone(freq, dur, type, vol, slide) {
    if (!ctx || !enabled) return;
    var now = ctx.currentTime;
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();

    osc.type = type || 'square';
    osc.frequency.setValueAtTime(freq, now);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slide), now + dur);

    // 快速起音 + 指数衰减，避免爆音
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(vol || 0.08, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(gain);
    gain.connect(master);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  /**
   * 生成一段白噪声缓冲（用于爆炸的"砰"）
   */
  function noiseBurst(dur, vol, filterFreq) {
    if (!ctx || !enabled) return;
    var now = ctx.currentTime;
    var len = Math.floor(ctx.sampleRate * dur);
    var buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buffer.getChannelData(0);
    // 噪声 + 线性衰减包络
    for (var i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
    }
    var src = ctx.createBufferSource();
    src.buffer = buffer;
    var lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = filterFreq || 900;
    var gain = ctx.createGain();
    gain.gain.value = vol || 0.3;

    src.connect(lp);
    lp.connect(gain);
    gain.connect(master);
    src.start(now);
  }

  BNB.Sfx = {
    init: init,

    /** 放置炸弹：短促的"嘀" */
    place: function () {
      tone(660, 0.07, 'square', 0.05, 440);
    },

    /** 爆炸：低频噪声 + 下坠音 */
    boom: function () {
      noiseBurst(0.42, 0.32, 700);
      tone(160, 0.32, 'sawtooth', 0.06, 40);
    },

    /** 拾取道具：上行三连音 */
    pickup: function () {
      tone(700, 0.08, 'triangle', 0.07);
      setTimeout(function () { tone(950, 0.09, 'triangle', 0.07); }, 70);
      setTimeout(function () { tone(1250, 0.11, 'triangle', 0.06); }, 145);
    },

    /** 玩家受伤 */
    hurt: function () {
      tone(300, 0.28, 'sawtooth', 0.09, 90);
    },

    /** 胜利 */
    win: function () {
      [523, 659, 784, 1046].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.18, 'triangle', 0.08); }, i * 130);
      });
    },

    /** 失败 */
    lose: function () {
      [440, 392, 330, 262].forEach(function (f, i) {
        setTimeout(function () { tone(f, 0.24, 'sine', 0.09); }, i * 160);
      });
    }
  };
})(window.BNB = window.BNB || {});
