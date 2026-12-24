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
  let excelMode = false;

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

  // Format ISO timestamp as HH:MM in KST
  function fmtKstTime(iso) {
    if (!iso) return '';
    try {
      const parts = new Intl.DateTimeFormat('ko-KR', {
        timeZone: 'Asia/Seoul',
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).formatToParts(new Date(iso));
      const hh = (parts.find((p) => p.type === 'hour') || {}).value || '00';
      const mm = (parts.find((p) => p.type === 'minute') || {}).value || '00';
      return hh + ':' + mm;
    } catch (_) {
      return String(iso).slice(11, 16);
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
    $('hud-cash').textContent = '₩' + Number(me.cash).toLocaleString();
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
      span.textContent = p.nickname + ' (₩' + Number(p.cash || 0).toLocaleString() + ')';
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
        PixelArt.drawOffice(cv, officePlayers(), latestChatByAuthor, animFrame, tamaState());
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
    loadOfficeState();
    startOfficePoll();
    await loadChatHistory();
  }

  function switchTab(tab) {
    // Leave volleyball match if switching away while waiting
    if (currentTab === 'games' && tab !== 'games') {
      stopCpuMatch();
      settleFuturesOnExit();
      stopFuturesLoop();
      stopQuizTimer();
      stopScoreGames();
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
      if (btn.dataset.open === 'shop') { openShop(); return; }
      switchTab(btn.dataset.tab);
    });
  });

  // Office canvas clickable hotspots (바닥에 싼 돈을 먼저 확인)
  $('office-canvas').addEventListener('click', (e) => {
    const cv = $('office-canvas');
    const rect = cv.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * cv.width;
    const y = ((e.clientY - rect.top) / rect.height) * cv.height;
    const hits = cv._moneyHits || [];
    // 나중에 그린(위에 있는) 돈부터
    for (let i = hits.length - 1; i >= 0; i--) {
      const hb = hits[i];
      if (x >= hb.x && x <= hb.x + hb.w && y >= hb.y && y <= hb.y + hb.h) {
        pickOfficeMoney(hb.id);
        return;
      }
    }
    for (const hs of PixelArt.OFFICE_HOTSPOTS) {
      if (x >= hs.x && x <= hs.x + hs.w && y >= hs.y && y <= hs.y + hs.h) {
        SFX.click();
        if (hs.id === 'shop') { openShop(); return; }
        switchTab(hs.id);
        return;
      }
    }
  });


  // =====================================================================
  // 다마고치 사무소: 밥 주기(₩10 바로 차감) → 1~5분 뒤 랜덤으로 슬라임이 돈(₩5~₩100)을 쌈 → 눌러서 줍기
  // 밥값 차감과 줍기 판정은 서버/DB가 함. 여기서는 보여주기만 함.
  // =====================================================================
  let officeDrops = [];
  let tamaFeedAnim = null;
  let feedBusy = false;
  let scatterBusy = false;
  const pickBusy = new Set();
  let officePollTimer = null;


  function myHatId() { return window.SlimeHats ? SlimeHats.resolveHat(me || { id: 'me' }) : null; }
  function myDecorId() { return window.SlimeDecor ? SlimeDecor.resolveDecor(me || { id: 'me' }) : null; }

  function officePlayers() {
    const list = onlinePlayers.slice();
    if (me && !list.some((p) => p.id === me.id)) list.unshift({ id: me.id, nickname: me.nickname, cash: me.cash, avatarColor: me.avatarColor || null, hat: me.hat, decor: me.decor, bubbleColor: me.bubbleColor || null, bubbleShape: me.bubbleShape || null });
    return list;
  }

  function tamaState() {
    return { meId: me ? me.id : null, drops: officeDrops, feedAnim: tamaFeedAnim };
  }

  function setOfficeDrops(drops) {
    const next = Array.isArray(drops) ? drops : [];
    officeDrops = next;
  }

  async function loadOfficeState() {
    if (!me || !GameAPI.officeState) return;
    try {
      const res = await GameAPI.officeState();
      if (res && !res.unavailable) setOfficeDrops(res.drops);
    } catch (_) {}
  }

  function startOfficePoll() {
    if (officePollTimer) return;
    officePollTimer = setInterval(() => {
      if ($('screen-main').classList.contains('hide')) return;
      loadOfficeState();
    }, 4000);
  }

  $('btn-feed').addEventListener('click', async () => {
    if (feedBusy || !me) return;
    feedBusy = true;
    $('btn-feed').disabled = true;
    try {
      const res = await GameAPI.feedSlime();
      if (res.player) { me = res.player; updateHud(); }
      setOfficeDrops(res.drops);
      tamaFeedAnim = { id: me.id, start: animFrame };
      if (SFX.ok) SFX.ok();
    } catch (err) {
      showToast(err.message);
      if (SFX.no) SFX.no();
    } finally {
      feedBusy = false;
      $('btn-feed').disabled = false;
    }
  });

  $('btn-scatter').addEventListener('click', async () => {
    if (scatterBusy || !me) return;
    scatterBusy = true;
    $('btn-scatter').disabled = true;
    try {
      const res = await GameAPI.scatterMoney();
      if (res.player) { me = res.player; updateHud(); }
      setOfficeDrops(res.drops);
      tamaFeedAnim = { id: me.id, start: animFrame };
      showToast('바닥에 ₩100을 뿌렸어! 다른 사람이 주울 수 있어.');
      if (SFX.ok) SFX.ok();
    } catch (err) {
      showToast(err.message);
      if (SFX.no) SFX.no();
    } finally {
      scatterBusy = false;
      $('btn-scatter').disabled = false;
    }
  });

  async function pickOfficeMoney(id) {
    if (!me || pickBusy.has(id)) return;
    const drop = officeDrops.find((d) => d.id === id);
    if (drop && drop.kind === 'scatter' && drop.ownerId === me.id) {
      showToast('내가 뿌린 돈은 다른 사람만 주울 수 있어.');
      if (SFX.no) SFX.no();
      return;
    }
    pickBusy.add(id);
    try {
      const res = await GameAPI.pickMoney(id);
      if (res.player) { me = res.player; updateHud(); }
      setOfficeDrops(res.drops);
      showToast('₩' + res.amount + ' 주웠어!');
      if (SFX.ok) SFX.ok();
    } catch (err) {
      showToast(err.message);
      if (SFX.no) SFX.no();
      loadOfficeState();
    } finally {
      pickBusy.delete(id);
    }
  }

  // 색 다시 뽑기: 모자 뽑기처럼 슬롯머신으로 색이 촤라락 지나가다 점점 느려지며 결과 색에 멈춤 (진동 없음)
  function spinColorReel(resultKey) {
    return new Promise((resolve) => {
      const cv = $('color-result-canvas');
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      const MA = window.MonkeyAvatar;
      const keys = MA.PALETTE_KEYS;
      const hatId = window.SlimeHats ? SlimeHats.resolveHat(me || { id: 'me' }) : null;
      const decorId = myDecorId();
      const reel = [];
      for (let i = 0; i < 30; i++) reel.push(keys[Math.floor(Math.random() * keys.length)]);
      reel.push(resultKey);
      const SLOT = cv.height;
      const reelCv = document.createElement('canvas');
      reelCv.width = cv.width; reelCv.height = cv.height;
      const target = (reel.length - 1) * SLOT;
      const dur = 3600;
      const t0 = performance.now();
      let lastTick = -1;
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - t, 4);
        const pos = target * ease;
        cx.clearRect(0, 0, cv.width, cv.height);
        const base = Math.floor(pos / SLOT);
        const off = pos - base * SLOT;
        for (let k = -1; k <= 1; k++) {
          const idx = base + k;
          if (idx < 0 || idx >= reel.length) continue;
          PixelArt.drawAvatarPreview(reelCv, MA.palette(reel[idx]), hatId, decorId);
          cx.drawImage(reelCv, 0, Math.round(k * SLOT - off));
        }
        cx.fillStyle = '#f7d560';
        cx.fillRect(0, Math.round(cv.height / 2) - 4, 8, 8); cx.fillRect(cv.width - 8, Math.round(cv.height / 2) - 4, 8, 8);
        const tick = Math.floor(pos / SLOT);
        if (tick !== lastTick) {
          lastTick = tick;
          if (window.SFX && SFX.click && t < 0.95) SFX.click();
        }
        if (t < 1) requestAnimationFrame(step);
        else {
          cx.clearRect(0, 0, cv.width, cv.height);
          PixelArt.drawAvatarPreview(cv, MA.palette(resultKey), hatId, decorId);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  // ---- 상점: 슬라임 색 다시 뽑기 (₩1,000) ----
  const SHOP_COLOR_NAMES = { yellow: '노랑', mint: '민트', coral: '코랄', lavender: '라벤더', brown: '갈색', sky: '하늘', red: '빨강', orange: '주황', lime: '연두', green: '초록', teal: '청록', blue: '파랑', navy: '남색', purple: '보라', pink: '분홍', magenta: '자홍', peach: '살구', cream: '크림', olive: '올리브', gray: '회색', charcoal: '먹색', white: '하양', gold: '금색', cyan: '시안', rose: '장미', indigo: '남보라', khaki: '카키', cherry: '체리', aqua: '아쿠아', plum: '자주' };
  function myAvatarColorKey() {
    const MA = window.MonkeyAvatar;
    return MA.PALETTE_KEYS[MA.resolveColorIndex(me || { id: 'me' })];
  }
  function saveLocalAvatarColor(id, color) {
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_colors') || '{}') || {};
      obj[id] = { avatarColor: color };
      localStorage.setItem('paradise_avatar_colors', JSON.stringify(obj));
    } catch (_) {}
  }
  function renderShop(msg, cls) {
    const MA = window.MonkeyAvatar;
    const key = myAvatarColorKey();
    PixelArt.drawAvatarPreview($('shop-preview'), MA.palette(key), window.SlimeHats ? SlimeHats.resolveHat(me || { id: 'me' }) : null, myDecorId());
    renderHatOwned();
    renderDecorOwned();
    renderBubbleOwned();
    $('shop-color-name').textContent = SHOP_COLOR_NAMES[key] || key;
    $('shop-cash').textContent = '₩' + Number(me ? me.cash : 0).toLocaleString();
    const pal = $('shop-palette');
    if (pal) { pal.innerHTML = ''; pal.classList.add('hide'); }
    const m = $('shop-msg');
    m.textContent = msg || '';
    m.className = 'shop-msg' + (cls ? ' ' + cls : '');
  }
  function openShop() {
    renderShop('');
    showNickForm(false);
    $('modal-shop').classList.remove('hide');
  }
  $('btn-shop-close').addEventListener('click', () => $('modal-shop').classList.add('hide'));

  // ---- 상점: 닉 변경권 (₩1,000, 성공했을 때만 차감) ----
  let nickBusy = false;
  function showNickForm(show) {
    $('form-shop-nick').classList.toggle('hide', !show);
    if (show) {
      $('input-shop-nick').value = '';
      setTimeout(() => $('input-shop-nick').focus(), 50);
    }
  }
  $('btn-shop-nick').addEventListener('click', () => {
    if (!me) return;
    SFX.click();
    const hidden = $('form-shop-nick').classList.contains('hide');
    renderShop('');
    showNickForm(hidden);
  });
  $('btn-shop-nick-cancel').addEventListener('click', () => { showNickForm(false); renderShop(''); });
  $('form-shop-nick').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (nickBusy || !me) return;
    const nick = $('input-shop-nick').value.trim();
    SFX.click();
    if (nick.length < 2 || nick.length > 10) { renderShop('닉네임은 2~10글자로 정해줘.', 'bad'); return; }
    if (nick === me.nickname) { renderShop('지금 닉네임과 같아서 바꾸지 않았어. 돈은 안 빠졌어.', ''); return; }
    nickBusy = true;
    try {
      const res = await GameAPI.changeNickname(nick);
      if (res && res.player) me = res.player;
      if (res && res.changed === false) {
        renderShop('지금 닉네임과 같아서 바꾸지 않았어. 돈은 안 빠졌어.', '');
        return;
      }
      const mine = onlinePlayers.find((p) => p.id === me.id);
      if (mine) { mine.nickname = me.nickname; mine.cash = me.cash; }
      if (GameAPI.trackLobbyPresence) GameAPI.trackLobbyPresence();
      updateHud();
      showNickForm(false);
      loadChatHistory();
      loadBoard();
      SFX.ok();
      renderShop('닉네임이 ' + me.nickname + '(으)로 바뀌었어! -₩1,000', 'ok');
    } catch (err) {
      renderShop(err.message || '닉네임을 바꾸지 못했어.', 'bad');
    } finally {
      nickBusy = false;
    }
  });
  $('modal-shop').addEventListener('click', (e) => { if (e.target === $('modal-shop')) $('modal-shop').classList.add('hide'); });
  let shopBusy = false;
  $('btn-shop-reroll').addEventListener('click', async () => {
    if (shopBusy || !me) return;
    SFX.click();
    if (Number(me.cash) < 1000) {
      renderShop('캐쉬가 부족해. 색 다시 뽑기는 ₩1,000이 필요해.', 'bad');
      return;
    }
    shopBusy = true;
    $('btn-shop-reroll').disabled = true;
    const before = myAvatarColorKey();
    try {
      const res = await GameAPI.rerollAvatar(before);
      if (res.player) me = res.player;
      if (res.avatarColor) {
        me.avatarColor = res.avatarColor;
        saveLocalAvatarColor(me.id, res.avatarColor);
      }
      const mine = onlinePlayers.find((p) => p.id === me.id);
      if (mine) mine.avatarColor = me.avatarColor;
      if (GameAPI.trackLobbyPresence) GameAPI.trackLobbyPresence();
      updateHud();
      const name = SHOP_COLOR_NAMES[me.avatarColor] || me.avatarColor;
      const box = $('color-result');
      const doneMsg = res.localOnly
        ? '색이 ' + name + ' 색으로 바뀌었어. (온라인 상점 준비 전이라 이 기기에만 저장되고 캐쉬는 안 빠졌어)'
        : '색이 ' + name + ' 색으로 바뀌었어! -₩1,000';
      if (me.avatarColor) {
        box.classList.remove('hide');
        box.className = 'hat-result color-result spinning';
        $('color-result-title').textContent = '???';
        $('color-result-name').textContent = '돌아가는 중...';
        $('color-result-note').textContent = '';
        $('shop-msg').textContent = '';
        await spinColorReel(me.avatarColor);
        box.className = 'hat-result color-result';
        $('color-result-title').textContent = '색 뽑기 결과';
        $('color-result-name').textContent = name;
        $('color-result-note').textContent = '바로 적용됐어.';
        SFX.ok();
      }
      renderShop(doneMsg, res.localOnly ? '' : 'ok');
    } catch (e) {
      renderShop(e.message || '색을 바꾸지 못했어.', 'bad');
    } finally {
      shopBusy = false;
      $('btn-shop-reroll').disabled = false;
    }
  });


  // ---- 상점: 슬라임 모자 뽑기 (₩1,000) ----
  function myOwnedHats() {
    if (me && Array.isArray(me.hatsOwned) && me.hatsOwned.length) return me.hatsOwned;
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_hats') || '{}') || {};
      return me && obj[me.id] && Array.isArray(obj[me.id].owned) ? obj[me.id].owned : [];
    } catch (_) { return []; }
  }
  function saveLocalHats(hat, owned) {
    if (!me) return;
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_hats') || '{}') || {};
      obj[me.id] = { hat: hat && hat !== 'none' ? hat : null, owned: owned || [] };
      localStorage.setItem('paradise_avatar_hats', JSON.stringify(obj));
    } catch (_) {}
  }
  function syncMineAvatar() {
    const mine = onlinePlayers.find((p) => me && p.id === me.id);
    if (mine && me) { mine.avatarColor = me.avatarColor; mine.hat = me.hat; mine.decor = me.decor; mine.bubbleColor = me.bubbleColor || null; mine.bubbleShape = me.bubbleShape || null; }
    restyleChatBubbles();
    if (GameAPI.trackLobbyPresence) GameAPI.trackLobbyPresence();
  }
  function renderHatOwned() {
    const box = $('hat-owned');
    if (!box || !window.SlimeHats) return;
    box.innerHTML = '';
    const owned = myOwnedHats();
    const cur = SlimeHats.resolveHat(me || { id: 'me' });
    const none = document.createElement('button');
    none.type = 'button';
    none.className = 'hat-chip' + (!cur ? ' cur' : '');
    none.textContent = '모자 없음';
    none.addEventListener('click', () => equipHat(null));
    box.appendChild(none);
    if (!owned.length) {
      const e = document.createElement('span');
      e.className = 'small-muted';
      e.textContent = '아직 뽑은 모자가 없어.';
      box.appendChild(e);
    }
    owned.forEach((id) => {
      const h = SlimeHats.get(id);
      if (!h) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hat-chip rank-' + h.rank + (cur === id ? ' cur' : '');
      const c = document.createElement('canvas');
      c.width = 48; c.height = 32;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      SlimeHats.drawAlone(cx, id, 24, 16, 2);
      b.appendChild(c);
      const t = document.createElement('span');
      t.textContent = h.name;
      b.appendChild(t);
      b.addEventListener('click', () => equipHat(id));
      box.appendChild(b);
    });
  }
  async function equipHat(id) {
    if (!me) return;
    SFX.click();
    try {
      const res = await GameAPI.equipHat(id);
      if (res.player) me = { ...me, ...res.player };
      me.hat = id || 'none';
      saveLocalHats(id, myOwnedHats());
      syncMineAvatar();
      renderShop('');
    } catch (e) {
      renderShop(e.message || '모자를 바꾸지 못했어.', 'bad');
    }
  }

  // 슬롯머신처럼 모자가 촤라락 지나가다 결과에 멈춤. 영웅·전설이면 반짝이 폭발
  function spinHatReel(resultId) {
    return new Promise((resolve) => {
      const cv = $('hat-result-canvas');
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      const MA = window.MonkeyAvatar;
      const pal = MA.palette(myAvatarColorKey());
      const ids = SlimeHats.HATS.map((h) => h.id);
      const reel = [];
      for (let i = 0; i < 34; i++) reel.push(ids[Math.floor(Math.random() * ids.length)]);
      reel.push(resultId);
      const SLOT = cv.height; // 한 칸 높이(px, 캔버스 좌표)
      const reelCv = document.createElement('canvas');
      reelCv.width = cv.width; reelCv.height = cv.height;
      const target = (reel.length - 1) * SLOT;
      const dur = 4200;
      const t0 = performance.now();
      let lastTick = -1;
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        // 처음엔 빠르게 돌다가, 결과가 나오기 전에 점점 느려지면서 멈춤
        const ease = 1 - Math.pow(1 - t, 4);
        const pos = target * ease;
        cx.clearRect(0, 0, cv.width, cv.height);
        const base = Math.floor(pos / SLOT);
        const off = pos - base * SLOT;
        for (let k = -1; k <= 1; k++) {
          const idx = base + k;
          if (idx < 0 || idx >= reel.length) continue;
          const y = k * SLOT - off;
          PixelArt.drawAvatarPreview(reelCv, pal, reel[idx], myDecorId());
          cx.drawImage(reelCv, 0, Math.round(y));
        }
        // 가운데 표시 화살표
        cx.fillStyle = '#f7d560';
        cx.fillRect(0, 44, 8, 8); cx.fillRect(cv.width - 8, 44, 8, 8);
        const tick = Math.floor(pos / SLOT);
        if (tick !== lastTick) { lastTick = tick; if (window.SFX && SFX.click && t < 0.95) SFX.click(); }
        if (t < 1) requestAnimationFrame(step);
        else {
          cx.clearRect(0, 0, cv.width, cv.height);
          PixelArt.drawAvatarPreview(cv, pal, resultId, myDecorId());
          const h = SlimeHats.get(resultId);
          if (h && (h.rank === 'legend' || h.rank === 'epic')) burstHat(cv, h.rank);
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }
  function burstHat(cv, rank, boxId) {
    const cx = cv.getContext('2d');
    const cols = rank === 'legend' ? ['#ffd45a', '#fff6c0', '#ff9ad0', '#8ad8ff', '#ffffff'] : ['#c79bff', '#efe4ff', '#ffffff', '#8ad8ff'];
    const parts = [];
    const n = rank === 'legend' ? 46 : 30;
    for (let i = 0; i < n; i++) {
      const a = (Math.PI * 2 * i) / n + Math.random() * 0.2;
      const sp = 40 + Math.random() * 70;
      parts.push({ x: cv.width / 2, y: cv.height / 2 + 6, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, c: cols[i % cols.length], s: 3 + Math.floor(Math.random() * 3) });
    }
    const box = $(boxId || 'hat-result');
    box.classList.add('burst');
    setTimeout(() => box.classList.remove('burst'), 900);
    const t0 = performance.now();
    let last = t0;
    const snap = document.createElement('canvas');
    snap.width = cv.width; snap.height = cv.height;
    snap.getContext('2d').drawImage(cv, 0, 0);
    const step = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = (now - t0) / 1000;
      cx.clearRect(0, 0, cv.width, cv.height);
      cx.drawImage(snap, 0, 0);
      parts.forEach((p) => {
        p.vy += 120 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        cx.fillStyle = p.c;
        cx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
      });
      if (t < 1.1) requestAnimationFrame(step);
      else { cx.clearRect(0, 0, cv.width, cv.height); cx.drawImage(snap, 0, 0); }
    };
    requestAnimationFrame(step);
  }

  let hatBusy = false;
  $('btn-shop-hat').addEventListener('click', async () => {
    if (hatBusy || !me) return;
    SFX.click();
    if (Number(me.cash) < 1000) {
      renderShop('캐쉬가 부족해. 모자 뽑기는 ₩1,000이 필요해.', 'bad');
      return;
    }
    hatBusy = true;
    $('btn-shop-hat').disabled = true;
    try {
      const res = await GameAPI.drawHat();
      const ownedBefore = myOwnedHats();
      const hatBefore = me.hat;
      if (res.player) me = res.player;
      // 중복 모자는 버리고, 지금 쓰고 있던 모자를 유지
      if (res.duplicate) me.hat = (res.player && res.player.hat !== undefined) ? res.player.hat : hatBefore;
      else me.hat = res.hat;
      const owned = Array.isArray(me.hatsOwned) && me.hatsOwned.length ? me.hatsOwned : (ownedBefore.includes(res.hat) ? ownedBefore : ownedBefore.concat([res.hat]));
      me.hatsOwned = owned;
      saveLocalHats(me.hat, owned);
      syncMineAvatar();
      updateHud();
      const h = SlimeHats.get(res.hat);
      const rank = SlimeHats.RANKS[h.rank];
      const box = $('hat-result');
      box.classList.remove('hide');
      box.className = 'hat-result spinning';
      const rk = $('hat-result-rank');
      rk.textContent = '???';
      $('hat-result-name').textContent = '돌아가는 중...';
      $('hat-result-dup').textContent = '';
      $('shop-msg').textContent = '';
      await spinHatReel(res.hat);
      box.className = 'hat-result rank-' + h.rank;
      rk.textContent = rank.label;
      const cv = $('hat-result-canvas');
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      cx.clearRect(0, 0, cv.width, cv.height);
      const MA = window.MonkeyAvatar;
      const key = myAvatarColorKey();
      PixelArt.drawAvatarPreview(cv, MA.palette(key), res.hat, myDecorId());
      $('hat-result-name').textContent = h.name;
      $('hat-result-dup').textContent = res.duplicate ? '이미 가지고 있던 모자라 버렸어.' : '새 모자! 바로 썼어.';
      renderShop('모자 뽑기 완료! -₩1,000', 'ok');
      if (h.rank === 'legend' || h.rank === 'epic') SFX.score(); else SFX.ok();
    } catch (e) {
      renderShop(e.message || '모자를 뽑지 못했어.', 'bad');
    } finally {
      hatBusy = false;
      $('btn-shop-hat').disabled = false;
    }
  });

  // ---- 상점: 말풍선 꾸미기 뽑기 (₩1,000, 색 7 + 모양 5) ----
  function myOwnedBubbles() {
    const base = ['bubble_white', 'shape_square']; // 기본 말풍선이 흰색 + 네모라 처음부터 가짐
    let owned = [];
    if (me && Array.isArray(me.bubblesOwned)) owned = me.bubblesOwned;
    else {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_bubbles') || '{}') || {};
        if (me && obj[me.id] && Array.isArray(obj[me.id].owned)) owned = obj[me.id].owned;
      } catch (_) {}
    }
    const out = owned.slice();
    base.forEach((id) => { if (!out.includes(id)) out.push(id); });
    return out;
  }
  function myBubbleStyle() {
    return window.SlimeBubble ? SlimeBubble.resolve(me || { id: 'me' }) : { color: null, shape: null };
  }
  function saveLocalBubbles(color, shape, owned) {
    if (!me) return;
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_bubbles') || '{}') || {};
      obj[me.id] = { color: color || null, shape: shape || null, owned: owned || [] };
      localStorage.setItem('paradise_avatar_bubbles', JSON.stringify(obj));
    } catch (_) {}
  }
  function renderBubbleOwned() {
    if (!window.SlimeBubble) return;
    const owned = myOwnedBubbles();
    const cur = myBubbleStyle();
    [['color', 'bubble-color-owned', '기본 색'], ['shape', 'bubble-shape-owned', '기본 모양']].forEach(([kind, boxId, baseLabel]) => {
      const box = $(boxId);
      if (!box) return;
      box.innerHTML = '';
      const curId = kind === 'color' ? cur.color : cur.shape;
      const none = document.createElement('button');
      none.type = 'button';
      none.className = 'hat-chip' + (!curId ? ' cur' : '');
      none.textContent = baseLabel;
      none.addEventListener('click', () => equipBubble(kind, null));
      box.appendChild(none);
      owned.filter((id) => { const d = SlimeBubble.get(id); return d && d.kind === kind; }).forEach((id) => {
        const d = SlimeBubble.get(id);
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'hat-chip rank-' + d.rank + (curId === id ? ' cur' : '');
        const c = document.createElement('canvas');
        c.width = 64; c.height = 36;
        const st = kind === 'color' ? { color: id, shape: cur.shape } : { color: cur.color, shape: id };
        SlimeBubble.drawSample(c, st, kind === 'color' ? '가나다' : '안녕');
        b.appendChild(c);
        const t = document.createElement('span');
        t.textContent = d.name;
        b.appendChild(t);
        b.addEventListener('click', () => equipBubble(kind, id));
        box.appendChild(b);
      });
    });
  }
  async function equipBubble(kind, id) {
    if (!me) return;
    SFX.click();
    try {
      const res = await GameAPI.equipBubble(kind, id);
      if (res.player) me = { ...me, ...res.player };
      if (kind === 'color') me.bubbleColor = id || null; else me.bubbleShape = id || null;
      const cur = myBubbleStyle();
      saveLocalBubbles(cur.color, cur.shape, myOwnedBubbles());
      syncMineAvatar();
      renderShop('');
    } catch (e) {
      renderShop(e.message || '말풍선을 바꾸지 못했어.', 'bad');
    }
  }
  function drawBubbleResult(itemId, rank) {
    const cv = $('bubble-result-canvas');
    const d = SlimeBubble.get(itemId);
    const cur = myBubbleStyle();
    const st = d && d.kind === 'shape' ? { color: cur.color, shape: itemId } : { color: itemId, shape: cur.shape };
    SlimeBubble.drawSample(cv, st, '안녕!');
    if (rank === 'legend' || rank === 'epic') burstHat(cv, rank, 'bubble-result');
  }
  // 모자 뽑기처럼 말풍선 견본이 촤라락 지나가다 결과에 멈춤 (진동 없음)
  function spinBubbleReel(resultId) {
    return new Promise((resolve) => {
      const cv = $('bubble-result-canvas');
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      const ids = SlimeBubble.ITEMS.map((d) => d.id);
      const reel = [];
      for (let i = 0; i < 34; i++) reel.push(ids[Math.floor(Math.random() * ids.length)]);
      reel.push(resultId);
      const SLOT = cv.height;
      const reelCv = document.createElement('canvas');
      reelCv.width = cv.width; reelCv.height = cv.height;
      const target = (reel.length - 1) * SLOT;
      const dur = 4200;
      const t0 = performance.now();
      let lastTick = -1;
      const cur = myBubbleStyle();
      const drawOne = (id) => {
        const d = SlimeBubble.get(id);
        const st = d && d.kind === 'shape' ? { color: cur.color, shape: id } : { color: id, shape: cur.shape };
        SlimeBubble.drawSample(reelCv, st, '안녕!');
      };
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - t, 4);
        const pos = target * ease;
        cx.clearRect(0, 0, cv.width, cv.height);
        const base = Math.floor(pos / SLOT);
        const off = pos - base * SLOT;
        for (let k = -1; k <= 1; k++) {
          const idx = base + k;
          if (idx < 0 || idx >= reel.length) continue;
          drawOne(reel[idx]);
          cx.drawImage(reelCv, 0, Math.round(k * SLOT - off));
        }
        cx.fillStyle = '#f7d560';
        cx.fillRect(0, Math.round(SLOT / 2) - 4, 8, 8); cx.fillRect(cv.width - 8, Math.round(SLOT / 2) - 4, 8, 8);
        const tick = Math.floor(pos / SLOT);
        if (tick !== lastTick) { lastTick = tick; if (window.SFX && SFX.click && t < 0.95) SFX.click(); }
        if (t < 1) requestAnimationFrame(step);
        else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  let bubbleBusy = false;
  $('btn-shop-bubble').addEventListener('click', async () => {
    if (bubbleBusy || !me) return;
    SFX.click();
    if (Number(me.cash) < 1000) {
      renderShop('캐쉬가 부족해. 말풍선 뽑기는 ₩1,000이 필요해.', 'bad');
      return;
    }
    bubbleBusy = true;
    $('btn-shop-bubble').disabled = true;
    try {
      const res = await GameAPI.drawBubble();
      const before = myBubbleStyle();
      if (res.player) me = res.player;
      if (res.duplicate) {
        me.bubbleColor = (res.player && res.player.bubbleColor !== undefined) ? res.player.bubbleColor : before.color;
        me.bubbleShape = (res.player && res.player.bubbleShape !== undefined) ? res.player.bubbleShape : before.shape;
      }
      const owned = myOwnedBubbles();
      if (!owned.includes(res.item)) owned.push(res.item);
      me.bubblesOwned = owned;
      const cur = myBubbleStyle();
      saveLocalBubbles(cur.color, cur.shape, owned);
      syncMineAvatar();
      updateHud();
      const d = SlimeBubble.get(res.item);
      const rank = SlimeBubble.RANKS[d.rank];
      const box = $('bubble-result');
      box.classList.remove('hide');
      box.className = 'hat-result spinning';
      const rk = $('bubble-result-rank');
      rk.textContent = '???';
      $('bubble-result-name').textContent = '돌아가는 중...';
      $('bubble-result-dup').textContent = '';
      $('shop-msg').textContent = '';
      await spinBubbleReel(res.item);
      box.className = 'hat-result rank-' + d.rank;
      rk.textContent = rank.label;
      drawBubbleResult(res.item, d.rank);
      $('bubble-result-name').textContent = d.name;
      $('bubble-result-dup').textContent = res.duplicate ? '이미 가지고 있던 말풍선이라 버렸어.' : (d.kind === 'shape' ? '새 모양! 바로 썼어.' : '새 색! 바로 썼어.');
      renderShop('말풍선 뽑기 완료! -₩1,000', 'ok');
      if (d.rank === 'legend' || d.rank === 'epic') SFX.score(); else SFX.ok();
    } catch (e) {
      renderShop(e.message || '말풍선을 뽑지 못했어.', 'bad');
    } finally {
      bubbleBusy = false;
      $('btn-shop-bubble').disabled = false;
    }
  });

  // ---- 미니게임: 슬라임 점프 ----
  let jumpReady = false;

  // ---- 상점: 슬라임 장식 뽑기 (₩1,000, 안경·선글라스 12종) ----
  function myOwnedDecors() {
    if (me && Array.isArray(me.decorsOwned) && me.decorsOwned.length) return me.decorsOwned;
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_decors') || '{}') || {};
      return me && obj[me.id] && Array.isArray(obj[me.id].owned) ? obj[me.id].owned : [];
    } catch (_) { return []; }
  }
  function saveLocalDecors(decor, owned) {
    if (!me) return;
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_decors') || '{}') || {};
      obj[me.id] = { decor: decor && decor !== 'none' ? decor : null, owned: owned || [] };
      localStorage.setItem('paradise_avatar_decors', JSON.stringify(obj));
    } catch (_) {}
  }
  function renderDecorOwned() {
    const box = $('decor-owned');
    if (!box || !window.SlimeDecor) return;
    box.innerHTML = '';
    const owned = myOwnedDecors();
    const cur = SlimeDecor.resolveDecor(me || { id: 'me' });
    const none = document.createElement('button');
    none.type = 'button';
    none.className = 'hat-chip' + (!cur ? ' cur' : '');
    none.textContent = '장식 없음';
    none.addEventListener('click', () => equipDecor(null));
    box.appendChild(none);
    if (!owned.length) {
      const e = document.createElement('span');
      e.className = 'small-muted';
      e.textContent = '아직 뽑은 장식이 없어.';
      box.appendChild(e);
    }
    owned.forEach((id) => {
      const d = SlimeDecor.get(id);
      if (!d) return;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'hat-chip rank-' + d.rank + (cur === id ? ' cur' : '');
      const c = document.createElement('canvas');
      c.width = 48; c.height = 32;
      const cx = c.getContext('2d');
      cx.imageSmoothingEnabled = false;
      SlimeDecor.drawAlone(cx, id, 24, 16, 3);
      b.appendChild(c);
      const t = document.createElement('span');
      t.textContent = d.name;
      b.appendChild(t);
      b.addEventListener('click', () => equipDecor(id));
      box.appendChild(b);
    });
  }
  async function equipDecor(id) {
    if (!me) return;
    SFX.click();
    try {
      const res = await GameAPI.equipDecor(id);
      if (res.player) me = { ...me, ...res.player };
      me.decor = id || 'none';
      saveLocalDecors(id, myOwnedDecors());
      syncMineAvatar();
      renderShop('');
    } catch (e) {
      renderShop(e.message || '장식을 바꾸지 못했어.', 'bad');
    }
  }

  // 모자 뽑기처럼 장식이 촤라락 지나가다 결과에 멈춤. 영웅·전설이면 반짝이 폭발 (진동 없음)
  function spinDecorReel(resultId) {
    return new Promise((resolve) => {
      const cv = $('decor-result-canvas');
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      const MA = window.MonkeyAvatar;
      const pal = MA.palette(myAvatarColorKey());
      const hatId = myHatId();
      const ids = SlimeDecor.DECORS.map((d) => d.id);
      const reel = [];
      for (let i = 0; i < 34; i++) reel.push(ids[Math.floor(Math.random() * ids.length)]);
      reel.push(resultId);
      const SLOT = cv.height;
      const reelCv = document.createElement('canvas');
      reelCv.width = cv.width; reelCv.height = cv.height;
      const target = (reel.length - 1) * SLOT;
      const dur = 4200;
      const t0 = performance.now();
      let lastTick = -1;
      const step = (now) => {
        const t = Math.min(1, (now - t0) / dur);
        const ease = 1 - Math.pow(1 - t, 4);
        const pos = target * ease;
        cx.clearRect(0, 0, cv.width, cv.height);
        const base = Math.floor(pos / SLOT);
        const off = pos - base * SLOT;
        for (let k = -1; k <= 1; k++) {
          const idx = base + k;
          if (idx < 0 || idx >= reel.length) continue;
          PixelArt.drawAvatarPreview(reelCv, pal, hatId, reel[idx]);
          cx.drawImage(reelCv, 0, Math.round(k * SLOT - off));
        }
        cx.fillStyle = '#f7d560';
        cx.fillRect(0, 44, 8, 8); cx.fillRect(cv.width - 8, 44, 8, 8);
        const tick = Math.floor(pos / SLOT);
        if (tick !== lastTick) { lastTick = tick; if (window.SFX && SFX.click && t < 0.95) SFX.click(); }
        if (t < 1) requestAnimationFrame(step);
        else {
          cx.clearRect(0, 0, cv.width, cv.height);
          PixelArt.drawAvatarPreview(cv, pal, hatId, resultId);
          const d = SlimeDecor.get(resultId);
          if (d && (d.rank === 'legend' || d.rank === 'epic')) burstHat(cv, d.rank, 'decor-result');
          resolve();
        }
      };
      requestAnimationFrame(step);
    });
  }

  let decorBusy = false;
  $('btn-shop-decor').addEventListener('click', async () => {
    if (decorBusy || !me) return;
    SFX.click();
    if (Number(me.cash) < 1000) {
      renderShop('캐쉬가 부족해. 장식 뽑기는 ₩1,000이 필요해.', 'bad');
      return;
    }
    decorBusy = true;
    $('btn-shop-decor').disabled = true;
    try {
      const res = await GameAPI.drawDecor();
      const ownedBefore = myOwnedDecors();
      const decorBefore = me.decor;
      if (res.player) me = res.player;
      // 중복 장식은 버리고, 지금 쓰고 있던 장식을 유지
      if (res.duplicate) me.decor = (res.player && res.player.decor !== undefined) ? res.player.decor : decorBefore;
      else me.decor = res.decor;
      const owned = Array.isArray(me.decorsOwned) && me.decorsOwned.length ? me.decorsOwned : (ownedBefore.includes(res.decor) ? ownedBefore : ownedBefore.concat([res.decor]));
      me.decorsOwned = owned;
      saveLocalDecors(me.decor, owned);
      syncMineAvatar();
      updateHud();
      const d = SlimeDecor.get(res.decor);
      const rank = SlimeDecor.RANKS[d.rank];
      const box = $('decor-result');
      box.classList.remove('hide');
      box.className = 'hat-result spinning';
      const rk = $('decor-result-rank');
      rk.textContent = '???';
      $('decor-result-name').textContent = '돌아가는 중...';
      $('decor-result-dup').textContent = '';
      $('shop-msg').textContent = '';
      await spinDecorReel(res.decor);
      box.className = 'hat-result rank-' + d.rank;
      rk.textContent = rank.label;
      const cv = $('decor-result-canvas');
      const cx = cv.getContext('2d');
      cx.imageSmoothingEnabled = false;
      cx.clearRect(0, 0, cv.width, cv.height);
      PixelArt.drawAvatarPreview(cv, window.MonkeyAvatar.palette(myAvatarColorKey()), myHatId(), res.decor);
      $('decor-result-name').textContent = d.name;
      $('decor-result-dup').textContent = res.duplicate ? '이미 가지고 있던 장식이라 버렸어.' : '새 장식! 바로 썼어.';
      renderShop('장식 뽑기 완료! -₩1,000', 'ok');
      if (d.rank === 'legend' || d.rank === 'epic') SFX.score(); else SFX.ok();
    } catch (e) {
      renderShop(e.message || '장식을 뽑지 못했어.', 'bad');
    } finally {
      decorBusy = false;
      $('btn-shop-decor').disabled = false;
    }
  });

  function setupJumpGame() {
    if (jumpReady) return;
    jumpReady = true;
    JumpGame.init($('jump-canvas'), {
      nick: nickOrGuest,
      player: () => me || { id: 'me' },
      onOver: async (r) => {
        $('jump-res-score').textContent = r.meters.toLocaleString() + ' M';
        $('jump-res-best').textContent = r.isNew ? '🎉 새 최고 기록!' : '내 최고 기록: ' + r.best.toLocaleString() + ' M';
        const earned = typeof r.reward === 'number' ? r.reward : r.coins * 5;
        $('jump-res-detail').textContent = '모은 코인 ' + r.coins + '개 (₩' + earned.toLocaleString() + ')';
        $('jump-best-badge').textContent = '최고 ' + r.best.toLocaleString() + ' M';
        $('jump-result').classList.remove('hide');
        if (r.isNew) SFX.ok();
        const cashEl = $('jump-res-cash');
        cashEl.textContent = '';
        cashEl.classList.add('hide');
        try {
          const res = await GameAPI.submitJump(r.coins, r.meters, earned);
          if (res && res.player && typeof res.cashDelta === 'number') {
            me = res.player;
            updateHud();
            cashEl.textContent = '+₩' + res.cashDelta.toLocaleString();
            cashEl.classList.remove('hide');
          } else if (res && res.unavailable) {
            cashEl.textContent = '온라인 보상은 아직 준비 중이야';
            cashEl.classList.remove('hide');
          }
        } catch (err) {}
      },
    });
    $('btn-jump-back').addEventListener('click', () => { SFX.click(); openGamesHub(); });
    $('btn-jump-retry').addEventListener('click', () => { SFX.click(); openJumpScreen(); });
  }
  function openJumpScreen() {
    setupJumpGame();
    $('jump-result').classList.add('hide');
    $('jump-best-badge').textContent = '최고 ' + JumpGame.getBest().toLocaleString() + ' M';
    JumpGame.start();
  }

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
    settleFuturesOnExit({ keepalive: true, toast: false });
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
    settleFuturesOnExit();
    stopFuturesLoop();
    stopScoreGames();
    $('games-hub').classList.remove('hide');
    ['quiz', 'volleyball', 'futures', 'stack', 'newstaff', 'jump', 'turf'].forEach((g) => $('game-' + g).classList.add('hide'));
  }

  function openSubGame(name) {
    if (name !== 'futures') settleFuturesOnExit();
    $('games-hub').classList.add('hide');
    ['quiz', 'volleyball', 'futures', 'stack', 'newstaff', 'jump', 'turf'].forEach((g) => $('game-' + g).classList.toggle('hide', g !== name));
    if (name === 'quiz') initQuizScreen();
    if (name === 'volleyball') initVolleyballScreen();
    if (name === 'futures') initFuturesScreen();
    if (name === 'stack') openStackScreen();
    if (name === 'newstaff') openNewstaffScreen();
    if (name === 'jump') openJumpScreen();
    if (name === 'turf') openTurfScreen();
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
      $('quiz-res-cash').textContent = '+₩' + res.cashDelta;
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
  // MINI-GAME 2: 도트배구 (실시간 1v1, 7점 선승, 승 +50 / 패 +10)
  // =====================================================================
  let vbSide = 0; // 1, 2, or 0 (spectator)
  let vbInRoom = false;
  let vbInput = { left: false, right: false, jump: false, spike: false };
  let vbP1Name = 'P1', vbP2Name = 'P2';
  let vbP1Avatar = null, vbP2Avatar = null; // 원숭이 아바타 색 결정용 { id, avatarColor?, colorSeed? }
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
        VolleyballGfx.draw($('vb-canvas'), vbLatestState, vbP1Name, vbP2Name, vbSide, vbP1Avatar, vbP2Avatar);
      }
      vbRafId = requestAnimationFrame(loop);
    };
    vbRafId = requestAnimationFrame(loop);
  }

  function stopVbRenderLoop() {
    if (vbRafId) { cancelAnimationFrame(vbRafId); vbRafId = null; }
  }

  function initVolleyballScreen() {
    stopCpuMatch();
    stopVbRenderLoop();
    $('btn-vb-lobby-return').textContent = '대기실로 돌아가기';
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
    if (cpu.on) stopCpuMatch();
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
    if (cpu.on) return; // 컴퓨터 대전은 로컬 입력을 그대로 사용
    if (!vbInRoom || vbSide === 0) return;
    GameAPI.sendWs({ type: 'vb_input', ...vbInput });
  }

  // Touch & mouse controls for volleyball
  // 모바일에서 스크롤/선택 동작이 떼는 순간을 삼켜도 방향이 눌린 채로 남지 않게 여러 해제 신호를 모두 받는다.
  const vbHeldPointers = {}; // key -> pointerId
  function vbReleaseKey(key) {
    delete vbHeldPointers[key];
    if (vbInput[key]) { vbInput[key] = false; sendVbInput(); }
  }
  function vbReleaseAll() {
    let changed = false;
    ['left', 'right', 'jump', 'spike'].forEach((k) => { delete vbHeldPointers[k]; if (vbInput[k]) { vbInput[k] = false; changed = true; } });
    if (changed) sendVbInput();
  }
  const vbControls = $('vb-controls');
  if (vbControls) {
    vbControls.addEventListener('selectstart', (e) => e.preventDefault());
    vbControls.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  document.querySelectorAll('[data-vb-key]').forEach((btn) => {
    const key = btn.dataset.vbKey;
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { btn.setPointerCapture(e.pointerId); } catch (_) {}
      vbHeldPointers[key] = e.pointerId;
      { const sel = window.getSelection && window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); }
      if (!vbInput[key]) { vbInput[key] = true; sendVbInput(); }
    });
    const up = (e) => {
      if (e && e.cancelable) e.preventDefault();
      vbReleaseKey(key);
    };
    btn.addEventListener('pointerup', up);
    btn.addEventListener('pointercancel', up);
    btn.addEventListener('lostpointercapture', up);
    btn.addEventListener('touchend', up, { passive: false });
    btn.addEventListener('touchcancel', up, { passive: false });
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
    // iOS에서 버튼을 길게 누르면 글자 선택(파란 점)이 뜨는 것 방지
    btn.addEventListener('selectstart', (e) => e.preventDefault());
    btn.addEventListener('touchstart', () => { const sel = window.getSelection && window.getSelection(); if (sel && sel.removeAllRanges) sel.removeAllRanges(); }, { passive: true });
    // 손가락이 버튼 밖으로 나가서 떼는 경우 (캡처가 안 된 브라우저 대비)
    btn.addEventListener('pointerleave', (e) => {
      if (vbHeldPointers[key] !== undefined && !btn.hasPointerCapture?.(e.pointerId)) vbReleaseKey(key);
    });
  });
  window.addEventListener('pointerup', (e) => {
    Object.keys(vbHeldPointers).forEach((k) => { if (vbHeldPointers[k] === e.pointerId) vbReleaseKey(k); });
  });
  window.addEventListener('pointercancel', (e) => {
    Object.keys(vbHeldPointers).forEach((k) => { if (vbHeldPointers[k] === e.pointerId) vbReleaseKey(k); });
  });
  window.addEventListener('touchend', () => { if (!window.PointerEvent) vbReleaseAll(); }, { passive: true });
  window.addEventListener('blur', vbReleaseAll);
  document.addEventListener('visibilitychange', () => { if (document.hidden) vbReleaseAll(); });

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
  // 도트배구 컴퓨터 대전 (1인 모드) — 이기면 ₩100
  // =====================================================================
  let cpuLevel = 'normal';
  const cpu = { on: false, st: null, ai: null, timer: null, raf: null, lastScore: [0, 0] };

  document.querySelectorAll('.vb-level').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.click();
      cpuLevel = btn.dataset.level;
      document.querySelectorAll('.vb-level').forEach((b) => b.classList.toggle('sel', b === btn));
    });
  });

  function stopCpuMatch() {
    if (!cpu.on) return;
    cpu.on = false;
    if (cpu.timer) { clearInterval(cpu.timer); cpu.timer = null; }
    if (cpu.raf) { cancelAnimationFrame(cpu.raf); cpu.raf = null; }
  }

  function startCpuMatch() {
    stopCpuMatch();
    const myName = me ? me.nickname : '나';
    vbSide = 1;
    vbP1Name = myName;
    vbP2Name = VolleyCpu.CPU_NAME;
    vbP1Avatar = me ? { id: me.id, avatarColor: me.avatarColor, colorSeed: me.colorSeed } : { id: 'name:' + myName };
    vbP2Avatar = { id: 'cpu' };
    vbInput = { left: false, right: false, jump: false, spike: false };
    cpu.on = true;
    cpu.st = VolleyCpu.createState(1);
    cpu.st.cpuSpeed = VolleyCpu.LEVELS[cpuLevel].speed;
    cpu.ai = new VolleyCpu.CpuAI(cpuLevel);
    cpu.lastScore = [0, 0];
    $('vb-p1-name').textContent = myName + ' (나)';
    $('vb-p2-name').textContent = '🤖 ' + VolleyCpu.CPU_NAME;
    $('vb-s1').textContent = '0';
    $('vb-s2').textContent = '0';
    $('vb-daily-note').textContent = '컴퓨터 대전 (' + VolleyCpu.LEVELS[cpuLevel].label + ') · 이기면 +₩100';
    $('vb-controls').classList.remove('hide');
    ['vb-lobby', 'vb-waiting', 'vb-result'].forEach((id) => $(id).classList.add('hide'));
    $('vb-match').classList.remove('hide');
    $('vb-status-badge').textContent = '컴퓨터 대전';
    VolleyballGfx.resetEffects();
    SFX.ok();

    cpu.timer = setInterval(() => {
      if (!cpu.on) return;
      const st = cpu.st;
      const winner = VolleyCpu.step(st, vbInput, cpu.ai.think(st), myName, VolleyCpu.CPU_NAME);
      if (st.score1 !== cpu.lastScore[0] || st.score2 !== cpu.lastScore[1]) {
        cpu.lastScore = [st.score1, st.score2];
        SFX.score();
      }
      $('vb-s1').textContent = String(st.score1);
      $('vb-s2').textContent = String(st.score2);
      if (winner) finishCpuMatch(winner);
    }, 33);

    const loop = () => {
      if (!cpu.on) { cpu.raf = null; return; }
      VolleyballGfx.draw($('vb-canvas'), cpu.st, vbP1Name, vbP2Name, 1, vbP1Avatar, vbP2Avatar);
      cpu.raf = requestAnimationFrame(loop);
    };
    cpu.raf = requestAnimationFrame(loop);
  }

  function finishCpuMatch(winner) {
    const st = cpu.st;
    // 마지막 승패 표정을 잠깐 보여준 뒤 결과 화면
    st.pauseTicks = 40;
    st.lastScorer = winner;
    st.pointBanner = winner === 1 ? '승리!' : '컴퓨터 승리…';
    if (cpu.timer) { clearInterval(cpu.timer); cpu.timer = null; }
    setTimeout(() => {
      const wasOn = cpu.on;
      stopCpuMatch();
      if (!wasOn) return;
      $('vb-match').classList.add('hide');
      $('vb-result').classList.remove('hide');
      $('vb-status-badge').textContent = '종료';
      $('vb-res-title').textContent = winner === 1 ? '🏆 승리!' : '아쉬운 패배';
      $('vb-res-score').textContent = vbP1Name + ' ' + st.score1 + ' : ' + st.score2 + ' 🤖 ' + VolleyCpu.CPU_NAME;
      $('vb-res-cash').textContent = '+₩0';
      $('vb-res-note').textContent = winner === 1 ? '승리 보상을 확인하는 중이야.' : '지면 보상은 없어. 다음 판에 이겨보자!';
      if (winner === 1) {
        GameAPI.submitVbCpu(true).then((res) => {
          if (res && res.player) { me = res.player; updateHud(); }
          if (res && res.unavailable) {
            $('vb-res-note').textContent = '보상 저장이 아직 준비되지 않았어.';
            return;
          }
          const delta = res && Number.isFinite(Number(res.cashDelta)) ? Number(res.cashDelta) : 100;
          $('vb-res-cash').textContent = '+₩' + Math.round(delta);
          $('vb-res-note').textContent = '승리 보상 +₩' + Math.round(delta);
        }).catch((err) => {
          $('vb-res-note').textContent = (err && err.message) || '보상을 저장하지 못했어.';
        });
      }
      $('btn-vb-lobby-return').textContent = '다시 / 대기실로';
      if (winner === 1) SFX.ok(); else SFX.no();
    }, 1300);
  }

  $('btn-vb-cpu').addEventListener('click', () => { SFX.click(); startCpuMatch(); });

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
    bal: 0,
    startCash: 0,
    feesPaid: 0,
    pct: 50,
    lev: false,
    pos: null,
    arrows: [],
    trades: 0,
    mood: 'idle',
  };

  // ---- 모의선물 효과 (바나나스닥1 스타일: 외침, 플래시, 흔들림, 코인, 파티클, 마진콜, 청산선) ----
  const FX = { parts: [], coins: [], shake: 0, frame: 0, combo: 0, danger: false, prevPrice: 0, mutT: 0, critter: null, liqT: 0, stampT: 0, whale: 0, whaleCd: 0 };
  const FX_PAL = { Y: '#f7e26b', y: '#ffcd75', w: '#f4f4f4', r: '#e43b44', p: '#ff8fa3', B: '#41a6f6', b: '#3b5dc9', c: '#73eff7', g: '#38b764', G: '#7a8aa8', d: '#4a5578', o: '#ef7d57', P: '#c77dff' };
  const fxPick = (a) => a[Math.floor(Math.random() * a.length)];
  const LONG_SAY = ['풀매수 드가자!!', '여기서 롱 때린다 ㄱㄱ', '인생 한방 몰빵이다'];
  const SHORT_SAY = ['숏 갈긴다!!', '풀숏 때렸다.. 가보자고'];
  const WIN_SAY = ['익절!', '선물 개쉽네~', '짧게 먹고 뺀다 ㅅㄱ'];
  const LOSE_SAY = ['들어가자마자 쳐물렷네..', '한강 수온 몇도냐', '한강 뷰 예약 완료'];
  const MC_SAY = ['반대매매 뜨기 직전이다 ㄷㄷ', '계좌에 조금만 더 있었어도..'];
  const LIQ_SAY = ['깡통 찼다... 이제 퇴학합니다', '꿈꾸던 어른이 되었나요', '다들 잘 계세요 퇴학합니다', '한강 갈 때가 됐다', '한강 입수각'];
  const MUTTER = ['존버는 승리한다?', '방향만 맞으면 된다', '이번엔 반대로 가지 마라', '안되는 날은 쉬는게 진리다', '잃을수록 레버리지 키우면 망한다', '이번판만 따고 끊는다'];
  // 실제 캐쉬로 거래: 잔고 = 내 캐쉬, 끝나면 1:1 반영
  const FUT_PV_RATE = 0.004;    // 1포인트당 손익 = 베팅액 × 0.004 × 레버리지 (시뮬레이션으로 정한 값)
  const FUT_LIQ_FRAC = 0.92;    // 평가손실이 베팅액의 92%면 강제청산
  const FUT_MIN_BET = 10;       // 최소 베팅 10 C (잔고가 10 C 미만이면 남은 잔고 전부)
  const fmtC = (v) => '₩' + Math.round(v).toLocaleString();
  const fmtCash = (v) => (v < 0 ? '-' : '+') + '₩' + Math.abs(Math.round(v)).toLocaleString();
  const fmtFee = (v) => '₩' + (Math.round(v * 100) / 100).toLocaleString();
  // 지금 잔고로 걸 수 있는 최소 베팅액
  function futMinBet() { return Math.min(FUT_MIN_BET, fut.bal); }
  // 수수료까지 내고 진입할 수 있는지 (100% 베팅 계산이 1 C 이상 나오는지)
  function futCanTrade() { return fut.bal > 0 && Math.floor(((fut.bal - 4) / 1.001) * 100) / 100 >= 1; }

  function fxBurst(x, y, n, cols, sp = 2, life = 40, g = 0.08, sz = 1) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.283, v = Math.random() * sp + 0.3;
      FX.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - sp * 0.4, l: life * (0.6 + Math.random() * 0.6), c: FX_PAL[cols[i % cols.length]] || '#fff', g, s: sz + (Math.random() < 0.3 ? 1 : 0) });
    }
  }
  function fxCoinRain(n) {
    const fh = $('fut-fx').height;
    for (let i = 0; i < n; i++) FX.coins.push({ x: 40 + Math.random() * ($('fut-fx').width - 80), y: fh + 10, vx: (Math.random() - 0.5) * 2, vy: -2 - Math.random() * 2, l: 80, f: Math.random() * 3 });
  }
  function fxShake(level) {
    const el = $('fut-play');
    el.classList.remove('shake-s', 'shake-l');
    void el.offsetWidth;
    el.classList.add(level === 'l' ? 'shake-l' : 'shake-s');
  }
  function fxFlash(k) {
    const f = $('fut-flash');
    f.className = 'fut-fx-layer f' + k;
    clearTimeout(fxFlash._t);
    fxFlash._t = setTimeout(() => { f.className = 'fut-fx-layer'; }, 200);
  }
  // 한 줄에 안 들어가는 대사는 가운데 가까운 띄어쓰기에서 두 줄로 접는다
  function fxWrapTwo(e, t, maxW) {
    e.style.whiteSpace = 'nowrap';
    if (!t.includes(' ') || e.scrollWidth <= maxW) return;
    const words = t.split(' ');
    let best = 1, bestDiff = Infinity;
    for (let i = 1; i < words.length; i++) {
      const diff = Math.abs(words.slice(0, i).join(' ').length - words.slice(i).join(' ').length);
      if (diff < bestDiff) { bestDiff = diff; best = i; }
    }
    e.textContent = '';
    e.append(words.slice(0, best).join(' '), document.createElement('br'), words.slice(best).join(' '));
    e.style.whiteSpace = 'normal';
  }
  function fxSay(t, cls = 'Y', big = true) {
    const fc = $('fut-fx');
    const e = $('fut-shout');
    e.textContent = t;
    e.className = 'fut-shout';
    e.style.fontSize = (t.length > 8 ? 26 : t.length > 5 ? 34 : 42) + 'px';
    fxWrapTwo(e, t, e.clientWidth - 16);
    void e.offsetWidth;
    e.className = 'fut-shout go ' + cls;
    if (big) { fxShake('s'); fxBurst(fc.width / 2, fc.height * 0.4, 40, cls === 'S' ? ['B', 'b', 'c', 'w'] : cls === 'L' ? ['r', 'p', 'Y', 'w'] : ['Y', 'w', 'P', 'o'], 4, 35, 0.05, 2); }
  }
  function fxFloat(t, win) {
    const e = document.createElement('div');
    e.className = 'fut-ftxt ' + (win ? 'win' : 'lose');
    e.textContent = t;
    $('fut-play').appendChild(e);
    setTimeout(() => e.remove(), 1200);
  }
  function fxMutter(t, ms = 1800) {
    const e = $('fut-mut');
    if (!e) return;
    e.textContent = t;
    e.classList.remove('hide');
    fxWrapTwo(e, t, 210);
    clearTimeout(fxMutter._t);
    fxMutter._t = setTimeout(() => e.classList.add('hide'), ms);
  }
  function fxDangerOff(force) {
    // 마진콜 직후 바로 청산돼도 '마진콜!!' 글자는 최소 1.1초는 보이게
    if (!force && FX.mcUntil && performance.now() < FX.mcUntil) {
      clearTimeout(fxDangerOff._t);
      fxDangerOff._t = setTimeout(() => fxDangerOff(true), FX.mcUntil - performance.now());
      FX.danger = false;
      $('fut-play').classList.remove('mc');
      return;
    }
    FX.mcUntil = 0;
    FX.danger = false;
    $('fut-danger').className = 'fut-danger';
    $('fut-play').classList.remove('mc');
  }
  function fxReset() {
    FX.parts = []; FX.coins = []; FX.frame = 0; FX.combo = 0; FX.danger = false; FX.prevPrice = 0; FX.mutT = 180; FX.critter = null; FX.stampT = 0; FX.whale = 0; FX.whaleCd = 0; FX.mcUntil = 0;
    $('fut-shout').className = 'fut-shout';
    $('fut-combo').style.display = 'none';
    $('fut-liqstamp').classList.add('hide');
    $('fut-liqline').classList.add('hide');
    fxDangerOff(true);
    document.querySelectorAll('.fut-ftxt').forEach((e) => e.remove());
  }

  // 바나나스닥1 도트 스프라이트 (황소/곰/고래). 외곽선은 검정 대신 같은 색 계열의 어두운 색.
  const FX_SPR_PAL = { k: '#3d250f', w: '#f4f4f4', b: '#3b5dc9', B: '#41a6f6', c: '#73eff7', N: '#8a5a2b', G: '#566c86', P: '#ff9ec4', d: '#333c57' };
  const FX_SPR = {
    bull: [['k.......k...', '.kNNNNNNk...', '.NwNNNNwN...', 'NNNNNNNNNN..', 'NNNNNNNNNNNN', '.NNNNNNNNNNN', '.N.N...N.N..', '.k.k...k.k..'],
           ['k.......k...', '.kNNNNNNk...', '.NwNNNNwN...', 'NNNNNNNNNN..', 'NNNNNNNNNNNN', '.NNNNNNNNNNN', 'N..N...N..N.', 'k..k...k..k.']],
    bear: [['.dd....dd...', '.dGGGGGGd...', 'GGkGGGGkGG..', 'GGGGPPGGGG..', '.GGGGGGGGGGG', '.GGGGGGGGGGG', '.G.G...G.G..', '.d.d...d.d..'],
           ['.dd....dd...', '.dGGGGGGd...', 'GGkGGGGkGG..', 'GGGGPPGGGG..', '.GGGGGGGGGGG', '.GGGGGGGGGGG', 'G..G...G..G.', 'd..d...d..d.']],
    whale: [['.....bbbbbb.......', '...bbbbbbbbbb....b', '..bbbwkbbbbbbb..bb', '.bbbbbbbbbbbbbbbb.', 'bbbbbbbbbbbbbbbbb.', '.cccccccccccbbbbbb', '..cccccccccbb...bb', '....ccccc.........']],
  };
  function fxSprite(ctx, rows, x, y, sc, flip) {
    const w = rows[0].length;
    for (let j = 0; j < rows.length; j++) for (let i = 0; i < w; i++) {
      const k = rows[j][i];
      if (k === '.') continue;
      ctx.fillStyle = FX_SPR_PAL[k] || '#f4f4f4';
      ctx.fillRect(Math.round(x) + (flip ? w - 1 - i : i) * sc, Math.round(y) + j * sc, sc, sc);
    }
  }

  // 차트 크기: 롱/청산/숏 버튼 아래 빈 공간을 채우되 버튼과 아래 탭바는 스크롤 없이 보이게.
  // 캔버스 내부 해상도를 화면 픽셀과 1:1로 맞춰서 도트가 흐려지지 않게 함.
  function fitFuturesChart() {
    const play = $('fut-play');
    if (!play || play.classList.contains('hide')) return;
    const cv = $('fut-chart'), fx = $('fut-fx');
    const wrap = cv.parentElement;
    const actions = document.querySelector('#fut-play .fut-actions');
    const nav = document.querySelector('.bottom-nav');
    cv.style.height = '';
    const baseH = cv.getBoundingClientRect().width * 200 / 350; // 기본 350x200 비율 높이
    const navTop = nav ? nav.getBoundingClientRect().top : 0;
    const limit = navTop > 0 ? Math.min(navTop, window.innerHeight) : window.innerHeight;
    const gap = limit - actions.getBoundingClientRect().bottom - 14;
    let target = Math.round(Math.max(baseH, Math.min(baseH + gap, baseH * 2.4)));
    cv.style.height = target + 'px';
    // 실제로 버튼 아래가 탭바에 닿으면 그만큼 다시 줄임
    const over = actions.getBoundingClientRect().bottom - (limit - 10);
    if (over > 0) target = Math.round(Math.max(baseH, target - over));
    const w = Math.round(cv.getBoundingClientRect().width);
    cv.style.height = target + 'px';
    if (cv.width !== w || cv.height !== target) {
      cv.width = w; cv.height = target;
      fx.width = w; fx.height = target;
      wrap.style.height = '';
    }
  }
  window.addEventListener('resize', () => { if (fut.running) fitFuturesChart(); });

  function drawFuturesFx() {
    const cv = $('fut-fx');
    if (!cv) return;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    FX.frame++;
    // 고래형님: 오른쪽에서 왼쪽으로 헤엄치며 물줄기
    if (FX.whale > 0) {
      const w = FX.whale;
      const wx = cv.width + 10 - w * 1.9, wy = Math.round(cv.height * 0.35) + (Math.sin(w / 8) > 0 ? 0 : 1);
      fxSprite(ctx, FX_SPR.whale[0], wx, wy, 3, false);
      if ((w / 6 | 0) % 3 !== 2) {
        ctx.fillStyle = '#8fd3ff';
        for (let i = 0; i < 4; i++) { const h = 4 + ((w + i * 3) % 8); ctx.fillRect(Math.round(wx) + 12 + i * 4 - 6, Math.round(wy) - h * 2, 2, (h - 1) * 2); }
        ctx.fillRect(Math.round(wx) + 4, Math.round(wy) - 20 - (w % 4) * 2, 4, 2);
        ctx.fillRect(Math.round(wx) + 24, Math.round(wy) - 20 - ((w + 2) % 4) * 2, 4, 2);
      }
      FX.whale++;
      if (wx < -50) FX.whale = 0;
    }
    // 급등/급락 때 지나가는 황소/곰 (다리 두 프레임 + 먼지)
    if (FX.critter) {
      const c = FX.critter;
      const bull = c.t === 'bull';
      c.x += bull ? 2.2 : -2.2;
      c.f++;
      const fr = (c.f / 5 | 0) % 2;
      fxSprite(ctx, FX_SPR[c.t][fr], c.x, cv.height - 44, 3, !bull);
      if (c.f % 4 === 0) FX.parts.push({ x: c.x + (bull ? 0 : 24), y: cv.height - 20, vx: bull ? -0.6 : 0.6, vy: -0.3, l: 15, c: '#7a8aa8', g: 0, s: 1 });
      if (c.x < -40 || c.x > cv.width + 40) FX.critter = null;
    }
    // 3콤보 이상이면 콤보 글자 주변에서 불꽃
    if (FX.combo >= 3 && FX.frame % 3 === 0 && $('fut-combo').style.display === 'block') {
      FX.parts.push({ x: cv.width / 2 + (Math.random() - 0.5) * 90, y: cv.height * 0.75, vx: (Math.random() - 0.5) * 0.6, vy: -0.8 - Math.random(), l: 25, c: ['#ef7d57', '#f7e26b', '#e43b44'][Math.floor(Math.random() * 3)], g: -0.01, s: 1 });
    }
    for (let i = FX.parts.length - 1; i >= 0; i--) {
      const p = FX.parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.l--;
      if (p.l <= 0) { FX.parts.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.l / 14);
      ctx.fillStyle = p.c;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s * 2, p.s * 2);
    }
    ctx.globalAlpha = 1;
    for (let i = FX.coins.length - 1; i >= 0; i--) {
      const c = FX.coins[i];
      c.x += c.vx; c.y += c.vy; c.vy += 0.12; c.l--; c.f += 0.2;
      if (c.l <= 0 || c.y > cv.height + 10) { FX.coins.splice(i, 1); continue; }
      const w = [8, 5, 2, 5][Math.floor(c.f) % 4];
      ctx.fillStyle = '#9e7418';
      ctx.fillRect(Math.round(c.x - w / 2) - 1, Math.round(c.y) - 1, w + 2, 10);
      ctx.fillStyle = '#f7e26b';
      ctx.fillRect(Math.round(c.x - w / 2), Math.round(c.y), w, 8);
    }
  }


  function stopFuturesLoop() {
    fut.running = false;
    if (fut.rafId) { cancelAnimationFrame(fut.rafId); fut.rafId = null; }
  }

  function settleFuturesOnExit(opts = {}) {
    if (!fut.running || !fut.token) return false;
    const token = fut.token;
    fut.token = null;
    if (fut.pos) futClose('exit');
    stopFuturesLoop();
    fxDangerOff(true);
    const cashPnl = Math.round((fut.bal - fut.startCash) * 100) / 100;
    const keepalive = !!(opts && opts.keepalive);
    const showNotice = opts.toast !== false;
    GameAPI.submitFutures(token, cashPnl, { keepalive }).then((res) => {
      if (res && res.player) {
        if (me && me.id === res.player.id) {
          me = res.player;
          updateHud();
        }
        if (currentTab === 'games' && !$('game-futures').classList.contains('hide') && !fut.running && $('fut-result').classList.contains('hide')) {
          initFuturesScreen();
        }
        if (showNotice) {
          const d = res.actualDelta;
          if (d > 0) showToast('선물 중도 정산: +₩' + d.toLocaleString());
          else if (d < 0) showToast('선물 중도 정산: -₩' + Math.abs(d).toLocaleString());
          else showToast('선물 중도 정산: ₩0');
        }
      }
    }).catch(() => {});
    return true;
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
    openSubGame('jump');
  });

  $('btn-fut-back').addEventListener('click', () => {
    SFX.click();
    settleFuturesOnExit();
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
    if (fut.pos) return; // 포지션 중엔 롱/숏 못 누름 (익절/손절로만 정리)
    if (fut.pos) {
      if (fut.pos.dir === dir) return;
      futClose('flip');
    }
    let bet = fut.pct >= 100
      ? Math.floor(((fut.bal - 4) / 1.001) * 100) / 100
      : Math.floor((fut.bal * fut.pct) / 100);
    // 비율로 계산한 베팅이 최소 베팅보다 작으면 최소 베팅(10 C, 잔고가 그보다 적으면 잔고 전부)으로 올림
    const minBet = futMinBet();
    if (bet < minBet) bet = Math.min(minBet, Math.floor(((fut.bal - 4) / 1.001) * 100) / 100);
    if (bet < 1 || bet <= 0) {
      showToast('캐쉬가 부족해서 진입할 수 없어!');
      return;
    }
    const f = futFee(bet);
    fut.bal = Math.max(0, fut.bal - f);
    fut.feesPaid += f;
    fut.pos = { dir, px: fut.price, bet, pv: bet * FUT_PV_RATE * (fut.lev ? 10 : 1) };
    fut.arrows.push({ i: fut.i, p: fut.price, d: dir });
    SFX.trade();
    const fw = $('fut-fx').width;
    const bx = dir > 0 ? fw * 0.23 : fw * 0.77;
    fxBurst(bx, $('fut-fx').height - 30, 14, dir > 0 ? ['r', 'p', 'Y', 'w'] : ['B', 'b', 'c', 'w'], 1.8, 25);
    if (dir > 0) fxSay(fxPick(LONG_SAY), 'L'); else fxSay(fxPick(SHORT_SAY), 'S');
  }

  function futClose(why) {
    if (!fut.pos) return;
    const raw = futUpnl();
    const p = why === 'liq' ? Math.max(raw, -fut.pos.bet) : raw;
    const cf = futFee(fut.pos.bet);
    fut.feesPaid += cf;
    fut.bal = Math.max(0, Math.round((fut.bal + p - cf) * 100) / 100);
    fut.trades++;
    const betWas = fut.pos.bet;
    fut.pos = null;
    fut.mood = p >= 0 ? 'up' : 'dn';
    fxDangerOff();
    $('fut-liqline').classList.add('hide');
    if (why === 'exit') return;
    if (why === 'liq') {
      FX.mcUntil = 0;
      fxDangerOff(true); // 강제청산 도장이 '마진콜!!' 글자에 가려지지 않게
      FX.combo = 0;
      fxShake('l');
      fxFlash('liq');
      fxBurst($('fut-fx').width / 2, $('fut-fx').height * 0.5, 80, ['r', 'G', 'd', 'p', 'o'], 3.5, 60, 0.12, 2);
      if (SFX.futLiq) SFX.futLiq();
      $('fut-liqstamp').classList.remove('hide');
      setTimeout(() => $('fut-liqstamp').classList.add('hide'), 1800);
      setTimeout(() => fxMutter(fxPick(LIQ_SAY), 2200), 600);
    } else if (p > 0) {
      FX.combo++;
      const big = p > betWas * 0.3;
      fxFlash('pos');
      fxBurst($('fut-fx').width / 2, $('fut-fx').height * 0.5, Math.min(110, 20 + p / 5 | 0), ['Y', 'g', 'B', 'P', 'w', 'p'], 2.5 + Math.min(3, p / 200), 50);
      if (big) { if (SFX.coin) SFX.coin(); fxCoinRain(Math.min(25, 5 + p / 40 | 0)); } else if (SFX.futWin) SFX.futWin();
      if (FX.combo >= 2) {
        const cb = $('fut-combo');
        cb.textContent = FX.combo + ' COMBO 🔥';
        cb.style.display = 'block';
        clearTimeout(futClose._ct);
        futClose._ct = setTimeout(() => { cb.style.display = 'none'; }, 1500);
      }
    } else {
      FX.combo = 0;
      fxShake('s');
      fxFlash('neg');
      fxBurst($('fut-fx').width / 2, $('fut-fx').height * 0.5, 10, ['G', 'd'], 1, 30);
      if (SFX.futLose) SFX.futLose();
    }
    fxFloat(fmtCash(p), p >= 0);
    if (why === 'manual' || why === 'flip') {
      if (p > 0) fxSay(fxPick(WIN_SAY), 'Y'); else fxSay(fxPick(LOSE_SAY), 'S', false);
    }
    if (why !== 'eod' && !futCanTrade()) {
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
      if (currentTab !== 'games' || $('game-futures').classList.contains('hide') || document.visibilityState === 'hidden') {
        GameAPI.submitFutures(startRes.token, 0, { keepalive: true }).catch(() => {});
        return;
      }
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
        bal: Math.max(0, Number(startRes && startRes.cash != null ? startRes.cash : me.cash) || 0),
        startCash: Math.max(0, Number(startRes && startRes.cash != null ? startRes.cash : me.cash) || 0),
        feesPaid: 0,
        pct: 50,
        lev: false,
        pos: null,
        arrows: [],
        trades: 0,
        mood: 'idle',
      };

      document.querySelectorAll('.fut-pct').forEach((b) => b.classList.toggle('sel', Number(b.dataset.pct) === 50));
      $('btn-fut-lev').textContent = 'x10 OFF';
      $('btn-fut-lev').className = 'px-btn btn-sm btn-sub';
      $('fut-news').textContent = '📰 ' + (day.tag ? day.tag + ' 발표일! 변동성 주의' : FUT_NEWS_LIST[Math.floor(Math.random() * FUT_NEWS_LIST.length)]);

      $('fut-ready').classList.add('hide');
      $('fut-result').classList.add('hide');
      $('fut-zero-block').classList.add('hide');
      $('fut-play').classList.remove('hide');
      fitFuturesChart();
      fxReset();
      if (SFX.bell) SFX.bell();

      const loop = (ts) => {
        if (!fut.running) return;
        const dt = Math.min(80, ts - (fut.lastTs || ts));
        fut.lastTs = ts;
        stepFutures(dt);
        drawFuturesChart();
        drawFuturesFx();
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
    if (FX.prevPrice && p !== FX.prevPrice) {
      const pe = $('fut-price');
      pe.classList.remove('tick-up', 'tick-dn');
      void pe.offsetWidth;
      pe.classList.add(p > FX.prevPrice ? 'tick-up' : 'tick-dn');
    }
    FX.prevPrice = p;
    fut.price = p;
    if (--FX.mutT <= 0) { fxMutter(fxPick(MUTTER)); FX.mutT = 260 + Math.random() * 160 | 0; }
    fut.cur[3] = p;
    if (p > fut.cur[1]) fut.cur[1] = p;
    if (p < fut.cur[2]) fut.cur[2] = p;

    if (fut.pos) {
      const up = futUpnl();
      const r = -up / fut.pos.bet;
      $('fut-play').classList.toggle('mc', r >= 0.75);
      if (r >= 0.75 && !FX.danger) {
        FX.danger = true;
        fxMutter(fxPick(MC_SAY), 2000);
        $('fut-shout').className = 'fut-shout';
        const m = $('fut-danger');
        m.className = 'fut-danger';
        void m.offsetWidth;
        m.className = 'fut-danger slam';
        FX.mcUntil = performance.now() + 1100;
        fxShake('l');
        if (SFX.futMc) SFX.futMc();
        clearTimeout(stepFutures._mt);
        stepFutures._mt = setTimeout(() => { if (FX.danger) m.className = 'fut-danger ling'; }, 1400);
      } else if (r < 0.6 && FX.danger) {
        fxDangerOff();
      }
      if (futUpnl() <= -fut.pos.bet * FUT_LIQ_FRAC) futClose('liq');
    } else if (FX.danger) {
      fxDangerOff();
    }

    if (fut.t >= FUT_CANDLE_MS) {
      fut.t -= FUT_CANDLE_MS;
      fut.i++;
      if (fut.i >= fut.candles.length) {
        endFuturesRound();
        return;
      }
      const prevC = fut.candles[fut.i - 1];
      // 거래량 폭발 = 고래
      {
        const v = prevC[4] || 0;
        const pr = fut.candles.slice(Math.max(0, fut.i - 11), fut.i - 1);
        const av = pr.reduce((a, x) => a + (x[4] || 0), 0) / (pr.length || 1);
        FX.whaleCd = (FX.whaleCd || 0) - 1;
        if (pr.length >= 5 && v > av * 2.2) {
          fxMutter('🐋 고래형님 떴다 ㅋㅋㅋ', 1800);
          $('fut-news').textContent = '🚨 🐋 고래형님 떴다 ㅋㅋㅋ 거래량 폭발';
          $('fut-news').classList.add('hot');
          setTimeout(() => $('fut-news').classList.remove('hot'), 2500);
          if (SFX.futWhale) SFX.futWhale();
          if (!(FX.whaleCd > 0)) { FX.whale = 1; FX.whaleCd = 12; }
        }
      }
      // 큰 움직임이면 황소/곰이 차트를 지나감
      {
        const mv = fut.candles[fut.i] ? fut.candles[fut.i][3] - prevC[3] : 0; // 원작처럼 다음 봉 방향
        const avg = Math.abs(prevC[1] - prevC[2]);
        if (!FX.critter && Math.abs(mv) > Math.max(12, avg * 1.2)) {
          FX.critter = { t: mv > 0 ? 'bull' : 'bear', x: mv > 0 ? -30 : 380, f: 0 };
        }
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

    const bw = Math.max(6, Math.floor((W - 26) / FUT_CANDLES));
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
      const vh = Math.round(((c[4] || 0) / vm) * Math.round(H * 0.09));
      ctx.globalAlpha = 0.45;
      ctx.fillRect(x + 1, H - vh, 6, vh);
      ctx.globalAlpha = 1;
    });

    // 진입 화살표
    fut.arrows.forEach((a) => {
      const j = a.i;
      const X = startX + j * bw;
      ctx.fillStyle = a.d > 0 ? '#ff6b6b' : '#6bb0ff';
      const Y = mapY(a.p);
      if (a.d > 0) { ctx.fillRect(X + 3, Y + 4, 2, 2); ctx.fillRect(X + 1, Y + 6, 6, 2); ctx.fillRect(X - 1, Y + 8, 10, 2); }
      else { ctx.fillRect(X - 1, Y - 10, 10, 2); ctx.fillRect(X + 1, Y - 8, 6, 2); ctx.fillRect(X + 3, Y - 6, 2, 2); }
    });

    // 진입가 점선
    if (fut.pos) {
      const py = mapY(fut.pos.px);
      ctx.fillStyle = '#f7d560';
      for (let x = 0; x < W; x += 8) ctx.fillRect(x, py, 4, 2);
    }

    // 현재가 마커 (오른쪽 끝)
    {
      const Y = mapY(fut.price);
      const up = fut.cur && fut.cur[3] >= fut.cur[0];
      ctx.fillStyle = up ? '#e43b44' : '#3b7dd8';
      ctx.fillRect(W - 14, Y - 4, 14, 8);
      ctx.fillStyle = '#fff8e6';
      ctx.fillRect(W - 12, Y - 1, 10, 2);
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = up ? '#e43b44' : '#3b7dd8';
      for (let x = 0; x < W - 14; x += 6) ctx.fillRect(x, Y, 3, 1);
      ctx.globalAlpha = 1;
    }

    // 강제청산 가격선 (깜빡임)
    const LL = $('fut-liqline');
    if (fut.pos) {
      const lp = fut.pos.px - fut.pos.dir * fut.pos.bet * FUT_LIQ_FRAC / fut.pos.pv;
      let Y = mapY(lp);
      let ar = '';
      if (Y < 2) { Y = 2; ar = '▲ '; }
      if (Y > H - 4) { Y = H - 4; ar = '▼ '; }
      const dist = Math.abs(fut.price - lp) / (fut.pos.bet * FUT_LIQ_FRAC / fut.pos.pv);
      const per = Math.max(4, Math.round(dist * 40));
      LL.classList.remove('hide');
      LL.style.top = (Y / H * 100) + '%';
      LL.style.opacity = (FX.frame % per) < per * 0.6 ? 1 : 0.5;
      $('fut-liqlbl').textContent = ar + '강제청산가격 ' + Math.round(lp).toLocaleString();
    } else {
      LL.classList.add('hide');
    }
  }

  function updateFuturesHud() {
    const leftSec = Math.max(0, FUT_CANDLES - fut.i - (fut.t / FUT_CANDLE_MS));
    $('fut-timer').textContent = Math.ceil(leftSec) + '초';
    const eq = fut.bal + (fut.pos ? Math.max(futUpnl(), -fut.pos.bet) : 0);
    const cashPnl = Math.round(eq - fut.startCash);

    $('fut-bal').textContent = fmtC(eq);
    const pnlEl = $('fut-pnl');
    pnlEl.textContent = fmtCash(cashPnl);
    pnlEl.className = 'fut-pnl ' + (cashPnl > 0 ? 'up-txt' : cashPnl < 0 ? 'dn-txt' : '');

    const prEl = $('fut-price');
    prEl.textContent = fut.price.toFixed(1);
    const up = fut.cur && fut.cur[3] >= fut.cur[0];
    const tick = prEl.classList.contains('tick-up') ? ' tick-up' : prEl.classList.contains('tick-dn') ? ' tick-dn' : '';
    prEl.className = 'fut-price ' + (up ? 'up-txt' : 'dn-txt') + tick;

    const badge = $('fut-pos-badge');
    if (fut.pos) {
      badge.classList.remove('hide');
      badge.textContent = (fut.pos.dir > 0 ? '롱 ' : '숏 ') + (fut.lev ? 'x10 ' : '') + '₩' + Math.round(fut.pos.bet);
    } else {
      badge.classList.add('hide');
    }

    // 바나나스닥처럼: 포지션 없을 땐 익절/손절 버튼 못 누름, 포지션 있으면 롱/숏 못 누름
    const acts = document.querySelector('.fut-actions');
    const cl = $('btn-fut-close');
    const hp = !!fut.pos;
    acts.classList.toggle('haspos', hp);
    cl.disabled = !hp;
    const lb = hp && futUpnl() < 0 ? '손절' : '익절';
    if (cl.textContent !== lb) { cl.textContent = lb; cl.classList.toggle('loss', lb === '손절'); }
    $('btn-fut-long').disabled = hp;
    $('btn-fut-short').disabled = hp;

    const mood = cashPnl > fut.startCash * 0.1 ? 'up' : cashPnl < -fut.startCash * 0.1 ? 'dn' : fut.mood;
    PixelArt.drawFuturesMascot($('fut-mascot'), mood);
  }

  async function endFuturesRound() {
    if (!fut.running || !fut.token) return;
    const token = fut.token;
    fut.token = null;
    if (fut.pos) futClose('eod');
    stopFuturesLoop();
    fxDangerOff(true);
    if (SFX.bell) SFX.bell();
    const cashPnl = Math.round((fut.bal - fut.startCash) * 100) / 100;
    $('fut-play').classList.add('hide');
    $('fut-result').classList.remove('hide');
    $('fut-timer').textContent = '종료';

    const dEl = $('fut-res-dollar');
    dEl.textContent = fmtCash(cashPnl);
    dEl.className = 'res-big ' + (cashPnl >= 0 ? 'up-txt' : 'dn-txt');

    try {
      const res = await GameAPI.submitFutures(token, cashPnl);
      me = res.player;
      updateHud();
      const cEl = $('fut-res-cash');
      cEl.textContent = (res.actualDelta >= 0 ? '+' : '-') + '₩' + Math.abs(res.actualDelta);
      cEl.className = 'res-cash ' + (res.actualDelta < 0 ? 'neg' : '');
      $('fut-res-note').textContent = '시작 ' + fmtC(fut.startCash) + ' → 종료 ' + fmtC(fut.bal) +
        ' · 거래 ' + fut.trades + '회 · 수수료 합계 ' + fmtFee(fut.feesPaid) +
        ' · 현재 보유 캐쉬: ' + '₩' + me.cash.toLocaleString() +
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

  window.addEventListener('pagehide', () => {
    settleFuturesOnExit({ keepalive: true, toast: false });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (settleFuturesOnExit({ keepalive: true, toast: true })) {
        initFuturesScreen();
      }
    }
  });


  // =====================================================================
  // MINI-GAME 4 & 5: 끝없이 쌓기 / 신입 빠따 — 점수 게임
  // 캐쉬 보상·랭킹 규칙은 아직 정하지 않아서 캐쉬를 주지 않고, 최고 기록은 이 브라우저에만 저장
  // =====================================================================
  let scoreGamesReady = false;

  let turfReady = false;
  function openTurfScreen() {
    if (!window.TurfGame) return;
    if (!turfReady) {
      turfReady = true;
      TurfGame.init({
        getMe: () => me,
        onPlayerUpdate: (p) => { if (p) { me = p; updateHud(); } },
        showToast,
        openGamesHub,
        sendWs: (obj) => GameAPI.sendWs(obj),
        submitTurf: (rank, percent) => GameAPI.submitTurf(rank, percent),
      });
    }
    TurfGame.open();
  }

  function stopScoreGames() {
    if (window.StackGame && StackGame.stop) StackGame.stop();
    if (window.NewStaffGame && NewStaffGame.stop) NewStaffGame.stop();
    if (window.JumpGame && JumpGame.stop) JumpGame.stop();
    if (window.TurfGame && TurfGame.stop) TurfGame.stop();
  }
  function nickOrGuest() { return me && me.nickname ? me.nickname : 'guest'; }

  function setupScoreGames() {
    if (scoreGamesReady) return;
    scoreGamesReady = true;
    StackGame.init($('stack-canvas'), {
      nick: nickOrGuest,
      onScore: (sc) => { $('stack-best-badge').textContent = '최고 ' + Math.max(StackGame.getBest(), sc) + '층'; },
      onOver: async (score, best, isNew) => {
        const expectedReward = StackGame.calcReward ? StackGame.calcReward(score) : score * 3;
        const flavor = score >= 20 ? '와, 서류 탑이 하늘까지!' : score >= 10 ? '꽤 높이 쌓았다!' : '다음엔 더 높이!';
        $('stack-res-score').textContent = score + '층';
        $('stack-res-best').textContent = isNew ? '🎉 새 최고 기록!' : '내 최고 기록: ' + best + '층';
        $('stack-res-detail').textContent = flavor + ' (예상 보상 ₩' + expectedReward.toLocaleString() + ')';
        $('stack-best-badge').textContent = '최고 ' + best + '층';
        $('stack-result').classList.remove('hide');
        if (isNew) SFX.ok();
        // 캐쉬: 1~9층 층당 ₩3, 10층마다 2배
        const cashEl = $('stack-res-cash');
        cashEl.textContent = '';
        cashEl.classList.add('hide');
        try {
          const res = await GameAPI.submitStack(score);
          if (res && res.player && typeof res.cashDelta === 'number') {
            me = res.player;
            updateHud();
            cashEl.textContent = '+₩' + res.cashDelta.toLocaleString();
            cashEl.classList.remove('hide');
          }
        } catch (err) {
          // 보상 저장 실패해도 결과 화면은 그대로
        }
      },
    });
    NewStaffGame.init($('newstaff-canvas'), {
      nick: nickOrGuest,
      onScore: (sc) => { $('newstaff-best-badge').textContent = '최고 ' + Math.max(NewStaffGame.getBest(), sc) + '점'; },
      onOver: async (r) => {
        $('newstaff-res-score').textContent = r.score + '점';
        $('newstaff-res-best').textContent = r.isNew ? '🎉 새 최고 기록!' : '내 최고 기록: ' + r.best + '점';
        $('newstaff-res-detail').textContent = '맞힌 신입 ' + r.hits + '명 · 퍼펙트 ' + r.perfects + '번 · 최대 콤보 ' + r.maxCombo;
        $('newstaff-best-badge').textContent = '최고 ' + r.best + '점';
        $('newstaff-result').classList.remove('hide');
        if (r.isNew) SFX.ok();
        const cashEl = $('newstaff-res-cash');
        cashEl.textContent = '';
        cashEl.classList.add('hide');
        try {
          const res = await GameAPI.submitNewstaff(r.score, r.perfects, r.hits);
          if (res && res.player && typeof res.cashDelta === 'number') {
            me = res.player;
            updateHud();
            cashEl.textContent = '+₩' + res.cashDelta;
            cashEl.classList.remove('hide');
          }
        } catch (err) {}
      },
    });
    $('btn-stack-back').addEventListener('click', () => { SFX.click(); openGamesHub(); });
    $('btn-newstaff-back').addEventListener('click', () => { SFX.click(); openGamesHub(); });
    $('btn-stack-retry').addEventListener('click', () => { SFX.click(); openStackScreen(); });
    $('btn-newstaff-retry').addEventListener('click', () => { SFX.click(); openNewstaffScreen(); });
  }

  function openStackScreen() {
    setupScoreGames();
    $('stack-result').classList.add('hide');
    $('stack-best-badge').textContent = '최고 ' + StackGame.getBest() + '층';
    StackGame.start();
  }

  function openNewstaffScreen() {
    setupScoreGames();
    $('newstaff-result').classList.add('hide');
    $('newstaff-best-badge').textContent = '최고 ' + NewStaffGame.getBest() + '점';
    NewStaffGame.start();
  }

  // =====================================================================
  // RANKING
  // =====================================================================
  async function loadRankings() {
    try {
      const data = await GameAPI.getRankings();
      const box = $('ranking-list');
      box.innerHTML = '';
      const lists = {
        cash: data.cashRanking,
        quiz: data.quizRanking,
        newstaff: data.newstaffRanking,
        futures: data.futuresRanking,
        stack: data.stackRanking,
        vb: data.vbRanking,
        jump: data.jumpRanking,
      };
      const list = lists[currentRankTab] || [];
      if (!list.length) {
        box.innerHTML = '<p class="small-muted center">아직 기록이 없어.</p>';
        return;
      }
      list.forEach((p, idx) => {
        const row = document.createElement('div');
        row.className = 'rank-row' + (me && p.id === me.id ? ' me' : '');
        let val = '';
        if (currentRankTab === 'cash') val = '₩' + Number(p.cash).toLocaleString();
        else if (currentRankTab === 'quiz') val = p.bestQuizScore + ' / 10';
        else if (currentRankTab === 'newstaff') val = Number(p.bestNewstaff || 0).toLocaleString() + '점';
        else if (currentRankTab === 'futures') {
          const n = Number(p.bestFuturesPnl || 0);
          val = (n > 0 ? '+' : n < 0 ? '-' : '') + '₩' + Math.abs(n).toLocaleString();
        } else if (currentRankTab === 'stack') val = Number(p.bestStack || 0).toLocaleString() + '층';
        else if (currentRankTab === 'vb') val = Number(p.vbWins || 0).toLocaleString() + '승';
        else if (currentRankTab === 'jump') val = Number(p.bestJump || 0).toLocaleString() + ' M';
        row.innerHTML = '<span class="rank-num">' + (idx + 1) + '위</span>' +
          '<span class="rank-name">' + escapeHtml(p.nickname) + '</span>' +
          '<span class="rank-val">' + val + '</span>';
        box.appendChild(row);
      });
    } catch (err) {
      showToast(err.message);
    }
  }

  document.querySelectorAll('[data-rank]').forEach((btn) => {
    btn.addEventListener('click', () => {
      SFX.click();
      currentRankTab = btn.getAttribute('data-rank');
      document.querySelectorAll('[data-rank]').forEach((b) => b.classList.toggle('active', b === btn));
      loadRankings();
    });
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
        const res = await GameAPI.createPost(title, body);
        if (res && res.player) { me = res.player; updateHud(); }
        showToast('글을 등록했어. -₩10');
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
  // REAL-TIME CHAT (Shared Room, Persistent History) + 카톡 스타일 & 엑셀 모드
  // =====================================================================
  const renderedChatIds = new Set();
  let lastChatAuthorId = null;
  let excelRowCount = 0;

  // 어두운 배경(#262e49) 위 고대비 닉네임 색 (시각 가독성 우선)
  const CHAT_SENDER_COLORS = [
    '#ffd95a', '#7cf2d4', '#ff9ec4', '#8fd3ff',
    '#c9a6ff', '#ffb36b', '#a8f078', '#ff8f8f',
  ];

  function hashAuthorId(id) {
    if (window.MonkeyAvatar && window.MonkeyAvatar.hashString) {
      return window.MonkeyAvatar.hashString(String(id || ''));
    }
    let h = 0;
    const s = String(id || '');
    for (let i = 0; i < s.length; i++) h = ((h * 31) + s.charCodeAt(i)) >>> 0;
    return h;
  }

  function senderColorFor(id) {
    return CHAT_SENDER_COLORS[hashAuthorId(id) % CHAT_SENDER_COLORS.length];
  }

  // 엑셀 모드 조건부 서식(담당자별 파스텔 셀 채우기, 토글 ON 시에만 적용)
  const EXCEL_COLOR_STORAGE_KEY = 'np_excel_color_on';
  const EXCEL_AUTHOR_COLORS = [
    '#eef6ff', // 연한 파랑
    '#fef9e7', // 연한 노랑
    '#ecfdf5', // 연한 민트
    '#fdf2f8', // 연한 분홍
    '#f5f3ff', // 연한 보라
    '#fff7ed', // 연한 주황
    '#f0fdfa', // 연한 청록
    '#fef2f2', // 연한 살구
  ];
  let excelColorOn = false;
  try {
    excelColorOn = localStorage.getItem(EXCEL_COLOR_STORAGE_KEY) === '1';
  } catch (_) {}

  const excelAuthorColorMap = new Map();
  const excelUsedColorIdx = new Set();

  function hashExcelAuthorKey(key) {
    let h = hashAuthorId(key);
    h ^= h >>> 16;
    h = Math.imul(h, 0x85ebca6b) >>> 0;
    h ^= h >>> 13;
    h = Math.imul(h, 0xc2b2ae35) >>> 0;
    h ^= h >>> 16;
    return h >>> 0;
  }

  function excelAuthorColorFor(msg) {
    const key = String((msg && (msg.authorName || msg.authorId)) || '');
    if (excelAuthorColorMap.has(key)) return excelAuthorColorMap.get(key);
    const n = EXCEL_AUTHOR_COLORS.length;
    let idx = hashExcelAuthorKey(key) % n;
    if (excelUsedColorIdx.size < n) {
      let tries = 0;
      while (excelUsedColorIdx.has(idx) && tries < n) {
        idx = (idx + 1) % n;
        tries += 1;
      }
      excelUsedColorIdx.add(idx);
    }
    const color = EXCEL_AUTHOR_COLORS[idx];
    excelAuthorColorMap.set(key, color);
    return color;
  }

  function applyExcelColorMode(on) {
    excelColorOn = !!on;
    document.body.classList.toggle('excel-color-on', excelColorOn);
    const shell = $('excel-shell');
    if (shell) shell.classList.toggle('color-on', excelColorOn);
    const btn = $('btn-excel-color-toggle');
    if (btn) {
      btn.classList.toggle('active', excelColorOn);
      btn.setAttribute('aria-pressed', excelColorOn ? 'true' : 'false');
      btn.textContent = excelColorOn ? '조건부 서식: ON' : '조건부 서식: OFF';
    }
    try {
      localStorage.setItem(EXCEL_COLOR_STORAGE_KEY, excelColorOn ? '1' : '0');
    } catch (_) {}
  }


  function resolveChatAuthor(id) {
    if (me && id === me.id) return me;
    const on = onlinePlayers.find((p) => p.id === id);
    if (on) return on;
    return { id };
  }

  function drawChatRowAvatar(row) {
    const cv = row.querySelector('.chat-avatar');
    if (!cv || !window.PixelArt || !PixelArt.drawMiniSlime) return;
    PixelArt.drawMiniSlime(cv, resolveChatAuthor(row.dataset.author));
  }

  function updateExcelFillerRows() {
    const filler = $('excel-filler-body');
    if (!filler) return;
    const wrap = $('excel-grid-wrap');
    const wrapH = wrap ? wrap.clientHeight : 640;
    const minTotalRows = Math.max(26, Math.ceil(wrapH / 26) + 2);
    const need = Math.max(4, minTotalRows - excelRowCount);
    let html = '';
    for (let i = 1; i <= need; i++) {
      const rn = excelRowCount + i;
      html += '<tr>' +
        '<td class="xl-rn">' + rn + '</td>' +
        '<td class="xl-time"></td>' +
        '<td class="xl-author"></td>' +
        '<td class="xl-body"></td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '</tr>';
    }
    filler.innerHTML = html;
  }

  function updateExcelCellRef() {
    const ref = $('excel-cell-ref');
    if (ref) ref.textContent = 'C' + (excelRowCount + 1);
    const cnt = $('excel-status-count');
    if (cnt) cnt.textContent = '개수: ' + excelRowCount;
    updateExcelFillerRows();
  }

  function scrollChatToBottom() {
    const box = $('chat-messages');
    if (box) box.scrollTop = box.scrollHeight;
    const xlWrap = $('excel-grid-wrap');
    const xlBody = $('excel-chat-body');
    if (xlWrap && xlBody && xlBody.lastElementChild) {
      const lastRow = xlBody.lastElementChild;
      const targetBottom = lastRow.offsetTop + lastRow.offsetHeight;
      if (targetBottom > xlWrap.clientHeight) {
        xlWrap.scrollTop = Math.max(0, targetBottom - xlWrap.clientHeight + 28);
      } else {
        xlWrap.scrollTop = 0;
      }
    }
  }

  function clearChatUi() {
    const box = $('chat-messages');
    if (box) box.innerHTML = '';
    const xlBody = $('excel-chat-body');
    if (xlBody) xlBody.innerHTML = '';
    renderedChatIds.clear();
    excelAuthorColorMap.clear();
    excelUsedColorIdx.clear();
    lastChatAuthorId = null;
    excelRowCount = 0;
    latestChatByAuthor = {};
    updateExcelCellRef();
    scrollChatToBottom();
  }

  async function loadChatHistory() {
    try {
      const data = await GameAPI.getChat();
      clearChatUi();
      (data.messages || []).forEach(appendChatMessage);
      updateExcelCellRef();
      scrollChatToBottom();
    } catch (_) {}
  }

  function appendChatMessage(msg) {
    if (!msg || renderedChatIds.has(msg.id)) return;
    renderedChatIds.add(msg.id);
    latestChatByAuthor[msg.authorId] = msg.body;

    const isMine = !!(me && msg.authorId === me.id);
    const senderChanged = lastChatAuthorId !== null && lastChatAuthorId !== msg.authorId;
    lastChatAuthorId = msg.authorId;
    const timeStr = fmtKstTime(msg.createdAt);

    // 1) 기본 카톡 스타일 채팅 행
    const box = $('chat-messages');
    const row = document.createElement('div');
    row.className = 'chat-row' + (isMine ? ' mine' : '') + (senderChanged ? ' new-sender' : '');
    row.dataset.author = msg.authorId;
    chatBubbleStyleByAuthor[msg.authorId] = { bubbleColor: msg.bubbleColor || null, bubbleShape: msg.bubbleShape || null };

    const senderLabel = isMine ? (msg.authorName + ' (나)') : msg.authorName;
    const senderStyle = isMine ? '' : (' style="--sender-color:' + senderColorFor(msg.authorId) + '"');
    row.innerHTML =
      (isMine ? '' : '<canvas class="chat-avatar" width="34" height="34" aria-hidden="true"></canvas>') +
      '<div class="chat-content">' +
        '<div class="chat-sender"' + senderStyle + '>' + escapeHtml(senderLabel) + '</div>' +
        '<div class="chat-bubble-line">' +
          '<div class="chat-bubble">' + escapeHtml(msg.body) + '</div>' +
          '<span class="chat-time">' + escapeHtml(timeStr) + '</span>' +
        '</div>' +
      '</div>';
    box.appendChild(row);
    if (!isMine) drawChatRowAvatar(row);
    styleChatBubble(row);

    // 2) 상사 위장 엑셀 모드 행 (A: 시각, B: 담당자, C: 검토의견)
    const xlBody = $('excel-chat-body');
    if (xlBody) {
      excelRowCount += 1;
      const tr = document.createElement('tr');
      tr.dataset.author = msg.authorId;
      tr.style.setProperty('--xl-row-bg', excelAuthorColorFor(msg));
      tr.innerHTML =
        '<td class="xl-rn">' + excelRowCount + '</td>' +
        '<td class="xl-time">' + escapeHtml(timeStr) + '</td>' +
        '<td class="xl-author">' + escapeHtml(msg.authorName) + '</td>' +
        '<td class="xl-body">' + escapeHtml(msg.body) + '</td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '<td class="xl-pc-col xl-extra"></td>' +
        '<td class="xl-pc-col xl-extra"></td>';
      xlBody.appendChild(tr);
      updateExcelCellRef();
    }

    scrollChatToBottom();
  }

  // 채팅 탭 말풍선 & 아바타: 쓴 사람의 최신 말풍선 색·모양 및 모자·장식 반영
  const chatBubbleStyleByAuthor = {};
  function styleChatBubble(row) {
    if (!window.SlimeBubble) return;
    const id = row.dataset.author;
    const el = row.querySelector('.chat-bubble');
    if (!el) return;
    let src = null;
    if (me && id === me.id) src = me;
    else src = onlinePlayers.find((p) => p.id === id) || null;
    if (!src || (src.bubbleColor === undefined && src.bubbleShape === undefined)) src = Object.assign({ id }, chatBubbleStyleByAuthor[id] || {});
    SlimeBubble.applyDom(el, SlimeBubble.resolve(src), !!(me && id === me.id));
  }
  function restyleChatBubbles() {
    document.querySelectorAll('#chat-messages .chat-row').forEach((row) => {
      styleChatBubble(row);
      if (!row.classList.contains('mine')) drawChatRowAvatar(row);
    });
  }

  // 원클릭 상사 위장 엑셀 모드 (보스키) — 직전 탭/미니게임/모달 상태를 유지한 채 최상단 오버레이로 표시
  function enterExcelMode() {
    if (excelMode) return;
    excelMode = true;
    document.body.classList.add('excel-mode');
    updateExcelFillerRows();
    loadChatHistory().then(() => {
      requestAnimationFrame(() => {
        updateExcelFillerRows();
        scrollChatToBottom();
      });
    });
    requestAnimationFrame(() => {
      updateExcelFillerRows();
      scrollChatToBottom();
    });
  }
  window.addEventListener('resize', () => {
    if (excelMode) updateExcelFillerRows();
  });

  function exitExcelMode() {
    if (!excelMode) return;
    excelMode = false;
    document.body.classList.remove('excel-mode');
  }

  if ($('btn-excel-mode')) {
    $('btn-excel-mode').addEventListener('click', () => {
      if (excelMode) exitExcelMode();
      else enterExcelMode();
    });
  }
  if ($('btn-excel-exit')) {
    $('btn-excel-exit').addEventListener('click', () => {
      SFX.click();
      exitExcelMode();
    });
  }
  if ($('btn-excel-color-toggle')) {
    applyExcelColorMode(excelColorOn);
    $('btn-excel-color-toggle').addEventListener('click', () => {
      applyExcelColorMode(!excelColorOn);
    });
  }

  let clearingChat = false;
  async function handleClearChat() {
    if (clearingChat) return;
    if (!me) {
      showToast('로그인이 필요해.');
      return;
    }
    if (me.cash < 500) {
      showToast('캐쉬가 부족해! (₩500 필요)');
      return;
    }
    if (!window.confirm('₩500을 내고 모두의 채팅 기록을 싹 지울까?')) return;
    clearingChat = true;
    try {
      const res = await GameAPI.clearChat();
      if (res && res.player) {
        me = res.player;
        updateHud();
      }
      clearChatUi();
      showToast('₩500으로 채팅 기록을 싹 비웠어!');
    } catch (err) {
      showToast((err && err.message) || '채팅 비우기에 실패했어.');
    } finally {
      clearingChat = false;
    }
  }
  if ($('btn-chat-clear')) {
    $('btn-chat-clear').addEventListener('click', () => {
      SFX.click();
      handleClearChat();
    });
  }
  if ($('btn-excel-clear')) {
    $('btn-excel-clear').addEventListener('click', () => {
      handleClearChat();
    });
  }

  // 채팅 탭, 엑셀 수식줄, 사무소 메인 입력칸이 같은 전송 경로를 씀 (한 번에 ₩1)
  function sendChatFrom(input) {
    const body = input.value.trim();
    if (!body) return;
    if (!excelMode) SFX.click();
    if (!GameAPI.sendWs({ type: 'chat_send', body })) {
      GameAPI.req('/api/chat', { method: 'POST', body: JSON.stringify({ body }) }).then((res) => {
        input.value = '';
        if (res && res.player) { me = res.player; updateHud(); }
      }).catch((err) => showToast(err.message));
    } else {
      input.value = '';
    }
  }
  $('form-chat').addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatFrom($('input-chat'));
  });
  if ($('form-excel-fx')) {
    $('form-excel-fx').addEventListener('submit', (e) => {
      e.preventDefault();
      sendChatFrom($('input-excel-fx'));
    });
  }
  $('form-office-chat').addEventListener('submit', (e) => {
    e.preventDefault();
    sendChatFrom($('input-office-chat'));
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
      restyleChatBubbles();
      if (me) {
        const updated = onlinePlayers.find((p) => p.id === me.id);
        if (updated) me.cash = updated.cash;
      }
      updateHud();
    } else if (msg.type === 'office_money') {
      setOfficeDrops(msg.drops);
      if (msg.event === 'feed' && me && msg.ownerId && msg.ownerId !== me.id) {
        tamaFeedAnim = { id: msg.ownerId, start: animFrame };
      } else if (msg.event === 'scatter' && me && msg.ownerId && msg.ownerId !== me.id) {
        tamaFeedAnim = { id: msg.ownerId, start: animFrame };
        showToast((msg.ownerName || '누군가') + ' 님이 바닥에 ₩100을 뿌렸어!');
      } else if (msg.event === 'pick' && me && msg.pickerId !== me.id) {
        if (msg.pickerName) showToast(msg.pickerName + ' 님이 바닥 돈을 주워 갔어');
      }
    } else if (msg.type === 'chat_message') {
      appendChatMessage(msg.message);
    } else if (msg.type === 'chat_cleared') {
      clearChatUi();
      if (!excelMode && msg.byName && (!me || msg.byId !== me.id)) {
        showToast(msg.byName + ' 님이 채팅 기록을 비웠어!');
      }
    } else if (msg.type === 'cash_update' && msg.player) {
      me = msg.player;
      updateHud();
    } else if (msg.type === 'chat_err') {
      showToast(msg.error);
      SFX.no();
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
      vbP1Avatar = msg.p1 || { id: 'name:' + vbP1Name };
      vbP2Avatar = msg.p2 || { id: 'name:' + vbP2Name };
      vbLastScore = [0, 0];
      vbInput = { left: false, right: false, jump: false, spike: false };
      $('vb-p1-name').textContent = vbP1Name + (vbSide === 1 ? ' (나)' : '');
      $('vb-p2-name').textContent = vbP2Name + (vbSide === 2 ? ' (나)' : '');
      $('vb-s1').textContent = '0';
      $('vb-s2').textContent = '0';
      $('vb-daily-note').textContent = '이기면 +₩200, 지면 보상 없음';
      $('vb-controls').classList.toggle('hide', vbSide === 0);
      $('vb-lobby').classList.add('hide');
      $('vb-waiting').classList.add('hide');
      $('vb-result').classList.add('hide');
      $('vb-match').classList.remove('hide');
      $('vb-status-badge').textContent = vbSide === 0 ? '관전중' : '대전중';
      vbLatestState = msg.state;
      VolleyballGfx.resetEffects();
      VolleyballGfx.draw($('vb-canvas'), vbLatestState, vbP1Name, vbP2Name, vbSide, vbP1Avatar, vbP2Avatar);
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

      $('vb-res-cash').textContent = '+₩' + myDelta;
      $('vb-res-note').textContent = iWon ? '승리 보상 +₩200' : '지면 보상은 없어. 다음 판에 이겨보자!';

      GameAPI.getMe().then((r) => { me = r.player; updateHud(); }).catch(() => {});
      if (iWon) SFX.ok(); else SFX.no();
    } else if (msg.type && msg.type.startsWith('turf_')) {
      if (window.TurfGame) TurfGame.handleWsMessage(msg);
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

  // ---- block iOS text selection on batting and jump ----
  ['newstaff-stage', 'jump-stage'].forEach((id) => {
    const el = document.getElementById(id);
    if (!el) return;
    const block = (e) => {
      e.preventDefault();
      const sel = window.getSelection && window.getSelection();
      if (sel && sel.removeAllRanges) sel.removeAllRanges();
    };
    el.addEventListener('selectstart', block);
    el.addEventListener('contextmenu', block);
    el.addEventListener('touchstart', () => {
      const sel = window.getSelection && window.getSelection();
      if (sel && sel.removeAllRanges) sel.removeAllRanges();
    }, { passive: true });
  });
