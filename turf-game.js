/* 3인 사무실 땅따먹기 (스플래툰형: 밟아서 칠하기)
 * - 11x9 대칭 사무실 아레나 + 외곽 벽(13x11 타일, 32x32 도트 에셋)
 * - 33종 도트 에셋 전부 로드 (imageSmoothingEnabled = false)
 * - 30초 경쟁, 3-2-1 카운트다운, 법카 폭탄(3x3) / 아아(속도+50%) / 대형 롤러(3칸 폭)
 * - 1인(AI 2명) 즉시 시작 & 2~3인 실시간 방 동기화 모두 지원
 * - 순수 검정(#000000) 미사용, 진동 미사용, 고대비 색/패턴/숫자
 */
window.TurfGame = (function () {
  const COLS = 11;
  const ROWS = 9;
  const TILE = 32;
  const FULL_COLS = COLS + 2; // 13 (외곽 벽 1칸씩)
  const FULL_ROWS = ROWS + 2; // 11
  const CANVAS_W = FULL_COLS * TILE; // 416
  const CANVAS_H = FULL_ROWS * TILE; // 352
  const MATCH_SECONDS = 30;
  const COUNTDOWN_MS = 2100; // 3, 2, 1 각 0.7초
  const BASE_SPEED = 3.7; // tiles / sec
  const AMERICANO_MULT = 1.5;
  const BUFF_DURATION_MS = 4000;
  const ITEM_SPAWN_MS = 4200;
  const MAX_ITEMS = 3;

  const TEAMS = [
    null,
    { id: 1, key: 'p1', label: '1P', name: '코랄 레드', base: '#FF4D5A', light: '#FF8590', dark: '#D12638', outline: '#6B1622', text: '#FFF4F5', pattern: '빗금' },
    { id: 2, key: 'p2', label: '2P', name: '로열 블루', base: '#2E6BFF', light: '#70A2FF', dark: '#1B47C2', outline: '#122B6B', text: '#F0F6FF', pattern: '격자' },
    { id: 3, key: 'p3', label: '3P', name: '골드 옐로우', base: '#FFC824', light: '#FFE680', dark: '#D99600', outline: '#6E4800', text: '#3D2600', pattern: '다이아' },
  ];

  // 11x9 대칭 장애물 배치 (10개 장애물 -> 칠할 수 있는 칸 89칸)
  const OBSTACLES = [
    { c: 2, r: 2, kind: 'desk' },
    { c: 8, r: 2, kind: 'desk' },
    { c: 2, r: 6, kind: 'desk' },
    { c: 8, r: 6, kind: 'desk' },
    { c: 4, r: 2, kind: 'plant' },
    { c: 6, r: 2, kind: 'plant' },
    { c: 4, r: 6, kind: 'plant' },
    { c: 6, r: 6, kind: 'plant' },
    { c: 3, r: 4, kind: 'copier' },
    { c: 7, r: 4, kind: 'copier' },
  ];

  const OBSTACLE_MAP = new Map();
  for (const o of OBSTACLES) OBSTACLE_MAP.set(o.c + ',' + o.r, o.kind);
  const PAINTABLE_TOTAL = COLS * ROWS - OBSTACLES.length; // 89

  const SPAWNS = [
    null,
    { c: 1, r: 1, dir: 'right' },
    { c: 9, r: 1, dir: 'left' },
    { c: 5, r: 7, dir: 'up' },
  ];

  const AI_PROFILES = [
    { id: 'ai_kim', nickname: '김대리 AI', avatarColor: 2, hat: 'hat_cap', decor: 'decor_glasses', isAi: true },
    { id: 'ai_park', nickname: '박과장 AI', avatarColor: 5, hat: 'hat_headset', decor: 'decor_sunglasses', isAi: true },
    { id: 'ai_lee', nickname: '이차장 AI', avatarColor: 7, hat: 'hat_crown', decor: null, isAi: true },
  ];

  const ASSET_BASE = 'assets/turf/';
  const ASSET_FILES = [
    'floor_neutral_1.png', 'floor_neutral_2.png',
    'turf_p1.png', 'turf_p2.png', 'turf_p3.png',
    'obstacle_desk.png', 'obstacle_plant.png', 'obstacle_copier.png',
    'wall_outer.png',
    'item_card_bomb_1.png', 'item_card_bomb_2.png',
    'item_americano_1.png', 'item_americano_2.png',
    'item_roller_1.png', 'item_roller_2.png',
    'fx_splash_p1_1.png', 'fx_splash_p1_2.png', 'fx_splash_p1_3.png',
    'fx_splash_p2_1.png', 'fx_splash_p2_2.png', 'fx_splash_p2_3.png',
    'fx_splash_p3_1.png', 'fx_splash_p3_2.png', 'fx_splash_p3_3.png',
    'crown_1st.png',
    'ui_clock.png',
    'ui_trophy_1.png', 'ui_trophy_2.png', 'ui_trophy_3.png',
    'ui_dpad_up.png', 'ui_dpad_down.png', 'ui_dpad_left.png', 'ui_dpad_right.png',
  ];

  const assets = {};
  let assetsStarted = false;

  function preloadAssets() {
    if (assetsStarted) return;
    assetsStarted = true;
    for (const file of ASSET_FILES) {
      const img = new Image();
      img.decoding = 'async';
      img.src = ASSET_BASE + file;
      assets[file] = img;
    }
  }

  function getImg(file) {
    const img = assets[file];
    return img && img.complete && img.naturalWidth > 0 ? img : null;
  }

  function isObstacle(c, r) {
    return c < 0 || c >= COLS || r < 0 || r >= ROWS || OBSTACLE_MAP.has(c + ',' + r);
  }

  function $(id) { return document.getElementById(id); }

  let hooks = {
    getMe: () => null,
    onPlayerUpdate: () => {},
    showToast: () => {},
    openGamesHub: () => {},
    sendWs: () => false,
    submitTurf: async () => null,
  };

  let initialized = false;
  let mode = 'idle'; // 'idle' | 'lobby' | 'waiting' | 'solo' | 'multi' | 'result'
  let myTeam = 1;
  let inRoom = false;
  let isHost = false;
  let currentRoomId = null;
  let roomPlayers = [];
  let knownRooms = [];

  // Active match state
  let state = null;
  let rafId = null;
  let lastFrameTs = 0;
  let heldDirs = []; // stack of pressed directions ('up'|'down'|'left'|'right')
  let lastSentDir = null;
  let swipeStart = null;
  let submittedMatchId = null;
  let splashes = []; // { c, r, team, startedAt }
  let popups = []; // { x, y, text, color, startedAt }
  let prevGrid = null;
  let prevCounts = [0, 0, 0, 0];
  let lastCountdownNum = 0;

  function currentInputDir() {
    return heldDirs.length ? heldDirs[heldDirs.length - 1] : null;
  }

  function pushDir(dir) {
    if (!dir) return;
    heldDirs = heldDirs.filter((d) => d !== dir);
    heldDirs.push(dir);
    syncMultiInput();
    updateDpadHighlight();
  }

  function releaseDir(dir) {
    if (!dir) {
      heldDirs = [];
    } else {
      heldDirs = heldDirs.filter((d) => d !== dir);
    }
    syncMultiInput();
    updateDpadHighlight();
  }

  function updateDpadHighlight() {
    const active = currentInputDir();
    document.querySelectorAll('.turf-dpad-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.turfDir === active);
    });
  }

  function syncMultiInput() {
    if (mode !== 'multi' || !inRoom) return;
    const d = currentInputDir();
    if (d !== lastSentDir) {
      lastSentDir = d;
      hooks.sendWs({ type: 'turf_input', dir: d });
    }
  }

  function showPanel(which) {
    const ids = ['turf-lobby', 'turf-waiting', 'turf-match', 'turf-result'];
    ids.forEach((id) => {
      const el = $(id);
      if (el) el.classList.toggle('hide', id !== 'turf-' + which);
    });
    const badge = $('turf-status-badge');
    if (badge) {
      if (which === 'lobby') badge.textContent = '대기실';
      else if (which === 'waiting') badge.textContent = '방 대기중';
      else if (which === 'match') badge.textContent = mode === 'multi' ? '실시간 3인전' : '1인 + AI 2명';
      else if (which === 'result') badge.textContent = '경기 결과';
    }
  }

  function createLocalState(me) {
    const grid = new Uint8Array(COLS * ROWS);
    const meProfile = {
      team: 1,
      id: me ? me.id : 'me',
      nickname: me ? me.nickname : '나',
      avatarColor: me ? me.avatarColor : null,
      hat: me ? me.hat : null,
      decor: me ? me.decor : null,
      isAi: false,
    };
    const players = [
      makePlayerObj(1, meProfile),
      makePlayerObj(2, AI_PROFILES[0]),
      makePlayerObj(3, AI_PROFILES[1]),
    ];
    for (const p of players) {
      const c = Math.floor(p.x), r = Math.floor(p.y);
      if (!isObstacle(c, r)) grid[r * COLS + c] = p.team;
    }
    const now = performance.now();
    return {
      matchId: 'SOLO-' + Date.now(),
      phase: 'countdown', // 'countdown' | 'playing' | 'ended'
      startedAt: now,
      playStartAt: now + COUNTDOWN_MS,
      timeLeftMs: MATCH_SECONDS * 1000,
      grid,
      players,
      items: [],
      nextItemAt: now + COUNTDOWN_MS + 1800,
      nextItemId: 1,
      counts: [0, 1, 1, 1],
      percents: [0, 1, 1, 1],
      leader: 0,
    };
  }

  function makePlayerObj(team, profile) {
    const sp = SPAWNS[team];
    return {
      team,
      id: profile.id || ('p' + team),
      nickname: profile.nickname || (team + 'P'),
      avatarColor: profile.avatarColor != null ? profile.avatarColor : null,
      hat: profile.hat || null,
      decor: profile.decor || null,
      isAi: !!profile.isAi,
      x: sp.c + 0.5,
      y: sp.r + 0.5,
      dir: sp.dir,
      moving: false,
      speedUntil: 0,
      rollerUntil: 0,
      aiDir: sp.dir,
      aiThinkAt: 0,
      animT: 0,
    };
  }

  function addSplash(c, r, team) {
    splashes.push({ c, r, team, startedAt: performance.now() });
    if (splashes.length > 48) splashes.shift();
  }

  function addPopup(tileX, tileY, text, color) {
    popups.push({ x: tileX, y: tileY, text, color, startedAt: performance.now() });
    if (popups.length > 16) popups.shift();
  }

  function paintTileLocal(st, c, r, team) {
    if (isObstacle(c, r)) return false;
    const idx = r * COLS + c;
    if (st.grid[idx] !== team) {
      st.grid[idx] = team;
      addSplash(c, r, team);
      return true;
    }
    return false;
  }

  function paintForPlayerLocal(st, p, now) {
    const c = Math.floor(p.x);
    const r = Math.floor(p.y);
    let painted = paintTileLocal(st, c, r, p.team);
    if (p.rollerUntil > now) {
      // 3칸 폭 넓게 칠하기 (이동 방향에 수직)
      const horiz = (p.dir === 'left' || p.dir === 'right');
      const offsets = horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
      for (const [dc, dr] of offsets) {
        if (paintTileLocal(st, c + dc, r + dr, p.team)) painted = true;
      }
    }
    return painted;
  }

  function spawnItemLocal(st) {
    if (st.items.length >= MAX_ITEMS) return;
    const candidates = [];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (isObstacle(c, r)) continue;
        if (st.items.some((it) => it.c === c && it.r === r)) continue;
        if (st.players.some((p) => Math.hypot(p.x - (c + 0.5), p.y - (r + 0.5)) < 1.3)) continue;
        candidates.push({ c, r });
      }
    }
    if (!candidates.length) return;
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    const kinds = ['card_bomb', 'americano', 'roller'];
    const kind = kinds[Math.floor(Math.random() * kinds.length)];
    st.items.push({ id: st.nextItemId++, c: pick.c, r: pick.r, kind });
  }

  function chooseAiDir(st, p, now) {
    const c = Math.floor(p.x);
    const r = Math.floor(p.y);
    const dirs = [
      { d: 'up', dc: 0, dr: -1 },
      { d: 'down', dc: 0, dr: 1 },
      { d: 'left', dc: -1, dr: 0 },
      { d: 'right', dc: 1, dr: 0 },
    ];
    const valid = dirs.filter((x) => !isObstacle(c + x.dc, r + x.dr));
    if (!valid.length) return null;

    // 가장 가까운 아이템 탐색
    let targetItem = null;
    let bestItemDist = 5.5;
    for (const it of st.items) {
      const dist = Math.abs(it.c - c) + Math.abs(it.r - r);
      if (dist < bestItemDist) {
        bestItemDist = dist;
        targetItem = it;
      }
    }

    let bestScore = -1e9;
    let bestDir = valid[0].d;

    for (const opt of valid) {
      const nc = c + opt.dc;
      const nr = r + opt.dr;
      let score = Math.random() * 1.4;

      // 바로 앞 칸 가치
      const cell = st.grid[nr * COLS + nc];
      if (cell === 0) score += 10;
      else if (cell !== p.team) score += (cell === st.leader ? 9.5 : 8);
      else score -= 3;

      // 2칸 앞 가치 미리 보기
      const nc2 = nc + opt.dc;
      const nr2 = nr + opt.dr;
      if (!isObstacle(nc2, nr2)) {
        const cell2 = st.grid[nr2 * COLS + nc2];
        if (cell2 === 0) score += 4.5;
        else if (cell2 !== p.team) score += 4;
      } else {
        score -= 1.5;
      }

      // 방향 관성 (너무 바들바들 떨리지 않게)
      if (opt.d === p.aiDir) score += 2.2;
      if ((opt.d === 'left' && p.aiDir === 'right') || (opt.d === 'right' && p.aiDir === 'left') ||
          (opt.d === 'up' && p.aiDir === 'down') || (opt.d === 'down' && p.aiDir === 'up')) {
        score -= 3.5;
      }

      // 아이템 쪽 가중치
      if (targetItem) {
        const curDist = Math.abs(targetItem.c - c) + Math.abs(targetItem.r - r);
        const nxtDist = Math.abs(targetItem.c - nc) + Math.abs(targetItem.r - nr);
        if (nxtDist < curDist) score += 14;
      }

      if (score > bestScore) {
        bestScore = score;
        bestDir = opt.d;
      }
    }
    p.aiDir = bestDir;
    p.aiThinkAt = now + 170 + Math.random() * 110;
    return bestDir;
  }

  function movePlayerLocal(p, dir, dt, now) {
    if (!dir) {
      p.moving = false;
      return;
    }
    p.dir = dir;
    p.moving = true;
    p.animT += dt;
    const speed = BASE_SPEED * (p.speedUntil > now ? AMERICANO_MULT : 1);
    const step = speed * dt;
    const half = 0.34;
    let dx = 0, dy = 0;
    if (dir === 'left') dx = -step;
    else if (dir === 'right') dx = step;
    else if (dir === 'up') dy = -step;
    else if (dir === 'down') dy = step;

    let nx = p.x + dx;
    let ny = p.y + dy;

    // 부드러운 레인 정렬 (모서리 걸림 방지)
    if (dx !== 0) {
      const targetY = Math.floor(p.y) + 0.5;
      const diff = targetY - p.y;
      if (Math.abs(diff) > 0.02) ny += Math.sign(diff) * Math.min(Math.abs(diff), step * 0.85);
    } else if (dy !== 0) {
      const targetX = Math.floor(p.x) + 0.5;
      const diff = targetX - p.x;
      if (Math.abs(diff) > 0.02) nx += Math.sign(diff) * Math.min(Math.abs(diff), step * 0.85);
    }

    // 경계 및 장애물 충돌 체크
    if (canOccupy(nx, p.y, half)) p.x = nx;
    if (canOccupy(p.x, ny, half)) p.y = ny;
    p.x = Math.max(0.4, Math.min(COLS - 0.4, p.x));
    p.y = Math.max(0.4, Math.min(ROWS - 0.4, p.y));
  }

  function canOccupy(x, y, half) {
    const pts = [
      [x - half, y - half],
      [x + half, y - half],
      [x - half, y + half],
      [x + half, y + half],
    ];
    for (const [px, py] of pts) {
      if (isObstacle(Math.floor(px), Math.floor(py))) return false;
    }
    return true;
  }

  function computeCounts(grid) {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < grid.length; i++) {
      const v = grid[i];
      if (v >= 1 && v <= 3) counts[v]++;
    }
    const percents = [
      0,
      Math.round((counts[1] / PAINTABLE_TOTAL) * 100),
      Math.round((counts[2] / PAINTABLE_TOTAL) * 100),
      Math.round((counts[3] / PAINTABLE_TOTAL) * 100),
    ];
    let leader = 0;
    let maxC = 0;
    for (let t = 1; t <= 3; t++) {
      if (counts[t] > maxC) { maxC = counts[t]; leader = t; }
    }
    return { counts, percents, leader };
  }

  function stepLocalMatch(now, dt) {
    if (!state || state.phase === 'ended') return;

    if (state.phase === 'countdown') {
      const rem = state.playStartAt - now;
      const num = Math.ceil(rem / 700);
      if (num !== lastCountdownNum && num >= 1 && num <= 3) {
        lastCountdownNum = num;
        if (window.SFX) SFX.click();
      }
      if (rem <= 0) {
        state.phase = 'playing';
        state.timeLeftMs = MATCH_SECONDS * 1000;
        if (window.SFX) SFX.ok();
      }
      updateHud();
      return;
    }

    const elapsed = now - state.playStartAt;
    state.timeLeftMs = Math.max(0, MATCH_SECONDS * 1000 - elapsed);

    if (now >= state.nextItemAt) {
      spawnItemLocal(state);
      state.nextItemAt = now + ITEM_SPAWN_MS;
    }

    const myDir = currentInputDir();
    for (const p of state.players) {
      let dir = null;
      if (!p.isAi && p.team === myTeam) {
        dir = myDir;
      } else {
        if (now >= p.aiThinkAt) chooseAiDir(state, p, now);
        dir = p.aiDir;
      }
      movePlayerLocal(p, dir, dt, now);
      const painted = paintForPlayerLocal(state, p, now);
      if (painted && p.team === myTeam && window.SFX && Math.random() < 0.25) {
        SFX.bounce();
      }

      // 아이템 획득 판정
      for (let i = state.items.length - 1; i >= 0; i--) {
        const it = state.items[i];
        if (Math.hypot(p.x - (it.c + 0.5), p.y - (it.r + 0.5)) < 0.72) {
          state.items.splice(i, 1);
          applyItemLocal(state, p, it, now);
        }
      }
    }

    const stats = computeCounts(state.grid);
    state.counts = stats.counts;
    state.percents = stats.percents;
    state.leader = stats.leader;
    updateHud();

    if (state.timeLeftMs <= 0) {
      state.phase = 'ended';
      finishMatch(buildStandings(state));
    }
  }

  function applyItemLocal(st, p, it, now) {
    const teamInfo = TEAMS[p.team];
    if (it.kind === 'card_bomb') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          paintTileLocal(st, it.c + dc, it.r + dr, p.team);
        }
      }
      addPopup(it.c + 0.5, it.r + 0.2, '💳 법카 폭탄 3×3!', teamInfo.light);
      if (window.SFX) SFX.vbSpike();
    } else if (it.kind === 'americano') {
      p.speedUntil = now + BUFF_DURATION_MS;
      addPopup(p.x, p.y - 0.5, '☕ 아아 속도 +50%!', '#7ef2e4');
      if (window.SFX) SFX.coin();
    } else if (it.kind === 'roller') {
      p.rollerUntil = now + BUFF_DURATION_MS;
      addPopup(p.x, p.y - 0.5, '🖌 대형 롤러 3칸!', '#ffe680');
      if (window.SFX) SFX.score();
    }
  }

  function buildStandings(st) {
    const list = st.players.map((p) => ({
      team: p.team,
      id: p.id,
      nickname: p.nickname,
      isAi: !!p.isAi,
      tiles: st.counts[p.team] || 0,
      percent: st.percents[p.team] || 0,
    }));
    list.sort((a, b) => (b.tiles - a.tiles) || (a.isAi === b.isAi ? a.team - b.team : (a.isAi ? 1 : -1)));
    return list.map((row, idx) => ({
      ...row,
      rank: idx + 1,
      reward: idx === 0 ? 200 : idx === 1 ? 50 : 0,
    }));
  }

  async function finishMatch(standings) {
    stopLoop();
    const myRow = standings.find((r) => r.team === myTeam) || standings[0];
    const matchId = state ? state.matchId : ('M-' + Date.now());

    mode = 'result';
    showPanel('result');
    renderResultScreen(standings, myRow, null);

    if (window.SFX) {
      if (myRow.rank === 1) SFX.batCheer();
      else if (myRow.rank === 2) SFX.ok();
      else SFX.no();
    }

    if (submittedMatchId === matchId) return;
    submittedMatchId = matchId;

    try {
      const res = await hooks.submitTurf(myRow.rank, myRow.percent);
      if (res && res.player) {
        hooks.onPlayerUpdate(res.player);
      }
      renderResultScreen(standings, myRow, res);
    } catch (e) {
      renderResultScreen(standings, myRow, { error: (e && e.message) || '정산에 실패했어.' });
    }
  }

  function renderResultScreen(standings, myRow, apiRes) {
    const titleEl = $('turf-res-title');
    const cashEl = $('turf-res-cash');
    const noteEl = $('turf-res-note');
    const listEl = $('turf-res-standings');

    if (titleEl) {
      if (myRow.rank === 1) titleEl.textContent = '🏆 1등! 사무실 완전 접수!';
      else if (myRow.rank === 2) titleEl.textContent = '🥈 2등! 아깝다, 다음엔 1등!';
      else titleEl.textContent = '🥉 3등! 바닥부터 다시 칠하자!';
    }
    if (cashEl) {
      if (apiRes && apiRes.unavailable) {
        cashEl.textContent = '보상 대기중';
        cashEl.className = 'res-cash';
      } else {
        const delta = apiRes && typeof apiRes.cashDelta === 'number' ? apiRes.cashDelta : myRow.reward;
        cashEl.textContent = delta > 0 ? '+₩' + delta.toLocaleString() : '₩0';
        cashEl.className = 'res-cash' + (delta === 0 ? ' neg' : '');
      }
    }
    if (noteEl) {
      if (apiRes && apiRes.unavailable) {
        noteEl.textContent = apiRes.message || '온라인 땅따먹기 보상 정산은 아직 준비 중이야.';
      } else if (apiRes && apiRes.error) {
        noteEl.textContent = apiRes.error;
      } else {
        noteEl.textContent = '내 점유율 ' + myRow.percent + '% (' + myRow.tiles + '/' + PAINTABLE_TOTAL + '칸) · 1등 ₩200 / 2등 ₩50 / 3등 ₩0';
      }
    }
    if (listEl) {
      listEl.innerHTML = standings.map((r) => {
        const t = TEAMS[r.team];
        const isMe = r.team === myTeam;
        const trophyFile = ASSET_BASE + 'ui_trophy_' + r.rank + '.png';
        return (
          '<div class="turf-res-row' + (isMe ? ' is-me' : '') + '">' +
            '<img class="turf-trophy-img" src="' + trophyFile + '" alt="' + r.rank + '등 트로피" width="24" height="24">' +
            '<span class="turf-team-dot" style="background:' + t.base + ';border-color:' + t.outline + '"></span>' +
            '<span class="turf-res-name">' + escapeHtml(r.nickname) + (isMe ? ' (나)' : '') + '</span>' +
            '<span class="turf-res-pct">' + r.percent + '% <small>(' + r.tiles + '칸)</small></span>' +
            '<span class="turf-res-reward">' + (r.reward > 0 ? '+₩' + r.reward : '₩0') + '</span>' +
          '</div>'
        );
      }).join('');
    }
  }

  function updateHud() {
    if (!state) return;
    const sec = state.phase === 'countdown'
      ? MATCH_SECONDS
      : Math.ceil(state.timeLeftMs / 1000);
    const timerEl = $('turf-timer-val');
    const timerWrap = $('turf-timer-box');
    if (timerEl) timerEl.textContent = sec + 's';
    if (timerWrap) timerWrap.classList.toggle('urgent', state.phase === 'playing' && sec <= 5);

    const c1 = state.counts[1] || 0;
    const c2 = state.counts[2] || 0;
    const c3 = state.counts[3] || 0;
    const w1 = (c1 / PAINTABLE_TOTAL) * 100;
    const w2 = (c2 / PAINTABLE_TOTAL) * 100;
    const w3 = (c3 / PAINTABLE_TOTAL) * 100;
    const b1 = $('turf-bar-p1'), b2 = $('turf-bar-p2'), b3 = $('turf-bar-p3');
    if (b1) b1.style.width = w1.toFixed(1) + '%';
    if (b2) b2.style.width = w2.toFixed(1) + '%';
    if (b3) b3.style.width = w3.toFixed(1) + '%';

    for (let t = 1; t <= 3; t++) {
      const p = state.players.find((pl) => pl.team === t);
      const chip = $('turf-chip-' + t);
      const nameEl = $('turf-name-' + t);
      const pctEl = $('turf-pct-' + t);
      if (nameEl && p) nameEl.textContent = p.nickname + (t === myTeam ? ' (나)' : '');
      if (pctEl) pctEl.textContent = (state.percents[t] || 0) + '%';
      if (chip) {
        chip.classList.toggle('is-leader', state.leader === t && (state.counts[t] || 0) > 0);
        chip.classList.toggle('is-me', t === myTeam);
      }
    }

    // 내 버프 배지
    const buffEl = $('turf-buff-bar');
    if (buffEl) {
      const meP = state.players.find((pl) => pl.team === myTeam);
      const now = mode === 'multi' ? (state.serverNow || performance.now()) : performance.now();
      const parts = [];
      if (meP && meP.speedUntil > now) {
        parts.push('☕ 아아 속도UP ' + Math.ceil((meP.speedUntil - now) / 1000) + 's');
      }
      if (meP && meP.rollerUntil > now) {
        parts.push('🖌 3칸 롤러 ' + Math.ceil((meP.rollerUntil - now) / 1000) + 's');
      }
      buffEl.textContent = parts.length ? parts.join('  ·  ') : '밟아서 바닥 칠하기! 아이템을 먼저 먹어봐!';
      buffEl.classList.toggle('has-buff', parts.length > 0);
    }
  }

  function drawArena(now) {
    const canvas = $('turf-canvas');
    if (!canvas || !state) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. 외곽 벽 타일 (13x11 테두리)
    const wallImg = getImg('wall_outer.png');
    for (let r = 0; r < FULL_ROWS; r++) {
      for (let c = 0; c < FULL_COLS; c++) {
        if (r === 0 || r === FULL_ROWS - 1 || c === 0 || c === FULL_COLS - 1) {
          if (wallImg) {
            ctx.drawImage(wallImg, c * TILE, r * TILE, TILE, TILE);
          } else {
            ctx.fillStyle = '#2b3556';
            ctx.fillRect(c * TILE, r * TILE, TILE, TILE);
          }
        }
      }
    }

    // 2. 바닥 & 팀 영역 & 장애물 (11x9 내부)
    const floor1 = getImg('floor_neutral_1.png');
    const floor2 = getImg('floor_neutral_2.png');
    const turfImgs = [null, getImg('turf_p1.png'), getImg('turf_p2.png'), getImg('turf_p3.png')];

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const px = (c + 1) * TILE;
        const py = (r + 1) * TILE;
        const owner = state.grid[r * COLS + c];

        if (owner >= 1 && owner <= 3 && turfImgs[owner]) {
          ctx.drawImage(turfImgs[owner], px, py, TILE, TILE);
        } else if (owner >= 1 && owner <= 3) {
          ctx.fillStyle = TEAMS[owner].base;
          ctx.fillRect(px, py, TILE, TILE);
        } else {
          const fImg = ((c + r) % 2 === 0) ? floor1 : floor2;
          if (fImg) ctx.drawImage(fImg, px, py, TILE, TILE);
          else {
            ctx.fillStyle = ((c + r) % 2 === 0) ? '#d9d2c3' : '#cfc7b6';
            ctx.fillRect(px, py, TILE, TILE);
          }
        }

        const obsKind = OBSTACLE_MAP.get(c + ',' + r);
        if (obsKind) {
          const oImg = getImg('obstacle_' + obsKind + '.png');
          if (oImg) ctx.drawImage(oImg, px, py, TILE, TILE);
        }
      }
    }

    // 3. 페인트 스플래시 3프레임 이펙트
    const nextSplashes = [];
    for (const sp of splashes) {
      const age = now - sp.startedAt;
      if (age < 270) {
        const frame = Math.min(3, Math.floor(age / 90) + 1);
        const img = getImg('fx_splash_p' + sp.team + '_' + frame + '.png');
        if (img) {
          ctx.drawImage(img, (sp.c + 1) * TILE, (sp.r + 1) * TILE, TILE, TILE);
        }
        nextSplashes.push(sp);
      }
    }
    splashes = nextSplashes;

    // 4. 아이템 2프레임 애니메이션
    const itemFrame = (Math.floor(now / 260) % 2) + 1;
    const bob = Math.round(Math.sin(now / 180) * 2);
    for (const it of state.items) {
      const cx = (it.c + 1.5) * TILE;
      const cy = (it.r + 1.5) * TILE;
      // 바닥 반짝임 링 (비검정 고대비)
      ctx.save();
      ctx.fillStyle = 'rgba(255, 248, 214, 0.55)';
      ctx.beginPath();
      ctx.arc(cx, cy + 4, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3b4b78';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();

      const img = getImg('item_' + it.kind + '_' + itemFrame + '.png');
      if (img) {
        ctx.drawImage(img, Math.round(cx - 12), Math.round(cy - 14 + bob), 24, 24);
      }
    }

    // 5. 플레이어 슬라임 (y 좌표 순 정렬)
    const sortedPlayers = [...state.players].sort((a, b) => a.y - b.y);
    const MA = window.SlimeAvatar || window.MonkeyAvatar;
    const buffNow = mode === 'multi' ? (state.serverNow || now) : now;

    for (const p of sortedPlayers) {
      const team = TEAMS[p.team];
      const cx = Math.round((p.x + 1) * TILE);
      const cy = Math.round((p.y + 1) * TILE);

      // 발밑 팀 색 오라 링 (고대비, 검정 미사용)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(cx, cy + 8, 15, 9, 0, 0, Math.PI * 2);
      ctx.fillStyle = team.base;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = team.outline;
      ctx.stroke();

      // 버프 오라 (아아 = 시안, 롤러 = 골드)
      if (p.speedUntil > buffNow || p.rollerUntil > buffNow) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + 8, 18, 11, 0, 0, Math.PI * 2);
        ctx.lineWidth = 2;
        ctx.strokeStyle = p.rollerUntil > buffNow ? '#FFF07C' : '#72F7E8';
        ctx.stroke();
      }
      ctx.restore();

      // 슬라임 본체 + 모자 + 장식
      if (MA) {
        const pal = MA.palette(MA.resolveColorIndex(p));
        const spr = p.moving && (Math.floor(now / 140) % 2 === 1) && MA.SPRITES && MA.SPRITES.MOVE1
          ? MA.OFFICE
          : MA.OFFICE;
        const scale = 2;
        const sw = spr[0].length * scale;
        const sh = spr.length * scale;
        const jumpBob = p.moving ? Math.abs(Math.round(Math.sin(now / 90) * 3)) : 0;
        const sx = Math.round(cx - sw / 2);
        const sy = Math.round(cy - sh + 12 - jumpBob);
        const flip = p.dir === 'right';
        drawGridSprite(ctx, spr, pal, sx, sy, scale, flip);
        const hatId = window.SlimeHats ? SlimeHats.resolveHat(p) : p.hat;
        if (hatId && window.SlimeHats) SlimeHats.drawOnSprite(ctx, hatId, spr, sx, sy, scale, flip);
        const decorId = window.SlimeDecor ? SlimeDecor.resolveDecor(p) : p.decor;
        if (decorId && window.SlimeDecor) SlimeDecor.drawOnSprite(ctx, decorId, spr, sx, sy, scale, flip);

        // 현재 1등 왕관 (crown_1st.png)
        if (state.leader === p.team && (state.counts[p.team] || 0) > 0) {
          const crown = getImg('crown_1st.png');
          if (crown) {
            const cBob = Math.round(Math.sin(now / 200) * 2);
            ctx.drawImage(crown, Math.round(cx - 10), Math.round(sy - 14 + cBob), 20, 15);
          }
        }
      }

      // 발밑 팀 번호 고대비 태그 (1P / 2P / 3P)
      const tag = p.team === myTeam ? team.label + ' 나' : team.label;
      ctx.font = 'bold 10px monospace';
      const tw = ctx.measureText(tag).width + 8;
      const tx = Math.round(cx - tw / 2);
      const ty = Math.round(cy + 12);
      ctx.fillStyle = team.outline;
      ctx.fillRect(tx - 1, ty - 1, tw + 2, 14);
      ctx.fillStyle = team.base;
      ctx.fillRect(tx, ty, tw, 12);
      ctx.fillStyle = team.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tag, cx, ty + 6);
    }

    // 6. 팝업 텍스트
    const nextPopups = [];
    for (const pop of popups) {
      const age = now - pop.startedAt;
      if (age < 950) {
        const px = Math.round((pop.x + 1) * TILE);
        const py = Math.round((pop.y + 1) * TILE - (age / 950) * 26);
        ctx.save();
        ctx.font = 'bold 13px monospace';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#1b2034';
        ctx.fillText(pop.text, px + 1, py + 1);
        ctx.fillStyle = pop.color || '#ffe680';
        ctx.fillText(pop.text, px, py);
        ctx.restore();
        nextPopups.push(pop);
      }
    }
    popups = nextPopups;

    // 7. 3-2-1 카운트다운 오버레이
    if (state.phase === 'countdown') {
      const rem = mode === 'multi'
        ? (state.countdownMs || 0)
        : Math.max(0, state.playStartAt - now);
      const num = Math.max(1, Math.ceil(rem / 700));
      ctx.save();
      ctx.fillStyle = 'rgba(27, 32, 52, 0.72)';
      ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
      ctx.fillStyle = '#262e49';
      ctx.strokeStyle = '#FFC824';
      ctx.lineWidth = 4;
      ctx.fillRect(CANVAS_W / 2 - 96, CANVAS_H / 2 - 54, 192, 108);
      ctx.strokeRect(CANVAS_W / 2 - 96, CANVAS_H / 2 - 54, 192, 108);
      ctx.fillStyle = '#FFC824';
      ctx.font = 'bold 48px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(num), CANVAS_W / 2, CANVAS_H / 2 - 8);
      ctx.fillStyle = '#f5eedc';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('밟아서 사무실 바닥을 칠해!', CANVAS_W / 2, CANVAS_H / 2 + 34);
      ctx.restore();
    }
  }

  function drawGridSprite(ctx, grid, pal, x, y, scale, flip) {
    const h = grid.length;
    const w = grid[0].length;
    for (let j = 0; j < h; j++) {
      const row = grid[j];
      for (let i = 0; i < w; i++) {
        const ch = row[i];
        if (ch === '.' || !pal[ch]) continue;
        ctx.fillStyle = pal[ch];
        const rx = flip ? (w - 1 - i) : i;
        ctx.fillRect(Math.round(x + rx * scale), Math.round(y + j * scale), scale, scale);
      }
    }
  }

  function loop(ts) {
    if (!lastFrameTs) lastFrameTs = ts;
    const dt = Math.min(0.05, (ts - lastFrameTs) / 1000);
    lastFrameTs = ts;
    if (mode === 'solo') {
      stepLocalMatch(ts, dt);
    }
    if (mode === 'solo' || mode === 'multi') {
      drawArena(ts);
      rafId = requestAnimationFrame(loop);
    }
  }

  function startLoop() {
    stopLoop();
    lastFrameTs = 0;
    rafId = requestAnimationFrame(loop);
  }

  function stopLoop() {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }

  function startSoloMatch() {
    preloadAssets();
    if (inRoom) {
      hooks.sendWs({ type: 'turf_leave' });
      inRoom = false;
      isHost = false;
      currentRoomId = null;
    }
    mode = 'solo';
    myTeam = 1;
    heldDirs = [];
    splashes = [];
    popups = [];
    lastCountdownNum = 0;
    submittedMatchId = null;
    state = createLocalState(hooks.getMe());
    showPanel('match');
    updateHud();
    startLoop();
  }

  function renderRooms(rooms) {
    knownRooms = rooms || [];
    const el = $('turf-room-list');
    if (!el) return;
    if (!knownRooms.length) {
      el.innerHTML = '<div class="empty-msg">열린 땅따먹기 방이 없어.<br><strong>바로 시작 (빈 자리 AI)</strong> 또는 <strong>+ 방 만들기</strong>를 눌러봐!</div>';
      return;
    }
    el.innerHTML = knownRooms.map((r) => {
      const playing = r.status === 'playing';
      const cnt = r.count || (r.players ? r.players.length : 1);
      const btnText = playing ? '진행중' : (cnt >= 3 ? '만석' : '입장 (' + cnt + '/3)');
      return (
        '<div class="vb-room-item">' +
          '<div>' +
            '<div class="vb-room-title">' + escapeHtml(r.hostName) + '님의 방 (' + cnt + '/3명)</div>' +
            '<div class="vb-room-sub">' + escapeHtml(r.id) + ' · ' + (playing ? '경기 진행중' : '참가자 모집중') + '</div>' +
          '</div>' +
          '<button class="px-btn btn-sm ' + (playing || cnt >= 3 ? 'btn-sub' : 'btn-accent') + '" data-turf-join="' + escapeHtml(r.id) + '" ' + (playing || cnt >= 3 ? 'disabled' : '') + ' type="button">' + btnText + '</button>' +
        '</div>'
      );
    }).join('');
    el.querySelectorAll('[data-turf-join]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (window.SFX) SFX.click();
        hooks.sendWs({ type: 'turf_join', roomId: btn.dataset.turfJoin });
      });
    });
  }

  function renderWaitingRoom() {
    const slotsEl = $('turf-waiting-slots');
    const infoEl = $('turf-waiting-info');
    const startBtn = $('btn-turf-room-start');
    if (infoEl) {
      infoEl.textContent = '방 코드: ' + (currentRoomId || '-') + ' · ' + roomPlayers.length + ' / 3명 입장 (빈 자리는 AI가 채워줘!)';
    }
    if (slotsEl) {
      let html = '';
      for (let t = 1; t <= 3; t++) {
        const p = roomPlayers.find((x) => x.team === t);
        const info = TEAMS[t];
        html +=
          '<div class="turf-slot-card" style="border-color:' + info.base + '">' +
            '<span class="turf-team-dot" style="background:' + info.base + ';border-color:' + info.outline + '"></span>' +
            '<strong style="color:' + info.light + '">' + info.label + '</strong>' +
            '<span class="turf-slot-name">' + (p ? escapeHtml(p.nickname) : '빈 자리 (시작 시 AI)') + '</span>' +
          '</div>';
      }
      slotsEl.innerHTML = html;
    }
    if (startBtn) {
      startBtn.classList.toggle('hide', !isHost);
    }
  }

  function handleWsMessage(msg) {
    if (!msg || !msg.type) return;
    if (msg.type === 'turf_rooms') {
      renderRooms(msg.rooms || []);
    } else if (msg.type === 'turf_err') {
      hooks.showToast(msg.error || '땅따먹기 방 오류');
      if (window.SFX) SFX.no();
    } else if (msg.type === 'turf_joined' || msg.type === 'turf_room_update') {
      inRoom = true;
      currentRoomId = msg.roomId || currentRoomId;
      if (msg.team) myTeam = msg.team;
      if (typeof msg.isHost === 'boolean') isHost = msg.isHost;
      roomPlayers = msg.players || roomPlayers;
      mode = 'waiting';
      showPanel('waiting');
      renderWaitingRoom();
    } else if (msg.type === 'turf_start') {
      preloadAssets();
      inRoom = true;
      mode = 'multi';
      currentRoomId = msg.roomId || currentRoomId;
      myTeam = msg.team || myTeam || 1;
      heldDirs = [];
      lastSentDir = null;
      splashes = [];
      popups = [];
      prevGrid = null;
      submittedMatchId = null;
      applyServerState(msg.state, msg.matchId);
      showPanel('match');
      updateHud();
      startLoop();
      if (window.SFX) SFX.ok();
    } else if (msg.type === 'turf_state') {
      if (mode !== 'multi') return;
      applyServerState(msg.state, state ? state.matchId : null);
      updateHud();
    } else if (msg.type === 'turf_end') {
      inRoom = false;
      isHost = false;
      currentRoomId = null;
      if (msg.state) applyServerState(msg.state, msg.matchId);
      const standings = msg.standings || (state ? buildStandings(state) : []);
      finishMatch(standings);
    }
  }

  function applyServerState(srv, matchId) {
    if (!srv) return;
    const grid = srv.grid instanceof Uint8Array ? srv.grid : new Uint8Array(srv.grid || []);
    if (prevGrid && prevGrid.length === grid.length) {
      for (let i = 0; i < grid.length; i++) {
        if (grid[i] !== prevGrid[i] && grid[i] >= 1 && grid[i] <= 3) {
          addSplash(i % COLS, Math.floor(i / COLS), grid[i]);
        }
      }
    }
    prevGrid = new Uint8Array(grid);
    const stats = computeCounts(grid);
    state = {
      matchId: matchId || srv.matchId || (state ? state.matchId : 'MULTI-' + Date.now()),
      phase: srv.phase || 'playing',
      countdownMs: srv.countdownMs || 0,
      timeLeftMs: srv.timeLeftMs || 0,
      serverNow: srv.now || Date.now(),
      grid,
      players: srv.players || [],
      items: srv.items || [],
      counts: stats.counts,
      percents: stats.percents,
      leader: stats.leader,
    };
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  }

  function bindControls() {
    // 4방향 픽셀 D-pad (누르고 있으면 연속 이동)
    document.querySelectorAll('.turf-dpad-btn').forEach((btn) => {
      const dir = btn.dataset.turfDir;
      const down = (e) => {
        e.preventDefault();
        pushDir(dir);
      };
      const up = (e) => {
        e.preventDefault();
        releaseDir(dir);
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });

    // 캔버스 스와이프 / 드래그 조작
    const canvas = $('turf-canvas');
    if (canvas) {
      canvas.addEventListener('pointerdown', (e) => {
        if (mode !== 'solo' && mode !== 'multi') return;
        swipeStart = { x: e.clientX, y: e.clientY };
      });
      canvas.addEventListener('pointermove', (e) => {
        if (!swipeStart || (mode !== 'solo' && mode !== 'multi')) return;
        const dx = e.clientX - swipeStart.x;
        const dy = e.clientY - swipeStart.y;
        if (Math.hypot(dx, dy) > 16) {
          const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
          heldDirs = [dir];
          syncMultiInput();
          updateDpadHighlight();
          swipeStart = { x: e.clientX, y: e.clientY };
        }
      });
      const endSwipe = () => {
        if (!swipeStart) return;
        swipeStart = null;
        releaseDir(null);
      };
      canvas.addEventListener('pointerup', endSwipe);
      canvas.addEventListener('pointercancel', endSwipe);
    }

    // 키보드 방향키 / WASD
    const keyMap = {
      ArrowUp: 'up', KeyW: 'up',
      ArrowDown: 'down', KeyS: 'down',
      ArrowLeft: 'left', KeyA: 'left',
      ArrowRight: 'right', KeyD: 'right',
    };
    window.addEventListener('keydown', (e) => {
      if (mode !== 'solo' && mode !== 'multi') return;
      if (['INPUT', 'TEXTAREA'].includes(document.activeElement && document.activeElement.tagName)) return;
      const d = keyMap[e.code];
      if (d) {
        e.preventDefault();
        pushDir(d);
      }
    });
    window.addEventListener('keyup', (e) => {
      const d = keyMap[e.code];
      if (d) releaseDir(d);
    });
  }

  function init(opts) {
    if (opts) hooks = { ...hooks, ...opts };
    preloadAssets();
    if (initialized) return;
    initialized = true;

    bindControls();

    const btnQuick = $('btn-turf-quick');
    if (btnQuick) btnQuick.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      startSoloMatch();
    });

    const btnCreate = $('btn-turf-create');
    if (btnCreate) btnCreate.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      if (!hooks.sendWs({ type: 'turf_create' })) {
        hooks.showToast('서버 연결 중이야. 잠깐 뒤 다시 눌러봐!');
      }
    });

    const btnRoomStart = $('btn-turf-room-start');
    if (btnRoomStart) btnRoomStart.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      hooks.sendWs({ type: 'turf_start' });
    });

    const btnRoomLeave = $('btn-turf-room-leave');
    if (btnRoomLeave) btnRoomLeave.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      hooks.sendWs({ type: 'turf_leave' });
      inRoom = false;
      isHost = false;
      currentRoomId = null;
      open();
    });

    const btnBack = $('btn-turf-back');
    if (btnBack) btnBack.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      stop();
      hooks.openGamesHub();
    });

    const btnReturn = $('btn-turf-lobby-return');
    if (btnReturn) btnReturn.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      open();
    });

    const btnRetry = $('btn-turf-retry');
    if (btnRetry) btnRetry.addEventListener('click', () => {
      if (window.SFX) SFX.click();
      startSoloMatch();
    });
  }

  function open() {
    preloadAssets();
    stopLoop();
    heldDirs = [];
    mode = 'lobby';
    showPanel('lobby');
    hooks.sendWs({ type: 'turf_list' });
  }

  function stop() {
    stopLoop();
    heldDirs = [];
    if (inRoom) {
      hooks.sendWs({ type: 'turf_leave' });
      inRoom = false;
      isHost = false;
      currentRoomId = null;
    }
    mode = 'idle';
  }

  function getLoadedAssets() {
    return ASSET_FILES.map((file) => {
      const img = assets[file];
      return {
        file,
        loaded: !!(img && img.complete && img.naturalWidth > 0),
        naturalWidth: img ? img.naturalWidth : 0,
        naturalHeight: img ? img.naturalHeight : 0,
      };
    });
  }

  function getDebugState() {
    if (!state) return null;
    return {
      mode,
      myTeam,
      phase: state.phase,
      timeLeftMs: state.timeLeftMs,
      counts: state.counts,
      percents: state.percents,
      leader: state.leader,
      items: state.items,
      players: state.players.map((p) => ({
        team: p.team,
        nickname: p.nickname,
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        isAi: p.isAi,
      })),
    };
  }

  return {
    init,
    open,
    stop,
    handleWsMessage,
    startSoloMatch,
    getLoadedAssets,
    getDebugState,
    ASSET_FILES,
    COLS,
    ROWS,
    OBSTACLES,
    PAINTABLE_TOTAL,
  };
})();
