// 끝없이 쌓기 — 좌우로 움직이는 블록을 타이밍 맞춰 떨어뜨려 쌓는 게임 (1~9층 ₩3, 10층마다 2배)
window.StackGame = (function () {
  const W = 360, H = 480;
  const BH = 22;            // 블록 높이
  const BASE_W = 150;       // 바닥 블록 폭
  const PERFECT_PX = 4;     // 이 안이면 퍼펙트
  const BEST_KEY = 'npwwr_best_stack';
  const MAX_REWARD = 1000000;

  function floorReward(floor) {
    const k = Math.floor(Number(floor) || 0);
    if (k <= 0) return 0;
    const tier = Math.floor(k / 10);
    if (tier >= 20) return MAX_REWARD;
    return Math.min(MAX_REWARD, 3 * (2 ** tier));
  }

  function calcReward(floors) {
    const f = Math.max(0, Math.min(1000, Math.floor(Number(floors) || 0)));
    let total = 0;
    for (let k = 1; k <= f; k++) {
      const tier = Math.floor(k / 10);
      if (tier >= 20) return MAX_REWARD;
      total += 3 * (2 ** tier);
      if (total >= MAX_REWARD) return MAX_REWARD;
    }
    return total;
  }

  let cv = null, ctx = null, raf = 0, last = 0, running = false, hooks = {};
  const G = {};

  const PAL = [
    ['#f2b34a', '#c9822a', '#8a5416'], ['#ef7d57', '#c4553a', '#8a3422'], ['#e86b8a', '#b8456a', '#7e2a47'],
    ['#b07ad8', '#8350ad', '#58327a'], ['#5f9be0', '#3b6fb3', '#244a80'], ['#3fb89c', '#2a8570', '#18584a'],
    ['#9ccf5a', '#6ea03a', '#466e22'], ['#f7d560', '#c9a02e', '#8a6a14'],
  ];

  function bestKey() { return BEST_KEY + '_' + (hooks.nick ? hooks.nick() : 'guest'); }
  function getBest() { try { return Number(localStorage.getItem(bestKey()) || 0) || 0; } catch (_) { return 0; } }
  function setBest(v) { try { localStorage.setItem(bestKey(), String(v)); } catch (_) {} }

  function reset() {
    G.state = 'ready';
    G.stack = [{ x: (W - BASE_W) / 2, w: BASE_W, c: 0 }];
    G.score = 0;
    G.combo = 0;
    G.cam = 0; G.camTarget = 0;
    G.falling = [];
    G.parts = [];
    G.texts = [];
    G.flash = 0; G.flashCol = '#fff8e6';
    G.bounce = 0;
    G.shake = 0;
    G.overT = 0;
    spawnMover();
  }

  // 속도: 시작 280. 30층까지는 층마다 +7, 그 뒤로는 층마다 +3, 최대 600
  function moveSpeed(floor) {
    if (floor <= 30) return 280 + floor * 7;
    return Math.min(600, 280 + 30 * 7 + (floor - 30) * 3);
  }

  function topBlock() { return G.stack[G.stack.length - 1]; }

  function spawnMover() {
    const t = topBlock();
    const fromLeft = G.stack.length % 2 === 1;
    const speed = moveSpeed(G.stack.length);
    G.mover = { x: fromLeft ? -t.w : W, w: t.w, dir: fromLeft ? 1 : -1, speed, c: G.stack.length % PAL.length };
  }

  // 화면 y: 블록 index i 의 윗면
  function blockY(i) { return H - 70 - (i + 1) * BH + G.cam; }

  function burst(x, y, n, cols, sp) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = Math.random() * sp + 0.5;
      G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1, l: 30 + Math.random() * 20, c: cols[i % cols.length], s: Math.random() < 0.4 ? 3 : 2 });
    }
  }
  function floatText(txt, x, y, col, big) { G.texts.push({ txt, x, y, col, t: 0, big }); }

  function drop() {
    if (G.state === 'ready') { G.state = 'play'; if (window.SFX) SFX.click(); return; }
    if (G.state !== 'play' || !G.mover) return;
    const m = G.mover, t = topBlock();
    const left = Math.max(m.x, t.x), right = Math.min(m.x + m.w, t.x + t.w);
    const overlap = right - left;
    const y = blockY(G.stack.length);
    if (overlap <= 0) {
      // 완전히 빗나감 → 게임 끝
      G.falling.push({ x: m.x, y, w: m.w, vy: 0, vx: m.dir * 1.2, rot: 0, c: m.c });
      G.mover = null;
      G.state = 'over';
      G.overT = 0;
      G.texts = [];   // 직전에 뜬 PERFECT! 글자가 남지 않게
      G.shake = 8;
      if (window.SFX && SFX.stackMiss) SFX.stackMiss();
      return;
    }
    const diff = m.x - t.x;
    let perfect = Math.abs(diff) <= PERFECT_PX;
    let nx = left, nw = overlap;
    if (perfect) {
      nx = t.x; nw = t.w;
      // 퍼펙트여도 폭은 그대로 (회복 없음)
      G.combo++;
      if (nx + nw > W) nx = W - nw;
      G.flash = 0.35; G.flashCol = '#fff3b0';
      floatText(G.combo >= 2 ? 'PERFECT! x' + G.combo : 'PERFECT!', W / 2, y - 14, '#f7d560', true);
      burst(nx + nw / 2, y, 26, ['#f7d560', '#fff8e6', '#ffcd75', '#ffffff'], 3.2);
      if (window.SFX && SFX.stackPerfect) SFX.stackPerfect(G.combo);
    } else {
      G.combo = 0;
      // 삐져나온 부분 잘라서 떨어뜨림
      if (m.x < t.x) G.falling.push({ x: m.x, y, w: t.x - m.x, vy: 0, vx: -0.8, rot: 0, c: m.c });
      else G.falling.push({ x: t.x + t.w, y, w: (m.x + m.w) - (t.x + t.w), vy: 0, vx: 0.8, rot: 0, c: m.c });
      burst(m.x < t.x ? t.x : t.x + t.w, y + BH / 2, 8, ['#c9b89a', '#9e8a6a'], 1.6);
      if (window.SFX && SFX.stackDrop) SFX.stackDrop();
    }
    G.stack.push({ x: nx, w: nw, c: m.c, sq: 1 });
    G.score = G.stack.length - 1;
    G.bounce = 1;
    if (G.score > 0 && G.score % 10 === 0) {
      floatText('보상 2배! ₩' + floorReward(G.score).toLocaleString() + '/층', W / 2, y - (perfect ? 42 : 16), '#9ccf5a', false);
    }
    // 카메라: 탑이 화면 중간보다 올라가면 따라 내려감
    const topIdx = G.stack.length;
    const want = Math.max(0, (topIdx + 1) * BH - (H - 70 - H * 0.45));
    G.camTarget = want;
    spawnMover();
    if (hooks.onScore) hooks.onScore(G.score);
  }

  function finish() {
    const best = getBest();
    const isNew = G.score > best;
    if (isNew) setBest(G.score);
    if (hooks.onOver) hooks.onOver(G.score, Math.max(best, G.score), isNew);
  }

  function update(dt) {
    const s = dt / 16.67;
    if (G.state === 'play' && G.mover) {
      const m = G.mover;
      m.x += m.dir * m.speed * dt / 1000;
      if (m.x > W - 8 && m.dir > 0) { m.dir = -1; }
      if (m.x + m.w < 8 && m.dir < 0) { m.dir = 1; }
    }
    G.cam += (G.camTarget - G.cam) * Math.min(1, 0.12 * s);
    for (const b of G.stack) if (b.sq) { b.sq -= 0.08 * s; if (b.sq < 0) b.sq = 0; }
    for (let i = G.falling.length - 1; i >= 0; i--) {
      const f = G.falling[i];
      f.vy += 0.45 * s; f.y += f.vy * s; f.x += f.vx * s; f.rot += 0.05 * f.vx * s;
      if (f.y > H + 80 + G.cam) G.falling.splice(i, 1);
    }
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.x += p.vx * s; p.y += p.vy * s; p.vy += 0.12 * s; p.l -= s;
      if (p.l <= 0) G.parts.splice(i, 1);
    }
    for (let i = G.texts.length - 1; i >= 0; i--) { G.texts[i].t += dt; if (G.texts[i].t > 900) G.texts.splice(i, 1); }
    if (G.flash > 0) G.flash -= dt / 1000;
    if (G.bounce > 0) G.bounce = Math.max(0, G.bounce - 0.08 * s);
    if (G.shake > 0) G.shake = Math.max(0, G.shake - 0.4 * s);
    if (G.state === 'over') {
      G.overT += dt;
      if (G.overT > 900 && !G.reported) { G.reported = true; finish(); }
    }
  }

  function drawBlock(x, y, w, c, squash) {
    const p = PAL[c % PAL.length];
    const h = BH - 2 + (squash ? Math.round(squash * 3) : 0);
    const yy = y + (BH - 2 - h) + 0;
    ctx.fillStyle = p[2];
    ctx.fillRect(Math.round(x), Math.round(yy), Math.round(w), h + 2);
    ctx.fillStyle = p[0];
    ctx.fillRect(Math.round(x) + 2, Math.round(yy) + 2, Math.max(0, Math.round(w) - 4), h - 3);
    ctx.fillStyle = p[1];
    ctx.fillRect(Math.round(x) + 2, Math.round(yy) + h - 4, Math.max(0, Math.round(w) - 4), 3);
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.fillRect(Math.round(x) + 3, Math.round(yy) + 3, Math.max(0, Math.round(w) - 8), 2);
    // 서류 상자 느낌: 가운데 라벨
    if (w > 30) {
      ctx.fillStyle = '#fff8e6';
      ctx.fillRect(Math.round(x + w / 2) - 7, Math.round(yy) + 7, 14, 7);
      ctx.fillStyle = p[2];
      ctx.fillRect(Math.round(x + w / 2) - 5, Math.round(yy) + 9, 10, 1);
      ctx.fillRect(Math.round(x + w / 2) - 5, Math.round(yy) + 11, 7, 1);
    }
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    // 배경: 사무실 창밖 하늘 (높이 올라갈수록 저녁 → 밤)
    const hi = Math.min(1, G.score / 40);
    const top = mix('#6fb7e8', '#2a2f5c', hi), bot = mix('#f7d9a8', '#6a4a7a', hi);
    const grd = ctx.createLinearGradient(0, 0, 0, H);
    grd.addColorStop(0, top); grd.addColorStop(1, bot);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, W, H);
    // 구름
    ctx.fillStyle = 'rgba(255,255,255,' + (0.7 - hi * 0.4) + ')';
    for (let i = 0; i < 4; i++) {
      const cx = ((i * 110 + G.cam * 0.15) % (W + 80)) - 40, cy = 50 + i * 55 + (G.cam * 0.25) % 40;
      ctx.fillRect(cx, cy, 46, 10); ctx.fillRect(cx + 8, cy - 6, 26, 6); ctx.fillRect(cx + 14, cy + 10, 24, 4);
    }
    if (hi > 0.5) {
      ctx.fillStyle = '#fff8e6';
      for (let i = 0; i < 20; i++) { const sx = (i * 83) % W, sy = ((i * 47) % 220); ctx.fillRect(sx, sy, 2, 2); }
    }
    // 바닥 (사무실 책상)
    const gy = H - 70 + G.cam;
    ctx.fillStyle = '#8a5a32'; ctx.fillRect(0, gy + BH - 2, W, H);
    ctx.fillStyle = '#b07a45'; ctx.fillRect(0, gy + BH - 2, W, 5);
    ctx.fillStyle = '#5e3a1e'; for (let x = 0; x < W; x += 40) ctx.fillRect(x, gy + BH + 8, 2, H);

    // 쌓인 블록
    G.stack.forEach((b, i) => {
      const y = blockY(i);
      if (y > H + 10 || y < -BH - 10) return;
      drawBlock(b.x, y, b.w, b.c, b.sq || 0);
    });
    // 바닥 블록 아래 받침 표시용: index 0 은 blockY(0)
    // 움직이는 블록
    if (G.mover && G.state !== 'over') {
      const m = G.mover;
      const y = blockY(G.stack.length);
      // 가이드 점선 (탑 위치)
      const t = topBlock();
      ctx.fillStyle = 'rgba(255,248,230,0.35)';
      for (let yy = y + BH; yy < y + BH + 40; yy += 6) { ctx.fillRect(Math.round(t.x), yy, 1, 3); ctx.fillRect(Math.round(t.x + t.w) - 1, yy, 1, 3); }
      drawBlock(m.x, y, m.w, m.c, 0);
    }
    // 떨어지는 조각
    G.falling.forEach((f) => {
      ctx.save();
      ctx.translate(f.x + f.w / 2, f.y + BH / 2);
      ctx.rotate(f.rot);
      drawBlock(-f.w / 2, -BH / 2, f.w, f.c, 0);
      ctx.restore();
    });
    // 파티클
    G.parts.forEach((p) => {
      ctx.globalAlpha = Math.min(1, p.l / 15);
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
    });
    ctx.globalAlpha = 1;
    // 떠오르는 글자
    G.texts.forEach((t) => {
      const k = t.t / 900;
      ctx.globalAlpha = 1 - k * k;
      ctx.font = (t.big ? 'bold 26px' : 'bold 18px') + ' DungGeunMo, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#6b4a12';
      ctx.fillText(t.txt, t.x + 2, t.y - k * 30 + 2);
      ctx.fillStyle = t.col;
      ctx.fillText(t.txt, t.x, t.y - k * 30);
    });
    ctx.globalAlpha = 1;
    // 점수
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px DungGeunMo, monospace';
    ctx.fillStyle = '#3a2a4a'; ctx.fillText(String(G.score), W / 2 + 3, 63);
    ctx.fillStyle = '#fff8e6'; ctx.fillText(String(G.score), W / 2, 60);
    ctx.font = 'bold 14px DungGeunMo, monospace';
    ctx.fillStyle = '#fff8e6';
    ctx.textAlign = 'left';
    ctx.fillText('최고 ' + Math.max(getBest(), G.score) + '층', 10, 24);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#f7d560';
    ctx.fillText('₩' + calcReward(G.score).toLocaleString(), W - 10, 24);
    ctx.font = 'bold 12px DungGeunMo, monospace';
    ctx.fillStyle = '#fff8e6';
    ctx.fillText('다음 층 +₩' + floorReward(G.score + 1).toLocaleString(), W - 10, 42);

    if (G.flash > 0) {
      ctx.fillStyle = G.flashCol;
      ctx.globalAlpha = Math.min(0.55, G.flash * 1.6);
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }
    if (G.state === 'ready') {
      ctx.fillStyle = 'rgba(27,32,52,0.55)';
      ctx.fillRect(24, H / 2 - 68, W - 48, 134);
      ctx.strokeStyle = '#f7d560'; ctx.lineWidth = 3; ctx.strokeRect(24, H / 2 - 68, W - 48, 134);
      ctx.textAlign = 'center';
      ctx.font = 'bold 26px DungGeunMo, monospace';
      ctx.fillStyle = '#f7d560'; ctx.fillText('끝없이 쌓기', W / 2, H / 2 - 28);
      ctx.font = 'bold 15px DungGeunMo, monospace';
      ctx.fillStyle = '#fff8e6';
      ctx.fillText('화면을 탭하면 블록이 떨어져!', W / 2, H / 2 + 2);
      ctx.fillText('삐져나온 부분은 잘려나가', W / 2, H / 2 + 24);
      ctx.font = 'bold 13px DungGeunMo, monospace';
      ctx.fillStyle = '#f7d560';
      ctx.fillText('1~9층 ₩3 · 10층마다 보상 2배!', W / 2, H / 2 + 48);
    }
    ctx.restore();
  }

  function mix(a, b, t) {
    const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
    const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
    return '#' + pa.map((v, i) => Math.round(v + (pb[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  function loop(ts) {
    if (!running) return;
    const dt = Math.min(50, ts - (last || ts));
    last = ts;
    update(dt);
    draw();
    raf = requestAnimationFrame(loop);
  }

  function onPointer(e) {
    e.preventDefault();
    if (G.state === 'over') return;
    drop();
  }
  function onKey(e) {
    if (!running) return;
    if (['Space', 'Enter', 'ArrowDown'].includes(e.code)) {
      if (e.repeat) return;
      e.preventDefault();
      drop();
    }
  }

  return {
    init(canvas, h) {
      cv = canvas; ctx = cv.getContext('2d'); hooks = h || {};
      cv.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey);
    },
    start() {
      reset(); G.reported = false;
      running = true; last = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    retry() { this.start(); },
    getBest,
    floorReward,
    calcReward,
    debug() { return { state: G.state, score: G.score, reward: calcReward(G.score), nextFloorReward: floorReward(G.score + 1), speed: G.mover ? G.mover.speed : null, widths: G.stack.map((b) => b.w), texts: G.texts.map((t) => t.txt), plannedSpeed: moveSpeed(G.stack.length), mover: G.mover && { x: G.mover.x, w: G.mover.w }, top: { x: topBlock().x, w: topBlock().w }, combo: G.combo }; },
  };
})();
