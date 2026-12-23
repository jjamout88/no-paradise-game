// 슬라임 모자 — 상점 모자 뽑기 (30종, 4랭크)
// 모자 그림은 16칸 폭 기준. 슬라임 머리 꼭대기 가운데에 맞춰 얹는다.
// 외곽선(o)은 같은 색 계열의 어두운 색. 순수 검정 없음.
window.SlimeHats = (function () {
  const RANKS = {
    normal: { key: 'normal', label: '일반', chance: 60, color: '#c9d3ea' },
    rare:   { key: 'rare',   label: '희귀', chance: 27, color: '#6fb4ff' },
    epic:   { key: 'epic',   label: '영웅', chance: 10, color: '#c79bff' },
    legend: { key: 'legend', label: '전설', chance: 3,  color: '#ffd45a' },
  };
  const RANK_ORDER = ['normal', 'rare', 'epic', 'legend'];

  // 각 모자: id, 이름, 랭크, 팔레트, 그림, sink(머리 속으로 내려앉는 줄 수)
  const HATS = [
    // ---------- 일반 (12): 색깔별 꼬깔모자, 색깔별 두건 등 ----------
    { id: 'cone_red', name: '빨간 꼬깔모자', rank: 'normal', sink: 1,
      pal: { o: '#7a1c22', a: '#e8403f', b: '#b82a2e', y: '#fff1a8', w: '#fff7e0' },
      g: ['.......oo.......', '......owwo......', '.....oaaaao.....', '.....oayyao.....', '....oaayyaao....', '....obaaaabo....', '...oaayyaaaao...', '...obbbbbbbbo...', '..oooooooooooo..'] },
    { id: 'cone_blue', name: '파란 꼬깔모자', rank: 'normal', sink: 1,
      pal: { o: '#1d3a78', a: '#3f78dc', b: '#2c58a8', y: '#ffffff', w: '#dfeaff' },
      g: ['.......oo.......', '......owwo......', '.....oaaaao.....', '.....oyyyyo.....', '....oaayyaao....', '....obyyyybo....', '...oaayyyyaao...', '...obbbbbbbbo...', '..oooooooooooo..'] },
    { id: 'cone_yellow', name: '노란 꼬깔모자', rank: 'normal', sink: 1,
      pal: { o: '#8a6410', a: '#ffd23a', b: '#e0ac1e', y: '#f07a3a', w: '#fff6c8' },
      g: ['.......oo.......', '......owwo......', '.....oaaaao.....', '.....oayyao.....', '....oayyyy ao...'.replace(' ', 'a'), '....oby yybo....'.replace(' ', 'y'), '...oayyyyyyao...', '...obbbbbbbbo...', '..oooooooooooo..'] },
    { id: 'cone_green', name: '초록 꼬깔모자', rank: 'normal', sink: 1,
      pal: { o: '#1f5a34', a: '#4fbe62', b: '#358446', y: '#fff1a8', w: '#e0ffe8' },
      g: ['.......oo.......', '......owwo......', '.....oaaaao.....', '.....oaaaao.....', '....oayyyyao....', '....obyyyybo....', '...oaaayyaaao...', '...obbbbbbbbo...', '..oooooooooooo..'] },
    { id: 'cone_pink', name: '분홍 꼬깔모자', rank: 'normal', sink: 1,
      pal: { o: '#8a2a55', a: '#ff86b4', b: '#e05a90', y: '#ffffff', w: '#ffe0ec' },
      g: ['.......oo.......', '......owwo......', '.....oaaaao.....', '.....oyyyyo.....', '....oayyyy ao...'.replace(' ', 'a'), '....oby yybo....'.replace(' ', 'y'), '...oaayyyyaao...', '...obbbbbbbbo...', '..oooooooooooo..'] },
    { id: 'hood_red', name: '빨간 두건', rank: 'normal', sink: 1, anchor: 5,
      pal: { o: '#7a1c2a', a: '#d63a4a', b: '#a82838', w: '#ffe6e6' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaaaaaaaaao..', '.oaawwaaaaaaaao.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'hood_blue', name: '파란 두건', rank: 'normal', sink: 1, anchor: 5,
      pal: { o: '#1d3a78', a: '#3f74d6', b: '#2c58a8', w: '#dfeaff' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaaaaaaaaao..', '.oaawwaaaaaaaao.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'hood_green', name: '초록 두건', rank: 'normal', sink: 1, anchor: 5,
      pal: { o: '#1f5a34', a: '#4fae62', b: '#358446', w: '#e0ffe8' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaaaaaaaaao..', '.oaawwaaaaaaaao.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'hood_yellow', name: '노란 두건', rank: 'normal', sink: 1, anchor: 5,
      pal: { o: '#8a6410', a: '#f2c43a', b: '#c89a1e', w: '#fff6c8' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaaaaaaaaao..', '.oaawwaaaaaaaao.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'cap_red', name: '빨간 야구모자', rank: 'normal', sink: 2,
      pal: { o: '#7a1f24', a: '#e0413f', b: '#b62d31', w: '#fff3e0' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaawwaaaaao..', '.oaawwwaaaaaao..', '.oaaaaaaaaaaao..', 'obbbbbbbbbbbbboo', '.ooooooooooooooo'] },
    { id: 'bunny_ears', name: '하얀 토끼 귀', rank: 'normal', sink: 1,
      pal: { o: '#8a6a7a', a: '#fff4f6', b: '#ffb3c6' },
      g: ['....oo....oo....', '...oabo..obao...', '...oabo..obao...', '...oabo..obao...', '...oabo..obao...', '...oabboobbabo..', '....oooooooo....'] },
    { id: 'bunny_ears_pink', name: '분홍 토끼 귀', rank: 'normal', sink: 1,
      pal: { o: '#8a3a5a', a: '#ffb3cc', b: '#f06a9a' },
      g: ['....oo....oo....', '...oabo..obao...', '...oabo..obao...', '...oabo..obao...', '...oabo..obao...', '...oabboobbabo..', '....oooooooo....'] },
    { id: 'bunny_ears_gray', name: '회색 토끼 귀', rank: 'rare', sink: 1,
      pal: { o: '#4a4a62', a: '#c8ccdc', b: '#ffb3c6' },
      g: ['....oo....oo....', '...oabo..obao...', '...oabo..obao...', '...oabo..obao...', '...oabo..obao...', '...oabboobbabo..', '....oooooooo....'] },

    // ---------- 희귀 (8) ----------
    { id: 'cone_purple', name: '보라 별 꼬깔모자', rank: 'rare', sink: 1,
      pal: { o: '#3a2666', a: '#8a5ad0', b: '#6840a8', y: '#ffe070', w: '#efe4ff' },
      g: ['.......oo.......', '......oyyo......', '.....oaaaao.....', '.....oayyao.....', '....oaayyaao....', '....oby yybo....'.replace(' ', 'a'), '...oayyyyyyao...', '...obbbbbbbbo...', '..oooooooooooo..'] },
    { id: 'hood_purple', name: '보라 두건', rank: 'rare', sink: 1, anchor: 5,
      pal: { o: '#3a2666', a: '#8a5ad0', b: '#6840a8', w: '#efe4ff' },
      g: ['.....oooooo.....', '...ooabababoo...', '..oabababababo..', '.oababababababo.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'hood_black', name: '닌자 두건', rank: 'rare', sink: 1, anchor: 5,
      pal: { o: '#1e2238', a: '#3a4060', b: '#2a2e48', w: '#c8cede' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaaaaaaaaao..', '.oaaaaaawwaaaao.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'beanie_blue', name: '파란 비니', rank: 'rare', sink: 2,
      pal: { o: '#1f3d78', a: '#3f74d6', b: '#2f57a8', w: '#dfeaff' },
      g: ['......owwo......', '.....owwwwo.....', '....oobbbboo....', '...oaaaaaaaao...', '..oabababababo..', '..oaaaaaaaaaao..', '..obbbbbbbbbbo..', '..oooooooooooo..'] },
    { id: 'straw', name: '밀짚모자', rank: 'rare', sink: 2,
      pal: { o: '#8a6420', a: '#f2d27a', b: '#d9b256', r: '#d8503f' },
      g: ['.....oooooo.....', '....oaaaaaao....', '...oaarrrrrao...', '...oarrrrrrao...', '.ooaaaaaaaaaaoo.', 'oabbbbbbbbbbbbao', '.oooooooooooooo.'] },
    { id: 'santa', name: '산타 모자', rank: 'rare', sink: 2,
      pal: { o: '#7a1c22', a: '#e23a3a', b: '#b82830', w: '#fff8f0' },
      g: ['............ooo.', '...........owwwo', '........oooowwo.', '......ooaaaaao..', '....ooaaaaaaao..', '...oaaaaaaaao...', '..oaaaaaaaao....', '.owwwwwwwwwwwo..', '.owwwwwwwwwwwo..', '..oooooooooooo..'] },
    { id: 'chef', name: '요리사 모자', rank: 'rare', sink: 2,
      pal: { o: '#7a7a90', a: '#ffffff', b: '#dcdcea' },
      g: ['....ooo..ooo....', '..ooaaaooaaaoo..', '.oaaaaaaaaaaaao.', '.oaaaaaaaaaaaao.', '..oaaaaaaaaaao..', '..obbbbbbbbbbo..', '..oooooooooooo..'] },

    // ---------- 영웅 (6) ----------
    { id: 'cone_rainbow', name: '무지개 꼬깔모자', rank: 'epic', sink: 1,
      pal: { o: '#5a3a78', a: '#ff6a6a', b: '#ffb84a', y: '#ffe860', g: '#5ad07a', s: '#5aa8f0', p: '#b07af0', w: '#ffffff' },
      g: ['.......oo.......', '......owwo......', '.....oaaaao.....', '.....obbbbo.....', '....oyyyyyyo....', '....oggggggo....', '...osssssssso...', '...oppppppppo...', '..oooooooooooo..'] },
    { id: 'hood_gold', name: '황금 두건', rank: 'epic', sink: 1, anchor: 5,
      pal: { o: '#8a5a10', a: '#ffd23a', b: '#e0a81e', w: '#fff6c0' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaaaaaaaaaao..', '.oaawwaaaaaaaao.', '.oaaaaaaaaaaaao.', 'oaaaaaaaaaaaaaao', 'oaa..........aao', 'oab..........bao', 'oab..........bao', '.oo..........oo.'] },
    { id: 'wizard', name: '마법사 모자', rank: 'epic', sink: 1,
      pal: { o: '#2c2266', a: '#5a4ac0', b: '#42359a', y: '#ffe070' },
      g: ['........oo......', '.......oao......', '......oaao......', '......oaayo.....', '.....oaaaao.....', '.....oayaaao....', '....oaaaaaao....', '...obbbbbbbbo...', '.oobbbbbbbbbboo.', '.oooooooooooooo.'] },
    { id: 'viking', name: '바이킹 투구', rank: 'epic', sink: 2,
      pal: { o: '#4a4a60', a: '#b8bccf', b: '#8a8ea6', w: '#fff6e6', y: '#d8a840' },
      g: ['oo............oo', 'owo..........owo', 'owwo........owwo', '.owoo.oooo.oowo.', '..ooaaoaaaooao..', '..oaabaaaabaao..', '..oaaaayyaaaao..', '..obbbbbbbbbbo..', '..oooooooooooo..'] },
    { id: 'halo', name: '천사 링', rank: 'epic', sink: -3,
      pal: { o: '#a8781a', a: '#fff0a0', b: '#ffd850' },
      g: ['....oooooooo....', '...oaabbbbaao...', '...oooooooooo...', '................'] },
    { id: 'devil', name: '악마 뿔', rank: 'epic', sink: 1,
      pal: { o: '#5a1424', a: '#d8304a', b: '#a82038' },
      g: ['..oo........oo..', '.oabo......obao.', '.oaabo....obaao.', '..oaabo..obaao..', '..ooaaooooaaaoo.'] },

    // ---------- 전설 (4) ----------
    { id: 'crown_gold', name: '황금 왕관', rank: 'legend', sink: 1,
      pal: { o: '#8a5a10', a: '#ffd23a', b: '#e0a81e', r: '#e8404a', s: '#4aa8f0', w: '#fff6c0' },
      g: ['..o....oo....o..', '.oao..oaao..oao.', '.oaao.oaaao.oao.', '.oaaooaaaaoaao..', '.oawaaaaaaaawao.', '.oarssaarrssaro.', '.obbbbbbbbbbbbo.', '..oooooooooooo..'] },
    { id: 'crown_diamond', name: '다이아 왕관', rank: 'legend', sink: 1,
      pal: { o: '#2a5a78', a: '#bff0ff', b: '#7fd0f0', w: '#ffffff', s: '#e8fbff', p: '#d8b8ff' },
      g: ['.......oo.......', '......owwo......', '..o...owso...o..', '.oao.oawwsao.oao', '.oaaooawwsaoaao.', '.oawaaaaaaaawao.', '.oaspapapapspao.', '.obbbbbbbbbbbbo.', '..oooooooooooo..'] },
    { id: 'space_helmet', name: '우주 헬멧', rank: 'legend', sink: 3,
      pal: { o: '#5a6480', a: '#e8eef8', b: '#b8c4dc', g: '#7fd0ff', w: '#ffffff' },
      g: ['.....oooooo.....', '...ooaaaaaaoo...', '..oaawwwwwwaao..', '.oaawggggggwaao.', '.oawggwgggggwao.', '.oawggggggggwao.', '.obaggggggggabo.', '.obbaaaaaaaabbo.', '..oobbbbbbbboo..', '....oooooooo....'] },
    { id: 'dragon_helm', name: '드래곤 투구', rank: 'legend', sink: 2,
      pal: { o: '#1f5a2a', a: '#4fbe5a', b: '#34943f', y: '#ffe070', w: '#f4ffe8', r: '#e8503f' },
      g: ['..oo........oo..', '.oyyo......oyyo.', '.oyyo.oooo.oyyo.', '..oyoaaaaaaoyo..', '..ooaawaaa waaoo'.replace(' ', 'a'), '..oawwwwwwwwao..', '.oaawrwwwwrwaao.', '.obbbbbbbbbbbbo.', '..oooooooooooo..'] },
  ];

  // 그림 폭 검사 (개발용): 모두 16칸
  HATS.forEach((h) => h.g.forEach((r) => { if (r.length !== 16) console.warn('hat width', h.id, r); }));

  const BY_ID = {};
  HATS.forEach((h) => { BY_ID[h.id] = h; });

  function get(id) { return id && BY_ID[id] ? BY_ID[id] : null; }
  function rankOf(id) { const h = get(id); return h ? RANKS[h.rank] : null; }

  // 랭크 확률대로 뽑기
  function rollRank(r) {
    let acc = 0;
    for (const k of RANK_ORDER) { acc += RANKS[k].chance; if (r * 100 < acc) return k; }
    return 'normal';
  }
  function roll(rng) {
    const R = rng || Math.random;
    const rank = rollRank(R());
    const pool = HATS.filter((h) => h.rank === rank);
    return pool[Math.floor(R() * pool.length)];
  }

  function topRow(grid) {
    for (let j = 0; j < grid.length; j++) if (/[^.]/.test(grid[j])) return j;
    return 0;
  }

  // 스프라이트 위에 모자 그리기. (x, y) = 스프라이트 왼쪽 위, scale = 1칸 픽셀 수
  // 모자 그림의 '보이는 맨 아랫줄'을 슬라임 머리 꼭대기보다 OVERLAP 줄 아래에 맞춰서 쓴 것처럼 보이게 한다.
  const OVERLAP = 4; // 머리 속으로 겹치는 줄 수 (halo 는 sink 로 따로 띄움)
  function hatBottomRow(hat) {
    if (hat._bottom === undefined) {
      let b = 0;
      hat.g.forEach((r, j) => { if (/[^.]/.test(r)) b = j; });
      hat._bottom = b;
    }
    return hat._bottom;
  }
  // 모자별 추가 조정 (줄 단위, + 는 아래로). 눈으로 하나씩 보고 정함
  function drawOnSprite(ctx, hatId, grid, x, y, scale, flip) {
    const hat = get(hatId);
    if (!hat) return;
    const gw = grid[0].length;
    const top = topRow(grid);
    const bottom = hat.anchor !== undefined ? hat.anchor : hatBottomRow(hat);
    const overlap = hat.sink !== undefined && hat.sink < 0 ? hat.sink : OVERLAP + (hat.drop || 0);
    const hy = y + (top + overlap) * scale - (bottom + 1) * scale;
    const hx = x + (gw * scale) / 2 - 8 * scale + (hat.dx || 0) * scale;
    for (let j = 0; j < hat.g.length; j++) {
      const row = hat.g[j];
      for (let i = 0; i < 16; i++) {
        const ch = row[i];
        if (ch === '.' || !hat.pal[ch]) continue;
        const px = flip ? 15 - i : i;
        ctx.fillStyle = hat.pal[ch];
        ctx.fillRect(Math.round(hx + px * scale), Math.round(hy + j * scale), Math.ceil(scale), Math.ceil(scale));
      }
    }
  }

  // 가운데 기준(cx, cy)으로 그린 스프라이트용
  function drawOnCentered(ctx, hatId, grid, cx, cy, scale, flip) {
    drawOnSprite(ctx, hatId, grid, cx - (grid[0].length * scale) / 2, cy - (grid.length * scale) / 2, scale, flip);
  }

  // 모자만 그리기 (상점 결과 표시용). 캔버스 가운데.
  function drawAlone(ctx, hatId, cx, cy, scale) {
    const hat = get(hatId);
    if (!hat) return;
    const hh = hat.g.length;
    const hx = cx - 8 * scale, hy = cy - (hh * scale) / 2;
    for (let j = 0; j < hh; j++) for (let i = 0; i < 16; i++) {
      const ch = hat.g[j][i];
      if (ch === '.' || !hat.pal[ch]) continue;
      ctx.fillStyle = hat.pal[ch];
      ctx.fillRect(Math.round(hx + i * scale), Math.round(hy + j * scale), Math.ceil(scale), Math.ceil(scale));
    }
  }

  // 장착 모자 결정: 플레이어 정보 hat > 이 기기 저장값
  // localStorage['paradise_avatar_hats'] = { [playerId]: { hat: id|null, owned: [ids] } }
  function stored(id) {
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_hats') || '{}');
      return obj && obj[id] ? obj[id] : null;
    } catch (_) { return null; }
  }
  function resolveHat(player) {
    const p = (player && typeof player === 'object') ? player : { id: player };
    if (p.hat !== undefined && p.hat !== null) return p.hat === '' || p.hat === 'none' ? null : p.hat;
    const id = p.id !== undefined && p.id !== null ? String(p.id) : '';
    const st = id ? stored(id) : null;
    if (st && st.hat !== undefined) return st.hat || null;
    if (p.hat === null && st && st.hat) return st.hat;
    return null;
  }

  return { resolveHat, stored, HATS, RANKS, RANK_ORDER, get, rankOf, roll, rollRank, drawOnSprite, drawOnCentered, drawAlone };
})();
