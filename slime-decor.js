// 슬라임 장식 — 상점 장식 뽑기 (안경 6색 + 선글라스 6색 = 12종, 4랭크)
// 장식은 슬라임 얼굴의 눈 위치를 찾아서 눈 위에 그림. 모자와 같이 쓸 수 있고, 안경/선글라스는 한 번에 하나만.
// 외곽선(프레임의 어두운 톤)은 같은 색 계열의 어두운 색. 순수 검정 없음.
window.SlimeDecor = (function () {
  const RANKS = (window.SlimeHats && SlimeHats.RANKS) || {
    normal: { key: 'normal', label: '일반', chance: 60, color: '#c9d3ea' },
    rare:   { key: 'rare',   label: '희귀', chance: 27, color: '#6fb4ff' },
    epic:   { key: 'epic',   label: '영웅', chance: 10, color: '#c79bff' },
    legend: { key: 'legend', label: '전설', chance: 3,  color: '#ffd45a' },
  };
  const RANK_ORDER = ['normal', 'rare', 'epic', 'legend'];

  // type: glasses = 테만 있는 안경(눈이 보임), sun = 렌즈가 막힌 선글라스
  // frame: 테 색, edge: 테의 어두운 톤(아래쪽 테), lens: 선글라스 렌즈 색, lensHi: 렌즈 반짝임
  const DECORS = [
    // ---------- 일반 (6) ----------
    { id: 'glasses_black', name: '검정 안경', rank: 'normal', type: 'glasses', frame: '#4a4f6a', edge: '#2a2d42' },
    { id: 'glasses_brown', name: '갈색 안경', rank: 'normal', type: 'glasses', frame: '#a86a3c', edge: '#6a3e1e' },
    { id: 'glasses_blue',  name: '파란 안경', rank: 'normal', type: 'glasses', frame: '#3f78dc', edge: '#1d3a78' },
    { id: 'sun_black', name: '검정 선글라스', rank: 'normal', type: 'sun', frame: '#4a4f6a', edge: '#2a2d42', lens: '#343850', lensHi: '#8a90b0' },
    { id: 'sun_brown', name: '갈색 선글라스', rank: 'normal', type: 'sun', frame: '#a86a3c', edge: '#6a3e1e', lens: '#6e4526', lensHi: '#c8966a' },
    { id: 'sun_blue',  name: '파란 선글라스', rank: 'normal', type: 'sun', frame: '#3f78dc', edge: '#1d3a78', lens: '#2a4f9e', lensHi: '#9cc4ff' },
    // ---------- 희귀 (3) ----------
    { id: 'glasses_red',    name: '빨간 안경', rank: 'rare', type: 'glasses', frame: '#e8403f', edge: '#7a1c22' },
    { id: 'glasses_purple', name: '보라 안경', rank: 'rare', type: 'glasses', frame: '#8a5ad0', edge: '#3a2666' },
    { id: 'sun_red', name: '빨간 선글라스', rank: 'rare', type: 'sun', frame: '#e8403f', edge: '#7a1c22', lens: '#9e2430', lensHi: '#ffb0a8' },
    // ---------- 영웅 (2) ----------
    { id: 'glasses_gold', name: '금테 안경', rank: 'epic', type: 'glasses', frame: '#ffd23a', edge: '#8a5a10', shine: '#fff6c0' },
    { id: 'sun_gold', name: '금테 선글라스', rank: 'epic', type: 'sun', frame: '#ffd23a', edge: '#8a5a10', shine: '#fff6c0', lens: '#5a4418', lensHi: '#fff0a0' },
    // ---------- 전설 (1) ----------
    { id: 'sun_rainbow', name: '무지개 선글라스', rank: 'legend', type: 'sun', rainbow: true, frame: '#ff6a6a', edge: '#5a3a78', lens: '#3a2e5a', lensHi: '#ffffff' },
  ];
  const RAINBOW = ['#ff6a6a', '#ffb84a', '#ffe860', '#5ad07a', '#5aa8f0', '#b07af0'];
  const RAINBOW_DARK = ['#9e2e2e', '#a86a1e', '#a8901e', '#2a7a44', '#2a5a9e', '#6a3a9e'];

  const BY_ID = {};
  DECORS.forEach((d) => { BY_ID[d.id] = d; });
  function get(id) { return id && BY_ID[id] ? BY_ID[id] : null; }
  function rankOf(id) { const d = get(id); return d ? RANKS[d.rank] : null; }

  // 눈 찾기: 스프라이트에서 눈(e)과 눈 반짝임(w) 덩어리를 찾아 왼쪽/오른쪽으로 나눔
  function findEyes(grid) {
    if (!grid || !grid.length) return null;
    const H = grid.length, W = grid[0].length;
    const seen = [];
    for (let j = 0; j < H; j++) seen.push(new Array(W).fill(false));
    const isEye = (j, i) => i >= 0 && i < W && j >= 0 && j < H && (grid[j][i] === 'e' || grid[j][i] === 'w');
    const blobs = [];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      if (seen[j][i] || !isEye(j, i)) continue;
      const st = [[j, i]]; seen[j][i] = true;
      const b = { x0: i, x1: i, y0: j, y1: j, n: 0 };
      while (st.length) {
        const [y, x] = st.pop(); b.n++;
        b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.y0 = Math.min(b.y0, y); b.y1 = Math.max(b.y1, y);
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (isEye(y + dy, x + dx) && !seen[y + dy][x + dx]) { seen[y + dy][x + dx] = true; st.push([y + dy, x + dx]); }
        }
      }
      blobs.push(b);
    }
    if (!blobs.length) return null;
    blobs.sort((a, b) => a.x0 - b.x0);
    // 덩어리가 붙어 하나면 반으로 나눔
    if (blobs.length === 1) {
      const b = blobs[0];
      const mid = Math.floor((b.x0 + b.x1) / 2);
      return { L: { x0: b.x0, x1: mid, y0: b.y0, y1: b.y1 }, R: { x0: mid + 1, x1: b.x1, y0: b.y0, y1: b.y1 }, W };
    }
    // 가장 왼쪽 덩어리와 가장 오른쪽 덩어리
    return { L: blobs[0], R: blobs[blobs.length - 1], W };
  }

  // 장식 픽셀 목록 (스프라이트 칸 좌표, 뒤집기 전 기준)
  function pixels(d, grid) {
    const eyes = findEyes(grid);
    if (!eyes) return [];
    const W = eyes.W;
    const out = [];
    const put = (x, y, c) => { if (c && x >= 0 && x < W && y >= 0) out.push([x, y, c]); };
    const lenses = [eyes.L, eyes.R];
    const frames = lenses.map((e) => ({ x0: e.x0 - 1, x1: e.x1 + 1, y0: e.y0 - 1, y1: e.y1 + 1, e }));
    const spanX0 = frames[0].x0, spanX1 = frames[1].x1;
    const rainIdx = (x) => Math.floor(((x - spanX0) / Math.max(1, spanX1 - spanX0 + 1)) * RAINBOW.length) % RAINBOW.length;
    const frameAt = (x) => d.rainbow ? RAINBOW[rainIdx(x)] : d.frame;
    const edgeAt = (x) => d.rainbow ? RAINBOW_DARK[rainIdx(x)] : d.edge;

    frames.forEach((f, k) => {
      const { x0, x1, y0, y1 } = f;
      if (d.type === 'sun') {
        // 렌즈 채우기
        for (let y = y0 + 1; y < y1; y++) for (let x = x0 + 1; x < x1; x++) put(x, y, d.lens);
        // 렌즈 반짝임 (왼쪽 위에 대각선 두 칸)
        put(x0 + 1, y0 + 2, d.lensHi);
        if (y1 - y0 >= 4) put(x0 + 2, y0 + 1, d.lensHi);
      }
      // 위 테
      for (let x = x0; x <= x1; x++) put(x, y0, frameAt(x));
      // 아래 테 (어두운 톤)
      for (let x = x0; x <= x1; x++) put(x, y1, edgeAt(x));
      // 옆 테
      for (let y = y0 + 1; y < y1; y++) { put(x0, y, frameAt(x0)); put(x1, y, frameAt(x1)); }
      // 금테 반짝임
      if (d.shine) put(x0 + 1, y0, d.shine);
      // 안경다리: 바깥쪽으로 한 칸
      const armY = y0 + 1;
      if (k === 0) put(x0 - 1, armY, edgeAt(x0 - 1));
      else put(x1 + 1, armY, edgeAt(x1 + 1));
    });
    // 브리지 (두 렌즈 사이)
    const bx0 = frames[0].x1 + 1, bx1 = frames[1].x0 - 1;
    const by = frames[0].y0 + 1;
    for (let x = bx0; x <= bx1; x++) put(x, by, frameAt(x));
    return out;
  }

  // 스프라이트 위에 장식 그리기. (x, y) = 스프라이트 왼쪽 위, scale = 1칸 픽셀 수
  function drawOnSprite(ctx, decorId, grid, x, y, scale, flip) {
    const d = get(decorId);
    if (!d || !grid) return;
    const gw = grid[0].length;
    pixels(d, grid).forEach(([gx, gy, c]) => {
      const px = flip ? gw - 1 - gx : gx;
      ctx.fillStyle = c;
      ctx.fillRect(Math.round(x + px * scale), Math.round(y + gy * scale), Math.ceil(scale), Math.ceil(scale));
    });
  }
  // 가운데 기준(cx, cy)으로 그린 스프라이트용
  function drawOnCentered(ctx, decorId, grid, cx, cy, scale, flip) {
    drawOnSprite(ctx, decorId, grid, cx - (grid[0].length * scale) / 2, cy - (grid.length * scale) / 2, scale, flip);
  }
  // 장식만 그리기 (상점 보유 목록용). 사무소 슬라임 모양 기준으로 얼굴 부분만.
  function drawAlone(ctx, decorId, cx, cy, scale) {
    const MA = window.MonkeyAvatar;
    if (!MA) return;
    const g = MA.OFFICE;
    drawOnSprite(ctx, decorId, g, cx - (g[0].length * scale) / 2, cy - 12.5 * scale, scale, false);
  }

  // 장착 장식 결정: 플레이어 정보 decor > 이 기기 저장값
  // localStorage['paradise_avatar_decors'] = { [playerId]: { decor: id|null, owned: [ids] } }
  function stored(id) {
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_decors') || '{}');
      return obj && obj[id] ? obj[id] : null;
    } catch (_) { return null; }
  }
  function resolveDecor(player) {
    const p = (player && typeof player === 'object') ? player : { id: player };
    if (p.decor !== undefined && p.decor !== null) return p.decor === '' || p.decor === 'none' ? null : p.decor;
    const id = p.id !== undefined && p.id !== null ? String(p.id) : '';
    const st = id ? stored(id) : null;
    if (st && st.decor !== undefined) return st.decor || null;
    return null;
  }

  return { DECORS, RANKS, RANK_ORDER, get, rankOf, findEyes, drawOnSprite, drawOnCentered, drawAlone, resolveDecor, stored };
})();
