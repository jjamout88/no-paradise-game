// 도트배구 컴퓨터 대전 (1인 모드) — 온라인 1v1과 같은 물리 규칙을 브라우저에서 30Hz로 돌린다.
// 플레이어 = 왼쪽(P1), 컴퓨터 = 오른쪽(P2). 서버 정산 없음(캐쉬 변동 없음).
window.VolleyCpu = (function () {
  const COURT_W = 360, FLOOR_Y = 236, NET_X = 180, NET_TOP_Y = 140, NET_HALF_W = 5;
  const P_RADIUS = 25, B_RADIUS = 15, WIN_SCORE = 7;
  const BALL_G = 0.25;
  const CPU_NAME = '컴퓨터';

  // 난이도별 성격 (perfect도 useless도 아니게)
  const LEVELS = {
    easy:   { label: '쉬움',   speed: 3.3, react: 13, err: 30, spikeChance: 0.30, mistake: 0.18, whiff: 0.26, predict: 0.55, serveDelay: 0, serveFail: 0.35 },
    normal: { label: '보통',   speed: 4.2, react: 8,  err: 13, spikeChance: 0.60, mistake: 0.07, whiff: 0.07, predict: 0.85, serveDelay: 0, serveFail: 0.15 },
    hard:   { label: '어려움', speed: 4.7, react: 4,  err: 6,  spikeChance: 0.82, mistake: 0.02, whiff: 0.0, predict: 1.0, serveDelay: 0, serveFail: 0.04 },
  };

  function createState(serveSide) {
    return {
      tick: 0,
      p1: { x: 86, y: FLOOR_Y - P_RADIUS, vx: 0, vy: 0, onGround: true, spikeCd: 0, spikeAnimT: 0, diveT: 0, diveDir: 1, dir: 1 },
      p2: { x: 274, y: FLOOR_Y - P_RADIUS, vx: 0, vy: 0, onGround: true, spikeCd: 0, spikeAnimT: 0, diveT: 0, diveDir: -1, dir: -1 },
      ball: { x: serveSide === 1 ? 86 : 274, y: 78, vx: 0, vy: 0, spin: 0, lastHit: 0, isSpiked: false, squashX: 1, squashY: 1 },
      score1: 0, score2: 0, serveSide, serveDone: false, serveReady: true, lastScorer: 0,
      pauseTicks: 26, pointBanner: '컴퓨터 대전 시작! 화이팅!', hitEvent: null,
    };
  }

  // 공이 특정 높이에 도달하는 x 위치 예측 (중력 포함, 벽 반사 근사)
  function predictX(b, targetY, maxSteps) {
    let x = b.x, y = b.y, vx = b.vx, vy = b.vy;
    for (let i = 0; i < (maxSteps || 240); i++) {
      vy += BALL_G; x += vx; y += vy;
      if (x < B_RADIUS + 4) { x = B_RADIUS + 4; vx = Math.abs(vx) * 0.88; }
      if (x > COURT_W - B_RADIUS - 4) { x = COURT_W - B_RADIUS - 4; vx = -Math.abs(vx) * 0.88; }
      if (y < B_RADIUS + 4) { y = B_RADIUS + 4; vy = Math.abs(vy) * 0.82; }
      // 네트
      if (y + B_RADIUS > NET_TOP_Y && Math.abs(x - NET_X) < B_RADIUS + NET_HALF_W) {
        if (y < NET_TOP_Y + 8 && vy > 0) { y = NET_TOP_Y - B_RADIUS; vy = -Math.abs(vy) * 0.78; }
        else { const s = x >= NET_X ? 1 : -1; x = NET_X + s * (B_RADIUS + NET_HALF_W + 0.5); vx = s * Math.max(2.6, Math.abs(vx) * 0.85); }
      }
      if (vy > 0 && y >= targetY) return x;
      if (y >= FLOOR_Y - B_RADIUS) return x;
    }
    return x;
  }

  class CpuAI {
    constructor(level) {
      this.cfg = LEVELS[level] || LEVELS.normal;
      this.target = 274;
      this.err = 0;
      this.willSpike = false;
      this.mistakeTick = 0;
      this.seenHit = -1;
    }
    think(st) {
      const me = st.p2, b = st.ball, inp = { left: false, right: false, jump: false, spike: false };
      const cfg = this.cfg;
      if (st.pauseTicks > 0) { this.target = 274; return inp; }

      // 반응 지연: react 틱마다 목표를 갱신
      if (st.tick % cfg.react === 0) {
        const onMySide = b.x > NET_X - 10;
        const coming = b.vx > -0.3;
        if (onMySide || coming) {
          // 받을 높이: 점프해서 때릴 수 있는 높이 근처
          const hitY = FLOOR_Y - P_RADIUS - 10;
          let tx = predictX(b, hitY);
          if (cfg.predict < 1) tx = tx * cfg.predict + b.x * (1 - cfg.predict);
          this.err = (Math.random() * 2 - 1) * cfg.err;
          this.willSpike = Math.random() < cfg.spikeChance;
          this.mistakeTick = Math.random() < cfg.mistake ? 14 : 0;
          this.target = tx + this.err;
        } else {
          this.target = 274; // 상대 코트면 가운데로 복귀
        }
      }
      if (this.mistakeTick > 0) { this.mistakeTick--; return inp; } // 가끔 멍 때림
      // 가끔 공을 놓침: 공이 컴퓨터 코트로 새로 넘어오면 일정 확률로 그 공이 다시 넘어갈 때까지 가만히 있음
      const ballOnCpu = b.x > NET_X;
      if (ballOnCpu && !this.wasOnCpu) { this.whiffing = Math.random() < (cfg.whiff || 0); }
      this.wasOnCpu = ballOnCpu;
      if (this.whiffing && ballOnCpu && !(st.serveSide === 2 && !st.serveDone)) return inp;
      // 컴퓨터 서브: 공 바로 밑에 붙어 있다가 공이 내려오면 점프 + 스파이크로 넘김
      if (st.serveSide === 2 && !st.serveDone && b.x > NET_X) {
        this.serveWait = (this.serveWait || 0) + 1;
        const delay = cfg.serveDelay || 0;
        if (this.serveWait < delay) return inp;
        const sdx = b.x + 12 - me.x; // 공보다 살짝 오른쪽에 서서 네트 쪽으로 넘김
        if (sdx > 3) inp.right = true; else if (sdx < -3) inp.left = true;
        if (me.onGround && b.vy >= 0 && b.y > 95 && Math.abs(sdx) < 12) inp.jump = true;
        if (!me.onGround && Math.abs(sdx) < 36 && b.y > me.y - 75) inp.spike = Math.random() > (cfg.serveFail || 0);
        return inp;
      }
      this.serveWait = 0;

      const minX = NET_X + NET_HALF_W + P_RADIUS + 3, maxX = COURT_W - P_RADIUS - 6;
      const tx = Math.max(minX, Math.min(maxX, this.target));
      const dx = tx - me.x;
      // 공 바로 아래보다 약간 오른쪽에 서서 네트 쪽으로 받아넘기기
      if (dx > 5) inp.right = true;
      else if (dx < -5) inp.left = true;

      const ddx = b.x - me.x, ddy = b.y - me.y;
      const near = Math.hypot(ddx, ddy) < P_RADIUS + B_RADIUS + 34;
      const ballOnMySide = b.x > NET_X - 6;
      if (me.onGround && ballOnMySide && near && b.y < me.y - 18 && b.vy > -2) {
        inp.jump = true;
      }
      if (!me.onGround && ballOnMySide && Math.hypot(ddx, ddy) < P_RADIUS + B_RADIUS + 16 && this.willSpike && me.spikeCd === 0) {
        inp.spike = true;
        // 네트 가까이서 높이 떴을 때만 스매시, 아니면 그냥 점프 타격
        if (me.x - NET_X > 70) inp.spike = Math.random() < 0.4;
      }
      // 낮게 깔리는 공이 멀리 떨어지면 가끔 다이브
      if (me.onGround && ballOnMySide && b.y > FLOOR_Y - 60 && b.vy > 0 && Math.abs(ddx) > 30 && Math.abs(ddx) < 90 && Math.random() < 0.25) {
        inp.spike = true;
        if (ddx > 0) inp.right = true; else inp.left = true;
      }
      return inp;
    }
  }

  // 온라인 물리와 동일한 1틱 진행. 끝나면 승자 side(1/2)를 반환.
  function step(st, inp1, inp2, p1Name, p2Name) {
    st.tick++;
    st.ball.squashX += (1 - st.ball.squashX) * 0.28;
    st.ball.squashY += (1 - st.ball.squashY) * 0.28;
    if (st.pauseTicks > 0) {
      st.pauseTicks--;
      if (st.pauseTicks === 0) { st.pointBanner = ''; st.serveReady = false; }
      return 0;
    }
    const players = [
      { p: st.p1, inp: inp1, minX: P_RADIUS + 6, maxX: NET_X - NET_HALF_W - P_RADIUS - 3, side: 1 },
      { p: st.p2, inp: inp2, minX: NET_X + NET_HALF_W + P_RADIUS + 3, maxX: COURT_W - P_RADIUS - 6, side: 2 },
    ];
    for (const { p, inp, minX, maxX } of players) {
      if (p.diveT > 0) { p.diveT--; p.vx = p.diveDir * 7.6; }
      else {
        p.vx = 0;
        if (inp.left) { p.vx -= 4.7; p.dir = -1; }
        if (inp.right) { p.vx += 4.7; p.dir = 1; }
        if (inp.spike && p.onGround && p.spikeCd === 0 && (inp.left || inp.right)) {
          p.diveT = 10; p.diveDir = inp.right ? 1 : -1; p.dir = p.diveDir;
          p.vy = -3.4; p.onGround = false; p.spikeCd = 20;
          st.hitEvent = { type: 'dive', x: p.x, y: FLOOR_Y, dir: p.diveDir, tick: st.tick };
        }
      }
      if (inp.jump && p.onGround && p.diveT === 0) { p.vy = -10.8; p.onGround = false; }
      p.vy += 0.50; p.x += p.vx; p.y += p.vy;
      if (p.x < minX) p.x = minX;
      if (p.x > maxX) p.x = maxX;
      if (p.y >= FLOOR_Y - P_RADIUS) { p.y = FLOOR_Y - P_RADIUS; p.vy = 0; p.onGround = true; }
      if (p.spikeCd > 0) p.spikeCd--;
      if (p.spikeAnimT > 0) p.spikeAnimT--;
    }
    // 컴퓨터는 난이도별 이동 속도 제한
    if (st.cpuSpeed && Math.abs(st.p2.vx) > st.cpuSpeed && st.p2.diveT === 0) {
      const over = Math.abs(st.p2.vx) - st.cpuSpeed;
      st.p2.x -= Math.sign(st.p2.vx) * over;
      st.p2.vx = Math.sign(st.p2.vx) * st.cpuSpeed;
    }

    const b = st.ball;
    if (b.x < NET_X - 20) st.serveDone = true;
    b.vy += 0.25; b.x += b.vx; b.y += b.vy; b.spin += b.vx * 0.065;
    if (b.x < B_RADIUS + 4) { b.x = B_RADIUS + 4; b.vx = Math.abs(b.vx) * 0.88; b.squashX = 0.93; b.squashY = 1.07; }
    if (b.x > COURT_W - B_RADIUS - 4) { b.x = COURT_W - B_RADIUS - 4; b.vx = -Math.abs(b.vx) * 0.88; b.squashX = 0.93; b.squashY = 1.07; }
    if (b.y < B_RADIUS + 4) { b.y = B_RADIUS + 4; b.vy = Math.abs(b.vy) * 0.82; b.squashX = 1.06; b.squashY = 0.94; }
    if (b.y + B_RADIUS > NET_TOP_Y) {
      const dxNet = b.x - NET_X;
      if (Math.abs(dxNet) < B_RADIUS + NET_HALF_W) {
        if (b.y < NET_TOP_Y + 8 && b.vy > 0) { b.y = NET_TOP_Y - B_RADIUS; b.vy = -Math.abs(b.vy) * 0.78; }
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
        // 같은 쪽이 방금 친 공이 아직 겹쳐 있으면 다시 치지 않음 (스파이크가 다음 틱 일반 타격으로 덮이는 문제 방지)
        if (b.lastHit === side && st.tick - (b.hitTick == null ? -99 : b.hitTick) < 10 && !(inp.spike && !p.onGround && p.spikeCd === 0)) continue;
        const isSpike = inp.spike && !p.onGround && p.spikeCd === 0;
        if (isSpike) {
          p.spikeCd = 16; p.spikeAnimT = 12;
          b.vx = (side === 1 ? 1 : -1) * 15.8 + p.vx * 0.3;
          b.vy = inp.jump ? -1.4 : 3.2;
          b.hitTick = st.tick;
          b.lastHit = side; b.isSpiked = true; b.squashX = 1.09; b.squashY = 0.92;
          st.hitEvent = { type: 'spike', x: b.x, y: b.y, side, tick: st.tick };
        } else {
          b.vx = nx * 6.8 + p.vx * 0.45;
          b.vy = Math.min(-8.4, ny * 8.8 - 2.2);
          b.hitTick = st.tick;
          b.lastHit = side; b.isSpiked = false; b.squashX = 1.06; b.squashY = 0.94;
          st.hitEvent = { type: 'normal', x: b.x, y: b.y, side, tick: st.tick };
        }
      }
    }
    const spd = Math.hypot(b.vx, b.vy);
    if (spd > 19.5) { b.vx = (b.vx / spd) * 19.5; b.vy = (b.vy / spd) * 19.5; }

    if (b.y >= FLOOR_Y - B_RADIUS) {
      b.y = FLOOR_Y - B_RADIUS; b.squashX = 1.09; b.squashY = 0.91;
      const wasSpiked = b.isSpiked;
      st.hitEvent = { type: 'floor', x: b.x, y: FLOOR_Y, tick: st.tick };
      if (b.x < NET_X) { st.score2++; st.serveSide = 2; st.lastScorer = 2; st.pointBanner = (wasSpiked ? '🔥 스파이크! ' : '') + p2Name + ' 득점!'; }
      else { st.score1++; st.serveSide = 1; st.lastScorer = 1; st.pointBanner = (wasSpiked ? '🔥 스파이크! ' : '') + p1Name + ' 득점!'; }
      if (st.score1 >= WIN_SCORE || st.score2 >= WIN_SCORE) return st.score1 >= WIN_SCORE ? 1 : 2;
      st.p1.x = 86; st.p1.y = FLOOR_Y - P_RADIUS; st.p1.vx = 0; st.p1.vy = 0; st.p1.onGround = true; st.p1.diveT = 0; st.p1.spikeAnimT = 0;
      st.p2.x = 274; st.p2.y = FLOOR_Y - P_RADIUS; st.p2.vx = 0; st.p2.vy = 0; st.p2.onGround = true; st.p2.diveT = 0; st.p2.spikeAnimT = 0;
      st.ball.x = st.serveSide === 1 ? 86 : 274; st.ball.y = 78; st.ball.vx = 0; st.ball.vy = 0; st.ball.isSpiked = false; st.ball.lastHit = 0; st.serveDone = false;
      st.serveReady = true; st.pauseTicks = 32;
    }
    return 0;
  }

  return { LEVELS, CPU_NAME, createState, step, CpuAI, predictX };
})();
