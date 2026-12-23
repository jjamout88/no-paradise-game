// 도트 그래픽 렌더러 — 모든 외곽선은 동일 계열 어두운 색 사용 (순수 검정 미사용)
window.PixelArt = (function () {
  function drawSprite(ctx, grid, pal, x, y, scale = 2, flip = false) {
    const h = grid.length;
    const w = grid[0].length;
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const ch = grid[j][i];
        if (ch === '.' || !pal[ch]) continue;
        const px = flip ? (w - 1 - i) : i;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(Math.round(x + px * scale), Math.round(y + j * scale), scale, scale);
      }
    }
  }

  // 오리지널 도트 캐릭터 1: 노랑이 (작은 회계사무소 마스코트, 빨간 넥타이)
  const CHAR_BODY = [
    '....oooooo....',
    '..ooHHHHHHoo..',
    '.oHHYYYYYYHHo.',
    '.oYYYYYYYYYYo.',
    'oYYYeYYYYeYYYo',
    'oYYcYYYYYYcYYo',
    'oYYYYYmmYYYYYo',
    '.oYYYYTTYYYYo.',
    '..ooYYTTYYoo..',
    '.oYYYYTTYYYYo.',
    '.oYYYYYYYYYYo.',
    '..ooYYooYYoo..',
    '...oYYooYYo...',
    '...ooo..ooo...',
  ];

  const PAL_YELLOW = {
    o: '#9e6b14', // 어두운 황토 외곽선
    Y: '#ffd95a',
    H: '#fff1a8',
    e: '#4d330c',
    c: '#f27c6d',
    m: '#8f4c1a',
    T: '#d94343', // 빨간 넥타이
  };

  const PAL_MINT = {
    o: '#1b6959', // 어두운 청록 외곽선
    Y: '#6be5c8',
    H: '#c2fff0',
    e: '#124238',
    c: '#f08ca0',
    m: '#1d6b58',
    T: '#3b7dd8', // 파란 넥타이
  };

  const PAL_CORAL = {
    o: '#8c3530', // 어두운 코랄 외곽선
    Y: '#ff9685',
    H: '#ffd1c7',
    e: '#4f1b18',
    c: '#f7d560',
    m: '#7a2b26',
    T: '#3fb89c', // 민트 넥타이
  };

  const PAL_LAVENDER = {
    o: '#483b7a', // 어두운 보라 외곽선
    Y: '#b8a8ff',
    H: '#e2dbff',
    e: '#2c2252',
    c: '#ff9eb5',
    m: '#483b7a',
    T: '#f7d560', // 노란 넥타이
  };

  const AVATAR_PALS = [PAL_YELLOW, PAL_MINT, PAL_CORAL, PAL_LAVENDER];

  // 1. 타이틀 배너 (대형 빌딩에서 탈출해 작은 회계사무소로 오는 도트 씬)
  function drawTitleBanner(canvas, t = 0) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;

    // 밤하늘 그라데이션 (도트 밴드)
    const sky = ['#232c52', '#2b3766', '#36457a', '#485a94'];
    sky.forEach((col, i) => {
      ctx.fillStyle = col;
      ctx.fillRect(0, i * 28, W, 28);
    });

    // 별 반짝임
    const stars = [[24, 18], [72, 12], [130, 26], [190, 14], [260, 22], [318, 16], [290, 42]];
    stars.forEach(([sx, sy], idx) => {
      ctx.fillStyle = ((Math.floor(t / 20) + idx) % 2 === 0) ? '#fff1a8' : '#9eb0d1';
      ctx.fillRect(sx, sy, 3, 3);
    });

    // 왼쪽: 퇴사한 대형 빌딩
    ctx.fillStyle = '#2d3759';
    ctx.fillRect(14, 24, 62, 102);
    ctx.fillStyle = '#1d2440';
    ctx.fillRect(14, 24, 62, 3);
    ctx.fillRect(14, 24, 3, 102);
    ctx.fillRect(73, 24, 3, 102);
    for (let ry = 34; ry < 114; ry += 14) {
      for (let rx = 22; rx < 66; rx += 14) {
        ctx.fillStyle = ((rx + ry) % 28 === 0) ? '#ffd95a' : '#435280';
        ctx.fillRect(rx, ry, 8, 8);
      }
    }

    // 오른쪽: 아담한 우리 회계사무소
    ctx.fillStyle = '#c48a52';
    ctx.fillRect(230, 62, 104, 64);
    ctx.fillStyle = '#734a24'; // 어두운 갈색 외곽선
    ctx.fillRect(228, 60, 108, 4);
    ctx.fillRect(228, 60, 4, 66);
    ctx.fillRect(332, 60, 4, 66);
    // 간판
    ctx.fillStyle = '#3fb89c';
    ctx.fillRect(240, 46, 84, 16);
    ctx.fillStyle = '#1d6b58';
    ctx.fillRect(238, 44, 88, 2);
    ctx.fillRect(238, 62, 88, 2);
    ctx.fillStyle = '#fffdf5';
    ctx.font = 'bold 10px monospace';
    ctx.fillText('우리 회계사무소', 244, 58);

    // 창문 & 문
    ctx.fillStyle = '#ffe999';
    ctx.fillRect(244, 74, 32, 24);
    ctx.fillStyle = '#734a24';
    ctx.fillRect(259, 74, 2, 24);
    ctx.fillRect(244, 85, 32, 2);
    ctx.fillStyle = '#8c5a2b';
    ctx.fillRect(292, 82, 24, 44);
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(310, 102, 3, 3);

    // 땅 & 도로
    ctx.fillStyle = '#38466b';
    ctx.fillRect(0, 126, W, 30);
    ctx.fillStyle = '#252f4d';
    ctx.fillRect(0, 126, W, 3);
    for (let dx = 12; dx < W; dx += 28) {
      ctx.fillStyle = '#8a9bc2';
      ctx.fillRect(dx, 140, 14, 3);
    }

    // 달려가는 세 명의 퇴사자 도트 캐릭터
    const bob1 = Math.sin(t / 6) > 0 ? 0 : -3;
    const bob2 = Math.sin(t / 6 + 2) > 0 ? 0 : -3;
    const bob3 = Math.sin(t / 6 + 4) > 0 ? 0 : -3;
    drawSprite(ctx, CHAR_BODY, PAL_YELLOW, 96, 98 + bob1, 2, false);
    drawSprite(ctx, CHAR_BODY, PAL_MINT, 136, 98 + bob2, 2, false);
    drawSprite(ctx, CHAR_BODY, PAL_CORAL, 176, 98 + bob3, 2, false);
  }

  // 2. 사무소 메인 캔버스 (클릭 가능한 가구 핫스팟 포함)
  const OFFICE_HOTSPOTS = [
    { id: 'games', label: '오락기(미니게임)', x: 18, y: 74, w: 66, h: 78 },
    { id: 'board', label: '화이트보드(게시판)', x: 108, y: 30, w: 112, h: 58 },
    { id: 'ranking', label: '트로피장(랭킹)', x: 248, y: 44, w: 88, h: 74 },
    { id: 'chat', label: '커피존(채팅)', x: 242, y: 278, w: 98, h: 86 },
    { id: 'shop', label: '상점', x: 10, y: 282, w: 66, h: 90 },
  ];

  function drawOffice(canvas, players, latestChatMap, frame) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;

    // 벽면
    ctx.fillStyle = '#333f63';
    ctx.fillRect(0, 0, W, 118);
    ctx.fillStyle = '#252f4d';
    ctx.fillRect(0, 114, W, 4);

    // 따뜻한 나무 바닥 타일
    for (let y = 118; y < H; y += 24) {
      for (let x = 0; x < W; x += 36) {
        ctx.fillStyle = ((x / 36 + y / 24) % 2 === 0) ? '#b58352' : '#a87748';
        ctx.fillRect(x, y, 36, 24);
        ctx.fillStyle = '#855930';
        ctx.fillRect(x, y + 23, 36, 1);
      }
    }

    // [핫스팟 1] 왼쪽 오락기 (미니게임)
    ctx.fillStyle = '#4c5e94';
    ctx.fillRect(22, 78, 56, 70);
    ctx.fillStyle = '#293459';
    ctx.fillRect(20, 76, 60, 4);
    ctx.fillRect(20, 76, 4, 74);
    ctx.fillRect(76, 76, 4, 74);
    ctx.fillStyle = ((frame >> 4) % 2 === 0) ? '#7ef2d4' : '#ffd95a';
    ctx.fillRect(30, 88, 40, 26);
    ctx.fillStyle = '#e87a48';
    ctx.fillRect(32, 122, 10, 6);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(52, 122, 6, 6);
    ctx.fillStyle = '#3b7dd8';
    ctx.fillRect(62, 122, 6, 6);
    drawTag(ctx, 20, 152, '🎮 미니게임');

    // [핫스팟 2] 중앙 화이트보드 (자유게시판)
    ctx.fillStyle = '#f2ede0';
    ctx.fillRect(112, 34, 104, 50);
    ctx.fillStyle = '#5c6b94';
    ctx.fillRect(110, 32, 108, 4);
    ctx.fillRect(110, 84, 108, 4);
    ctx.fillRect(110, 32, 4, 56);
    ctx.fillRect(214, 32, 4, 56);
    // 보드 위 메모
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(122, 44, 34, 4);
    ctx.fillStyle = '#3b7dd8';
    ctx.fillRect(122, 54, 62, 4);
    ctx.fillStyle = '#3fb89c';
    ctx.fillRect(122, 64, 48, 4);
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(184, 46, 20, 18);
    drawTag(ctx, 126, 92, '📋 게시판');

    // [핫스팟 3] 오른쪽 트로피 선반 (랭킹)
    ctx.fillStyle = '#734a24';
    ctx.fillRect(252, 48, 80, 66);
    ctx.fillStyle = '#9e6b3b';
    ctx.fillRect(256, 52, 72, 26);
    ctx.fillRect(256, 84, 72, 26);
    // 금/은/동 트로피
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(266, 58, 12, 14);
    ctx.fillRect(269, 72, 6, 4);
    ctx.fillStyle = '#d4deed';
    ctx.fillRect(286, 62, 10, 10);
    ctx.fillStyle = '#e8935c';
    ctx.fillRect(306, 64, 10, 8);
    drawTag(ctx, 264, 118, '🏆 랭킹');

    // 사무실 책상 3개 (퇴사한 3인방의 자리)
    const desks = [[34, 198], [134, 198], [234, 198]];
    desks.forEach(([dx, dy]) => {
      // 책상 상판
      ctx.fillStyle = '#d6a470';
      ctx.fillRect(dx, dy, 80, 34);
      ctx.fillStyle = '#784e27';
      ctx.fillRect(dx, dy, 80, 3);
      ctx.fillRect(dx, dy + 31, 80, 3);
      ctx.fillRect(dx, dy, 3, 34);
      ctx.fillRect(dx + 77, dy, 3, 34);
      // 모니터
      ctx.fillStyle = '#334066';
      ctx.fillRect(dx + 22, dy - 12, 34, 22);
      ctx.fillStyle = '#7ef2d4';
      ctx.fillRect(dx + 26, dy - 8, 26, 14);
      // 커피잔
      ctx.fillStyle = '#fff5e0';
      ctx.fillRect(dx + 62, dy + 10, 8, 8);
      ctx.fillStyle = '#8a5228';
      ctx.fillRect(dx + 64, dy + 11, 4, 3);
    });

    // [핫스팟 5] 왼쪽 아래 상점 (슬라임 꾸미기)
    // 차양
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e8574f' : '#fff5e0';
      ctx.fillRect(12 + i * 10, 286, 10, 10);
    }
    ctx.fillStyle = '#8c3530';
    ctx.fillRect(10, 284, 64, 3);
    ctx.fillRect(10, 296, 64, 2);
    // 진열장
    ctx.fillStyle = '#734a24';
    ctx.fillRect(14, 298, 56, 40);
    ctx.fillStyle = '#9e6b3b';
    ctx.fillRect(17, 301, 50, 22);
    // 진열된 색색의 슬라임 병
    ['#6be5c8', '#ffd95a', '#b8a8ff', '#86c5f5'].forEach((c, i) => {
      const jx = 20 + i * 12;
      ctx.fillStyle = '#252f4d';
      ctx.fillRect(jx, 306, 9, 13);
      ctx.fillStyle = c;
      ctx.fillRect(jx + 1, 309, 7, 9);
      ctx.fillRect(jx + 2, 307, 5, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(jx + 2, 310, 2, 2);
    });
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(20, 328, 44, 6);
    drawTag(ctx, 16, 342, '🛒 상점');

    // [핫스팟 4] 커피 라운지 (채팅)
    ctx.fillStyle = '#5c4673';
    ctx.fillRect(246, 292, 88, 52);
    ctx.fillStyle = '#39284a';
    ctx.fillRect(244, 290, 92, 4);
    ctx.fillRect(244, 342, 92, 4);
    ctx.fillStyle = '#e0b889';
    ctx.fillRect(266, 304, 48, 26);
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(276, 310, 8, 8);
    ctx.fillRect(296, 312, 8, 8);
    drawTag(ctx, 256, 350, '💬 채팅존');

    // 접속 중인 플레이어 아바타 그리기
    const spots = [
      [58, 242],
      [158, 242],
      [258, 242],
      [110, 302],
      [176, 302],
    ];
    const list = players.length ? players : [{ id: 'me', nickname: '나' }];
    const MA = window.MonkeyAvatar;
    list.slice(0, 5).forEach((p, idx) => {
      const [bx, by] = spots[idx % spots.length];
      const bob = Math.sin(frame / 10 + idx * 1.7) > 0 ? 0 : -2;
      // 원숭이 아바타: 색은 목록 순서가 아니라 플레이어 id 기준으로 결정
      const pal = MA.palette(MA.resolveColorIndex(p));
      drawSprite(ctx, MA.OFFICE, pal, bx, by + bob - 2, 2, idx % 2 === 1);
      if (window.SlimeHats) SlimeHats.drawOnSprite(ctx, SlimeHats.resolveHat(p), MA.OFFICE, bx, by + bob - 2, 2, idx % 2 === 1);
      const cxAvatar = bx + 16; // 16px 폭 * 2배 / 2

      // 닉네임 라벨
      ctx.font = 'bold 11px monospace';
      const tw = ctx.measureText(p.nickname).width;
      const lx = Math.round(cxAvatar - tw / 2);
      ctx.fillStyle = 'rgba(26, 32, 54, 0.85)';
      ctx.fillRect(lx - 4, by + 37, tw + 8, 15);
      ctx.fillStyle = '#fffdf5';
      ctx.fillText(p.nickname, lx, by + 48);

      // 최근 채팅 말풍선
      const msg = latestChatMap[p.id];
      if (msg) {
        const shortMsg = msg.length > 10 ? msg.slice(0, 10) + '…' : msg;
        const mw = ctx.measureText(shortMsg).width;
        const mx = Math.max(8, Math.min(W - mw - 18, Math.round(cxAvatar - mw / 2)));
        const my = by - (idx % 2 === 0 ? 22 : 40);
        ctx.fillStyle = '#fffdf5';
        ctx.fillRect(mx - 5, my, mw + 10, 16);
        ctx.strokeStyle = '#394466';
        ctx.lineWidth = 2;
        ctx.strokeRect(mx - 5, my, mw + 10, 16);
        ctx.fillStyle = '#252f4d';
        ctx.fillText(shortMsg, mx, my + 12);
      }
    });
  }

  function drawTag(ctx, x, y, text) {
    ctx.font = 'bold 11px monospace';
    const w = ctx.measureText(text).width + 10;
    ctx.fillStyle = '#1f2742';
    ctx.fillRect(x, y, w, 16);
    ctx.strokeStyle = '#f7d560';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, 16);
    ctx.fillStyle = '#f7d560';
    ctx.fillText(text, x + 5, y + 12);
  }

  // 3. 도트배구 캔버스 (오리지널 캐릭터 노랑이 vs 민트이 — 피카츄/포켓몬 미사용)
  function drawVolleyball(canvas, state, p1Name, p2Name) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;
    const FLOOR_Y = 186;

    // 옥상 하늘 배경
    ctx.fillStyle = '#4e7ac7';
    ctx.fillRect(0, 0, W, 80);
    ctx.fillStyle = '#6da0e3';
    ctx.fillRect(0, 80, W, 62);
    ctx.fillStyle = '#99c7f5';
    ctx.fillRect(0, 142, W, 44);

    // 도트 구름
    ctx.fillStyle = '#f0f7ff';
    ctx.fillRect(36, 26, 44, 12);
    ctx.fillRect(44, 18, 28, 10);
    ctx.fillRect(220, 34, 52, 12);
    ctx.fillRect(232, 26, 30, 10);

    // 모래/코트 바닥
    ctx.fillStyle = '#e8c47a';
    ctx.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    ctx.fillStyle = '#b58b43';
    ctx.fillRect(0, FLOOR_Y, W, 3);

    // 네트 (중앙 x=160, top=122)
    ctx.fillStyle = '#47557a';
    ctx.fillRect(157, 122, 6, FLOOR_Y - 122);
    ctx.fillStyle = '#e8eefc';
    ctx.fillRect(156, 120, 8, 5);
    for (let ny = 128; ny < FLOOR_Y; ny += 8) {
      ctx.fillStyle = '#8d9ec4';
      ctx.fillRect(158, ny, 4, 2);
    }

    if (!state) return;

    // 그림자
    ctx.fillStyle = 'rgba(120, 85, 34, 0.35)';
    ctx.fillRect(state.p1.x - 14, FLOOR_Y + 2, 28, 4);
    ctx.fillRect(state.p2.x - 14, FLOOR_Y + 2, 28, 4);
    ctx.fillRect(state.ball.x - 8, FLOOR_Y + 2, 16, 4);

    // P1 (노랑이) & P2 (민트이)
    drawSprite(ctx, CHAR_BODY, PAL_YELLOW, state.p1.x - 14, state.p1.y - 14, 2, state.p1.dir < 0);
    drawSprite(ctx, CHAR_BODY, PAL_MINT, state.p2.x - 14, state.p2.y - 14, 2, state.p2.dir < 0);

    // 도트 배구공 (외곽선은 어두운 주황/네이비, 검정 미사용)
    const bx = Math.round(state.ball.x);
    const by = Math.round(state.ball.y);
    ctx.fillStyle = '#7d3f1d'; // 어두운 갈색 외곽선
    ctx.fillRect(bx - 10, by - 8, 20, 16);
    ctx.fillRect(bx - 8, by - 10, 16, 20);
    ctx.fillStyle = '#fff5db';
    ctx.fillRect(bx - 8, by - 8, 16, 16);
    // 회전하는 공 무늬
    const stripeOff = Math.round(Math.sin(state.ball.spin || 0) * 4);
    ctx.fillStyle = '#e87a48';
    ctx.fillRect(bx - 8, by - 2 + stripeOff, 16, 4);
    ctx.fillStyle = '#3b7dd8';
    ctx.fillRect(bx - 2 + stripeOff, by - 8, 4, 16);

    // 득점 배너
    if (state.pointBanner) {
      ctx.fillStyle = 'rgba(29, 36, 61, 0.88)';
      ctx.fillRect(72, 68, 176, 30);
      ctx.strokeStyle = '#f7d560';
      ctx.lineWidth = 2;
      ctx.strokeRect(72, 68, 176, 30);
      ctx.fillStyle = '#f7d560';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(state.pointBanner, 160, 88);
      ctx.textAlign = 'left';
    }
  }

  // 4. 모의선물 마스코트 표정 (idle / up / dn)
  function drawFuturesMascot(canvas, mood = 'idle') {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const pal = mood === 'up' ? PAL_YELLOW : mood === 'dn' ? PAL_MINT : PAL_CORAL;
    drawSprite(ctx, CHAR_BODY, pal, 8, 6, 2, false);
    if (mood === 'up') {
      ctx.fillStyle = '#e43b44';
      ctx.fillRect(34, 4, 6, 2);
      ctx.fillRect(36, 2, 2, 6);
    } else if (mood === 'dn') {
      ctx.fillStyle = '#3b7dd8';
      ctx.fillRect(34, 8, 6, 2);
    }
  }

  function drawAvatarPreview(canvas, pal, hatId) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const MA = window.MonkeyAvatar;
    const x = Math.round((canvas.width - 64) / 2), y = Math.round((canvas.height - 72) / 2) + 8;
    drawSprite(ctx, MA.OFFICE, pal, x, y, 4, false);
    if (hatId && window.SlimeHats) SlimeHats.drawOnSprite(ctx, hatId, MA.OFFICE, x, y, 4, false);
  }

  return {
    OFFICE_HOTSPOTS,
    drawTitleBanner,
    drawOffice,
    drawVolleyball,
    drawAvatarPreview,
    drawFuturesMascot,
  };
})();
