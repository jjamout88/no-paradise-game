// 슬라임 점프 — 오른쪽으로 자동으로 달리는 슬라임이 탭/클릭으로 점프해서 코인을 먹고 장애물·구덩이를 피하는 게임
// 코인 1개 = ₩10 (서버가 정산), 기록은 달린 거리(M)
window.JumpGame = (function () {
  const W = 360, H = 480;
  const PX_PER_M = 16;          // 16px = 1M
  const GROUND_Y = 392;        // 바닥 윗면
  const PLAYER_X = 84;         // 화면에서 플레이어 위치
  const PW = 30, PH = 28;       // 충돌 박스
  const GRAV = 2300;
  const JUMP_V = -640;         // 최고 높이 약 89px (전 139px), 체공 약 0.56초
  const COYOTE = 0.09, BUFFER = 0.12;
  const BEST_KEY = 'npwwr_best_jump';

  let cv = null, ctx = null, raf = 0, last = 0, running = false, hooks = {};
  const G = {};

  function bestKey() { return BEST_KEY + '_' + (hooks.nick ? hooks.nick() : 'guest'); }
  function getBest() { try { return Number(localStorage.getItem(bestKey()) || 0) || 0; } catch (_) { return 0; } }
  function setBest(v) { try { localStorage.setItem(bestKey(), String(v)); } catch (_) {} }

  // 달릴수록 점점 더 빨라짐
  function speedAt(m) { return Math.min(880, 280 + m * 0.8); }

  function reset() {
    G.state = 'ready';
    G.dist = 0;            // 달린 거리(px)
    G.coins = 0;
    G.speed = speedAt(0);
    G.py = GROUND_Y;       // 발 위치 y
    G.vy = 0;
    G.onGround = true;
    G.coyote = 0; G.buffer = 0;
    G.plats = [{ x: -200, w: 200 + 520 }];
    G.allPlats = [{ x: -200, w: 720 }]; G.allSpikes = [];
    G.spikes = [];
    G.coinList = [];
    G.parts = [];
    G.texts = [];
    G.nextX = 520;         // 다음 생성 위치(월드 x)
    G.sinceGap = 0;
    G.anim = 0;
    G.deadT = 0;
    G.reported = false;
    G.clouds = [40, 150, 270, 330].map((x, i) => ({ x, y: 50 + i * 34, s: 1 + (i % 2) * 0.5 }));
    generate();
  }

  const rnd = (a, b) => a + Math.random() * (b - a);
  const ri = (a, b) => Math.floor(rnd(a, b + 1));

  function meters() { return Math.floor(G.dist / PX_PER_M); }

  // 장애물 생성: 난이도(거리)에 따라 구덩이·가시가 늘고 넓어짐
  // 공정성: 모든 구간은 점프 한 번으로 넘을 수 있게, 점프 거리(체공 거리)의 비율로 폭을 정하고
  //        가시 앞뒤에는 달리고 다시 점프할 수 있는 여유 거리를 둔다.
  function jumpDistAt(sp) { return sp * (2 * -JUMP_V / GRAV); }
  function generate() {
    while (G.nextX < G.dist + W + 400) {
      const m = G.nextX / PX_PER_M;
      const d = Math.min(1, m / 700);
      const sp = speedAt(m);
      const jd = jumpDistAt(sp);
      const roll = Math.random();
      const gapChance = 0.30 + d * 0.18;
      if (roll < gapChance) {
        // 구덩이: 점프 거리의 30~50%
        const gap = Math.round(rnd(jd * 0.30, jd * (0.42 + d * 0.08)));
        G.nextX += gap;
        // 착지 뒤 다음 장애물까지 여유
        const segLen = Math.round(jd * rnd(0.62, 0.95));
        G.plats.push({ x: G.nextX, w: segLen }); G.allPlats.push({ x: G.nextX, w: segLen });
        if (Math.random() < 0.75) G.coinList.push({ x: G.nextX - gap / 2, y: GROUND_Y - 62 - rnd(0, 18), got: false });
        G.nextX += segLen;
      } else {
        const r2 = Math.random();
        const n = (m > 150 && Math.random() < 0.25 + d * 0.35) ? 2 : 1;
        if (r2 < 0.62) {
          // 가시: 앞쪽 도움닫기 + 뒤쪽 착지 여유
          const runUp = Math.round(jd * 0.45);
          const land = Math.round(jd * 0.50);
          const segLen = runUp + n * 22 + land;
          G.plats.push({ x: G.nextX, w: segLen }); G.allPlats.push({ x: G.nextX, w: segLen });
          addSpike(G.nextX + runUp, n);
          if (Math.random() < 0.7) G.coinList.push({ x: G.nextX + runUp + n * 11, y: GROUND_Y - 70, got: false });
          G.nextX += segLen;
        } else {
          const segLen = Math.round(jd * rnd(0.6, 0.9));
          G.plats.push({ x: G.nextX, w: segLen }); G.allPlats.push({ x: G.nextX, w: segLen });
          if (r2 < 0.85) {
            for (let i = 0; i < 3; i++) G.coinList.push({ x: G.nextX + segLen * 0.3 + i * 30, y: GROUND_Y - 26, got: false });
          } else {
            G.coinList.push({ x: G.nextX + segLen / 2, y: GROUND_Y - 76, got: false });
          }
          G.nextX += segLen;
        }
      }
    }
    G.plats = G.plats.filter((p) => p.x + p.w > G.dist - 60);
    G.spikes = G.spikes.filter((s) => s.x + s.w > G.dist - 60);
    G.coinList = G.coinList.filter((c) => c.x > G.dist - 60);
  }

  function addSpike(x, n) {
    G.spikes.push({ x, w: n * 22 }); G.allSpikes.push({ x, w: n * 22 });
  }

  function groundUnder(worldX) {
    return G.plats.some((p) => worldX >= p.x && worldX <= p.x + p.w);
  }

  function jump() {
    G.vy = JUMP_V;
    G.onGround = false;
    G.coyote = 0;
    G.buffer = 0;
    if (window.SFX && SFX.bounce) SFX.bounce();
  }

  function press() {
    if (G.state === 'ready') { G.state = 'play'; if (window.SFX) SFX.click(); return; }
    if (G.state !== 'play') return;
    if (G.onGround || G.coyote > 0) jump();
    else G.buffer = BUFFER;
  }

  function onPointer(e) { e.preventDefault(); press(); }
  function onKey(e) {
    if (e.code !== 'Space' && e.code !== 'ArrowUp') return;
    if (!cv || !cv.offsetParent || G.state === 'over') return;
    e.preventDefault();
    if (!e.repeat) press();
  }

  function die() {
    if (G.state !== 'play') return;
    G.state = 'over';
    G.deadT = 0;
    if (window.SFX && SFX.no) SFX.no();
    for (let i = 0; i < 14; i++) G.parts.push({ x: PLAYER_X + PW / 2, y: G.py - PH / 2, vx: rnd(-160, 160), vy: rnd(-260, -40), t: 0.6 });
  }

  function finish() {
    if (G.reported) return;
    G.reported = true;
    const m = meters();
    const best = getBest();
    const isNew = m > best;
    if (isNew) setBest(m);
    if (hooks.onOver) hooks.onOver({ meters: m, coins: G.coins, best: Math.max(best, m), isNew });
  }

  function update(dt) {
    G.anim += dt;
    G.parts.forEach((p) => { p.t -= dt; p.vy += 900 * dt; p.x += p.vx * dt; p.y += p.vy * dt; });
    G.parts = G.parts.filter((p) => p.t > 0);
    G.texts.forEach((t) => { t.t -= dt; t.y -= 30 * dt; });
    G.texts = G.texts.filter((t) => t.t > 0);
    if (G.state === 'over') {
      G.deadT += dt;
      if (G.deadT > 0.7) finish();
      return;
    }
    if (G.state !== 'play') return;

    G.speed = speedAt(meters());
    G.dist += G.speed * dt;
    generate();

    const wl = G.dist + PLAYER_X;        // 플레이어 왼쪽 월드 x
    const wr = wl + PW;
    const prevFeet = G.py;

    // 세로 이동
    if (G.buffer > 0) G.buffer -= dt;
    if (G.onGround) G.coyote = COYOTE; else G.coyote -= dt;
    G.vy += GRAV * dt;
    G.py += G.vy * dt;

    const supported = groundUnder(wl + 6) || groundUnder(wr - 6);
    if (G.vy >= 0 && supported && prevFeet <= GROUND_Y + 1 && G.py >= GROUND_Y) {
      G.py = GROUND_Y;
      G.vy = 0;
      const wasAir = !G.onGround;
      G.onGround = true;
      if (G.buffer > 0) jump();
      else if (wasAir && window.SFX && SFX.click) { /* 착지 */ }
    } else if (!supported && G.py >= GROUND_Y && G.onGround) {
      G.onGround = false; // 구덩이로 걸어 나감
    } else if (G.py < GROUND_Y) {
      G.onGround = false;
    }
    if (G.py > H + 40) { die(); return; }

    // 가시 충돌
    const top = G.py - PH, bot = G.py;
    for (const s of G.spikes) {
      const sl = s.x + 4, sr = s.x + s.w - 4;
      if (wr - 4 > sl && wl + 4 < sr && bot > GROUND_Y - 18 && top < GROUND_Y) { die(); return; }
    }

    // 코인
    const cx = (wl + wr) / 2, cy = G.py - PH / 2;
    for (const c of G.coinList) {
      if (c.got) continue;
      if (Math.abs(c.x - cx) < 22 && Math.abs(c.y - cy) < 24) {
        c.got = true;
        G.coins++;
        G.texts.push({ x: c.x - G.dist, y: c.y - 12, t: 0.6, txt: '+₩10' });
        if (window.SFX && SFX.trade) SFX.trade();
      }
    }
  }

  // ---- 그리기 ----
  function rect(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  function drawSpike(sx, w) {
    const n = Math.round(w / 22);
    for (let i = 0; i < n; i++) {
      const x = sx + i * 22;
      ctx.fillStyle = '#8d99b8';
      for (let r = 0; r < 11; r++) {
        const hw = Math.round((r + 1) * 1.0);
        ctx.fillRect(Math.round(x + 11 - hw), Math.round(GROUND_Y - 22 + r * 2), hw * 2, 2);
      }
      ctx.fillStyle = '#4d5878';
      ctx.fillRect(Math.round(x), GROUND_Y - 2, 22, 2);
      ctx.fillStyle = '#d6def0';
      ctx.fillRect(Math.round(x + 9), GROUND_Y - 16, 2, 6);
    }
  }

  function drawCoin(x, y) {
    const wob = Math.abs(Math.sin(G.anim * 4 + x * 0.01));
    const hw = Math.max(2, Math.round(8 * wob));
    rect(x - hw, y - 8, hw * 2, 16, '#9a6a12');
    rect(x - hw + 2, y - 6, Math.max(1, hw * 2 - 4), 12, '#f7d560');
    if (hw > 4) rect(x - 1, y - 4, 2, 8, '#c9a02e');
  }

  function drawPlayer() {
    const MA = window.SlimeAvatar || window.MonkeyAvatar;
    const p = hooks.player ? hooks.player() : null;
    const pal = MA.palette(MA.resolveColorIndex(p || { id: 'me' }));
    let spr = MA.SPRITES.MOVE1;
    if (G.state === 'over') spr = MA.SPRITES.LOSE;
    else if (!G.onGround && G.state === 'play') spr = MA.SPRITES.JUMP;
    else if (G.state === 'play') spr = (Math.floor(G.anim * 12) % 2) ? MA.SPRITES.MOVE2 : MA.SPRITES.MOVE1;
    else spr = (Math.floor(G.anim * 3) % 2) ? MA.SPRITES.IDLE2 : MA.SPRITES.IDLE1;
    const squash = G.onGround && G.state === 'play' ? 0 : 0;
    const x = PLAYER_X + PW / 2 - 28, y = G.py - 54 + squash;
    const grid = spr, gh = grid.length, gw = grid[0].length;
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
      const ch = grid[j][i];
      if (ch === '.' || !pal[ch]) continue;
      ctx.fillStyle = pal[ch];
      ctx.fillRect(Math.round(x + (gw - 1 - i) * 2), Math.round(y + j * 2), 2, 2); // 오른쪽으로 달리니까 오른쪽을 보게 뒤집음
    }    if (window.SlimeHats) SlimeHats.drawOnSprite(ctx, SlimeHats.resolveHat(p || { id: 'me' }), grid, x, y, 2, true);
  }

  function draw() {
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    // 하늘
    rect(0, 0, W, H, '#2b3a63');
    rect(0, 120, W, 90, '#334573');
    rect(0, 210, W, 100, '#3b4f82');
    // 구름 (느리게 흐름)
    G.clouds.forEach((c, i) => {
      const x = ((c.x - G.dist * 0.25) % (W + 80) + (W + 80)) % (W + 80) - 40;
      rect(x, c.y, 44 * c.s, 8, '#55699e');
      rect(x + 8, c.y - 6, 26 * c.s, 6, '#55699e');
    });
    // 먼 빌딩
    for (let i = -1; i < 8; i++) {
      const bw = 48;
      const bx = i * bw - ((G.dist * 0.45) % bw);
      const bh = 60 + ((i * 37 + Math.floor(G.dist * 0.45 / bw) * 53) % 70 + 70) % 70;
      rect(bx, GROUND_Y - bh, bw - 4, bh, '#263256');
      for (let wy = GROUND_Y - bh + 8; wy < GROUND_Y - 8; wy += 14) for (let wx = 6; wx < bw - 12; wx += 12) {
        if (((wx + wy + i) >> 1) % 3) rect(bx + wx, wy, 5, 6, '#4a5c8f');
      }
    }
    // 바닥
    G.plats.forEach((p) => {
      const x = p.x - G.dist;
      if (x > W || x + p.w < 0) return;
      rect(x, GROUND_Y, p.w, 6, '#7cc46a');
      rect(x, GROUND_Y + 6, p.w, H - GROUND_Y - 6, '#8a5a34');
      rect(x, GROUND_Y + 6, p.w, 3, '#5f3c20');
      for (let tx = Math.floor(p.x / 24) * 24; tx < p.x + p.w; tx += 24) {
        if (tx >= p.x) rect(tx - G.dist, GROUND_Y + 22 + ((tx / 24) % 2) * 18, 10, 3, '#6f4626');
      }
      // 구덩이 쪽 가장자리
      rect(x, GROUND_Y, 3, H - GROUND_Y, '#5f3c20');
      rect(x + p.w - 3, GROUND_Y, 3, H - GROUND_Y, '#5f3c20');
    });
    G.spikes.forEach((s) => drawSpike(s.x - G.dist, s.w));
    G.coinList.forEach((c) => { if (!c.got) drawCoin(c.x - G.dist, c.y); });
    if (G.state !== 'over' || G.deadT < 0.05) drawPlayer();
    G.parts.forEach((p) => rect(p.x, p.y, 4, 4, '#f7d560'));
    ctx.font = 'bold 12px monospace';
    G.texts.forEach((t) => { ctx.fillStyle = '#fff1a8'; ctx.fillText(t.txt, Math.round(t.x - 12), Math.round(t.y)); });

    // HUD
    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = '#1b2138';
    ctx.fillRect(8, 8, 118, 26);
    ctx.fillStyle = '#fffdf5';
    ctx.fillText(meters() + ' M', 16, 27);
    ctx.fillStyle = '#1b2138';
    ctx.fillRect(W - 126, 8, 118, 26);
    drawCoin(W - 112, 21);
    ctx.fillStyle = '#f7d560';
    ctx.fillText(G.coins + '  ₩' + (G.coins * 10).toLocaleString(), W - 98, 27);

    if (G.state === 'ready') {
      ctx.fillStyle = 'rgba(18, 22, 38, 0.72)';
      ctx.fillRect(30, 150, W - 60, 120);
      ctx.strokeStyle = '#f7d560'; ctx.lineWidth = 3;
      ctx.strokeRect(30, 150, W - 60, 120);
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#f7d560';
      ctx.fillText('슬라임 점프', W / 2, 184);
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#fffdf5';
      ctx.fillText('화면을 누르면 점프!', W / 2, 212);
      ctx.fillText('코인 1개 = ₩10 · 가시와 구덩이 조심', W / 2, 234);
      ctx.fillStyle = '#7ef2d4';
      ctx.fillText('탭해서 시작', W / 2, 258);
      ctx.textAlign = 'left';
    }
  }

  function loop(ts) {
    if (!running) return;
    if (!last) last = ts;
    let dt = Math.min(0.034, (ts - last) / 1000);
    last = ts;
    // 빠른 속도에서도 충돌이 새지 않게 잘게 나눠 계산
    const steps = 3;
    for (let i = 0; i < steps; i++) update(dt / steps);
    draw();
    raf = requestAnimationFrame(loop);
  }

  return {
    init(canvas, h) {
      cv = canvas; ctx = cv.getContext('2d'); hooks = h || {};
      cv.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey);
      reset();
    },
    start() {
      reset();
      running = true; last = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    getBest,
    extend(px) { const keep = G.dist; G.dist = px; generate(); G.dist = keep; return G.nextX; },
    course() { return { allPlats: G.allPlats, allSpikes: G.allSpikes, plats: G.plats.map((p) => ({ x: p.x, w: p.w })), spikes: G.spikes.map((s) => ({ x: s.x, w: s.w })), nextX: G.nextX }; },
    consts: { GRAV, JUMP_V, GROUND_Y, PLAYER_X, PW, PH, PX_PER_M, COYOTE, BUFFER },
    speedAt,
    debug() {
      return {
        state: G.state, meters: meters(), coins: G.coins, speed: G.speed, py: G.py, onGround: G.onGround,
        worldX: G.dist + PLAYER_X,
        spikes: G.spikes.map((s) => ({ x: Math.round(s.x - G.dist), w: s.w })),
        plats: G.plats.map((p) => ({ x: Math.round(p.x - G.dist), w: Math.round(p.w) })),
        coinsAhead: G.coinList.filter((c) => !c.got).map((c) => ({ x: Math.round(c.x - G.dist), y: Math.round(c.y) })),
      };
    },
  };
})();
