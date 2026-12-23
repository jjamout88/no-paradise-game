// 『도망친곳에 낙원은 없다』 메인 앱 컨트롤러
(function () {
  const $ = (id) => document.getElementById(id);

  // ---- Global State ----
  let me = null;
  let onlinePlayers = [];
  let latestChatByAuthor = {};
  let currentTab = 'office';
  let currentRankTab = 'cash';
  let animFrame = 0;

  // Format ISO timestamp in KST (Asia/Seoul)
  function fmtKst(iso) {
    if (!iso) return '';
    try {
      return new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(new Date(iso)) + ' KST';
    } catch (_) {
      return iso.slice(0, 16);
    }
  }

  function showToast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.remove('hide');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.add('hide'), 2200);
  }

  function updateHud() {
    if (!me) return;
    $('hud-nick').textContent = me.nickname;
    $('hud-cash').textContent = Number(me.cash).toLocaleString() + ' C';
    $('hud-online').textContent = '접속 ' + Math.max(1, onlinePlayers.length) + '명';
    renderOfficeOnlineChips();
  }

  function renderOfficeOnlineChips() {
    const box = $('office-online-list');
    if (!box) return;
    const list = onlinePlayers.length ? onlinePlayers : (me ? [me] : []);
    box.innerHTML = '';
    list.forEach((p) => {
      const span = document.createElement('span');
      span.className = 'online-chip';
      span.textContent = p.nickname + ' (' + Number(p.cash || 0).toLocaleString() + ' C)';
      box.appendChild(span);
    });
  }

  // ---- Title / Auth Screen ----
  let titleLoopId = null;
  function startTitleAnim() {
    stopTitleAnim();
    const cv = $('title-canvas');
    let t = 0;
    const step = () => {
      if ($('screen-auth').classList.contains('hide')) return;
      PixelArt.drawTitleBanner(cv, t++);
      titleLoopId = requestAnimationFrame(step);
    };
    titleLoopId = requestAnimationFrame(step);
  }
  function stopTitleAnim() {
    if (titleLoopId) { cancelAnimationFrame(titleLoopId); titleLoopId = null; }
  }

  $('tab-register').addEventListener('click', () => {
    SFX.click();
    $('tab-register').classList.add('active');
    $('tab-login').classList.remove('active');
    $('form-register').classList.remove('hide');
    $('form-login').classList.add('hide');
    $('auth-error').classList.add('hide');
  });

  $('tab-login').addEventListener('click', () => {
    SFX.click();
    $('tab-login').classList.add('active');
    $('tab-register').classList.remove('active');
    $('form-login').classList.remove('hide');
    $('form-register').classList.add('hide');
    $('auth-error').classList.add('hide');
  });

  function showAuthErr(msg) {
    const el = $('auth-error');
    el.textContent = msg;
    el.classList.remove('hide');
    SFX.no();
  }

  $('form-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('auth-error').classList.add('hide');
    const nick = $('input-nickname').value.trim();
    try {
      const res = await GameAPI.register(nick);
      me = res.player;
      SFX.ok();
      $('issued-code-val').textContent = res.loginCode;
      $('code-issued-box').classList.remove('hide');
      document.querySelector('.auth-panel').classList.add('hide');
    } catch (err) {
      showAuthErr(err.message);
    }
  });

  $('btn-copy-issued').addEventListener('click', () => {
    const code = $('issued-code-val').textContent;
    if (navigator.clipboard) navigator.clipboard.writeText(code).catch(() => {});
    SFX.click();
    showToast('로그인코드를 복사했어!');
  });

  $('btn-enter-office').addEventListener('click', () => {
    SFX.ok();
    enterMainApp();
  });

  $('form-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('auth-error').classList.add('hide');
    const code = $('input-code').value.trim();
    try {
      const res = await GameAPI.login(code);
      me = res.player;
      SFX.ok();
      enterMainApp();
    } catch (err) {
      showAuthErr(err.message);
    }
  });

  // ---- Main App Entry & Navigation ----
  let officeLoopId = null;
  function startOfficeAnim() {
    if (officeLoopId) return;
    const cv = $('office-canvas');
    const loop = () => {
      animFrame++;
      if (!$('screen-main').classList.contains('hide') && currentTab === 'office') {
        PixelArt.drawOffice(cv, onlinePlayers, latestChatByAuthor, animFrame);
      }
      officeLoopId = requestAnimationFrame(loop);
    };
    officeLoopId = requestAnimationFrame(loop);
  }

  async function enterMainApp() {
    stopTitleAnim();
    $('screen-auth').classList.add('hide');
    $('screen-main').classList.remove('hide');
    updateHud();
    GameAPI.connectRealtime();
    startOfficeAnim();
    switchTab('office');
    await loadChatHistory();
  }

  function switchTab(tab) {
    // Leave volleyball match if switching away while waiting
    if (currentTab === 'games' && tab !== 'games') {
      stopFuturesLoop();
      stopQuizTimer();
    }
    currentTab = tab;
    ['office', 'games', 'ranking', 'board', 'chat'].forEach((t) => {
      $('view-' + t).classList.toggle('hide', t !== tab);
    });
    document.querySelectorAll('.nav-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tab);
    });
    if (tab === 'games') openGamesHub();
    if (tab === 'ranking') loadRankings();
    if (tab === 'board') loadBoard();
    if (tab === 'chat') {
      loadChatHistory().then(() => {
        const box = $('chat-messages');
        box.scrollTop = box.scrollHeight;
      });
    }
  }

  document.querySelectorAll('.nav-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.click();
      switchTab(btn.dataset.tab);
    });
  });

  // Office canvas clickable hotspots
  $('office-canvas').addEventListener('click', (e) => {
    const cv = $('office-canvas');
    const rect = cv.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * cv.width;
    const y = ((e.clientY - rect.top) / rect.height) * cv.height;
    for (const hs of PixelArt.OFFICE_HOTSPOTS) {
      if (x >= hs.x && x <= hs.x + hs.w && y >= hs.y && y <= hs.y + hs.h) {
        SFX.click();
        switchTab(hs.id);
        return;
      }
    }
  });

  // Office quick-jump cards
  document.querySelectorAll('[data-go-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.click();
      switchTab('games');
      openSubGame(btn.dataset.goGame);
    });
  });

  // HUD buttons: My Code modal & Mute
  $('btn-my-code').addEventListener('click', () => {
    SFX.click();
    $('modal-code-val').textContent = GameAPI.getSavedCode();
    $('modal-code').classList.remove('hide');
  });
  $('btn-modal-close').addEventListener('click', () => $('modal-code').classList.add('hide'));
  $('btn-modal-copy').addEventListener('click', () => {
    const c = GameAPI.getSavedCode();
    if (navigator.clipboard) navigator.clipboard.writeText(c).catch(() => {});
    SFX.click();
    showToast('로그인코드를 복사했어!');
  });
  $('btn-modal-logout').addEventListener('click', () => {
    GameAPI.disconnectRealtime();
    GameAPI.setCode('');
    me = null;
    $('modal-code').classList.add('hide');
    $('screen-main').classList.add('hide');
    $('screen-auth').classList.remove('hide');
    $('code-issued-box').classList.add('hide');
    document.querySelector('.auth-panel').classList.remove('hide');
    startTitleAnim();
  });

  function syncMuteIcon() {
    $('btn-mute').textContent = SFX.isMuted() ? '🔇' : '🔊';
  }
  syncMuteIcon();
  $('btn-mute').addEventListener('click', () => {
    SFX.toggleMute();
    syncMuteIcon();
    if (!SFX.isMuted()) SFX.click();
  });

  // ---- Mini-Games Hub ----
  function openGamesHub() {
    stopQuizTimer();
    stopFuturesLoop();
    $('games-hub').classList.remove('hide');
    ['quiz', 'volleyball', 'futures'].forEach((g) => $('game-' + g).classList.add('hide'));
  }

  function openSubGame(name) {
    $('games-hub').classList.add('hide');
    ['quiz', 'volleyball', 'futures'].forEach((g) => $('game-' + g).classList.toggle('hide', g !== name));
    if (name === 'quiz') initQuizScreen();
    if (name === 'volleyball') initVolleyballScreen();
    if (name === 'futures') initFuturesScreen();
  }

  document.querySelectorAll('[data-open-game]').forEach((card) => {
    card.addEventListener('click', () => {
      SFX.click();
      openSubGame(card.dataset.openGame);
    });
  });

  document.querySelectorAll('.btn-back-hub').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.click();
      openGamesHub();
    });
  });

  // =====================================================================
  // MINI-GAME 1: 회사이름 초성퀴즈 (10문제, 문제당 10초, 맞힌 개수 × 10 캐쉬)
  // =====================================================================
  let quizState = {
    questions: [],
    idx: 0,
    correct: 0,
    history: [],
    deadline: 0,
    timerId: null,
    locked: false,
  };

  function stopQuizTimer() {
    if (quizState.timerId) {
      clearInterval(quizState.timerId);
      quizState.timerId = null;
    }
  }

  function initQuizScreen() {
    stopQuizTimer();
    $('quiz-stage-ready').classList.remove('hide');
    $('quiz-stage-play').classList.add('hide');
    $('quiz-stage-result').classList.add('hide');
    $('quiz-progress').textContent = '1 / 10';
  }

  function startQuizRound() {
    const pool = [...window.KOSPI_KOSDAQ.LIST];
    // Fisher-Yates shuffle -> pick 10 unique companies
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    quizState = {
      questions: pool.slice(0, 10),
      idx: 0,
      correct: 0,
      history: [],
      deadline: 0,
      timerId: null,
      locked: false,
    };
    $('quiz-stage-ready').classList.add('hide');
    $('quiz-stage-result').classList.add('hide');
    $('quiz-stage-play').classList.remove('hide');
    showQuizQuestion();
  }

  function showQuizQuestion() {
    stopQuizTimer();
    if (quizState.idx >= quizState.questions.length) {
      finishQuizRound();
      return;
    }
    const q = quizState.questions[quizState.idx];
    quizState.locked = false;
    $('quiz-progress').textContent = (quizState.idx + 1) + ' / ' + quizState.questions.length;
    $('quiz-market').textContent = q.market;
    $('quiz-chosung').textContent = q.chosung;
    $('quiz-feedback').textContent = '';
    $('quiz-feedback').className = 'quiz-feedback';
    $('quiz-score-live').textContent = '맞힌 개수: ' + quizState.correct;
    $('input-quiz-ans').value = '';
    $('input-quiz-ans').focus();

    quizState.deadline = Date.now() + 10000;
    const tick = () => {
      const left = Math.max(0, quizState.deadline - Date.now());
      $('quiz-sec').textContent = (left / 1000).toFixed(1) + '초';
      const bar = $('quiz-timer-bar');
      bar.style.width = (left / 100) + '%';
      bar.style.background = left < 3000 ? '#e43b44' : '#3fb89c';
      if (left <= 0 && !quizState.locked) {
        handleQuizMiss('시간 초과!');
      }
    };
    tick();
    quizState.timerId = setInterval(tick, 100);
  }

  function handleQuizMiss(reason) {
    if (quizState.locked) return;
    quizState.locked = true;
    stopQuizTimer();
    const q = quizState.questions[quizState.idx];
    quizState.history.push({ chosung: q.chosung, answer: q.name, ok: false });
    SFX.no();
    $('quiz-feedback').textContent = reason + ' 정답: ' + q.name;
    $('quiz-feedback').className = 'quiz-feedback fb-no';
    setTimeout(() => {
      quizState.idx++;
      showQuizQuestion();
    }, 850);
  }

  $('form-quiz-ans').addEventListener('submit', (e) => {
    e.preventDefault();
    if (quizState.locked) return;
    const q = quizState.questions[quizState.idx];
    const input = $('input-quiz-ans').value.trim();
    if (!input) return;

    // 같은 초성의 다른 상장사를 써도 정답 인정!
    const matched = window.KOSPI_KOSDAQ.checkAnswer(q.chosung, input);
    if (matched) {
      quizState.locked = true;
      stopQuizTimer();
      quizState.correct++;
      quizState.history.push({ chosung: q.chosung, answer: matched.name, ok: true });
      SFX.ok();
      $('quiz-feedback').textContent = '⭕ 정답! (' + matched.name + ')';
      $('quiz-feedback').className = 'quiz-feedback fb-ok';
      $('quiz-score-live').textContent = '맞힌 개수: ' + quizState.correct;
      setTimeout(() => {
        quizState.idx++;
        showQuizQuestion();
      }, 600);
    } else {
      SFX.no();
      $('quiz-feedback').textContent = '❌ 틀렸어! 다시 입력해봐';
      $('quiz-feedback').className = 'quiz-feedback fb-no';
      $('input-quiz-ans').select();
    }
  });

  $('btn-quiz-skip').addEventListener('click', () => handleQuizMiss('패스!'));
  $('btn-quiz-start').addEventListener('click', () => { SFX.click(); startQuizRound(); });
  $('btn-quiz-retry').addEventListener('click', () => { SFX.click(); startQuizRound(); });

  async function finishQuizRound() {
    stopQuizTimer();
    $('quiz-stage-play').classList.add('hide');
    $('quiz-stage-result').classList.remove('hide');
    $('quiz-res-score').textContent = quizState.correct + ' / 10';

    const listEl = $('quiz-res-list');
    listEl.innerHTML = '';
    quizState.history.forEach((h, i) => {
      const row = document.createElement('div');
      row.className = 'qr-row';
      row.innerHTML = '<span>' + (i + 1) + '. ' + h.chosung + ' → ' + h.answer + '</span><span>' + (h.ok ? '⭕' : '❌') + '</span>';
      listEl.appendChild(row);
    });

    try {
      const res = await GameAPI.submitQuiz(quizState.correct);
      me = res.player;
      updateHud();
      $('quiz-res-cash').textContent = '+' + res.cashDelta + ' C';
      $('quiz-res-cash').className = 'res-cash';
      $('quiz-res-best').textContent = res.newBest
        ? '🎉 새 최고 기록 달성! (' + res.bestQuizScore + '개)'
        : '내 최고 기록: ' + res.bestQuizScore + '개';
    } catch (err) {
      $('quiz-res-cash').textContent = '저장 실패';
      $('quiz-res-best').textContent = err.message;
    }
  }

  // =====================================================================
  // MINI-GAME 2: 도트배구 (실시간 1v1, 15점 선승, 승 +50 / 패 +10)
  // =====================================================================
  let vbSide = 0; // 1, 2, or 0 (spectator)
  let vbInRoom = false;
  let vbInput = { left: false, right: false, jump: false, spike: false };
  let vbP1Name = 'P1', vbP2Name = 'P2';
  let vbLastScore = [0, 0];
  let vbLatestState = null;
  let vbRafId = null;

  function startVbRenderLoop() {
    if (vbRafId) return;
    const loop = () => {
      if (!vbInRoom || $('vb-match').classList.contains('hide')) {
        vbRafId = null;
        return;
      }
      if (vbLatestState) {
        VolleyballGfx.draw($('vb-canvas'), vbLatestState, vbP1Name, vbP2Name, vbSide);
      }
      vbRafId = requestAnimationFrame(loop);
    };
    vbRafId = requestAnimationFrame(loop);
  }

  function stopVbRenderLoop() {
    if (vbRafId) { cancelAnimationFrame(vbRafId); vbRafId = null; }
  }

  function initVolleyballScreen() {
    stopVbRenderLoop();
    $('vb-lobby').classList.remove('hide');
    $('vb-waiting').classList.add('hide');
    $('vb-match').classList.add('hide');
    $('vb-result').classList.add('hide');
    $('vb-status-badge').textContent = '대기실';
    GameAPI.sendWs({ type: 'vb_list' });
  }

  function renderVbRooms(rooms) {
    const box = $('vb-room-list');
    if (!rooms || !rooms.length) {
      box.innerHTML = '<p class="small-muted">열린 방이 없어. 방을 만들어 상대를 기다려봐!</p>';
      return;
    }
    box.innerHTML = '';
    rooms.forEach((r) => {
      const row = document.createElement('div');
      row.className = 'vb-room-item';
      const info = document.createElement('div');
      info.innerHTML = '<strong>' + r.hostName + '의 방</strong><div class="small-muted">' +
        (r.status === 'waiting' ? '상대 대기중 (1/2)' : '경기중 (' + r.score1 + ' : ' + r.score2 + ')') + '</div>';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'px-btn btn-sm ' + (r.status === 'waiting' ? 'btn-accent' : 'btn-sub');
      btn.textContent = r.status === 'waiting' ? '참가' : '관전';
      btn.addEventListener('click', () => {
        SFX.click();
        GameAPI.sendWs({ type: 'vb_join', roomId: r.id });
      });
      row.appendChild(info);
      row.appendChild(btn);
      box.appendChild(row);
    });
  }

  $('btn-vb-create').addEventListener('click', () => {
    SFX.click();
    GameAPI.sendWs({ type: 'vb_create' });
  });

  $('btn-vb-cancel').addEventListener('click', () => {
    SFX.click();
    GameAPI.sendWs({ type: 'vb_leave' });
    vbInRoom = false;
    initVolleyballScreen();
  });

  $('btn-vb-back').addEventListener('click', () => {
    SFX.click();
    if (vbInRoom) {
      GameAPI.sendWs({ type: 'vb_leave' });
      vbInRoom = false;
    }
    openGamesHub();
  });

  $('btn-vb-lobby-return').addEventListener('click', () => {
    SFX.click();
    initVolleyballScreen();
  });

  function sendVbInput() {
    if (!vbInRoom || vbSide === 0) return;
    GameAPI.sendWs({ type: 'vb_input', ...vbInput });
  }

  // Touch & mouse controls for volleyball
  document.querySelectorAll('[data-vb-key]').forEach((btn) => {
    const key = btn.dataset.vbKey;
    const down = (e) => {
      e.preventDefault();
      if (!vbInput[key]) { vbInput[key] = true; sendVbInput(); }
    };
    const up = (e) => {
      e.preventDefault();
      if (vbInput[key]) { vbInput[key] = false; sendVbInput(); }
    };
    btn.addEventListener('pointerdown', down);
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointerleave', up);
    btn.addEventListener('pointercancel', up);
  });

  // Keyboard controls for volleyball
  const KEY_MAP = {
    ArrowLeft: 'left', KeyA: 'left',
    ArrowRight: 'right', KeyD: 'right',
    ArrowUp: 'jump', KeyW: 'jump', Space: 'jump',
    Enter: 'spike', KeyZ: 'spike', ShiftLeft: 'spike', ShiftRight: 'spike',
  };
  window.addEventListener('keydown', (e) => {
    if ($('vb-match').classList.contains('hide')) return;
    const k = KEY_MAP[e.code];
    if (k && !vbInput[k]) {
      e.preventDefault();
      vbInput[k] = true;
      sendVbInput();
    }
  });
  window.addEventListener('keyup', (e) => {
    if ($('vb-match').classList.contains('hide')) return;
    const k = KEY_MAP[e.code];
    if (k && vbInput[k]) {
      e.preventDefault();
      vbInput[k] = false;
      sendVbInput();
    }
  });

  // =====================================================================
  // MINI-GAME 3: 모의선물투자 (바나나스닥1 기반, 30초 = 30봉 × 1초)
  // =====================================================================
  const FUT_CANDLES = 30;
  const FUT_CANDLE_MS = 1000; // 30초
  const FUT_NEWS_LIST = [
    '연준 깜짝 금리인하 시사', '빅테크 실적 서프라이즈', 'AI 반도체 수요 폭발',
    '국채금리 급등 우려', '물가 지표 예상치 상회', '월가 속보! 변동성 확대 주의',
    '개장 직후 기관 대량 매수 유입', '단기 차익 실현 매물 출회',
  ];

  let fut = {
    running: false,
    token: null,
    rafId: null,
    lastTs: 0,
    candles: [],
    i: 0,
    t: 0,
    path: [],
    cur: null,
    price: 0,
    bal: 10000,
    pct: 10,
    lev: false,
    pos: null,
    arrows: [],
    trades: 0,
    mood: 'idle',
  };

  function stopFuturesLoop() {
    fut.running = false;
    if (fut.rafId) { cancelAnimationFrame(fut.rafId); fut.rafId = null; }
  }

  function initFuturesScreen() {
    stopFuturesLoop();
    $('fut-timer').textContent = '30초';
    $('fut-play').classList.add('hide');
    $('fut-result').classList.add('hide');
    if (me && me.cash <= 0) {
      $('fut-zero-block').classList.remove('hide');
      $('fut-ready').classList.add('hide');
    } else {
      $('fut-zero-block').classList.add('hide');
      $('fut-ready').classList.remove('hide');
    }
  }

  $('btn-fut-to-quiz').addEventListener('click', () => {
    SFX.click();
    openSubGame('quiz');
  });

  $('btn-fut-back').addEventListener('click', () => {
    SFX.click();
    stopFuturesLoop();
    openGamesHub();
  });

  function mkTickPath(c, n = 24) {
    const [o, h, l, cl] = c;
    const pts = Math.random() < 0.5 ? [o, h, l, cl] : [o, l, h, cl];
    const seg = [0, 0.35, 0.7, 1];
    const out = [];
    for (let k = 0; k <= n; k++) {
      const f = k / n;
      let s = 0;
      while (s < 2 && f > seg[s + 1]) s++;
      const u = (f - seg[s]) / (seg[s + 1] - seg[s] || 1);
      out.push(pts[s] + (pts[s + 1] - pts[s]) * u);
    }
    return out;
  }

  function futUpnl() {
    if (!fut.pos) return 0;
    return (fut.price - fut.pos.px) * fut.pos.dir * fut.pos.pv;
  }

  function futFee(bet) {
    return Math.round((2 + bet * 0.0005) * 100) / 100;
  }

  function futEnter(dir) {
    if (!fut.running) return;
    if (fut.pos) {
      if (fut.pos.dir === dir) return;
      futClose('flip');
    }
    const bet = fut.pct >= 100
      ? Math.floor(((fut.bal - 4) / 1.001) * 100) / 100
      : Math.floor((fut.bal * fut.pct) / 100);
    if (bet < 50) {
      showToast('모의 잔고가 부족해!');
      return;
    }
    const f = futFee(bet);
    fut.bal = Math.max(0, fut.bal - f);
    fut.pos = { dir, px: fut.price, bet, pv: (Math.sqrt(bet) / 3) * (fut.lev ? 10 : 1) };
    fut.arrows.push({ i: fut.i, p: fut.price, d: dir });
    SFX.trade();
  }

  function futClose(why) {
    if (!fut.pos) return;
    const raw = futUpnl();
    const p = why === 'liq' ? Math.max(raw, -fut.pos.bet) : raw;
    const cf = futFee(fut.pos.bet);
    fut.bal = Math.max(0, Math.round((fut.bal + p - cf) * 100) / 100);
    fut.trades++;
    fut.pos = null;
    fut.mood = p >= 0 ? 'up' : 'dn';
    if (p >= 0) SFX.ok(); else SFX.no();
    if (why === 'liq') showToast('강제 청산!');
    if (fut.bal < 50 && why !== 'eod') {
      endFuturesRound();
    }
  }

  async function startFuturesRound() {
    if (!me || me.cash <= 0) {
      initFuturesScreen();
      return;
    }
    try {
      const startRes = await GameAPI.startFutures();
      const days = window.NQDATA && window.NQDATA.days ? window.NQDATA.days : [];
      const day = days[Math.floor(Math.random() * days.length)];
      const maxStart = Math.max(0, day.c.length - FUT_CANDLES);
      const offset = Math.floor(Math.random() * (maxStart + 1));
      const slice = day.c.slice(offset, offset + FUT_CANDLES);

      fut = {
        running: true,
        token: startRes.token,
        rafId: null,
        lastTs: 0,
        candles: slice,
        i: 0,
        t: 0,
        path: mkTickPath(slice[0]),
        cur: [slice[0][0], slice[0][0], slice[0][0], slice[0][0], slice[0][4] || 1000],
        price: slice[0][0],
        bal: 10000,
        pct: 10,
        lev: false,
        pos: null,
        arrows: [],
        trades: 0,
        mood: 'idle',
      };

      document.querySelectorAll('.fut-pct').forEach((b) => b.classList.toggle('sel', Number(b.dataset.pct) === 10));
      $('btn-fut-lev').textContent = 'x10 OFF';
      $('btn-fut-lev').className = 'px-btn btn-sm btn-sub';
      $('fut-news').textContent = '📰 ' + (day.tag ? day.tag + ' 발표일! 변동성 주의' : FUT_NEWS_LIST[Math.floor(Math.random() * FUT_NEWS_LIST.length)]);

      $('fut-ready').classList.add('hide');
      $('fut-result').classList.add('hide');
      $('fut-zero-block').classList.add('hide');
      $('fut-play').classList.remove('hide');

      const loop = (ts) => {
        if (!fut.running) return;
        const dt = Math.min(80, ts - (fut.lastTs || ts));
        fut.lastTs = ts;
        stepFutures(dt);
        drawFuturesChart();
        updateFuturesHud();
        if (fut.running) fut.rafId = requestAnimationFrame(loop);
      };
      fut.rafId = requestAnimationFrame(loop);
    } catch (err) {
      showToast(err.message);
      initFuturesScreen();
    }
  }

  function stepFutures(dt) {
    fut.t += dt;
    const k = Math.min(fut.path.length - 1, Math.floor((fut.t / FUT_CANDLE_MS) * (fut.path.length - 1)));
    const p = fut.path[k];
    fut.price = p;
    fut.cur[3] = p;
    if (p > fut.cur[1]) fut.cur[1] = p;
    if (p < fut.cur[2]) fut.cur[2] = p;

    if (fut.pos && futUpnl() <= -fut.pos.bet * 0.92) {
      futClose('liq');
    }

    if (fut.t >= FUT_CANDLE_MS) {
      fut.t -= FUT_CANDLE_MS;
      fut.i++;
      if (fut.i >= fut.candles.length) {
        endFuturesRound();
        return;
      }
      const nextC = fut.candles[fut.i];
      fut.cur = [nextC[0], nextC[0], nextC[0], nextC[0], nextC[4] || 1000];
      fut.path = mkTickPath(nextC);
      if (fut.i % 10 === 0) {
        $('fut-news').textContent = '📰 ' + FUT_NEWS_LIST[Math.floor(Math.random() * FUT_NEWS_LIST.length)];
      }
    }
  }

  function drawFuturesChart() {
    const cv = $('fut-chart');
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = cv.width, H = cv.height;
    ctx.fillStyle = '#1b2036';
    ctx.fillRect(0, 0, W, H);

    const vis = [];
    for (let j = 0; j < fut.i; j++) vis.push(fut.candles[j]);
    if (fut.cur) vis.push(fut.cur);
    if (!vis.length) return;

    let hi = -Infinity, lo = Infinity, vm = 1;
    vis.forEach((c) => {
      if (c[1] > hi) hi = c[1];
      if (c[2] < lo) lo = c[2];
      if ((c[4] || 0) > vm) vm = c[4];
    });
    const pad = Math.max(8, (hi - lo) * 0.14);
    hi += pad; lo -= pad;
    const mapY = (val) => Math.round(((hi - val) / (hi - lo || 1)) * (H - 28) + 8);

    // 가로 눈금선
    ctx.fillStyle = '#283152';
    for (let g = 1; g < 4; g++) {
      ctx.fillRect(0, Math.round((H * g) / 4), W, 1);
    }

    const bw = 10;
    const startX = 12;
    vis.forEach((c, idx) => {
      const x = startX + idx * bw;
      const up = c[3] >= c[0];
      // 상승 = 빨강, 하락 = 파랑
      ctx.fillStyle = up ? '#e43b44' : '#3b7dd8';
      ctx.fillRect(x + 3, mapY(c[1]), 2, Math.max(1, mapY(c[2]) - mapY(c[1])));
      const top = Math.min(mapY(c[0]), mapY(c[3]));
      const bh = Math.max(2, Math.abs(mapY(c[0]) - mapY(c[3])));
      ctx.fillRect(x + 1, top, 6, bh);
      // 거래량 바
      const vh = Math.round(((c[4] || 0) / vm) * 18);
      ctx.globalAlpha = 0.45;
      ctx.fillRect(x + 1, H - vh, 6, vh);
      ctx.globalAlpha = 1;
    });

    // 진입가 점선
    if (fut.pos) {
      const py = mapY(fut.pos.px);
      ctx.fillStyle = '#f7d560';
      for (let x = 0; x < W; x += 8) ctx.fillRect(x, py, 4, 2);
    }
  }

  function updateFuturesHud() {
    const leftSec = Math.max(0, FUT_CANDLES - fut.i - (fut.t / FUT_CANDLE_MS));
    $('fut-timer').textContent = Math.ceil(leftSec) + '초';
    const eq = fut.bal + (fut.pos ? Math.max(futUpnl(), -fut.pos.bet) : 0);
    const dollarPnl = Math.round(eq - 10000);
    const cashEst = Math.round(dollarPnl / 10);

    $('fut-bal').textContent = '$' + Math.round(eq).toLocaleString();
    const pnlEl = $('fut-pnl');
    pnlEl.textContent = (dollarPnl >= 0 ? '+$' : '-$') + Math.abs(dollarPnl).toLocaleString() +
      ' (' + (cashEst >= 0 ? '+' : '') + cashEst + ' C)';
    pnlEl.className = 'fut-pnl ' + (dollarPnl > 0 ? 'up-txt' : dollarPnl < 0 ? 'dn-txt' : '');

    const prEl = $('fut-price');
    prEl.textContent = fut.price.toFixed(1);
    const up = fut.cur && fut.cur[3] >= fut.cur[0];
    prEl.className = 'fut-price ' + (up ? 'up-txt' : 'dn-txt');

    const badge = $('fut-pos-badge');
    if (fut.pos) {
      badge.classList.remove('hide');
      badge.textContent = (fut.pos.dir > 0 ? '롱 ' : '숏 ') + (fut.lev ? 'x10 ' : '') + '$' + Math.round(fut.pos.bet);
    } else {
      badge.classList.add('hide');
    }

    const mood = dollarPnl > 100 ? 'up' : dollarPnl < -100 ? 'dn' : fut.mood;
    PixelArt.drawFuturesMascot($('fut-mascot'), mood);
  }

  async function endFuturesRound() {
    if (!fut.running) return;
    if (fut.pos) futClose('eod');
    stopFuturesLoop();
    const dollarPnl = Math.round(fut.bal - 10000);
    $('fut-play').classList.add('hide');
    $('fut-result').classList.remove('hide');
    $('fut-timer').textContent = '종료';

    const dEl = $('fut-res-dollar');
    dEl.textContent = (dollarPnl >= 0 ? '+$' : '-$') + Math.abs(dollarPnl).toLocaleString();
    dEl.className = 'res-big ' + (dollarPnl >= 0 ? 'up-txt' : 'dn-txt');

    try {
      const res = await GameAPI.submitFutures(fut.token, dollarPnl);
      me = res.player;
      updateHud();
      const cEl = $('fut-res-cash');
      cEl.textContent = (res.actualDelta >= 0 ? '+' : '') + res.actualDelta + ' C';
      cEl.className = 'res-cash ' + (res.actualDelta < 0 ? 'neg' : '');
      $('fut-res-note').textContent = '달러 손익 ÷ 10 반영 · 현재 보유 캐쉬: ' + me.cash.toLocaleString() + ' C' +
        (me.cash === 0 ? ' (0에서 멈춤!)' : '');
    } catch (err) {
      $('fut-res-cash').textContent = '정산 오류';
      $('fut-res-note').textContent = err.message;
    }
  }

  document.querySelectorAll('.fut-pct').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.click();
      fut.pct = Number(btn.dataset.pct);
      document.querySelectorAll('.fut-pct').forEach((b) => b.classList.toggle('sel', b === btn));
    });
  });

  $('btn-fut-lev').addEventListener('click', () => {
    SFX.click();
    fut.lev = !fut.lev;
    $('btn-fut-lev').textContent = fut.lev ? 'x10 ON' : 'x10 OFF';
    $('btn-fut-lev').className = 'px-btn btn-sm ' + (fut.lev ? 'btn-danger' : 'btn-sub');
  });

  $('btn-fut-long').addEventListener('click', () => futEnter(1));
  $('btn-fut-short').addEventListener('click', () => futEnter(-1));
  $('btn-fut-close').addEventListener('click', () => futClose('manual'));
  $('btn-fut-start').addEventListener('click', () => { SFX.click(); startFuturesRound(); });
  $('btn-fut-retry').addEventListener('click', () => { SFX.click(); initFuturesScreen(); });

  // =====================================================================
  // RANKING
  // =====================================================================
  async function loadRankings() {
    try {
      const data = await GameAPI.getRankings();
      const box = $('ranking-list');
      box.innerHTML = '';
      const list = currentRankTab === 'cash' ? data.cashRanking : data.quizRanking;
      if (!list.length) {
        box.innerHTML = '<p class="small-muted center">아직 기록이 없어.</p>';
        return;
      }
      list.forEach((p, idx) => {
        const row = document.createElement('div');
        row.className = 'rank-row' + (me && p.id === me.id ? ' me' : '');
        const val = currentRankTab === 'cash'
          ? Number(p.cash).toLocaleString() + ' C'
          : p.bestQuizScore + ' / 10';
        row.innerHTML = '<span class="rank-num">' + (idx + 1) + '위</span>' +
          '<span class="rank-name">' + escapeHtml(p.nickname) + '</span>' +
          '<span class="rank-val">' + val + '</span>';
        box.appendChild(row);
      });
    } catch (err) {
      showToast(err.message);
    }
  }

  $('rank-tab-cash').addEventListener('click', () => {
    SFX.click();
    currentRankTab = 'cash';
    $('rank-tab-cash').classList.add('active');
    $('rank-tab-quiz').classList.remove('active');
    loadRankings();
  });
  $('rank-tab-quiz').addEventListener('click', () => {
    SFX.click();
    currentRankTab = 'quiz';
    $('rank-tab-quiz').classList.add('active');
    $('rank-tab-cash').classList.remove('active');
    loadRankings();
  });

  // =====================================================================
  // FREE BULLETIN BOARD (CRUD + Comments)
  // =====================================================================
  let boardPosts = [];
  let selectedPostId = null;
  let editingPostId = null;

  async function loadBoard() {
    $('form-board-edit').classList.add('hide');
    $('board-detail').classList.add('hide');
    $('board-list').classList.remove('hide');
    try {
      const data = await GameAPI.getBoard();
      boardPosts = data.posts || [];
      renderBoardList();
    } catch (err) {
      showToast(err.message);
    }
  }

  function renderBoardList() {
    const box = $('board-list');
    box.innerHTML = '';
    if (!boardPosts.length) {
      box.innerHTML = '<div class="panel small-muted center">아직 글이 없어. 첫 글을 써봐!</div>';
      return;
    }
    boardPosts.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'post-card';
      card.innerHTML = '<div class="post-title">' + escapeHtml(p.title) + '</div>' +
        '<div class="post-meta"><span>' + escapeHtml(p.authorName) + ' · ' + fmtKst(p.createdAt) +
        '</span><span>댓글 ' + (p.comments ? p.comments.length : 0) + '</span></div>';
      card.addEventListener('click', () => {
        SFX.click();
        openPostDetail(p.id);
      });
      box.appendChild(card);
    });
  }

  function openPostDetail(id) {
    const post = boardPosts.find((p) => p.id === id);
    if (!post) return;
    selectedPostId = id;
    $('board-list').classList.add('hide');
    $('form-board-edit').classList.add('hide');
    $('board-detail').classList.remove('hide');

    $('detail-title').textContent = post.title;
    $('detail-meta').textContent = post.authorName + ' · ' + fmtKst(post.createdAt);
    $('detail-body').textContent = post.body;
    $('board-owner-btns').classList.toggle('hide', !me || post.authorId !== me.id);

    const cBox = $('detail-comments');
    cBox.innerHTML = '';
    if (!post.comments || !post.comments.length) {
      cBox.innerHTML = '<div class="small-muted">댓글이 아직 없어.</div>';
    } else {
      post.comments.forEach((c) => {
        const div = document.createElement('div');
        div.className = 'comment-item';
        div.innerHTML = '<strong>' + escapeHtml(c.authorName) + '</strong> <span class="small-muted">' +
          fmtKst(c.createdAt) + '</span><div style="margin-top:3px">' + escapeHtml(c.body) + '</div>';
        cBox.appendChild(div);
      });
    }
  }

  $('btn-board-new').addEventListener('click', () => {
    SFX.click();
    editingPostId = null;
    $('board-form-title').textContent = '새 글 쓰기';
    $('input-post-title').value = '';
    $('input-post-body').value = '';
    $('board-list').classList.add('hide');
    $('board-detail').classList.add('hide');
    $('form-board-edit').classList.remove('hide');
  });

  $('btn-board-cancel').addEventListener('click', () => { SFX.click(); loadBoard(); });
  $('btn-board-back').addEventListener('click', () => { SFX.click(); loadBoard(); });

  $('btn-post-edit').addEventListener('click', () => {
    const post = boardPosts.find((p) => p.id === selectedPostId);
    if (!post) return;
    SFX.click();
    editingPostId = post.id;
    $('board-form-title').textContent = '글 수정하기';
    $('input-post-title').value = post.title;
    $('input-post-body').value = post.body;
    $('board-detail').classList.add('hide');
    $('form-board-edit').classList.remove('hide');
  });

  $('btn-post-del').addEventListener('click', async () => {
    if (!selectedPostId) return;
    SFX.click();
    try {
      await GameAPI.deletePost(selectedPostId);
      showToast('글을 삭제했어.');
      loadBoard();
    } catch (err) {
      showToast(err.message);
    }
  });

  $('form-board-edit').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = $('input-post-title').value.trim();
    const body = $('input-post-body').value.trim();
    try {
      if (editingPostId) {
        await GameAPI.updatePost(editingPostId, title, body);
        showToast('글을 수정했어.');
      } else {
        await GameAPI.createPost(title, body);
        showToast('글을 등록했어.');
      }
      SFX.ok();
      await loadBoard();
    } catch (err) {
      showToast(err.message);
    }
  });

  $('form-comment').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedPostId) return;
    const body = $('input-comment').value.trim();
    if (!body) return;
    try {
      const res = await GameAPI.addComment(selectedPostId, body);
      $('input-comment').value = '';
      const idx = boardPosts.findIndex((p) => p.id === selectedPostId);
      if (idx >= 0) boardPosts[idx] = res.post;
      SFX.ok();
      openPostDetail(selectedPostId);
    } catch (err) {
      showToast(err.message);
    }
  });

  // =====================================================================
  // REAL-TIME CHAT (Shared Room, Persistent History)
  // =====================================================================
  const renderedChatIds = new Set();

  async function loadChatHistory() {
    try {
      const data = await GameAPI.getChat();
      const box = $('chat-messages');
      box.innerHTML = '';
      renderedChatIds.clear();
      (data.messages || []).forEach(appendChatMessage);
    } catch (_) {}
  }

  function appendChatMessage(msg) {
    if (!msg || renderedChatIds.has(msg.id)) return;
    renderedChatIds.add(msg.id);
    latestChatByAuthor[msg.authorId] = msg.body;

    const box = $('chat-messages');
    const row = document.createElement('div');
    row.className = 'chat-row' + (me && msg.authorId === me.id ? ' mine' : '');
    row.innerHTML = '<div class="chat-meta">' + escapeHtml(msg.authorName) + ' · ' + fmtKst(msg.createdAt) + '</div>' +
      '<div class="chat-bubble">' + escapeHtml(msg.body) + '</div>';
    box.appendChild(row);
    box.scrollTop = box.scrollHeight;
  }

  $('form-chat').addEventListener('submit', (e) => {
    e.preventDefault();
    const input = $('input-chat');
    const body = input.value.trim();
    if (!body) return;
    input.value = '';
    SFX.click();
    if (!GameAPI.sendWs({ type: 'chat_send', body })) {
      GameAPI.req('/api/chat', { method: 'POST', body: JSON.stringify({ body }) }).catch(() => {});
    }
  });

  // =====================================================================
  // REAL-TIME WEBSOCKET EVENTS
  // =====================================================================
  GameAPI.onEvent((msg) => {
    if (msg.type === 'auth_ok') {
      me = msg.player;
      updateHud();
      renderVbRooms(msg.rooms || []);
    } else if (msg.type === 'online_players') {
      onlinePlayers = msg.players || [];
      if (me) {
        const updated = onlinePlayers.find((p) => p.id === me.id);
        if (updated) me.cash = updated.cash;
      }
      updateHud();
    } else if (msg.type === 'chat_message') {
      appendChatMessage(msg.message);
    } else if (msg.type === 'vb_rooms') {
      renderVbRooms(msg.rooms || []);
    } else if (msg.type === 'vb_err') {
      showToast(msg.error);
      SFX.no();
    } else if (msg.type === 'vb_joined') {
      vbInRoom = true;
      vbSide = msg.side;
      $('vb-lobby').classList.add('hide');
      $('vb-waiting').classList.remove('hide');
      $('vb-waiting-info').textContent = '방 코드: ' + msg.roomId + ' · 다른 사람이 들어오면 바로 시작돼!';
      $('vb-status-badge').textContent = '대기중';
    } else if (msg.type === 'vb_start') {
      vbInRoom = true;
      vbSide = msg.side;
      vbP1Name = msg.p1.nickname;
      vbP2Name = msg.p2.nickname;
      vbLastScore = [0, 0];
      vbInput = { left: false, right: false, jump: false, spike: false };
      $('vb-p1-name').textContent = vbP1Name + (vbSide === 1 ? ' (나)' : '');
      $('vb-p2-name').textContent = vbP2Name + (vbSide === 2 ? ' (나)' : '');
      $('vb-s1').textContent = '0';
      $('vb-s2').textContent = '0';
      $('vb-daily-note').textContent = msg.dailyCount >= msg.dailyLimit
        ? '이 상대와는 오늘 보상 5판을 다 채웠어 (연습 대전, 캐쉬 없음)'
        : '오늘 이 상대와의 보상 판수: ' + msg.dailyCount + ' / ' + msg.dailyLimit;
      $('vb-controls').classList.toggle('hide', vbSide === 0);
      $('vb-lobby').classList.add('hide');
      $('vb-waiting').classList.add('hide');
      $('vb-result').classList.add('hide');
      $('vb-match').classList.remove('hide');
      $('vb-status-badge').textContent = vbSide === 0 ? '관전중' : '대전중';
      vbLatestState = msg.state;
      VolleyballGfx.resetEffects();
      VolleyballGfx.draw($('vb-canvas'), vbLatestState, vbP1Name, vbP2Name, vbSide);
      startVbRenderLoop();
      SFX.ok();
    } else if (msg.type === 'vb_state') {
      const st = msg.state;
      if (st.score1 !== vbLastScore[0] || st.score2 !== vbLastScore[1]) {
        vbLastScore = [st.score1, st.score2];
        SFX.score();
      }
      $('vb-s1').textContent = String(st.score1);
      $('vb-s2').textContent = String(st.score2);
      vbLatestState = st;
    } else if (msg.type === 'vb_end') {
      vbInRoom = false;
      stopVbRenderLoop();
      $('vb-match').classList.add('hide');
      $('vb-waiting').classList.add('hide');
      $('vb-result').classList.remove('hide');
      $('vb-status-badge').textContent = '종료';
      const iWon = me && msg.winnerId === me.id;
      const iLost = me && msg.loserId === me.id;
      $('vb-res-title').textContent = iWon ? '🏆 승리!' : iLost ? '아쉬운 패배' : msg.winnerName + ' 승리';
      $('vb-res-score').textContent = vbP1Name + ' ' + msg.score1 + ' : ' + msg.score2 + ' ' + vbP2Name +
        (msg.reason === 'forfeit' ? ' (상대 퇴장 기권승)' : '');

      const s = msg.settlement || {};
      let myDelta = 0;
      if (iWon) myDelta = s.winnerDelta || 0;
      else if (iLost) myDelta = s.loserDelta || 0;

      $('vb-res-cash').textContent = '+' + myDelta + ' C';
      $('vb-res-note').textContent = s.dailyCapReached
        ? '같은 상대와는 하루 5판까지만 캐쉬를 받을 수 있어.'
        : '오늘 이 상대와 보상 판수: ' + (s.dailyCount || 0) + ' / 5';

      GameAPI.getMe().then((r) => { me = r.player; updateHud(); }).catch(() => {});
      if (iWon) SFX.ok(); else SFX.no();
    }
  });

  function escapeHtml(s) {
    return String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // ---- Boot ----
  async function boot() {
    if (GameAPI.getSavedCode()) {
      try {
        const res = await GameAPI.getMe();
        me = res.player;
        enterMainApp();
        return;
      } catch (_) {
        GameAPI.setCode('');
      }
    }
    startTitleAnim();
  }

  boot();
})();
