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

  // 2. 사무소 메인 캔버스 — 다마고치 스타일 (가구 핫스팟 유지 + 밥그릇 + 바닥에 싼 돈)
  const OFFICE_HOTSPOTS = [
    { id: 'games', label: '오락기(미니게임)', x: 8, y: 14, w: 64, h: 86 },
    { id: 'board', label: '화이트보드(게시판)', x: 124, y: 8, w: 110, h: 62 },
    { id: 'ranking', label: '트로피장(랭킹)', x: 286, y: 14, w: 66, h: 86 },
    { id: 'chat', label: '커피존(채팅)', x: 298, y: 108, w: 56, h: 50 },
    { id: 'shop', label: '상점', x: 4, y: 108, w: 56, h: 52 },
  ];

  // 다마고치 무대 영역
  const TAMA = { floorTop: 160, moneyTop: 270, moneyBottom: 384 };
  const MONEY_COLS = 10;
  const MONEY_ROWS = 6;

  function slotPos(slot) {
    const col = slot % MONEY_COLS;
    const row = Math.floor(slot / MONEY_COLS) % MONEY_ROWS;
    const x = 18 + col * 34 + (row % 2) * 8;
    const y = TAMA.moneyTop + row * 19;
    return [x, y];
  }

  // 돈 뭉치 (지폐 다발 + 동전). 외곽선은 같은 계열 어두운 색
  function drawMoneyPile(ctx, x, y, frame, seed) {
    const bob = ((frame >> 4) + seed) % 2 === 0 ? 0 : -1;
    y += bob;
    // 그림자
    ctx.fillStyle = 'rgba(60, 38, 18, 0.35)';
    ctx.fillRect(x + 1, y + 15, 22, 3);
    // 동전
    ctx.fillStyle = '#8a6414';
    ctx.fillRect(x + 16, y + 8, 9, 8);
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(x + 17, y + 9, 7, 6);
    ctx.fillStyle = '#fff1a8';
    ctx.fillRect(x + 18, y + 10, 2, 2);
    // 지폐 뒤장
    ctx.fillStyle = '#1d6b45';
    ctx.fillRect(x + 2, y + 1, 18, 10);
    ctx.fillStyle = '#5fd08a';
    ctx.fillRect(x + 3, y + 2, 16, 8);
    // 지폐 앞장
    ctx.fillStyle = '#1d6b45';
    ctx.fillRect(x, y + 5, 19, 11);
    ctx.fillStyle = '#7fe3a3';
    ctx.fillRect(x + 1, y + 6, 17, 9);
    ctx.fillStyle = '#c9f7d8';
    ctx.fillRect(x + 2, y + 7, 15, 1);
    // 가운데 ₩ 표시
    ctx.fillStyle = '#1d6b45';
    ctx.fillRect(x + 8, y + 8, 1, 5);
    ctx.fillRect(x + 10, y + 8, 1, 5);
    ctx.fillRect(x + 7, y + 9, 5, 1);
    ctx.fillRect(x + 7, y + 11, 5, 1);
    // 띠
    ctx.fillStyle = '#f4e7b0';
    ctx.fillRect(x + 4, y + 6, 2, 9);
    // 반짝
    if (((frame >> 3) + seed) % 5 === 0) {
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(x + 22, y - 2, 1, 5);
      ctx.fillRect(x + 20, y, 5, 1);
    }
  }

  // 뿌린 돈 뭉치 (황금 지폐 + 코랄 리본 + 반짝이). 외곽선은 같은 계열 어두운 색(검정 미사용)
  function drawScatteredMoneyPile(ctx, x, y, frame, seed) {
    const bob = ((frame >> 4) + seed) % 2 === 0 ? 0 : -1;
    y += bob;
    // 그림자
    ctx.fillStyle = 'rgba(72, 42, 16, 0.35)';
    ctx.fillRect(x + 1, y + 15, 22, 3);
    // 뒤쪽 황금 지폐
    ctx.fillStyle = '#8a5a10';
    ctx.fillRect(x + 3, y + 1, 18, 10);
    ctx.fillStyle = '#f0be38';
    ctx.fillRect(x + 4, y + 2, 16, 8);
    // 앞쪽 황금 지폐
    ctx.fillStyle = '#8a5a10';
    ctx.fillRect(x + 1, y + 5, 20, 11);
    ctx.fillStyle = '#ffd95a';
    ctx.fillRect(x + 2, y + 6, 18, 9);
    ctx.fillStyle = '#fff5b8';
    ctx.fillRect(x + 3, y + 7, 16, 1);
    // 코랄 리본 띠 + 매듭
    ctx.fillStyle = '#8f2436';
    ctx.fillRect(x + 9, y + 5, 4, 11);
    ctx.fillStyle = '#e8586a';
    ctx.fillRect(x + 10, y + 6, 2, 9);
    // 리본 윗매듭
    ctx.fillStyle = '#8f2436';
    ctx.fillRect(x + 7, y + 2, 8, 4);
    ctx.fillStyle = '#ff7b8a';
    ctx.fillRect(x + 8, y + 3, 2, 2);
    ctx.fillRect(x + 12, y + 3, 2, 2);
    ctx.fillStyle = '#e8586a';
    ctx.fillRect(x + 10, y + 3, 2, 2);
    // 반짝이 (자주 반짝여서 밥 주기 돈과 구분)
    if (((frame >> 3) + seed) % 3 === 0) {
      ctx.fillStyle = '#fff6c0';
      ctx.fillRect(x + 21, y - 2, 1, 5);
      ctx.fillRect(x + 19, y, 5, 1);
    } else if (((frame >> 3) + seed) % 3 === 1) {
      ctx.fillStyle = '#ffd45a';
      ctx.fillRect(x - 1, y + 2, 1, 3);
      ctx.fillRect(x - 2, y + 3, 3, 1);
    }
  }

  function drawBowl(ctx, x, y) {
    // 밥그릇
    ctx.fillStyle = 'rgba(60, 38, 18, 0.35)';
    ctx.fillRect(x + 2, y + 15, 30, 3);
    ctx.fillStyle = '#2b4f86';
    ctx.fillRect(x + 1, y + 6, 32, 9);
    ctx.fillRect(x + 5, y + 15, 24, 3);
    ctx.fillStyle = '#4f86d6';
    ctx.fillRect(x + 3, y + 8, 28, 5);
    ctx.fillStyle = '#a9ccff';
    ctx.fillRect(x + 4, y + 8, 6, 1);
    // 밥
    ctx.fillStyle = '#b9b2a0';
    ctx.fillRect(x + 4, y + 4, 26, 3);
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(x + 6, y + 1, 22, 4);
    ctx.fillRect(x + 10, y - 2, 14, 3);
    ctx.fillStyle = '#e6e0cf';
    ctx.fillRect(x + 8, y + 3, 3, 2);
    ctx.fillRect(x + 20, y + 2, 3, 2);
  }

  // 말풍선. text 또는 [윗줄, 아랫줄]
  // 채팅 말풍선: 여러 줄로 나눠서 보여 줌 (한 줄 최대 maxW, 최대 maxLines줄, 넘치면 끝에 …)
  function wrapBubbleText(ctx, text, maxW, maxLines) {
    ctx.font = 'bold 11px monospace';
    const src = String(text || '').replace(/\s+/g, ' ').trim();
    const lines = [];
    let cur = '';
    for (const ch of Array.from(src)) {
      if (cur && ctx.measureText(cur + ch).width > maxW) {
        // 띄어쓰기가 가까우면 거기서 줄바꿈
        const sp = cur.lastIndexOf(' ');
        if (sp > 0 && cur.length - sp <= 8) { lines.push(cur.slice(0, sp)); cur = cur.slice(sp + 1) + ch; }
        else { lines.push(cur); cur = ch; }
      } else cur += ch;
    }
    if (cur) lines.push(cur);
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      let last = kept[maxLines - 1];
      while (last && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
      kept[maxLines - 1] = last + '…';
      return kept;
    }
    return lines.length ? lines : [''];
  }

  function bubbleBox(ctx, W, cx, bottom, text) {
    const lines = Array.isArray(text) ? text : [text];
    ctx.font = 'bold 11px monospace';
    const w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 12;
    const h = lines.length * 14 + 6;
    const x = Math.max(4, Math.min(W - w - 4, Math.round(cx - w / 2)));
    const y = Math.max(3, bottom - h); // 위로 길어져도 캔버스 밖으로 안 나가게
    return { x, y, w, h, lines, cx, bottom };
  }

  // 말풍선끼리 겹치면 나중에 온 말풍선을 위로 올려서 서로 가리지 않게 함
  function avoidBubbleOverlap(boxes) {
    const placed = [];
    boxes.forEach((b) => {
      for (let guard = 0; guard < 20; guard++) {
        const hit = placed.find((o) => b.x - 3 < o.x + o.w + 3 && o.x - 3 < b.x + b.w + 3 && b.y - 3 < o.y + o.h + 3 && o.y - 3 < b.y + b.h + 3);
        if (!hit) break;
        const ny = hit.y - 3 - b.h - 3;
        if (ny < 3) break;
        b.y = ny;
      }
      placed.push(b);
    });
  }

  function drawBubble(ctx, b, accent) {
    // 말풍선 꾸미기: 색이나 모양을 착용했으면 그 모습으로. 둘 다 없으면 원래 기본 모습
    if (b.style && (b.style.color || b.style.shape) && window.SlimeBubble) {
      SlimeBubble.drawCanvasBubble(ctx, b, b.style, { fill: '#fffdf5', border: '#3b4568', text: accent || '#252f4d' });
      return;
    }
    const { x, y, w, h, lines, cx } = b;
    ctx.fillStyle = '#3b4568';
    ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#fffdf5';
    const tx = Math.max(x + 4, Math.min(x + w - 7, Math.round(cx)));
    const tailEnd = Math.max(y + h + 5, Math.min(b.bottom + 5, y + h + 40));
    if (tailEnd > y + h + 6) {
      // 위로 밀려난 말풍선은 꼬리를 길게 이어서 누구 말인지 보이게
      ctx.fillStyle = '#3b4568';
      ctx.fillRect(tx - 3, y + h, 7, tailEnd - y - h - 2);
      ctx.fillStyle = '#fffdf5';
      ctx.fillRect(tx - 1, y + h, 3, tailEnd - y - h - 3);
    } else {
      ctx.fillRect(tx - 2, y + h, 6, 3);
      ctx.fillRect(tx - 1, y + h + 3, 3, 2);
    }
    ctx.fillStyle = accent || '#252f4d';
    lines.forEach((l, i) => {
      const lw = ctx.measureText(l).width;
      ctx.fillText(l, Math.round(x + (w - lw) / 2), y + 15 + i * 14);
    });
  }

  // state: { meId, drops, feedAnim: {id, start}|null, frame }
  function drawOffice(canvas, players, latestChatMap, frame, state) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = canvas.width, H = canvas.height;
    state = state || {};
    const meId = state.meId || null;

    // 벽면 (위쪽 가구 줄 + 가운데 빈 벽)
    ctx.fillStyle = '#333f63';
    ctx.fillRect(0, 0, W, TAMA.floorTop);
    ctx.fillStyle = '#3b4870';
    for (let y = 104; y < TAMA.floorTop; y += 14) ctx.fillRect(0, y, W, 1);
    ctx.fillStyle = '#252f4d';
    ctx.fillRect(0, TAMA.floorTop - 4, W, 4);

    // 따뜻한 나무 바닥 타일
    for (let y = TAMA.floorTop; y < H; y += 24) {
      for (let x = 0; x < W; x += 36) {
        ctx.fillStyle = ((x / 36 + y / 24) % 2 === 0) ? '#b58352' : '#a87748';
        ctx.fillRect(x, y, 36, 24);
        ctx.fillStyle = '#855930';
        ctx.fillRect(x, y + 23, 36, 1);
      }
    }
    // 다마고치 러그 (슬라임 자리)
    ctx.fillStyle = '#6e3f4a';
    ctx.fillRect(58, 170, 242, 96);
    ctx.fillStyle = '#8e5260';
    ctx.fillRect(62, 174, 234, 88);
    ctx.fillStyle = '#a3626f';
    for (let x = 70; x < 292; x += 16) ctx.fillRect(x, 216, 8, 2);

    // [핫스팟 1] 왼쪽 오락기 (미니게임)
    ctx.fillStyle = '#4c5e94';
    ctx.fillRect(14, 22, 50, 60);
    ctx.fillStyle = '#293459';
    ctx.fillRect(12, 20, 54, 4);
    ctx.fillRect(12, 20, 4, 64);
    ctx.fillRect(62, 20, 4, 64);
    ctx.fillStyle = ((frame >> 4) % 2 === 0) ? '#7ef2d4' : '#ffd95a';
    ctx.fillRect(20, 30, 36, 22);
    ctx.fillStyle = '#e87a48';
    ctx.fillRect(22, 60, 9, 5);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(40, 60, 6, 5);
    ctx.fillStyle = '#3b7dd8';
    ctx.fillRect(50, 60, 6, 5);
    drawTag(ctx, 8, 86, '🎮 게임');

    // [핫스팟 2] 중앙 화이트보드 (자유게시판)
    ctx.fillStyle = '#f2ede0';
    ctx.fillRect(128, 12, 102, 44);
    ctx.fillStyle = '#5c6b94';
    ctx.fillRect(126, 10, 106, 3);
    ctx.fillRect(126, 56, 106, 3);
    ctx.fillRect(126, 10, 3, 49);
    ctx.fillRect(229, 10, 3, 49);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(136, 20, 34, 4);
    ctx.fillStyle = '#3b7dd8';
    ctx.fillRect(136, 30, 62, 4);
    ctx.fillStyle = '#3fb89c';
    ctx.fillRect(136, 40, 48, 4);
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(200, 20, 20, 18);
    drawTag(ctx, 146, 62, '📋 게시판');

    // [핫스팟 3] 오른쪽 트로피 선반 (랭킹)
    ctx.fillStyle = '#734a24';
    ctx.fillRect(290, 20, 60, 62);
    ctx.fillStyle = '#9e6b3b';
    ctx.fillRect(293, 23, 54, 26);
    ctx.fillRect(293, 53, 54, 26);
    ctx.fillStyle = '#f7d560';
    ctx.fillRect(299, 28, 11, 13);
    ctx.fillRect(302, 41, 5, 4);
    ctx.fillStyle = '#d4deed';
    ctx.fillRect(317, 32, 9, 9);
    ctx.fillStyle = '#e8935c';
    ctx.fillRect(333, 34, 9, 7);
    drawTag(ctx, 292, 86, '🏆 랭킹');

    // [핫스팟 5] 왼쪽 벽 아래 상점
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#e8574f' : '#fff5e0';
      ctx.fillRect(6 + i * 10, 110, 10, 8);
    }
    ctx.fillStyle = '#8c3530';
    ctx.fillRect(4, 108, 54, 2);
    ctx.fillRect(4, 118, 54, 2);
    ctx.fillStyle = '#734a24';
    ctx.fillRect(8, 120, 46, 22);
    ctx.fillStyle = '#9e6b3b';
    ctx.fillRect(10, 122, 42, 18);
    ['#6be5c8', '#ffd95a', '#b8a8ff', '#86c5f5'].forEach((c, i) => {
      const jx = 13 + i * 10;
      ctx.fillStyle = c;
      ctx.fillRect(jx, 127, 7, 10);
      ctx.fillRect(jx + 1, 125, 5, 2);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(jx + 1, 128, 2, 2);
    });
    drawTag(ctx, 6, 144, '🛒 상점');

    // [핫스팟 4] 오른쪽 벽 아래 커피 라운지 (채팅)
    ctx.fillStyle = '#39284a';
    ctx.fillRect(298, 110, 56, 32);
    ctx.fillStyle = '#5c4673';
    ctx.fillRect(300, 112, 52, 28);
    ctx.fillStyle = '#e0b889';
    ctx.fillRect(308, 124, 36, 12);
    ctx.fillStyle = '#fff5e0';
    ctx.fillRect(314, 120, 7, 8);
    ctx.fillRect(331, 121, 7, 8);
    drawTag(ctx, 298, 144, '💬 채팅');

    // 벽시계
    ctx.fillStyle = '#252f4d';
    ctx.fillRect(84, 112, 22, 22);
    ctx.fillStyle = '#fffdf5';
    ctx.fillRect(86, 114, 18, 18);
    ctx.fillStyle = '#394466';
    ctx.fillRect(94, 117, 2, 7);
    ctx.fillRect(94, 122, 6, 2);

    // 화분
    ctx.fillStyle = '#8c4a2a';
    ctx.fillRect(250, 140, 18, 16);
    ctx.fillStyle = '#5e3019';
    ctx.fillRect(250, 140, 18, 2);
    ctx.fillStyle = '#2f7d45';
    ctx.fillRect(252, 128, 5, 12);
    ctx.fillRect(259, 124, 5, 16);
    ctx.fillRect(264, 130, 4, 10);
    ctx.fillStyle = '#4fb368';
    ctx.fillRect(253, 129, 2, 4);
    ctx.fillRect(260, 126, 2, 5);

    // 플레이어 정렬: 내가 맨 앞(가운데), 나머지는 양옆
    const MA = window.MonkeyAvatar;
    let list = players.length ? players.slice() : [{ id: meId || 'me', nickname: '나' }];
    if (meId && !list.some((p) => p.id === meId)) list.unshift({ id: meId, nickname: '나' });
    const mine = meId ? list.find((p) => p.id === meId) : list[0];
    const others = list.filter((p) => p !== mine);
    const slots = [[163, 206]];
    const sideSlots = [[92, 214], [236, 214], [62, 176], [266, 176], [128, 172], [200, 172]];
    const placed = [{ p: mine, x: slots[0][0], y: slots[0][1], me: true }];
    others.slice(0, 6).forEach((p, i) => placed.push({ p, x: sideSlots[i][0], y: sideSlots[i][1], me: false }));

    // 밥그릇 (내 슬라임 앞)
    drawBowl(ctx, 166, 250);

    // 바닥에 싼 돈 + 뿌린 돈
    const drops = Array.isArray(state.drops) ? state.drops : [];
    const hitBoxes = [];
    drops.forEach((d) => {
      const [x, y] = slotPos(Number(d.slot) || 0);
      const isScatter = d.kind === 'scatter';
      if (isScatter) drawScatteredMoneyPile(ctx, x, y, frame, Number(d.id) || 0);
      else drawMoneyPile(ctx, x, y, frame, Number(d.id) || 0);
      // 금액 라벨
      ctx.font = 'bold 9px monospace';
      const label = '₩' + d.amount;
      const lw = ctx.measureText(label).width;
      const lx = x + 12 - Math.round(lw / 2);
      if (isScatter) {
        ctx.fillStyle = '#8a5a10';
        ctx.fillRect(lx - 3, y + 16, lw + 6, 13);
        ctx.fillStyle = d.ownerId === meId ? '#4a2335' : '#3a2a12';
        ctx.fillRect(lx - 2, y + 17, lw + 4, 11);
        ctx.fillStyle = d.ownerId === meId ? '#ffb3c6' : '#ffe680';
        ctx.fillText(label, lx, y + 26);
      } else {
        ctx.fillStyle = 'rgba(26, 32, 54, 0.85)';
        ctx.fillRect(lx - 2, y + 17, lw + 4, 11);
        ctx.fillStyle = d.ownerId === meId ? '#f7d560' : '#bfe3ff';
        ctx.fillText(label, lx, y + 26);
      }
      hitBoxes.push({ id: d.id, kind: isScatter ? 'scatter' : 'feed', ownerId: d.ownerId, x: x - 6, y: y - 6, w: 36, h: 36 });
    });
    canvas._moneyHits = hitBoxes;

    // 슬라임 그리기 (다른 유저 먼저, 내가 위에)
    const order = placed.slice().reverse();
    const bubblesLater = [];
    order.forEach((it) => {
      const idx = placed.indexOf(it);
      const scale = it.me ? 3 : 2;
      const size = 16 * scale;
      const bx = Math.round(it.x - size / 2);
      let bob = Math.sin(frame / 10 + idx * 1.7) > 0 ? 0 : -2;
      // 밥 먹고 통통 튀는 연출
      if (state.feedAnim && state.feedAnim.id === it.p.id) {
        const dt = frame - state.feedAnim.start;
        if (dt >= 0 && dt < 40) bob -= Math.round(Math.abs(Math.sin(dt / 3)) * 8);
      }
      const by = it.y - 18 * scale + bob;
      const flip = !it.me && it.x > 179;
      const pal = MA.palette(MA.resolveColorIndex(it.p));
      // 그림자
      ctx.fillStyle = 'rgba(60, 38, 18, 0.3)';
      ctx.fillRect(bx + 4, it.y - 3, size - 8, 3);
      drawSprite(ctx, MA.OFFICE, pal, bx, by, scale, flip);
      if (window.SlimeHats) SlimeHats.drawOnSprite(ctx, SlimeHats.resolveHat(it.p), MA.OFFICE, bx, by, scale, flip);
      if (window.SlimeDecor) SlimeDecor.drawOnSprite(ctx, SlimeDecor.resolveDecor(it.p), MA.OFFICE, bx, by, scale, flip);

      // 닉네임 라벨
      ctx.font = 'bold 11px monospace';
      const name = it.p.nickname + (it.me && meId ? '' : '');
      const tw = ctx.measureText(name).width;
      const lx = Math.round(it.x - tw / 2);
      const ly = it.y + 2;
      ctx.fillStyle = it.me ? 'rgba(90, 62, 16, 0.9)' : 'rgba(26, 32, 54, 0.85)';
      ctx.fillRect(lx - 4, ly, tw + 8, 15);
      ctx.fillStyle = it.me ? '#ffe58a' : '#fffdf5';
      ctx.fillText(name, lx, ly + 11);

      const topY = it.y - 18 * scale - 4;
      const msg = latestChatMap && latestChatMap[it.p.id];
      if (msg) {
        bubblesLater.push({ x: it.x, y: topY, me: it.me, text: wrapBubbleText(ctx, msg, it.me ? 200 : 120, it.me ? 4 : 4), style: window.SlimeBubble ? SlimeBubble.resolve(it.p) : null });
      }
    });
    // 내 말풍선 자리를 먼저 잡고, 다른 사람 말풍선은 겹치면 위로 올림
    const ordered = bubblesLater.filter((b) => b.me).concat(bubblesLater.filter((b) => !b.me));
    const boxes = ordered.map((b) => Object.assign(bubbleBox(ctx, W, b.x, b.y, b.text), { me: b.me, style: b.style }));
    avoidBubbleOverlap(boxes);
    boxes.slice().reverse().forEach((b) => drawBubble(ctx, b));

    // 다른 유저가 더 있으면 표시
    if (others.length > 6) {
      ctx.font = 'bold 10px monospace';
      ctx.fillStyle = '#fffdf5';
      ctx.fillText('+' + (others.length - 6) + '명', 300, 170);
    }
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

  function drawAvatarPreview(canvas, pal, hatId, decorId) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const MA = window.MonkeyAvatar;
    const x = Math.round((canvas.width - 64) / 2), y = Math.round((canvas.height - 72) / 2) + 8;
    drawSprite(ctx, MA.OFFICE, pal, x, y, 4, false);
    if (hatId && window.SlimeHats) SlimeHats.drawOnSprite(ctx, hatId, MA.OFFICE, x, y, 4, false);
    if (decorId && window.SlimeDecor) SlimeDecor.drawOnSprite(ctx, decorId, MA.OFFICE, x, y, 4, false);
  }

  // 채팅 아바타용 미니 픽셀 슬라임 (34x34 캔버스, 모자·장식 포함)
  function drawMiniSlime(canvas, player) {
    if (!canvas || !window.MonkeyAvatar) return;
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const MA = window.MonkeyAvatar;
    const p = (player && typeof player === 'object') ? player : { id: player };
    const pal = MA.palette(MA.resolveColorIndex(p));
    const scale = 2;
    const x = Math.round((canvas.width - 16 * scale) / 2);
    const y = Math.round((canvas.height - 18 * scale) / 2) + 1;
    drawSprite(ctx, MA.OFFICE, pal, x, y, scale, false);
    const hatId = window.SlimeHats ? SlimeHats.resolveHat(p) : null;
    if (hatId && window.SlimeHats) SlimeHats.drawOnSprite(ctx, hatId, MA.OFFICE, x, y, scale, false);
    const decorId = window.SlimeDecor ? SlimeDecor.resolveDecor(p) : null;
    if (decorId && window.SlimeDecor) SlimeDecor.drawOnSprite(ctx, decorId, MA.OFFICE, x, y, scale, false);
  }

  return {
    OFFICE_HOTSPOTS,
    slotPos,
    drawTitleBanner,
    drawOffice,
    drawVolleyball,
    drawAvatarPreview,
    drawMiniSlime,
    drawFuturesMascot,
  };
})();
