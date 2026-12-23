// 8비트 웹 오디오 효과음 (진동 미사용)
window.SFX = (function () {
  let ctx = null;
  let muted = localStorage.getItem('npwwr_mute') === '1';

  function tone(freq, dur = 0.08, type = 'square', vol = 0.05, slide = 0) {
    if (muted) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = ctx || new AC();
      if (ctx.state === 'suspended') ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
      gain.gain.setValueAtTime(vol, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + dur);
    } catch (_) {}
  }

  return {
    isMuted: () => muted,
    toggleMute() {
      muted = !muted;
      localStorage.setItem('npwwr_mute', muted ? '1' : '0');
      return muted;
    },
    click: () => tone(620, 0.04, 'square', 0.03),
    ok: () => { tone(880, 0.07, 'square', 0.05); setTimeout(() => tone(1320, 0.14, 'square', 0.05), 70); },
    no: () => tone(220, 0.16, 'sawtooth', 0.04, -70),
    bounce: () => tone(480, 0.05, 'triangle', 0.05, 120),
    score: () => { tone(660, 0.08); setTimeout(() => tone(990, 0.16), 80); setTimeout(() => tone(1320, 0.18), 170); },
    trade: () => tone(780, 0.05, 'square', 0.04),
    vbHit: () => tone(420, 0.06, 'triangle', 0.07, 160),
    vbSpike: () => { tone(240, 0.12, 'sawtooth', 0.08, -120); setTimeout(() => tone(740, 0.09, 'square', 0.06, -300), 25); },
    vbNet: () => tone(290, 0.07, 'triangle', 0.05, -80),
    vbDive: () => tone(320, 0.08, 'square', 0.04, 140),
  };
})();
