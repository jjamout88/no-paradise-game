// 온라인 데이터 레이어
// - GitHub Pages 등 정적 호스팅: SupabaseAdapter (RPC + Realtime Presence/Broadcast)
// - 로컬 개발(localhost/127.0.0.1): LocalServerAdapter (Node HTTP + WebSocket)
// 클라이언트에는 공개 publishable 키만 포함하며, 캐쉬 변경은 모두 서버 RPC(SECURITY DEFINER)로만 처리한다.
window.GameAPI = (function () {
  const STORAGE_CODE_KEY = 'npwwr_login_code';
  const DEFAULT_SB_URL = 'https://xdowpybbmtshggsyscbs.supabase.co';
  const DEFAULT_SB_KEY = 'sb_publishable_3mVV7E1s9WqXaF9e5E6gDA_HpJweAIO';

  // ---- Local Node Server Adapter (for local testing) ----
  class LocalServerAdapter {
    constructor() {
      this.mode = 'local';
      this.code = localStorage.getItem(STORAGE_CODE_KEY) || '';
      this.ws = null;
      this.listeners = new Set();
      this.reconnectTimer = null;
    }

    getSavedCode() { return this.code; }
    setCode(code) {
      this.code = code || '';
      if (this.code) localStorage.setItem(STORAGE_CODE_KEY, this.code);
      else localStorage.removeItem(STORAGE_CODE_KEY);
    }

    async req(url, opts = {}) {
      const headers = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
      if (this.code) headers['X-Login-Code'] = this.code;
      const res = await fetch(url, { ...opts, headers });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || '요청 실패 (' + res.status + ')');
      return data;
    }

    async register(nickname) {
      const data = await this.req('/api/register', { method: 'POST', body: JSON.stringify({ nickname }) });
      this.setCode(data.loginCode);
      return data;
    }
    async login(code) {
      const data = await this.req('/api/login', { method: 'POST', body: JSON.stringify({ code }) });
      this.setCode(code.trim().toUpperCase());
      return data;
    }
    async getMe() { return this.req('/api/me'); }
    async getRankings() { return this.req('/api/rankings'); }
    async submitQuiz(correctCount) {
      return this.req('/api/quiz/submit', { method: 'POST', body: JSON.stringify({ correctCount }) });
    }
    async submitStack(floors) {
      return this.req('/api/stack/submit', { method: 'POST', body: JSON.stringify({ floors }) });
    }
    async submitNewstaff(score, perfects, hits) {
      return this.req('/api/newstaff/submit', { method: 'POST', body: JSON.stringify({ score, perfects, hits }) });
    }
    async startFutures() {
      return this.req('/api/futures/start', { method: 'POST', body: '{}' });
    }
    async submitFutures(token, dollarPnl, opts = {}) {
      return this.req('/api/futures/submit', {
        method: 'POST',
        body: JSON.stringify({ token, dollarPnl }),
        keepalive: !!(opts && opts.keepalive),
      });
    }
    async getBoard() { return this.req('/api/board'); }
    async createPost(title, body) {
      return this.req('/api/board', { method: 'POST', body: JSON.stringify({ title, body }) });
    }
    async updatePost(id, title, body) {
      return this.req('/api/board/' + id, { method: 'PUT', body: JSON.stringify({ title, body }) });
    }
    async deletePost(id) {
      return this.req('/api/board/' + id, { method: 'DELETE' });
    }
    async addComment(postId, body) {
      return this.req('/api/board/' + postId + '/comments', { method: 'POST', body: JSON.stringify({ body }) });
    }
    async getChat() { return this.req('/api/chat'); }
    async clearChat() { return this.req('/api/chat/clear', { method: 'POST', body: '{}' }); }
    async drawHat() { return this.req('/api/shop/hat', { method: 'POST', body: '{}' }); }
    async equipHat(hat) { return this.req('/api/shop/equip', { method: 'POST', body: JSON.stringify({ hat: hat || null }) }); }
    async drawDecor() { return this.req('/api/shop/decor', { method: 'POST', body: '{}' }); }
    async equipDecor(decor) { return this.req('/api/shop/equip-decor', { method: 'POST', body: JSON.stringify({ decor: decor || null }) }); }
    async drawBubble() { return this.req('/api/shop/bubble', { method: 'POST', body: '{}' }); }
    async equipBubble(slot, item) { return this.req('/api/shop/equip-bubble', { method: 'POST', body: JSON.stringify({ slot, item: item || null }) }); }
    async submitJump(coins, meters, reward) { return this.req('/api/jump/submit', { method: 'POST', body: JSON.stringify({ coins, meters, reward }) }); }
    async submitVbCpu(won) { return this.req('/api/volleyball/cpu', { method: 'POST', body: JSON.stringify({ won: !!won }) }); }
    async submitTurf(rank, percent) { return this.req('/api/turf/submit', { method: 'POST', body: JSON.stringify({ rank, percent }) }); }
    async rerollAvatar(current) {
      return this.req('/api/shop/reroll', { method: 'POST', body: JSON.stringify({ current }) });
    }
    async changeNickname(nickname) {
      return this.req('/api/shop/nickname', { method: 'POST', body: JSON.stringify({ nickname }) });
    }

    // 다마고치 사무소
    async officeState() { return this.req('/api/office/state'); }
    async feedSlime() { return this.req('/api/office/feed', { method: 'POST', body: '{}' }); }
    async scatterMoney() { return this.req('/api/office/scatter-money', { method: 'POST', body: '{}' }); }
    async pickMoney(id) { return this.req('/api/office/pick', { method: 'POST', body: JSON.stringify({ id }) }); }

    onEvent(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }
    emit(msg) {
      for (const fn of this.listeners) {
        try { fn(msg); } catch (e) { console.error(e); }
      }
    }

    connectRealtime() {
      if (!this.code) return;
      if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
      const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(proto + '//' + location.host + '/ws');
      this.ws = ws;
      ws.addEventListener('open', () => ws.send(JSON.stringify({ type: 'auth', code: this.code })));
      ws.addEventListener('message', (ev) => {
        try { this.emit(JSON.parse(ev.data)); } catch (_) {}
      });
      ws.addEventListener('close', () => {
        if (this.ws === ws) this.ws = null;
        if (this.code) {
          clearTimeout(this.reconnectTimer);
          this.reconnectTimer = setTimeout(() => this.connectRealtime(), 1500);
        }
      });
    }

    disconnectRealtime() {
      clearTimeout(this.reconnectTimer);
      if (this.ws) { try { this.ws.close(); } catch (_) {} this.ws = null; }
    }

    sendWs(obj) {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify(obj));
        return true;
      }
      return false;
    }
  }

  // ---- Real Online Supabase Adapter (RPC + Realtime Presence & Broadcast) ----
  // 도트배구 물리: Supabase에는 상주 게임 서버 루프가 없으므로 호스트(P1)가 30Hz 물리를 실행해
  // Broadcast로 상태를 송신하고, 게스트(P2)는 입력만 Broadcast로 송신한다.
  // 경기 종료/기권 시 캐쉬 정산은 서버 RPC(paradise_settle_volleyball)가 match_id 멱등성 및 하루 5판 제한을 강제한다.
  const COURT_W = 360, FLOOR_Y = 236, NET_X = 180, NET_TOP_Y = 140, NET_HALF_W = 5;
  const P_RADIUS = 25, B_RADIUS = 15, WIN_SCORE = 7;

  function createVbState(serveSide = 1) {
    return {
      tick: 0,
      p1: { x: 86, y: FLOOR_Y - P_RADIUS, vx: 0, vy: 0, onGround: true, spikeCd: 0, spikeAnimT: 0, diveT: 0, diveDir: 1, dir: 1 },
      p2: { x: 274, y: FLOOR_Y - P_RADIUS, vx: 0, vy: 0, onGround: true, spikeCd: 0, spikeAnimT: 0, diveT: 0, diveDir: -1, dir: -1 },
      ball: { x: serveSide === 1 ? 86 : 274, y: 78, vx: 0, vy: 0, spin: 0, lastHit: 0, isSpiked: false, squashX: 1, squashY: 1 },
      score1: 0, score2: 0, serveSide, serveReady: true, lastScorer: 0,
      pauseTicks: 26, pointBanner: '경기 시작! 화이팅!', hitEvent: null,
    };
  }

  class SupabaseAdapter {
    constructor(url, key) {
      this.mode = 'supabase';
      this.url = String(url || '').replace(/\/+$/, '');
      this.key = key || '';
      this.code = localStorage.getItem(STORAGE_CODE_KEY) || '';
      this.sb = window.supabase.createClient(url, key, {
        realtime: { params: { eventsPerSecond: 30 } },
      });
      this.listeners = new Set();
      this.me = null;
      this.lobbyCh = null;
      this.vbCh = null;
      this.vbRole = null; // 'host' | 'guest' | 'spectator'
      this.vbRoom = null; // advertised presence room info (host only)
      this.vbMatch = null; // { roomId, matchId, p1, p2, state, inp1, inp2, timer, dailyCount, ended }
      this.knownRooms = [];
      this.turfCh = null;
      this.turfRole = null;
      this.turfRoom = null;
      this.turfSlots = [];
      this.turfMatch = null;
      this.knownTurfRooms = [];
      this.failedLogins = [];
    }

    getSavedCode() { return this.code; }
    setCode(code) {
      this.code = code || '';
      if (this.code) localStorage.setItem(STORAGE_CODE_KEY, this.code);
      else localStorage.removeItem(STORAGE_CODE_KEY);
    }

    async rpc(name, params = {}) {
      const { data, error } = await this.sb.rpc(name, params);
      if (error) throw new Error(error.message || '서버 요청 실패');
      return data;
    }

    async register(nickname) {
      const data = await this.rpc('paradise_register', { p_nickname: nickname });
      this.me = data.player;
      this.setCode(data.loginCode);
      return data;
    }

    async login(code) {
      const now = Date.now();
      this.failedLogins = this.failedLogins.filter((t) => now - t < 60000);
      if (this.failedLogins.length >= 5) {
        throw new Error('로그인코드를 너무 여러 번 틀렸어. 1분 뒤에 다시 시도해줘.');
      }
      try {
        const data = await this.rpc('paradise_login', { p_code: code });
        this.me = data.player;
        this.setCode(code.trim().toUpperCase());
        return data;
      } catch (e) {
        this.failedLogins.push(now);
        throw e;
      }
    }

    async getMe() {
      const data = await this.rpc('paradise_login', { p_code: this.code });
      this.me = data.player;
      this.trackLobbyPresence();
      return data;
    }

    async getRankings() { return this.rpc('paradise_rankings'); }

    async submitQuiz(correctCount) {
      const res = await this.rpc('paradise_submit_quiz', { p_code: this.code, p_correct: correctCount });
      this.me = res.player;
      this.trackLobbyPresence();
      return res;
    }

    async submitTurf(rank, percent) {
      try {
        const res = await this.rpc('paradise_submit_turf', {
          p_code: this.code,
          p_rank: Math.max(1, Math.min(3, Math.floor(Number(rank) || 3))),
          p_percent: Math.max(0, Math.min(100, Math.round(Number(percent) || 0))),
        });
        if (res && res.player) {
          this.me = res.player;
          this.trackLobbyPresence();
        }
        return res;
      } catch (e) {
        const m = String((e && e.message) || '');
        if (m.includes('Could not find the function') || m.includes('paradise_submit_turf') || m.includes('404')) {
          return { rank, percent, cashDelta: 0, unavailable: true, message: '온라인 땅따먹기 보상 정산은 아직 준비 중이야.' };
        }
        throw e;
      }
    }

    // 끝없이 쌓기 보상. 온라인 DB에 RPC가 아직 없으면 null 을 돌려주고 게임은 계속 진행
    async submitStack(floors) {
      try {
        const res = await this.rpc('paradise_submit_stack', { p_code: this.code, p_floors: Math.max(0, Math.floor(Number(floors) || 0)) });
        if (res && res.player) {
          this.me = res.player;
          this.trackLobbyPresence();
        }
        return res;
      } catch (e) {
        return null;
      }
    }

    async submitNewstaff(score, perfects, hits) {
      try {
        const res = await this.rpc('paradise_submit_newstaff_reward', {
          p_code: this.code,
          p_score: Math.max(0, Math.floor(Number(score) || 0)),
          p_perfects: Math.max(0, Math.floor(Number(perfects) || 0)),
          p_hits: Math.max(0, Math.floor(Number(hits) || 0)),
        });
        if (res && res.player) {
          this.me = res.player;
          this.trackLobbyPresence();
        }
        return res;
      } catch (e) {
        return null;
      }
    }

    async startFutures() {
      return this.rpc('paradise_start_futures', { p_code: this.code });
    }

    async submitFutures(token, dollarPnl, opts = {}) {
      if (opts && opts.keepalive) {
        const headers = {
          'Content-Type': 'application/json',
          apikey: this.key,
        };
        if (this.key && this.key.split('.').length === 3) {
          headers.Authorization = 'Bearer ' + this.key;
        }
        const res = await fetch(this.url + '/rest/v1/rpc/paradise_submit_futures', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            p_code: this.code,
            p_token: token,
            p_dollar_pnl: dollarPnl,
          }),
          keepalive: true,
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.message || data.error || '요청 실패 (' + res.status + ')');
        if (data && data.player) {
          this.me = data.player;
          this.trackLobbyPresence();
        }
        return data;
      }
      const res = await this.rpc('paradise_submit_futures', {
        p_code: this.code,
        p_token: token,
        p_dollar_pnl: dollarPnl,
      });
      this.me = res.player;
      this.trackLobbyPresence();
      return res;
    }

    async getBoard() { return this.rpc('paradise_get_board'); }
    async createPost(title, body) {
      return this.rpc('paradise_create_post', { p_code: this.code, p_title: title, p_body: body });
    }
    async updatePost(id, title, body) {
      return this.rpc('paradise_update_post', { p_code: this.code, p_post_id: id, p_title: title, p_body: body });
    }
    async deletePost(id) {
      return this.rpc('paradise_delete_post', { p_code: this.code, p_post_id: id });
    }
    async addComment(postId, body) {
      return this.rpc('paradise_add_comment', { p_code: this.code, p_post_id: postId, p_body: body });
    }
    async getChat() { return this.rpc('paradise_get_chat'); }
    async clearChat() {
      const res = await this.rpc('paradise_clear_chat', { p_code: this.code });
      if (res && res.player) {
        this.me = res.player;
        this.trackLobbyPresence();
      }
      const payload = { byId: this.me ? this.me.id : null, byName: this.me ? this.me.nickname : '' };
      if (this.lobbyCh) {
        this.lobbyCh.send({ type: 'broadcast', event: 'chat_cleared', payload });
      } else {
        this.emit({ type: 'chat_cleared', ...payload });
      }
      return res;
    }
    localHats() {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_hats') || '{}') || {};
        return this.me && obj[this.me.id] ? obj[this.me.id] : null;
      } catch (_) { return null; }
    }
    saveLocalHats(hat, owned) {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_hats') || '{}') || {};
        obj[this.me.id] = { hat: hat || null, owned: owned || [] };
        localStorage.setItem('paradise_avatar_hats', JSON.stringify(obj));
      } catch (_) {}
    }
    missingFn(e, name) { return new RegExp(name + '|schema cache|Could not find the function', 'i').test(String(e && e.message)); }
    async drawHat() {
      try {
        return await this.rpc('paradise_draw_hat', { p_code: this.code });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_draw_hat')) throw e;
        // 온라인 DB에 모자 기능이 아직 없으면 뽑지 않고 알려줌 (캐쉬는 서버에서만 바꿀 수 있음)
        throw new Error('온라인 모자 뽑기는 아직 준비 중이야.');
      }
    }
    async equipHat(hat) {
      try {
        return await this.rpc('paradise_equip_hat', { p_code: this.code, p_hat: hat || null });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_equip_hat')) throw e;
        const st = this.localHats() || { owned: [] };
        if (hat && !(st.owned || []).includes(hat)) throw new Error('아직 가지고 있지 않은 모자야.');
        this.saveLocalHats(hat, st.owned || []);
        return { player: { ...this.me, hat: hat || 'none' }, localOnly: true };
      }
    }
    localDecors() {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_decors') || '{}') || {};
        return this.me && obj[this.me.id] ? obj[this.me.id] : null;
      } catch (_) { return null; }
    }
    saveLocalDecors(decor, owned) {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_decors') || '{}') || {};
        obj[this.me.id] = { decor: decor || null, owned: owned || [] };
        localStorage.setItem('paradise_avatar_decors', JSON.stringify(obj));
      } catch (_) {}
    }
    async drawDecor() {
      try {
        return await this.rpc('paradise_draw_decor', { p_code: this.code });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_draw_decor')) throw e;
        // 온라인 DB에 장식 기능이 아직 없으면 뽑지 않고 알려줌 (캐쉬는 서버에서만 바꿀 수 있음)
        throw new Error('온라인 장식 뽑기는 아직 준비 중이야.');
      }
    }
    async equipDecor(decor) {
      try {
        return await this.rpc('paradise_equip_decor', { p_code: this.code, p_decor: decor || null });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_equip_decor')) throw e;
        const st = this.localDecors() || { owned: [] };
        if (decor && !(st.owned || []).includes(decor)) throw new Error('아직 가지고 있지 않은 장식이야.');
        this.saveLocalDecors(decor, st.owned || []);
        return { player: { ...this.me, decor: decor || 'none' }, localOnly: true };
      }
    }
    localBubbles() {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_bubbles') || '{}') || {};
        return this.me && obj[this.me.id] ? obj[this.me.id] : null;
      } catch (_) { return null; }
    }
    saveLocalBubbles(color, shape, owned) {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_bubbles') || '{}') || {};
        obj[this.me.id] = { color: color || null, shape: shape || null, owned: owned || [] };
        localStorage.setItem('paradise_avatar_bubbles', JSON.stringify(obj));
      } catch (_) {}
    }
    async drawBubble() {
      try {
        return await this.rpc('paradise_draw_bubble', { p_code: this.code });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_draw_bubble')) throw e;
        throw new Error('온라인 말풍선 뽑기는 아직 준비 중이야.');
      }
    }
    async equipBubble(slot, item) {
      try {
        return await this.rpc('paradise_equip_bubble', { p_code: this.code, p_slot: slot, p_item: item || null });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_equip_bubble')) throw e;
        const st = this.localBubbles() || { owned: [] };
        const owned = (st.owned || []).concat(['bubble_white', 'shape_square']);
        if (item && !owned.includes(item)) throw new Error('아직 가지고 있지 않은 말풍선이야.');
        const color = slot === 'color' ? (item || null) : (st.color || null);
        const shape = slot === 'shape' ? (item || null) : (st.shape || null);
        this.saveLocalBubbles(color, shape, st.owned || []);
        return { player: { ...this.me, bubbleColor: color, bubbleShape: shape }, localOnly: true };
      }
    }
    async submitJump(coins, meters, reward) {
      const p_coins = Math.max(0, Math.floor(Number(coins) || 0));
      const p_meters = Math.max(0, Math.floor(Number(meters) || 0));
      const hasReward = reward !== undefined && reward !== null && Number.isFinite(Number(reward));
      try {
        const params = hasReward
          ? { p_code: this.code, p_coins, p_meters, p_reward: Math.max(0, Math.floor(Number(reward))) }
          : { p_code: this.code, p_coins, p_meters };
        return await this.rpc('paradise_submit_jump', params);
      } catch (e) {
        if (hasReward && this.missingFn(e, 'paradise_submit_jump')) {
          // 라이브 DB에 아직 p_reward 버전 SQL이 안 올라갔으면 구버전 3인자 호출로 안전하게 폴백
          try {
            return await this.rpc('paradise_submit_jump', { p_code: this.code, p_coins, p_meters });
          } catch (e2) {
            if (!this.missingFn(e2, 'paradise_submit_jump')) throw e2;
            return { unavailable: true };
          }
        }
        if (!this.missingFn(e, 'paradise_submit_jump')) throw e;
        return { unavailable: true };
      }
    }
    async submitVbCpu(won) {
      try {
        return await this.rpc('paradise_submit_vb_cpu', { p_code: this.code, p_won: !!won });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_submit_vb_cpu')) throw e;
        return { unavailable: true };
      }
    }
    // 다마고치 사무소 (온라인): 밥값 차감·돈 생성·줍기는 모두 DB 함수가 판정
    async officeState() {
      try {
        return await this.rpc('paradise_office_state', { p_code: this.code });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_office_state')) throw e;
        return { unavailable: true, drops: [] };
      }
    }
    async feedSlime() {
      try {
        return await this.rpc('paradise_feed_slime', { p_code: this.code });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_feed_slime')) throw e;
        throw new Error('온라인 밥 주기는 아직 준비 중이야.');
      }
    }
    async scatterMoney() {
      try {
        return await this.rpc('paradise_scatter_money', { p_code: this.code });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_scatter_money')) throw e;
        throw new Error('온라인 돈 뿌리기는 아직 준비 중이야.');
      }
    }
    async pickMoney(id) {
      try {
        return await this.rpc('paradise_pick_money', { p_code: this.code, p_drop_id: Number(id) });
      } catch (e) {
        if (!this.missingFn(e, 'paradise_pick_money')) throw e;
        throw new Error('온라인 돈 줍기는 아직 준비 중이야.');
      }
    }

    async changeNickname(nickname) {
      const res = await this.rpc('paradise_change_nickname', { p_code: this.code, p_nickname: nickname });
      if (res && res.player) this.me = res.player;
      return res;
    }

    // 온라인에서 서버에 저장된 색 (DB 함수가 아직 없으면 null)
    localAvatarColor() {
      try {
        const obj = JSON.parse(localStorage.getItem('paradise_avatar_colors') || '{}');
        return this.me && obj[this.me.id] ? obj[this.me.id].avatarColor || null : null;
      } catch (_) { return null; }
    }
    async rerollAvatar(current) {
      try {
        return await this.rpc('paradise_reroll_avatar', { p_code: this.code, p_current: current || null });
      } catch (e) {
        // 상점 DB 함수가 아직 적용되지 않았으면: 색만 이 기기에 저장 (캐쉬는 서버에서만 바꿀 수 있어 차감 안 함)
        if (!/paradise_reroll_avatar|schema cache|Could not find the function/i.test(String(e && e.message))) throw e;
        if (!this.me) throw e;
        const keys = ['yellow', 'mint', 'coral', 'lavender', 'brown', 'sky', 'red', 'orange', 'lime', 'green', 'teal', 'blue', 'navy', 'purple', 'pink', 'magenta', 'peach', 'cream', 'olive', 'gray', 'charcoal', 'white', 'gold', 'cyan', 'rose', 'indigo', 'khaki', 'cherry', 'aqua', 'plum'];
        let obj = {};
        try { obj = JSON.parse(localStorage.getItem('paradise_avatar_colors') || '{}') || {}; } catch (_) {}
        let cur = keys.indexOf(current);
        if (cur < 0) cur = 0;
        const next = keys[(cur + 1 + Math.floor(Math.random() * (keys.length - 1))) % keys.length];
        obj[this.me.id] = { avatarColor: next };
        localStorage.setItem('paradise_avatar_colors', JSON.stringify(obj));
        return { avatarColor: next, localOnly: true, player: { ...this.me, avatarColor: next } };
      }
    }

    onEvent(fn) {
      this.listeners.add(fn);
      return () => this.listeners.delete(fn);
    }
    emit(msg) {
      for (const fn of this.listeners) {
        try { fn(msg); } catch (e) { console.error(e); }
      }
    }

    trackLobbyPresence() {
      if (!this.lobbyCh || !this.me) return;
      this.lobbyCh.track({
        id: this.me.id,
        nickname: this.me.nickname,
        cash: this.me.cash,
        avatarColor: this.me.avatarColor || this.localAvatarColor() || null,
        hat: this.me.hat, decor: this.me.decor, bubbleColor: this.me.bubbleColor || null, bubbleShape: this.me.bubbleShape || null,
        vbRoom: this.vbRoom,
        turfRoom: this.turfRoom,
      }).catch(() => {});
    }

    connectRealtime() {
      if (!this.code || this.lobbyCh) return;
      const start = async () => {
        if (!this.me) {
          try { await this.getMe(); } catch (_) { return; }
        }
        const ch = this.sb.channel('paradise:lobby', {
          config: { broadcast: { self: true }, presence: { key: this.me.id } },
        });
        this.lobbyCh = ch;

        ch.on('presence', { event: 'sync' }, () => {
          const st = ch.presenceState();
          const players = [];
          const rooms = [];
          const turfRooms = [];
          const seenP = new Set();
          Object.values(st).forEach((arr) => {
            arr.forEach((entry) => {
              if (entry.id && !seenP.has(entry.id)) {
                seenP.add(entry.id);
                players.push({ id: entry.id, nickname: entry.nickname, cash: entry.cash, avatarColor: entry.avatarColor || null, hat: entry.hat, decor: entry.decor, bubbleColor: entry.bubbleColor || null, bubbleShape: entry.bubbleShape || null });
              }
              if (entry.vbRoom && entry.vbRoom.id) {
                rooms.push(entry.vbRoom);
              }
              if (entry.turfRoom && entry.turfRoom.id) {
                turfRooms.push(entry.turfRoom);
              }
            });
          });
          this.knownRooms = rooms;
          this.knownTurfRooms = turfRooms;
          this.emit({ type: 'online_players', players });
          this.emit({ type: 'vb_rooms', rooms });
          this.emit({ type: 'turf_rooms', rooms: turfRooms });
        });

        ch.on('broadcast', { event: 'chat_message' }, ({ payload }) => {
          if (payload && payload.message) {
            this.emit({ type: 'chat_message', message: payload.message });
          }
        });

        ch.on('broadcast', { event: 'chat_cleared' }, ({ payload }) => {
          this.emit({
            type: 'chat_cleared',
            byId: payload && payload.byId,
            byName: payload && payload.byName,
          });
        });

        ch.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            this.trackLobbyPresence();
            this.emit({ type: 'auth_ok', player: this.me, rooms: this.knownRooms });
          }
        });
      };
      start();
    }

    disconnectRealtime() {
      this.leaveVbRoom();
      this.leaveTurfRoom();
      if (this.lobbyCh) {
        this.sb.removeChannel(this.lobbyCh);
        this.lobbyCh = null;
      }
    }

    sendWs(obj) {
      if (!obj || !this.me) return false;
      if (obj.type === 'chat_send') {
        this.rpc('paradise_send_chat', { p_code: this.code, p_body: obj.body })
          .then((res) => {
            if (res && res.player) {
              this.me = res.player;
              this.emit({ type: 'cash_update', player: res.player });
            }
            if (this.lobbyCh) {
              this.lobbyCh.send({ type: 'broadcast', event: 'chat_message', payload: { message: res.message } });
            } else {
              this.emit({ type: 'chat_message', message: res.message });
            }
          })
          .catch((e) => this.emit({ type: 'chat_err', error: (e && e.message) || '채팅을 못 보냈어.' }));
        return true;
      }
      if (obj.type === 'vb_list') {
        this.emit({ type: 'vb_rooms', rooms: this.knownRooms });
        return true;
      }
      if (obj.type === 'vb_create') {
        this.createVbRoom();
        return true;
      }
      if (obj.type === 'vb_join') {
        this.joinVbRoom(obj.roomId);
        return true;
      }
      if (obj.type === 'vb_leave') {
        this.leaveVbRoom(true);
        return true;
      }
      if (obj.type === 'vb_input') {
        const inp = { left: !!obj.left, right: !!obj.right, jump: !!obj.jump, spike: !!obj.spike };
        if (this.vbRole === 'host' && this.vbMatch) {
          this.vbMatch.inp1 = inp;
        } else if (this.vbRole === 'guest' && this.vbCh) {
          this.vbCh.send({ type: 'broadcast', event: 'vb_input', payload: inp });
        }
        return true;
      }
      if (obj.type === 'turf_list') {
        this.emit({ type: 'turf_rooms', rooms: this.knownTurfRooms || [] });
        return true;
      }
      if (obj.type === 'turf_create') {
        this.createTurfRoom();
        return true;
      }
      if (obj.type === 'turf_join') {
        this.joinTurfRoom(obj.roomId);
        return true;
      }
      if (obj.type === 'turf_start') {
        if (this.turfRole === 'host') this.startHostTurf();
        return true;
      }
      if (obj.type === 'turf_leave') {
        this.leaveTurfRoom();
        return true;
      }
      if (obj.type === 'turf_input') {
        const d = (obj.dir === 'up' || obj.dir === 'down' || obj.dir === 'left' || obj.dir === 'right') ? obj.dir : null;
        if (this.turfRole === 'host' && this.turfMatch) {
          this.turfMatch.inputs[1] = d;
        } else if (this.turfRole === 'guest' && this.turfCh) {
          this.turfCh.send({ type: 'broadcast', event: 'turf_input', payload: { id: this.me.id, dir: d } });
        }
        return true;
      }
      return false;
    }

    createTurfRoom() {
      this.leaveTurfRoom();
      const roomId = 'TF-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      this.turfRole = 'host';
      const hostP = { team: 1, id: this.me.id, nickname: this.me.nickname, avatarColor: this.me.avatarColor || this.localAvatarColor() || null, hat: this.me.hat, decor: this.me.decor };
      this.turfSlots = [hostP];
      this.turfRoom = { id: roomId, status: 'waiting', hostId: this.me.id, hostName: this.me.nickname, count: 1, maxPlayers: 3 };
      const ch = this.sb.channel('paradise:turf:' + roomId, { config: { broadcast: { self: false }, presence: { key: this.me.id } } });
      this.turfCh = ch;
      ch.on('broadcast', { event: 'turf_join_req' }, ({ payload }) => {
        if (!payload || !payload.player || this.turfRole !== 'host' || (this.turfMatch && !this.turfMatch.ended)) return;
        if (this.turfSlots.length >= 3 || this.turfSlots.some((p) => p.id === payload.player.id)) return;
        const team = this.turfSlots.length + 1;
        this.turfSlots.push({ ...payload.player, team });
        this.turfRoom = { ...this.turfRoom, count: this.turfSlots.length };
        this.trackLobbyPresence();
        const upd = { roomId, players: this.turfSlots.map((p) => ({ team: p.team, id: p.id, nickname: p.nickname })) };
        ch.send({ type: 'broadcast', event: 'turf_room_update', payload: upd });
        this.emit({ type: 'turf_room_update', ...upd, team: 1, isHost: true });
        if (this.turfSlots.length === 3) this.startHostTurf();
      });
      ch.on('broadcast', { event: 'turf_input' }, ({ payload }) => {
        if (!this.turfMatch || !payload) return;
        const slot = this.turfSlots.find((p) => p.id === payload.id);
        if (slot) this.turfMatch.inputs[slot.team] = payload.dir || null;
      });
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          ch.track({ id: this.me.id, nickname: this.me.nickname, role: 'host' });
          this.trackLobbyPresence();
          this.emit({ type: 'turf_joined', roomId, team: 1, isHost: true, players: [{ team: 1, id: this.me.id, nickname: this.me.nickname }] });
        }
      });
    }

    joinTurfRoom(roomId) {
      const target = (this.knownTurfRooms || []).find((r) => r.id === roomId);
      if (!target || target.status !== 'waiting') {
        this.emit({ type: 'turf_err', error: '이미 시작됐거나 사라진 방이야.' });
        return;
      }
      this.leaveTurfRoom();
      this.turfRole = 'guest';
      const ch = this.sb.channel('paradise:turf:' + roomId, { config: { broadcast: { self: false }, presence: { key: this.me.id } } });
      this.turfCh = ch;
      ch.on('broadcast', { event: 'turf_room_update' }, ({ payload }) => {
        if (!payload) return;
        const mine = (payload.players || []).find((p) => p.id === this.me.id);
        this.emit({ type: 'turf_room_update', ...payload, team: mine ? mine.team : 2, isHost: false });
      });
      ch.on('broadcast', { event: 'turf_start' }, ({ payload }) => {
        if (!payload) return;
        const mine = (payload.state && payload.state.players || []).find((p) => p.id === this.me.id);
        this.emit({ type: 'turf_start', ...payload, team: mine ? mine.team : 2 });
      });
      ch.on('broadcast', { event: 'turf_state' }, ({ payload }) => {
        if (payload && payload.state) this.emit({ type: 'turf_state', roomId, state: payload.state });
      });
      ch.on('broadcast', { event: 'turf_end' }, ({ payload }) => {
        if (payload) this.emit({ type: 'turf_end', ...payload });
      });
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          ch.track({ id: this.me.id, nickname: this.me.nickname, role: 'guest' });
          ch.send({ type: 'broadcast', event: 'turf_join_req', payload: { player: { id: this.me.id, nickname: this.me.nickname, avatarColor: this.me.avatarColor || this.localAvatarColor() || null, hat: this.me.hat, decor: this.me.decor } } });
        }
      });
    }

    startHostTurf() {
      if (this.turfRole !== 'host' || !this.turfRoom) return;
      // 호스트 브라우저에서 간이 20Hz 시뮬레이션 브로드캐스트
      const COLS = 11, ROWS = 9, OBS = new Set(['2,2','8,2','2,6','8,6','4,2','6,2','4,6','6,6','3,4','7,4']);
      const PAINTABLE = COLS * ROWS - OBS.size;
      const isObs = (c, r) => c < 0 || c >= COLS || r < 0 || r >= ROWS || OBS.has(c + ',' + r);
      const canOcc = (x, y, h) => !isObs(Math.floor(x-h), Math.floor(y-h)) && !isObs(Math.floor(x+h), Math.floor(y-h)) && !isObs(Math.floor(x-h), Math.floor(y+h)) && !isObs(Math.floor(x+h), Math.floor(y+h));
      const SPAWNS = [null, {c:1,r:1,dir:'right'}, {c:9,r:1,dir:'left'}, {c:5,r:7,dir:'up'}];
      const AIS = [
        { id: 'ai_kim', nickname: '김대리 AI', avatarColor: 2, hat: 'hat_cap', decor: 'decor_glasses', isAi: true },
        { id: 'ai_park', nickname: '박과장 AI', avatarColor: 5, hat: 'hat_headset', decor: 'decor_sunglasses', isAi: true },
      ];
      const now = Date.now();
      const grid = new Uint8Array(COLS * ROWS);
      const players = [];
      let aiI = 0;
      for (let t = 1; t <= 3; t++) {
        const s = this.turfSlots[t - 1];
        const sp = SPAWNS[t];
        const prof = s ? { ...s, isAi: false } : AIS[aiI++ % AIS.length];
        players.push({ team: t, id: prof.id, nickname: prof.nickname, avatarColor: prof.avatarColor || null, hat: prof.hat || null, decor: prof.decor || null, isAi: !!prof.isAi, x: sp.c + 0.5, y: sp.r + 0.5, dir: sp.dir, moving: false, speedUntil: 0, rollerUntil: 0, aiDir: sp.dir, aiThinkAt: 0 });
        grid[sp.r * COLS + sp.c] = t;
      }
      const matchId = this.turfRoom.id + '-' + now;
      this.turfRoom = { ...this.turfRoom, status: 'playing' };
      this.trackLobbyPresence();
      const m = {
        roomId: this.turfRoom.id, matchId, phase: 'countdown', playStartAt: now + 2100, timeLeftMs: 30000, lastTickAt: now,
        grid, players, items: [], nextItemAt: now + 3900, nextItemId: 1, inputs: { 1: null, 2: null, 3: null }, timer: null, ended: false,
      };
      this.turfMatch = m;
      const snap = (ts) => ({
        matchId: m.matchId, phase: m.phase, countdownMs: m.phase === 'countdown' ? Math.max(0, m.playStartAt - ts) : 0,
        timeLeftMs: m.timeLeftMs, now: ts, grid: Array.from(m.grid), items: m.items,
        players: m.players.map((p) => ({ team: p.team, id: p.id, nickname: p.nickname, avatarColor: p.avatarColor, hat: p.hat, decor: p.decor, isAi: p.isAi, x: Number(p.x.toFixed(3)), y: Number(p.y.toFixed(3)), dir: p.dir, moving: p.moving, speedUntil: p.speedUntil, rollerUntil: p.rollerUntil })),
      });
      const initSnap = snap(now);
      if (this.turfCh) this.turfCh.send({ type: 'broadcast', event: 'turf_start', payload: { roomId: m.roomId, matchId, state: initSnap } });
      this.emit({ type: 'turf_start', roomId: m.roomId, matchId, team: 1, state: initSnap });
      m.timer = setInterval(() => {
        const ts = Date.now();
        const dt = Math.min(0.08, Math.max(0.01, (ts - m.lastTickAt) / 1000));
        m.lastTickAt = ts;
        if (m.phase === 'countdown') { if (ts >= m.playStartAt) { m.phase = 'playing'; m.timeLeftMs = 30000; } }
        else {
          m.timeLeftMs = Math.max(0, 30000 - (ts - m.playStartAt));
          if (ts >= m.nextItemAt && m.items.length < 3) {
            const cands = [];
            for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) if (!isObs(c, r)) cands.push({ c, r });
            const pk = cands[Math.floor(Math.random() * cands.length)];
            const kinds = ['card_bomb', 'americano', 'roller'];
            if (pk) m.items.push({ id: m.nextItemId++, c: pk.c, r: pk.r, kind: kinds[Math.floor(Math.random() * 3)] });
            m.nextItemAt = ts + 4200;
          }
          for (const p of m.players) {
            let dir = p.isAi ? p.aiDir : m.inputs[p.team];
            if (p.isAi && ts >= p.aiThinkAt) {
              const cc = Math.floor(p.x), rr = Math.floor(p.y);
              const ds = [{d:'up',dc:0,dr:-1},{d:'down',dc:0,dr:1},{d:'left',dc:-1,dr:0},{d:'right',dc:1,dr:0}].filter((o)=>!isObs(cc+o.dc,rr+o.dr));
              if (ds.length) p.aiDir = ds[Math.floor(Math.random() * ds.length)].d;
              p.aiThinkAt = ts + 260;
              dir = p.aiDir;
            }
            if (dir) {
              p.dir = dir; p.moving = true;
              const step = 3.7 * (p.speedUntil > ts ? 1.5 : 1) * dt;
              let nx = p.x + (dir === 'left' ? -step : dir === 'right' ? step : 0);
              let ny = p.y + (dir === 'up' ? -step : dir === 'down' ? step : 0);
              if (canOcc(nx, p.y, 0.34)) p.x = nx;
              if (canOcc(p.x, ny, 0.34)) p.y = ny;
            } else p.moving = false;
            const c = Math.floor(p.x), r = Math.floor(p.y);
            if (!isObs(c, r)) m.grid[r * COLS + c] = p.team;
            if (p.rollerUntil > ts) {
              const offs = (p.dir === 'left' || p.dir === 'right') ? [[0,-1],[0,1]] : [[-1,0],[1,0]];
              for (const [dc, dr] of offs) if (!isObs(c+dc, r+dr)) m.grid[(r+dr)*COLS + (c+dc)] = p.team;
            }
            for (let i = m.items.length - 1; i >= 0; i--) {
              const it = m.items[i];
              if (Math.hypot(p.x - (it.c + 0.5), p.y - (it.r + 0.5)) < 0.72) {
                m.items.splice(i, 1);
                if (it.kind === 'card_bomb') { for (let dr=-1;dr<=1;dr++) for (let dc=-1;dc<=1;dc++) if (!isObs(it.c+dc, it.r+dr)) m.grid[(it.r+dr)*COLS+(it.c+dc)] = p.team; }
                else if (it.kind === 'americano') p.speedUntil = ts + 4000;
                else if (it.kind === 'roller') p.rollerUntil = ts + 4000;
              }
            }
          }
          if (m.timeLeftMs <= 0) {
            clearInterval(m.timer); m.ended = true; m.phase = 'ended';
            const cnt = [0,0,0,0]; for (let i = 0; i < m.grid.length; i++) if (m.grid[i] >= 1 && m.grid[i] <= 3) cnt[m.grid[i]]++;
            const standings = m.players.map((p) => ({ team: p.team, id: p.id, nickname: p.nickname, isAi: !!p.isAi, tiles: cnt[p.team], percent: Math.round((cnt[p.team]/PAINTABLE)*100) }))
              .sort((a,b) => (b.tiles - a.tiles) || (a.team - b.team))
              .map((row, idx) => ({ ...row, rank: idx + 1, reward: idx === 0 ? 200 : idx === 1 ? 50 : 0 }));
            const endSnap = snap(ts);
            if (this.turfCh) this.turfCh.send({ type: 'broadcast', event: 'turf_end', payload: { roomId: m.roomId, matchId, standings, state: endSnap } });
            this.emit({ type: 'turf_end', roomId: m.roomId, matchId, standings, state: endSnap });
            this.leaveTurfRoom();
            return;
          }
        }
        const s = snap(ts);
        if (this.turfCh) this.turfCh.send({ type: 'broadcast', event: 'turf_state', payload: { state: s } });
        this.emit({ type: 'turf_state', roomId: m.roomId, state: s });
      }, 50);
    }

    leaveTurfRoom() {
      if (this.turfMatch && this.turfMatch.timer) clearInterval(this.turfMatch.timer);
      this.turfMatch = null;
      this.turfRoom = null;
      this.turfRole = null;
      this.turfSlots = [];
      if (this.turfCh) {
        this.sb.removeChannel(this.turfCh);
        this.turfCh = null;
      }
      this.trackLobbyPresence();
    }

    createVbRoom() {
      this.leaveVbRoom(false);
      const roomId = 'VB-' + Math.random().toString(36).slice(2, 7).toUpperCase();
      this.vbRole = 'host';
      this.vbRoom = {
        id: roomId,
        status: 'waiting',
        hostId: this.me.id,
        hostName: this.me.nickname,
        guestId: null,
        guestName: null,
        score1: 0,
        score2: 0,
        spectators: 0,
      };

      const ch = this.sb.channel('paradise:vb:' + roomId, {
        config: { broadcast: { self: false }, presence: { key: this.me.id } },
      });
      this.vbCh = ch;

      ch.on('broadcast', { event: 'vb_join_req' }, async ({ payload }) => {
        if (!payload || !payload.player || this.vbRole !== 'host') return;
        if (payload.player.id === this.me.id) return;
        if (this.vbMatch && !this.vbMatch.ended) return;

        const guest = payload.player;
        const matchId = roomId + '-' + Date.now();
        let dailyCount = 0;
        try {
          dailyCount = await this.rpc('paradise_vb_daily_count', { p_player_a: this.me.id, p_player_b: guest.id });
        } catch (_) {}

        const state = createVbState(1);
        this.vbMatch = {
          roomId,
          matchId,
          p1: { id: this.me.id, nickname: this.me.nickname, avatarColor: this.me.avatarColor || null, hat: this.me.hat, decor: this.me.decor, bubbleColor: this.me.bubbleColor || null, bubbleShape: this.me.bubbleShape || null },
          p2: { id: guest.id, nickname: guest.nickname, avatarColor: guest.avatarColor || null, hat: guest.hat, decor: guest.decor, bubbleColor: guest.bubbleColor || null, bubbleShape: guest.bubbleShape || null },
          state,
          inp1: { left: false, right: false, jump: false, spike: false },
          inp2: { left: false, right: false, jump: false, spike: false },
          dailyCount,
          timer: null,
          ended: false,
        };
        this.vbRoom = {
          ...this.vbRoom,
          status: 'playing',
          guestId: guest.id,
          guestName: guest.nickname,
        };
        this.trackLobbyPresence();

        const startPayload = {
          roomId,
          matchId,
          p1: this.vbMatch.p1,
          p2: this.vbMatch.p2,
          dailyCount,
          dailyLimit: 5,
          state,
        };
        ch.send({ type: 'broadcast', event: 'vb_start', payload: startPayload });
        this.emit({ type: 'vb_start', ...startPayload, side: 1 });
        this.vbMatch.timer = setInterval(() => this.stepHostVb(), 33);
      });

      ch.on('broadcast', { event: 'vb_input' }, ({ payload }) => {
        if (this.vbMatch && payload) this.vbMatch.inp2 = payload;
      });

      ch.on('broadcast', { event: 'vb_forfeit' }, () => {
        if (this.vbMatch && !this.vbMatch.ended) this.finishHostVb(1, 'forfeit');
      });

      ch.on('presence', { event: 'leave' }, ({ key }) => {
        if (this.vbMatch && !this.vbMatch.ended && this.vbMatch.p2 && key === this.vbMatch.p2.id) {
          this.finishHostVb(1, 'forfeit');
        }
      });

      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          ch.track({ id: this.me.id, nickname: this.me.nickname, role: 'host' });
          this.trackLobbyPresence();
          this.emit({ type: 'vb_joined', roomId, side: 1, status: 'waiting', hostName: this.me.nickname });
        }
      });
    }

    joinVbRoom(roomId) {
      const target = this.knownRooms.find((r) => r.id === roomId);
      if (!target) {
        this.emit({ type: 'vb_err', error: '이미 사라진 방이야.' });
        return;
      }
      if (target.hostId === this.me.id) {
        this.emit({ type: 'vb_err', error: '자기 자신과는 대전할 수 없어! 다른 닉네임으로 들어와.' });
        return;
      }

      this.leaveVbRoom(false);
      this.vbRole = target.status === 'waiting' ? 'guest' : 'spectator';

      const ch = this.sb.channel('paradise:vb:' + roomId, {
        config: { broadcast: { self: false }, presence: { key: this.me.id } },
      });
      this.vbCh = ch;

      ch.on('broadcast', { event: 'vb_start' }, ({ payload }) => {
        if (!payload) return;
        this.vbMatch = {
          roomId: payload.roomId,
          matchId: payload.matchId,
          p1: payload.p1,
          p2: payload.p2,
          state: payload.state,
          ended: false,
        };
        const side = payload.p2 && payload.p2.id === this.me.id ? 2 : 0;
        this.emit({ type: 'vb_start', ...payload, side });
      });

      ch.on('broadcast', { event: 'vb_state' }, ({ payload }) => {
        if (payload && payload.state) {
          if (this.vbMatch) this.vbMatch.state = payload.state;
          this.emit({ type: 'vb_state', roomId, state: payload.state });
        }
      });

      ch.on('broadcast', { event: 'vb_end' }, ({ payload }) => {
        if (!payload) return;
        if (this.vbMatch) this.vbMatch.ended = true;
        this.emit({ type: 'vb_end', ...payload });
        this.leaveVbRoom(false);
      });

      ch.on('presence', { event: 'leave' }, async ({ key }) => {
        // Host left mid-match -> Guest wins by forfeit and settles via server RPC!
        if (this.vbRole === 'guest' && this.vbMatch && !this.vbMatch.ended && key === this.vbMatch.p1.id) {
          this.vbMatch.ended = true;
          let settlement = { rewarded: false, dailyCapReached: false, dailyCount: 0, winnerDelta: 0, loserDelta: 0 };
          try {
            settlement = await this.rpc('paradise_settle_volleyball', {
              p_code: this.code,
              p_match_id: this.vbMatch.matchId,
              p_winner_id: this.me.id,
              p_loser_id: this.vbMatch.p1.id,
            });
          } catch (_) {}
          this.emit({
            type: 'vb_end',
            roomId,
            winnerSide: 2,
            winnerId: this.me.id,
            winnerName: this.me.nickname,
            loserId: this.vbMatch.p1.id,
            loserName: this.vbMatch.p1.nickname,
            score1: this.vbMatch.state ? this.vbMatch.state.score1 : 0,
            score2: this.vbMatch.state ? this.vbMatch.state.score2 : 0,
            reason: 'forfeit',
            settlement,
          });
          this.leaveVbRoom(false);
        }
      });

      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          ch.track({ id: this.me.id, nickname: this.me.nickname, role: this.vbRole });
          if (this.vbRole === 'guest') {
            ch.send({ type: 'broadcast', event: 'vb_join_req', payload: { player: { id: this.me.id, nickname: this.me.nickname, avatarColor: this.me.avatarColor || this.localAvatarColor() || null, hat: this.me.hat, decor: this.me.decor, bubbleColor: this.me.bubbleColor || null, bubbleShape: this.me.bubbleShape || null } } });
          }
        }
      });
    }

    leaveVbRoom(notifyForfeit = false) {
      if (notifyForfeit && this.vbMatch && !this.vbMatch.ended) {
        if (this.vbRole === 'host') {
          this.finishHostVb(2, 'forfeit');
          return;
        } else if (this.vbRole === 'guest' && this.vbCh) {
          this.vbCh.send({ type: 'broadcast', event: 'vb_forfeit', payload: { id: this.me.id } });
        }
      }
      if (this.vbMatch && this.vbMatch.timer) clearInterval(this.vbMatch.timer);
      this.vbMatch = null;
      this.vbRoom = null;
      this.vbRole = null;
      if (this.vbCh) {
        this.sb.removeChannel(this.vbCh);
        this.vbCh = null;
      }
      this.trackLobbyPresence();
    }

    stepHostVb() {
      const m = this.vbMatch;
      if (!m || m.ended) return;
      const st = m.state;
      st.tick++;

      st.ball.squashX += (1 - st.ball.squashX) * 0.28;
      st.ball.squashY += (1 - st.ball.squashY) * 0.28;

      if (st.pauseTicks > 0) {
        st.pauseTicks--;
        if (st.pauseTicks === 0) { st.pointBanner = ''; st.serveReady = false; }
        this.broadcastVbState(st);
        return;
      }

      const players = [
        { p: st.p1, inp: m.inp1, minX: P_RADIUS + 6, maxX: NET_X - NET_HALF_W - P_RADIUS - 3, side: 1 },
        { p: st.p2, inp: m.inp2, minX: NET_X + NET_HALF_W + P_RADIUS + 3, maxX: COURT_W - P_RADIUS - 6, side: 2 },
      ];

      for (const { p, inp, minX, maxX } of players) {
        const moveSpeed = 4.7;
        if (p.diveT > 0) {
          p.diveT--;
          p.vx = p.diveDir * 7.6;
        } else {
          p.vx = 0;
          if (inp.left) { p.vx -= moveSpeed; p.dir = -1; }
          if (inp.right) { p.vx += moveSpeed; p.dir = 1; }
          if (inp.spike && p.onGround && p.spikeCd === 0 && (inp.left || inp.right)) {
            p.diveT = 10; p.diveDir = inp.right ? 1 : -1; p.dir = p.diveDir;
            p.vy = -3.4; p.onGround = false; p.spikeCd = 20;
            st.hitEvent = { type: 'dive', x: p.x, y: FLOOR_Y, dir: p.diveDir, tick: st.tick };
          }
        }
        if (inp.jump && p.onGround && p.diveT === 0) { p.vy = -10.8; p.onGround = false; }
        p.vy += 0.50;
        p.x += p.vx; p.y += p.vy;
        if (p.x < minX) p.x = minX;
        if (p.x > maxX) p.x = maxX;
        if (p.y >= FLOOR_Y - P_RADIUS) { p.y = FLOOR_Y - P_RADIUS; p.vy = 0; p.onGround = true; }
        if (p.spikeCd > 0) p.spikeCd--;
        if (p.spikeAnimT > 0) p.spikeAnimT--;
      }

      const b = st.ball;
      b.vy += 0.25; b.x += b.vx; b.y += b.vy; b.spin += b.vx * 0.065;

      if (b.x < B_RADIUS + 4) { b.x = B_RADIUS + 4; b.vx = Math.abs(b.vx) * 0.98; b.squashX = 0.93; b.squashY = 1.07; }
      if (b.x > COURT_W - B_RADIUS - 4) { b.x = COURT_W - B_RADIUS - 4; b.vx = -Math.abs(b.vx) * 0.98; b.squashX = 0.93; b.squashY = 1.07; }
      if (b.y < B_RADIUS + 4) { b.y = B_RADIUS + 4; b.vy = Math.abs(b.vy) * 0.96; b.squashX = 1.06; b.squashY = 0.94; }

      if (b.y + B_RADIUS > NET_TOP_Y) {
        const dxNet = b.x - NET_X;
        if (Math.abs(dxNet) < B_RADIUS + NET_HALF_W) {
          if (b.y < NET_TOP_Y + 8 && b.vy > 0) { b.y = NET_TOP_Y - B_RADIUS; b.vy = -Math.abs(b.vy) * 0.94; }
          else { b.x = NET_X + (dxNet >= 0 ? 1 : -1) * (B_RADIUS + NET_HALF_W + 0.5); b.vx = (dxNet >= 0 ? 1 : -1) * Math.max(2.6, Math.abs(b.vx) * 0.84); }
          b.isSpiked = false; b.squashX = 0.92; b.squashY = 1.08;
          st.hitEvent = { type: 'net', x: NET_X, y: Math.max(NET_TOP_Y, b.y), tick: st.tick };
        }
      }

      for (const { p, inp, side } of players) {
        const dx = b.x - p.x, dy = b.y - p.y, dist = Math.hypot(dx, dy), minDist = P_RADIUS + B_RADIUS;
        if (dist > 0 && dist < minDist) {
          const nx = dx / dist, ny = dy / dist;
          b.x = p.x + nx * (minDist + 0.5); b.y = p.y + ny * (minDist + 0.5);
          const isSpike = inp.spike && !p.onGround && p.spikeCd === 0;
          if (isSpike) {
            p.spikeCd = 16; p.spikeAnimT = 12;
            b.vx = (side === 1 ? 1 : -1) * 19.8 + p.vx * 0.3;
            b.vy = inp.jump ? -1.4 : 3.2;
            b.lastHit = side; b.isSpiked = true; b.squashX = 1.09; b.squashY = 0.92;
            st.hitEvent = { type: 'spike', x: b.x, y: b.y, side, tick: st.tick };
          } else {
            b.vx = nx * 8.5 + p.vx * 0.45;
            b.vy = Math.min(-12.2, ny * 12.4 - 3.0);
            b.lastHit = side; b.isSpiked = false; b.squashX = 1.06; b.squashY = 0.94;
            st.hitEvent = { type: 'normal', x: b.x, y: b.y, side, tick: st.tick };
          }
        }
      }

      const spd = Math.hypot(b.vx, b.vy);
      if (spd > 24) { b.vx = (b.vx / spd) * 24; b.vy = (b.vy / spd) * 24; }

      if (b.y >= FLOOR_Y - B_RADIUS) {
        b.y = FLOOR_Y - B_RADIUS; b.squashX = 1.09; b.squashY = 0.91;
        const wasSpiked = b.isSpiked;
        st.hitEvent = { type: 'floor', x: b.x, y: FLOOR_Y, tick: st.tick };
        if (b.x < NET_X) {
          st.score2++; st.serveSide = 2; st.lastScorer = 2;
          st.pointBanner = (wasSpiked ? '🔥 스파이크! ' : '') + m.p2.nickname + ' 득점!';
        } else {
          st.score1++; st.serveSide = 1; st.lastScorer = 1;
          st.pointBanner = (wasSpiked ? '🔥 스파이크! ' : '') + m.p1.nickname + ' 득점!';
        }
        if (this.vbRoom) { this.vbRoom.score1 = st.score1; this.vbRoom.score2 = st.score2; }

        if (st.score1 >= WIN_SCORE || st.score2 >= WIN_SCORE) {
          this.finishHostVb(st.score1 >= WIN_SCORE ? 1 : 2, 'score');
          return;
        }
        st.p1.x = 86; st.p1.y = FLOOR_Y - P_RADIUS; st.p1.vx = 0; st.p1.vy = 0; st.p1.onGround = true; st.p1.diveT = 0; st.p1.spikeAnimT = 0;
        st.p2.x = 274; st.p2.y = FLOOR_Y - P_RADIUS; st.p2.vx = 0; st.p2.vy = 0; st.p2.onGround = true; st.p2.diveT = 0; st.p2.spikeAnimT = 0;
        st.ball.x = st.serveSide === 1 ? 86 : 274; st.ball.y = 78; st.ball.vx = 0; st.ball.vy = 0; st.ball.isSpiked = false;
        st.serveReady = true; st.pauseTicks = 32;
      }
      this.broadcastVbState(st);
    }

    broadcastVbState(st) {
      this.emit({ type: 'vb_state', roomId: this.vbMatch.roomId, state: st });
      if (this.vbCh) this.vbCh.send({ type: 'broadcast', event: 'vb_state', payload: { state: st } });
    }

    async finishHostVb(winnerSide, reason) {
      const m = this.vbMatch;
      if (!m || m.ended) return;
      m.ended = true;
      if (m.timer) { clearInterval(m.timer); m.timer = null; }
      const winner = winnerSide === 1 ? m.p1 : m.p2;
      const loser = winnerSide === 1 ? m.p2 : m.p1;

      let settlement = { rewarded: false, dailyCapReached: false, dailyCount: 0, winnerDelta: 0, loserDelta: 0 };
      try {
        settlement = await this.rpc('paradise_settle_volleyball', {
          p_code: this.code,
          p_match_id: m.matchId,
          p_winner_id: winner.id,
          p_loser_id: loser.id,
        });
      } catch (e) { console.error(e); }

      const payload = {
        roomId: m.roomId,
        winnerSide,
        winnerId: winner.id,
        winnerName: winner.nickname,
        loserId: loser.id,
        loserName: loser.nickname,
        score1: m.state.score1,
        score2: m.state.score2,
        reason,
        settlement,
      };
      if (this.vbCh) this.vbCh.send({ type: 'broadcast', event: 'vb_end', payload });
      this.emit({ type: 'vb_end', ...payload });
      this.leaveVbRoom(false);
    }
  }

  // ---- Auto-select Adapter ----
  const isLocalHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  const forceSupabase = new URLSearchParams(location.search).get('mode') === 'supabase';
  if ((!isLocalHost || forceSupabase) && window.supabase) {
    return new SupabaseAdapter(
      window.SUPABASE_URL || DEFAULT_SB_URL,
      window.SUPABASE_ANON_KEY || DEFAULT_SB_KEY
    );
  }
  return new LocalServerAdapter();
})();
