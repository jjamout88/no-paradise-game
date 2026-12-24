// 슬라임 점프 — 오른쪽으로 자동으로 달리는 슬라임이 탭/클릭으로 점프해서 코인을 먹고 장애물·구덩이를 피하는 게임
// 코인 1개 보상: 0~199m ₩5, 200m부터 ₩10, 300m부터 ₩20, 100m마다 +₩10 (서버가 정산), 기록은 달린 거리(M)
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
  // 거리별 코인 1개 보상: 0~199m ₩5, 200~299m ₩10, 300~399m ₩20, 100m마다 +₩10
  function coinValueAt(m) {
    const distM = Math.max(0, Math.floor(Number(m) || 0));
    return distM < 200 ? 5 : (Math.floor(distM / 100) - 1) * 10;
  }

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
    G.reward = 0;          // 거리별 코인 누적 보상(₩)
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
    G.nextLoop = 0;        // 다음에 이어 붙일 코스 바퀴 번호
    G.sinceGap = 0;
    G.anim = 0;
    G.deadT = 0;
    G.reported = false;
    G.clouds = [40, 150, 270, 330].map((x, i) => ({ x, y: 50 + i * 34, s: 1 + (i % 2) * 0.5 }));
    generate();
  }

  const rnd = (a, b) => a + Math.random() * (b - a); // 죽을 때 파티클용

  function meters() { return Math.floor(G.dist / PX_PER_M); }

  // 고정 코스: 1000M 길이의 코스 하나를 모든 판, 모든 사람이 똑같이 달린다 (외워서 하는 재미).
  // 1000M 뒤에는 같은 코스를 무한히 이어 붙이고, 바퀴마다 코인도 다시 나온다.
  // 코스 앞쪽은 구덩이가 좁고 한 칸 가시 위주, 1000M 쪽으로 갈수록 구덩이가 넓어지고 두 칸 가시가 나온다.
  // 시작(0~32M)과 끝(946~1000M)은 평지라서 바퀴가 이어지는 이음매에도 넉넉한 착지 여유가 있다.
  const COURSE_LEN = 1000 * PX_PER_M;
  const COURSE_PLATS = [[-200,833],[698,149],[918,354],[1348,374],[1795,645],[2533,587],[3223,178],[3482,224],[3796,225],[4104,515],[4726,481],[5320,202],[5619,905],[6666,313],[7106,223],[7480,229],[7850,331],[8318,322],[8775,786],[9698,742],[10579,1756],[12508,1423],[14131,823],[15138,862]];
  const COURSE_SPIKES = [[1157,22],[1601,22],[2083,22],[2309,22],[2980,22],[4459,22],[5987,44],[6338,22],[9334,22],[10201,22],[11087,44],[11572,22],[12048,44],[13155,44],[13664,22],[14687,22]];
  const COURSE_COINS = [[577,316],[666,314],[883,330],[1310,330],[1612,322],[1759,329],[2094,322],[2320,322],[2800,316],[2991,322],[3172,314],[3442,312],[3751,318],[4063,325],[5050,366],[5080,366],[5110,366],[5264,316],[6009,322],[6595,328],[7043,313],[7780,319],[8250,318],[8708,322],[9345,322],[9630,318],[10510,326],[12422,318],[13177,322],[13675,322],[14031,323],[14698,322],[15046,325]];

  function jumpDistAt(sp) { return sp * (2 * -JUMP_V / GRAV); }

  function addPlat(list, x, w) {
    const last = list[list.length - 1];
    if (last && x <= last.x + last.w + 0.5) { last.w = Math.max(last.w, x + w - last.x); return; } // 이어지는 바닥은 합침
    list.push({ x, w });
  }

  function generate() {
    while (G.nextLoop * COURSE_LEN < G.dist + W + 400) {
      const off = G.nextLoop * COURSE_LEN;
      for (const [x, w] of COURSE_PLATS) {
        // 두 번째 바퀴부터는 앞 바퀴 끝과 겹치는 부분(-200~0)을 잘라서 붙임
        const sx = G.nextLoop > 0 ? Math.max(0, x) : x;
        const sw = w - (sx - x);
        addPlat(G.plats, sx + off, sw); addPlat(G.allPlats, sx + off, sw);
      }
      for (const [x, w] of COURSE_SPIKES) { G.spikes.push({ x: x + off, w }); G.allSpikes.push({ x: x + off, w }); }
      for (const [x, y] of COURSE_COINS) G.coinList.push({ x: x + off, y, got: false });
      G.nextLoop++;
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
    if (hooks.onOver) hooks.onOver({ meters: m, coins: G.coins, reward: G.reward, best: Math.max(best, m), isNew });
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
        const val = coinValueAt(meters());
        G.coins++;
        G.reward += val;
        G.texts.push({ x: c.x - G.dist, y: c.y - 12, t: 0.6, txt: '+₩' + val });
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
    if (window.SlimeDecor) SlimeDecor.drawOnSprite(ctx, SlimeDecor.resolveDecor(p || { id: 'me' }), grid, x, y, 2, true);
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
    ctx.fillRect(W - 154, 8, 146, 26);
    drawCoin(W - 140, 21);
    ctx.fillStyle = '#f7d560';
    ctx.fillText(G.coins + '  ₩' + G.reward.toLocaleString(), W - 126, 27);

    if (G.state === 'ready') {
      ctx.fillStyle = 'rgba(18, 22, 38, 0.72)';
      ctx.fillRect(24, 144, W - 48, 134);
      ctx.strokeStyle = '#f7d560'; ctx.lineWidth = 3;
      ctx.strokeRect(24, 144, W - 48, 134);
      ctx.textAlign = 'center';
      ctx.font = 'bold 20px monospace';
      ctx.fillStyle = '#f7d560';
      ctx.fillText('슬라임 점프', W / 2, 176);
      ctx.font = 'bold 12px monospace';
      ctx.fillStyle = '#fffdf5';
      ctx.fillText('화면을 누르면 점프! 가시와 구덩이 조심', W / 2, 202);
      ctx.fillStyle = '#ffe58a';
      ctx.fillText('코인 ₩5 · 200m ₩10 · 300m ₩20', W / 2, 224);
      ctx.fillText('100m마다 코인 보상 +₩10!', W / 2, 242);
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#7ef2d4';
      ctx.fillText('탭해서 시작', W / 2, 266);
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
    extend(px) { const keep = G.dist; G.dist = px; generate(); G.dist = keep; return G.nextLoop * COURSE_LEN; },
    course() { return { coins: COURSE_COINS.map((c) => ({ x: c[0], y: c[1] })), courseLen: COURSE_LEN, allPlats: G.allPlats, allSpikes: G.allSpikes, plats: G.plats.map((p) => ({ x: p.x, w: p.w })), spikes: G.spikes.map((s) => ({ x: s.x, w: s.w })), nextX: G.nextX }; },
    consts: { GRAV, JUMP_V, GROUND_Y, PLAYER_X, PW, PH, PX_PER_M, COYOTE, BUFFER },
    speedAt,
    coinValueAt,
    debug() {
      return {
        state: G.state, meters: meters(), coins: G.coins, reward: G.reward, coinValue: coinValueAt(meters()), texts: G.texts.map((t) => t.txt), speed: G.speed, py: G.py, onGround: G.onGround,
        worldX: G.dist + PLAYER_X,
        spikes: G.spikes.map((s) => ({ x: Math.round(s.x - G.dist), w: s.w })),
        plats: G.plats.map((p) => ({ x: Math.round(p.x - G.dist), w: Math.round(p.w) })),
        coinsAhead: G.coinList.filter((c) => !c.got).map((c) => ({ x: Math.round(c.x - G.dist), y: Math.round(c.y) })),
      };
    },
  };
})();
