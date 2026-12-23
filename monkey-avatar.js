// 슬라임 아바타 — 사무소 메인 + 도트배구 공용 (오리지널 도트, 외부 에셋 미사용; 참고 이미지의 형태만 참고)
// - 외곽선(o)은 각 색상 계열의 어두운 색. 순수 검정 미사용. h=반짝이 하이라이트
// - 기본 색상은 플레이어 id 해시로 정해지고, 나중에 상점에서 파는 '색 다시 뽑기'를 위해
//   저장된 덮어쓰기(avatarColor / colorSeed)를 먼저 확인한다.
// - 전역 이름은 기존 코드(pixel-art.js, volleyball-gfx.js) 호환을 위해 MonkeyAvatar 유지
window.MonkeyAvatar = (function () {
  // 범례: o=외곽선 H=윗면하이라이트 h=반짝이 F=몸통 D=음영 e=눈 w=눈반짝임 c=볼터치 u=입 S=눈물

  // 사무소용 16x18
  const OFFICE = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '......oooo......',
    '....ooHHHHoo....',
    '...ohHHHHHHHo...',
    '..oHHHHHHHHHFo..',
    '..oHHHHFFFFFFo..',
    '..oFFFFFFFFFFo..',
    '.oFFeeFFFFeeFDo.',
    '.oFFewFFFFweFDo.',
    '.oFFeeFFFFeeDDo.',
    '..ocFFFuuFFDco..',
    '...oooooooooo...',
    '................',
    '................'
  ];

  // 배구용 28x28
  const SPRITES = {
    IDLE1: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '........oooooooooooo........',
      '.......oHHHHHHHHHHHHo.......',
      '.....oohhHHHHHHHHHHHHoo.....',
      '.....ohhhHhHHHHHHHHHHFo.....',
      '....oHHhHHHHHHHHHHHHHFFo....',
      '....oHHeeeHHHHHeeeHHHFFo....',
      '....oHHewwHHFFFewwFFFFFo....',
      '...oHHHeewHHFFFeewFFFFFFo...',
      '..oFFFFeeeFFFFFeeeFFFFFFFo..',
      '..oFFFcccFuFFuFFcccFFFFDDo..',
      '..oFFFcccFFuuFFFcccFFFFDDo..',
      '..oFFFFFFFFFFFFFFFFDDDDDDo..',
      '...oFFFFFFFFFFFFFFFDDDDDo...',
      '...oDDDDDDDDDDDDDDDDDDDDo...',
      '...oDDDDDDDDDDDDDDDDDDDDo...',
      '....oooDDDDDDDDDDDDDDooo....',
      '.......oooooooooooooo.......',
      '............................'
    ],
    IDLE2: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '........oooooooooooo........',
      '......ooHHHHHHHHHHHHoo......',
      '.....ohhhHHHHHHHHHHHHFo.....',
      '....oHhhhHhHHHHHHHHHHFFo....',
      '...oHHHhHHHHHHHHHHHHHFFFo...',
      '...oHHHeeeHHHHHeeeHHHFFFo...',
      '...oHHHewwHHFFFewwFFFFFFo...',
      '...oFFFeewFFFFFeewFFFFFFo...',
      '..oFFFFeeeFFFFFeeeFFFFFFFo..',
      '..oFFFcccFuFFuFFcccFFFFDDo..',
      '..oFFFcccFFuuFFFcccFFFFDDo..',
      '..oFFFFFFFFFFFFFFFFDDDDDDo..',
      '..oFFFFFFFFFFFFFFFFDDDDDDo..',
      '..ooDDDDDDDDDDDDDDDDDDDDoo..',
      '....ooDDDDDDDDDDDDDDDDoo....',
      '......oooooooooooooooo......',
      '............................'
    ],
    MOVE1: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............oooo............',
      '.........oooHHHHoo..........',
      '.......oohhHHHHHHHoo........',
      '......oHhhhHhHHHHHHHo.......',
      '.....oHHHhHHHHHHHHHHo.......',
      '.....oHHHHHHHHHHHHHHFo......',
      '.....oHHHHHHHHHHHHHHFo......',
      '....oHHHeeeHFFFFeeeFFo......',
      '....oHHHewwHFFFFewwFFFoo....',
      '....oFFFeewFFFFFeewFFFFo....',
      '....oFFFeeeFFFFFeeeFFFFo....',
      '....oFFcccFFuuFFFcccFFDo....',
      '...oFFFcccFuuuuFFcccFFDDo...',
      '....oFFFFFFuuuuFFFFDDDDDo...',
      '....oFFFFFFFuuFFFFFDDDDo....',
      '....oFFFFFFFFFFFFFFDDDDo....',
      '....oDDDDDDDDDDDDDDDDDo.....',
      '.....oDDDDDDDDDDDDDooo......',
      '.....ooDDDDDDDooooo.........',
      '.......ooooooo..............',
      '............................',
      '............................',
      '............................'
    ],
    MOVE2: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '.........oooooooooo.........',
      '......oooHHHHHHHHHHooo......',
      '....oohhHHHHHHHHHHHHHFoo....',
      '...oHhhhHhHHHHHHHHHHHFFFo...',
      '..oHHHheeeHHHHHHeeeHHFFFFo..',
      '..oHHHHewwHHFFFFewwFFFFFFo..',
      '..oFFFFeewFFFFFFeewFFFFFFo..',
      '.oFFFFFeeeFFFFFFeeeFFFFFDDo.',
      '.oFFFFcccFFuFFuFFcccFFFFDDo.',
      '.oFFFFcccFFFuuFFFcccDDDDDDo.',
      '.oDDDDDDDDDDDDDDDDDDDDDDDDo.',
      '..ooDDDDDDDDDDDDDDDDDDDDoo..',
      '....oooooooooooooooooooo....',
      '............................',
      '............................'
    ],
    JUMP: [
      '............................',
      '............................',
      '............................',
      '............................',
      '...........oooooo...........',
      '.........ooHHHHHHoo.........',
      '........ohhhHHHHHHHo........',
      '.......oHhhhHhHHHHHFo.......',
      '......oHHHhHHHHHHHHFFo......',
      '......oHHHHHHHHHHHHFFo......',
      '......oHeeeHHHHHeeeFFo......',
      '.....oHHewwHHFFFewwFFFo.....',
      '.....oHHeewHHFFFeewFFFo.....',
      '.....oFFeeeFFFFFeeeFFFo.....',
      '.....oFcccFFuuFFFcccFFo.....',
      '.....oFcccFuuuuFFcccFDo.....',
      '.....oFFFFFuuuuFFFFFFDo.....',
      '.....oFFFFFFuuFFFFDDDDo.....',
      '.....oFFFFFFFFFFFFDDDDo.....',
      '.....oFFFFFFFFFFFFDDDDo.....',
      '......oDDDDDDDDDDDDDDo......',
      '......oDDDDDDDDDDDDDDo......',
      '.......ooDDDDDDDDDDoo.......',
      '.........oooooooooo.........',
      '............................',
      '............................',
      '............................',
      '............................'
    ],
    SPIKE: [
      '............................',
      '............................',
      '............................',
      '....................ooooo...',
      '....................oFFFFo..',
      '..................ooHFFFFo..',
      '.................oHHHFFFFo..',
      '............oooooHHHHFFFFo..',
      '........ooooHHHHHHHHHFFFo...',
      '.......oHHHHHHHHHHHHHFFo....',
      '......oHHHHHHHHHHHHHHFo.....',
      '.....oHHHHHHHFFFFFFFFFo.....',
      '.....oHHHHHHHFFFFFFFFo......',
      '....oFeeeFFFFFeeeFFFFFo.....',
      '....oFewwFFFFFewwFFFFFo.....',
      '....oFeewFFFFFeewFFFFFo.....',
      '...oFFeeeFFFFFeeeFFFFFFo....',
      '...oFcccFFuuFFFcccFFFFFo....',
      '...oFcccFuuuuFFcccFDDDDo....',
      '...oFFFFFuuuuFFFFFFDDDDo....',
      '...oDDDDDDuuDDDDDDDDDDDo....',
      '....oDDDDDDDDDDDDDDDDDo.....',
      '.....oDDDDDDDDDDDDDDDo......',
      '......ooDDDDDDDDDDDoo.......',
      '........ooooooooooo.........',
      '............................',
      '............................',
      '............................'
    ],
    DIVE: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '..........oooooooo..........',
      '......ooooHHHHHHHHoooo......',
      '....oohhhHHHHHHHHHHHHFoo....',
      '...oHHheeehHHHHeeeHHHFFFo...',
      '..oHHHHewwHHFFFewwFFFFFFFo..',
      '..oHHHHeewHHFFFeewFFFFFFFo..',
      '.oFFFFFeeeFFFFFeeeFFFFFFFFo.',
      '.oFFFFcccFuuuuFFcccFFFFFDDo.',
      '.oFFFFcccFFFFFFFcccFDDDDDDo.',
      '.oDDDDDDDDDDDDDDDDDDDDDDDDo.',
      '..oooDDDDDDDDDDDDDDDDDDooo..',
      '.....oooooooooooooooooo.....',
      '............................',
      '............................'
    ],
    WIN: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '...........oooooo...........',
      '...ooo..oooHHHHHHooo..ooo...',
      '..oHHHoohHHHHHHHHHHHooFFFo..',
      '..oHHHhhhHhHHHHHHHHHHFFFFo..',
      '..oHHHHhHHHHHHHHHHHHHFFFFo..',
      '...oHHHHHHHHHHHHHHHHHFFFo...',
      '....oHHHHHHHHHHHHHHHHFFo....',
      '....oHHHeHHHFFFFeFFFFFFo....',
      '....oHHeHeHHFFFeFeFFFFFo....',
      '....oFcccFuuuuFFcccFFFFo....',
      '...oFFcccFuuuuFFcccFFFFDo...',
      '...oFFFFFFFuuFFFFFFFFFFDo...',
      '....oFFFFFFFFFFFFFFFFFFo....',
      '....oFFFFFFFFFFFFFFDDDDo....',
      '....oFFFFFFFFFFFFFFDDDDo....',
      '....oDDDDDDDDDDDDDDDDDDo....',
      '.....oDDDDDDDDDDDDDDDDo.....',
      '......ooDDDDDDDDDDDDoo......',
      '........oooooooooooo........',
      '............................',
      '............................',
      '............................'
    ],
    LOSE: [
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '............................',
      '.......oooooooooooooo.......',
      '....oooHHHHHHHHHHHHHHooo....',
      '...oHhhhHHHHHHHHHHHHHFFFo...',
      '..oHHhheHhHHHHHHHHHHeFFFFo..',
      '..oHHHhHeeHHFFFFFFeeFFFFFo..',
      '.oFFFFFeFFFFFFFFFFFFeFFFFFo.',
      '.oFFFFccFFFFFuuFFFFFcSFFDDo.',
      '.oFFFFccFFFFuFFuFFFFcSDDDDo.',
      '.oDDDDDDDDDDDDDDDDDDDDDDDDo.',
      '..ooDDDDDDDDDDDDDDDDDDDDoo..',
      '....oooooooooooooooooooo....',
      '............................',
      '............................'
    ],
  };

  // 색 팔레트 (순서 고정: 인덱스로 저장/비교)
  const PALETTE_KEYS = ['yellow', 'mint', 'coral', 'lavender', 'brown', 'sky'];
  const PALETTES = {
    yellow:   { o:'#8a5a12', H:'#fff1a8', h:'#fffbe0', F:'#ffd95a', D:'#e0b23a', e:'#4a2e0c', w:'#ffffff', c:'#f58c7a', u:'#8a4a22', S:'#78ccff' },
    mint:     { o:'#1b6959', H:'#c9fff1', h:'#f4fffb', F:'#6be5c8', D:'#45bfa3', e:'#124238', w:'#ffffff', c:'#f08ca0', u:'#1d6b58', S:'#78ccff' },
    coral:    { o:'#8c3530', H:'#ffd3c9', h:'#fff1ec', F:'#ff9685', D:'#dd7362', e:'#4f1b18', w:'#ffffff', c:'#f7d560', u:'#8c3530', S:'#78ccff' },
    lavender: { o:'#483b7a', H:'#e4ddff', h:'#f8f5ff', F:'#b8a8ff', D:'#9282dd', e:'#2c2252', w:'#ffffff', c:'#ff9eb5', u:'#483b7a', S:'#78ccff' },
    brown:    { o:'#6b3a22', H:'#f6cfa6', h:'#fff0dc', F:'#d99a66', D:'#b8774a', e:'#3a2010', w:'#ffffff', c:'#ee8a72', u:'#6b3a22', S:'#78ccff' },
    sky:      { o:'#24507f', H:'#d3ecff', h:'#f2faff', F:'#86c5f5', D:'#5da0d6', e:'#18365a', w:'#ffffff', c:'#f79aa8', u:'#24507f', S:'#78ccff' },
  };

  function hashString(str) {
    // FNV-1a 32bit
    let h = 0x811c9dc5;
    const s = String(str);
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 0x01000193) >>> 0;
    }
    return h >>> 0;
  }

  function keyToIndex(v) {
    if (v === null || v === undefined || v === '') return -1;
    if (typeof v === 'number' && Number.isInteger(v)) return ((v % PALETTE_KEYS.length) + PALETTE_KEYS.length) % PALETTE_KEYS.length;
    const s = String(v);
    const k = PALETTE_KEYS.indexOf(s);
    if (k >= 0) return k;
    if (/^\d+$/.test(s)) return Number(s) % PALETTE_KEYS.length;
    return -1;
  }

  // 나중에 상점 '색 다시 뽑기'가 저장할 자리 (지금은 읽기만 함)
  // 형식: localStorage['paradise_avatar_colors'] = JSON.stringify({ [playerId]: { avatarColor?, colorSeed? } })
  function storedOverride(id) {
    try {
      const raw = window.localStorage && localStorage.getItem('paradise_avatar_colors');
      if (!raw) return null;
      const obj = JSON.parse(raw);
      return obj && obj[id] ? obj[id] : null;
    } catch (_) {
      return null;
    }
  }

  // player: { id, avatarColor?, colorSeed? } 또는 id 문자열
  // 우선순위: avatarColor(팔레트 이름/번호) > colorSeed(다시 뽑은 씨앗) > id 해시
  function resolveColorIndex(player) {
    const p = (player && typeof player === 'object') ? player : { id: player };
    const id = p.id !== undefined && p.id !== null ? String(p.id) : '';
    const local = id ? storedOverride(id) : null;
    const avatarColor = (p.avatarColor !== undefined && p.avatarColor !== null) ? p.avatarColor : (local ? local.avatarColor : undefined);
    const fixed = keyToIndex(avatarColor);
    if (fixed >= 0) return fixed;
    const seed = (p.colorSeed !== undefined && p.colorSeed !== null) ? p.colorSeed : (local ? local.colorSeed : undefined);
    const basis = (seed !== undefined && seed !== null && seed !== '') ? id + '#' + seed : id;
    return hashString(basis) % PALETTE_KEYS.length;
  }

  // 배구: 두 플레이어 색이 같으면 2P를 다음 팔레트로 밀어 구분
  function resolveMatchColors(p1, p2) {
    const a = resolveColorIndex(p1);
    let b = resolveColorIndex(p2);
    if (a === b) b = (b + 1) % PALETTE_KEYS.length;
    return [a, b];
  }

  function palette(idxOrKey) {
    if (typeof idxOrKey === 'string' && PALETTES[idxOrKey]) return PALETTES[idxOrKey];
    const i = keyToIndex(idxOrKey);
    return PALETTES[PALETTE_KEYS[i >= 0 ? i : 0]];
  }

  return {
    OFFICE,
    SPRITES,
    PALETTE_KEYS,
    PALETTES,
    hashString,
    resolveColorIndex,
    resolveMatchColors,
    palette,
  };
})();

window.SlimeAvatar = window.MonkeyAvatar;
