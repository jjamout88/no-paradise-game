// 도트배구 v3 정교한 도트 에셋 렌더러
// - 클래식 피카츄배구 비율의 큼직한 28x28 (2x = 56x56px) 오리지널 캐릭터 2종 (포켓몬 아트 미사용)
// - 모든 위치·회전 프레임에서 완벽한 원형을 유지하는 픽셀 구(Sphere) 배구공
// - 입체감 있는 다이브 모션, 정교한 배경·네트·모래 코트·관중·이펙트
// - 모든 외곽선은 동일 계열 어두운 색 사용 (순수 검정 #000 미사용)
window.VolleyballGfx = (function () {
  // 범례:
  // o=외곽선, H=밝은하이라이트, Y=기본몸통, D=몸통음영, B=크림배, b=배음영
  // e=눈동자, w=눈반짝임, c=볼터치, m=입, T=넥타이, t=넥타이음영, S=땀방울

  const SPR_IDLE_1 = [
    '.........ooo....ooo.........',
    '........oHHHo..oHHHo........',
    '.......oHYYHo..oHYYHo.......',
    '.......oHYYYooooYYYHo.......',
    '......oHYYYYYYYYYYYYHo......',
    '.....oHYYYYYYYYYYYYYYHo.....',
    '....oHYYYYYYYYYYYYYYYYDo....',
    '....oYYYYYYYYYYYYYYYYYDo....',
    '...oYYYYewYYYYYYYYewYYYDo...',
    '...oYYYYeeYYYYYYYYeeYYYDo...',
    '...oYYYeeYYYYmmYYYYeeYYDo...',
    '...oYYcccYYYYmmYYYYcccYDo...',
    '...oYYYYYYYYYTTYYYYYYYYDo...',
    '...oYYYYYBBBBtTBBBBYYYYDo...',
    '..oYYYYBBBBBBTTBBBBBBYYYDo..',
    '..oYYYBBBBBBBtTBBBBBBBYYDo..',
    '.oHYYoBBBBBBBTTBBBBBBBoYYDo.',
    '.oYYYoBBBBBBBtTBBBBBBBoYDDo.',
    '..ooo.oBBBBBBTTBBBBBBo.ooo..',
    '......oBBBBbbbbbbBBBBo......',
    '......oYBBBBbbbbBBBBDo......',
    '.......oYYYYYYYYYYYDDo......',
    '.......oYYYYYYYYYYDDDo......',
    '........ooYYYYYYYYDoo.......',
    '.......oYYYoo..ooYDDo.......',
    '.......oYYDo....oYDDo.......',
    '.......ooooo....ooooo.......',
    '............................',
  ];

  const SPR_IDLE_2 = [
    '............................',
    '.........ooo....ooo.........',
    '........oHHHo..oHHHo........',
    '.......oHYYHo..oHYYHo.......',
    '......ooHYYYooooYYYHoo......',
    '.....oHYYYYYYYYYYYYYYHo.....',
    '....oHYYYYYYYYYYYYYYYYDo....',
    '...oHYYYYYYYYYYYYYYYYYYDo...',
    '...oYYYYewYYYYYYYYewYYYDo...',
    '...oYYYYeeYYYYYYYYeeYYYDo...',
    '...oYYYeeYYYYmmYYYYeeYYDo...',
    '...oYYcccYYYYmmYYYYcccYDo...',
    '...oYYYYYYYYYTTYYYYYYYYDo...',
    '..oYYYYYYBBBBtTBBBBYYYYYDo..',
    '..oYYYYBBBBBBTTBBBBBBYYYDo..',
    '.oHYYYBBBBBBBtTBBBBBBBYYYDo.',
    '.oYYYoBBBBBBBTTBBBBBBBoYYDo.',
    '..ooo.oBBBBBBtTBBBBBBo.ooo..',
    '......oBBBBBBTTBBBBBBo......',
    '......oBBBBbbbbbbBBBBo......',
    '......oYBBBBbbbbBBBBDo......',
    '.......oYYYYYYYYYYYDDo......',
    '.......ooYYYYYYYYYDDoo......',
    '.......oYYYYooooYDDDo.......',
    '......oYYYDo....oYDDDo......',
    '......oYYDDo....oYDDDo......',
    '......oooooo....oooooo......',
    '............................',
  ];

  const SPR_MOVE_1 = [
    '........ooo....ooo..........',
    '.......oHHHo..oHHHo.........',
    '......oHYYHo..oHYYHo........',
    '......oHYYYooooYYYHo........',
    '.....oHYYYYYYYYYYYYHo.......',
    '....oHYYYYYYYYYYYYYYDo......',
    '....oYYYYYYYYYYYYYYYYDo.....',
    '...oYYYYewYYYYYYewYYYYDo....',
    '...oYYYYeeYYYYYYeeYYYYDo....',
    '...oYYYeeYYYmmYYYeeYYYDo....',
    '...oYYcccYYYmmYYYcccYYDo....',
    '....oYYYYYYYTTYYYYYYYDo.....',
    '...oYYYYBBBBtTBBBBYYYYDo....',
    '..oHYYYBBBBBBTTBBBBBBYYDo...',
    '..oYYYBBBBBBBtTBBBBBBBoYo...',
    '...ooo.oBBBBBTTBBBBBo.oYo...',
    '.......oBBBBbtTBBBBBo..oo...',
    '.......oYBBBbbbbBBBBDo......',
    '........oYYYYYYYYYYDDo......',
    '........oYYYYYYYYYDDDo......',
    '........ooYYYYYYYYDoo.......',
    '.......oYYYoo....ooYDDo.....',
    '......oYYYDo......oYYDDo....',
    '.....oYYDDo........oYDDo....',
    '.....ooooo..........oooo....',
    '............................',
    '............................',
    '............................',
  ];

  const SPR_MOVE_2 = [
    '............................',
    '.........ooo....ooo.........',
    '........oHHHo..oHHHo........',
    '.......oHYYHo..oHYYHo.......',
    '.......oHYYYooooYYYHo.......',
    '......oHYYYYYYYYYYYYHo......',
    '.....oHYYYYYYYYYYYYYYDo.....',
    '....oYYYYYYYYYYYYYYYYYDo....',
    '....oYYYYewYYYYYYewYYYDo....',
    '....oYYYYeeYYYYYYeeYYYDo....',
    '....oYYYeeYYYmmYYYeeYYDo....',
    '....oYYcccYYYmmYYYcccYDo....',
    '.....oYYYYYYYTTYYYYYYDo.....',
    '....oYYYYBBBBtTBBBBYYYDo....',
    '...oYYYBBBBBBTTBBBBBBYYDo...',
    '...oYYoBBBBBBtTBBBBBBBoYo...',
    '....oo.oBBBBBTTBBBBBo.ooo...',
    '.......oBBBBbbbbBBBBo.......',
    '.......oYBBBbbbbBBBBDo......',
    '........oYYYYYYYYYYDDo......',
    '........ooYYYYYYYYDDoo......',
    '.........oYYYooooYDDo.......',
    '........oYYYDo..oYDDo.......',
    '........oYYDDo..oYDDo.......',
    '........ooooo....oooo.......',
    '............................',
    '............................',
    '............................',
  ];

  const SPR_JUMP = [
    '.........ooo....ooo.........',
    '........oHHHo..oHHHo........',
    '.......oHYYHo..oHYYHo.......',
    '..ooo..oHYYYooooYYYHo..ooo..',
    '.oHHYo.oHYYYYYYYYYYHo.oYHHo.',
    '.oYYYYooYYYYYYYYYYYYooYYYYo.',
    '.oYYYYYYYYYYYYYYYYYYYYYYYDo.',
    '..oYYYYYewYYYYYYYYewYYYYDo..',
    '...oYYYYeeYYYYYYYYeeYYYDo...',
    '...oYYYeeYYYYmmYYYYeeYYDo...',
    '...oYYcccYYYYmmYYYYcccYDo...',
    '....ooYYYYYYYTTYYYYYYYoo....',
    '.....oYYYBBBBtTBBBBYYDo.....',
    '.....oYYBBBBBBTTBBBBBYDo....',
    '.....oYYBBBBBBtTBBBBBYDo....',
    '.....oYYBBBBBBTTBBBBBYDo....',
    '......oYBBBBbbbbBBBBYDo.....',
    '......oYBBBBbbbbBBBBYDo.....',
    '.......oYYYYYYYYYYYDDo......',
    '.......oYYYYYYYYYYDDDo......',
    '........oYYYYooYYYYDo.......',
    '........oYYYo..oYYDDo.......',
    '........oYYDo..oYYDDo.......',
    '.........oYYo..oYDDo........',
    '.........ooo....ooo.........',
    '............................',
    '............................',
    '............................',
  ];

  const SPR_SPIKE = [
    '...........ooo....ooo.......',
    '..........oHHHo..oHHHo......',
    '.........oHYYHo..oHYYHo.....',
    '.........oHYYYooooYYYHo.....',
    '........oHYYYYYYYYYYYYHo....',
    '.......oHYYYYYYYYYYYYYYHo...',
    '......oYYYYYeeYYYYeeYYYYHo..',
    '.....oYYYYYYewYYYYewYYYYYHo.',
    '.....oYYYYYcccYmmYcccYYYYYo.',
    '.....oYYYYYYYYYmmYYYYYYYYYoo',
    '....oYYYYYBBBBTTYYYYYYYYYYYo',
    '...oYYYBBBBBBBtTBBYYYYYYYYo.',
    '..oHYYBBBBBBBBTTBBBYYYYooo..',
    '.oYYYBBBBBBBBbtTBBBBYDo.....',
    '.oYYooBBBBBBBBTTBBBBYDo.....',
    '..oo..oBBBBbbbbbbBBYDo......',
    '......oYBBBbbbbbbBBYDo......',
    '.......oYYYYYYYYYYYDo.......',
    '.......oYYYYYYYYYDDDo.......',
    '......oYYYooo..ooYDDo.......',
    '.....oYYYDo......oYDDo......',
    '....oYYDDo........oYDDo.....',
    '....ooooo..........oooo.....',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ];

  // 정교한 다이브 모션: 앞으로 몸을 쭉 뻗어 앞발로 공을 걷어 올리는 역동적인 포즈 (납작한 팬케이크 X!)
  const SPR_DIVE = [
    '............................',
    '............................',
    '............................',
    '............................',
    '................ooo..ooo....',
    '...............oHHHookHHo...',
    '..............oHYYYYYYYHo...',
    '...........oooHYYYYYYYYYHo..',
    '........oooHYYYYYYYYewYYYHo.',
    '......ooHYYYYYYYYYYYeeYYYHo.',
    '....ooYYYYYYBBBBYYYYeeYYYHo.',
    '...oYYYYYBBBBBBBBYYcccYmmYo.',
    '..oYYYYBBBBBBBBBBYYTTYYYYYoo',
    '.oYYYooYBBBBBBBBBYYtTYYYYYYo',
    'oYYYDo.oBBBBBBBBbYYTTYYYYYo.',
    'oYYDo..oYBBBBBBbbYYYYYoooo..',
    '.ooo...oYYYYYYbbYYYYDo......',
    '......oYYYoooYYYYYYDo.......',
    '.....oYYDo...ooYYYYo........',
    '....oYYDo......oooo.........',
    '....oooo....................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ];

  const SPR_WIN = [
    '.........ooo....ooo.........',
    '..ooo...oHHHo..oHHHo...ooo..',
    '.oHHYo..oHYYHo.oHYYHo..oYHHo',
    '.oYYYYooHYYYYoooYYYYHooYYYYo',
    '..oYYYYYYYYYYYYYYYYYYYYYYDo.',
    '...oYYYYYYYYYYYYYYYYYYYYDo..',
    '...oYYYYeeYYYYYYYYeeYYYDo...',
    '...oYYYeoYeYYYYYYeoYeYYDo...',
    '...oYYcccYYYmmmmYYYcccYDo...',
    '...oYYYYYYYYmmmmYYYYYYYDo...',
    '....oYYYYYYYYTTYYYYYYYDo....',
    '....oYYYYBBBBtTBBBBYYYDo....',
    '.....oYYBBBBBBTTBBBBYDo.....',
    '.....oYYBBBBBBtTBBBBYDo.....',
    '.....oYYBBBBBBTTBBBBYDo.....',
    '......oYBBBBbbbbBBBBYDo.....',
    '......oYYYYYYYYYYYYDDo......',
    '.......oYYYYYYYYYYDDDo......',
    '.......ooYYYYYYYYYDDoo......',
    '......oYYYoo....ooYDDo......',
    '.....oYYDDo......oYYDDo.....',
    '.....ooooo........ooooo.....',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
    '............................',
  ];

  const SPR_LOSE = [
    '............................',
    '.........ooo....ooo...SS....',
    '........oHHHo..oHHHo..SSS...',
    '.......oHYYHo..oHYYHo..SS...',
    '.......oHYYYooooYYYHo.......',
    '......oHYYYYYYYYYYYYHo......',
    '.....oHYYYYYYYYYYYYYYDo.....',
    '....oYYYYYYYYYYYYYYYYYDo....',
    '....oYYYeeYYYYYYYYeeYYDo....',
    '....oYYYYeeYYYYYYeeYYYDo....',
    '....oYYYeeYYYYYYYYeeYYDo....',
    '....oYYcccYYYmmmmYYcccDo....',
    '....oYYYYYYYYmYYmYYYYYDo....',
    '...oYYYYYBBBBTTBBBBYYYDo....',
    '..oYYYYBBBBBBtTBBBBBBYYDo...',
    '..oYYYBBBBBBBTTBBBBBBBYDo...',
    '..oYYYoBBBBBBtTBBBBBBoYDo...',
    '...ooo.oBBBBBTTBBBBBo.ooo...',
    '.......oBBBBbbbbBBBBo.......',
    '.......oYBBBbbbbBBBBDo......',
    '.......oYYYYYYYYYYYDDo......',
    '........ooYYYYYYYYDDoo......',
    '.......oYYYoo..ooYDDo.......',
    '.......oYYDDo..oYYDDo.......',
    '.......ooooo....ooooo.......',
    '............................',
    '............................',
    '............................',
  ];

  // k 오타 방지 (SPR_DIVE row 5)
  SPR_DIVE[5] = '...............oHHHo.oHHo...';

  const PAL_P1 = {
    o: '#854e0a', // 깊은 호박-브라운 외곽선 (검정 미사용)
    H: '#fff2a6',
    Y: '#ffd447',
    D: '#e5a922',
    B: '#fff8d6',
    b: '#edd895',
    e: '#4a2906',
    w: '#ffffff',
    c: '#f27263',
    m: '#993d18',
    T: '#e43b44', // 빨간 넥타이
    t: '#a3212a',
    S: '#78ccff',
  };

  const PAL_P2 = {
    o: '#125245', // 깊은 청록 외곽선 (검정 미사용)
    H: '#c4fff0',
    Y: '#5ce0c0',
    D: '#34b597',
    B: '#e6fff9',
    b: '#b3e6da',
    e: '#0d362d',
    w: '#ffffff',
    c: '#f0829e',
    m: '#195c4e',
    T: '#3b7dd8', // 코발트 넥타이
    t: '#1e4a8c',
    S: '#78ccff',
  };

  const PAL_SPEC_A = {
    o: '#7d2f2b',
    H: '#ffd6cc',
    Y: '#ff9685',
    D: '#db6e5c',
    B: '#ffede8',
    b: '#ebd0c8',
    e: '#471715',
    w: '#ffffff',
    c: '#ffd447',
    m: '#752924',
    T: '#3fb89c',
    t: '#1d6b58',
    S: '#78ccff',
  };

  // 로컬 비주얼 이펙트 상태
  let frame = 0;
  let lastHitTick = -1;
  let shakeT = 0;
  let shakeAmp = 0;
  let netWobble = 0;
  let scorePopT = 0;
  let scorePopText = '';
  let scorePopX = 180;
  let scorePopY = 100;
  let particles = [];
  let trail = [];
  let lastScore1 = 0;
  let lastScore2 = 0;

  function resetEffects() {
    frame = 0;
    lastHitTick = -1;
    shakeT = 0;
    shakeAmp = 0;
    netWobble = 0;
    scorePopT = 0;
    particles = [];
    trail = [];
    lastScore1 = 0;
    lastScore2 = 0;
  }

  function spawnBurst(x, y, count, colors, speed = 3.5, life = 22, size = 3) {
    for (let i = 0; i < count; i++) {
      const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = speed * (0.5 + Math.random() * 0.8);
      particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 0.6,
        life,
        maxLife: life,
        size,
        col: colors[i % colors.length],
        g: 0.08,
      });
    }
  }

  function spawnDust(x, y, dir = 1, count = 5) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + (Math.random() - 0.5) * 14,
        y: y - Math.random() * 5,
        vx: -dir * (0.8 + Math.random() * 1.8),
        vy: -0.6 - Math.random() * 1.5,
        life: 18,
        maxLife: 18,
        size: 3,
        col: i % 2 === 0 ? '#faecc8' : '#e6bd6e',
        g: 0.04,
      });
    }
  }

  function drawSprite(ctx, grid, pal, cx, cy, scale = 2, flip = false) {
    const h = grid.length;
    const w = grid[0].length;
    const ox = Math.round(cx - (w * scale) / 2);
    const oy = Math.round(cy - (h * scale) / 2);
    for (let j = 0; j < h; j++) {
      const row = grid[j];
      for (let i = 0; i < w; i++) {
        const ch = row[i];
        if (ch === '.' || !pal[ch]) continue;
        const px = flip ? (w - 1 - i) : i;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(ox + px * scale, oy + j * scale, scale, scale);
      }
    }
  }

  // ---- 완벽한 원형 픽셀 배구공 (모든 위치·회전 각도에서 둥근 구 형태 유지) ----
  // 2px 픽셀 격자로 반지름 15px (지름 30px) 원을 수학적으로 래스터화
  function drawRoundPixelBall(ctx, b) {
    const cx = Math.round(b.x);
    const cy = Math.round(b.y);

    // 둥근 잔상 트레일 (원형 픽셀!)
    if (trail.length > 1) {
      trail.forEach((pt, idx) => {
        const ratio = (idx + 1) / (trail.length + 1);
        ctx.globalAlpha = pt.spiked ? ratio * 0.48 : ratio * 0.18;
        ctx.fillStyle = pt.spiked ? '#ff8b42' : '#fff7e0';
        const tr = Math.max(4, Math.round(12 * ratio));
        drawPixelDisc(ctx, Math.round(pt.x), Math.round(pt.y), tr, 2);
      });
      ctx.globalAlpha = 1;
    }

    // 스쿼시는 미세하게 유지(0.92~1.08)해 네모나게 뭉개지지 않게 함
    const sx = Math.max(0.90, Math.min(1.10, b.squashX || 1));
    const sy = Math.max(0.90, Math.min(1.10, b.squashY || 1));
    const spin = b.spin || 0;
    const cosA = Math.cos(spin);
    const sinA = Math.sin(spin);

    const R = 15; // 논리 반지름 15px (지름 30px)
    const step = 2; // 2px 도트 해상도

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(sx, sy);

    for (let py = -R; py <= R - step; py += step) {
      for (let px = -R; px <= R - step; px += step) {
        const mx = px + step * 0.5;
        const my = py + step * 0.5;
        const dist = Math.hypot(mx, my);
        if (dist > R) continue;

        let col;
        if (dist > R - 2.1) {
          // 외곽선: 어두운 테라코타/갈색 (순수 검정 미사용)
          col = '#7a3d1c';
        } else {
          // 구면(Sphere) 좌표로 회전하는 클래식 비치/배구공 곡선 패널
          const nx = mx / (R - 2);
          const ny = my / (R - 2);
          const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));

          // 2D 회전 적용
          const rx = nx * cosA - ny * sinA;
          const ry = nx * sinA + ny * cosA;

          // 곡선 이음새(seam) 판정
          const curve1 = ry - 0.38 * Math.sin(rx * Math.PI);
          const curve2 = rx + 0.35 * Math.sin(ry * Math.PI);

          if (Math.abs(curve1) < 0.11 || Math.abs(curve2) < 0.11) {
            col = '#b56c43'; // 따뜻한 이음새 선
          } else if (curve1 < 0 && curve2 < 0) {
            col = '#e8584a'; // 산호 빨강 패널
          } else if (curve1 >= 0 && curve2 >= 0) {
            col = '#3b82db'; // 바다 파랑 패널
          } else if (curve1 < 0 && curve2 >= 0) {
            col = '#ffd659'; // 햇살 노랑 패널
          } else {
            col = '#fff8e3'; // 따뜻한 크림 패널
          }

          // 태양 방향(좌상단) 고정 하이라이트 & 우하단 입체 음영
          const light = -0.45 * nx - 0.55 * ny + 0.70 * nz;
          if (nx < -0.15 && ny < -0.15 && light > 0.88) {
            col = '#ffffff';
          } else if (light < 0.28) {
            // 어두운 음영 톤으로 자연스럽게 구형 입체감 부여
            if (col === '#e8584a') col = '#bd392d';
            else if (col === '#3b82db') col = '#255da3';
            else if (col === '#ffd659') col = '#d9a429';
            else if (col === '#fff8e3') col = '#decba6';
          }
        }
        ctx.fillStyle = col;
        ctx.fillRect(px, py, step, step);
      }
    }

    ctx.restore();
  }

  function drawPixelDisc(ctx, cx, cy, r, step) {
    for (let y = -r; y <= r - step; y += step) {
      for (let x = -r; x <= r - step; x += step) {
        if (Math.hypot(x + step * 0.5, y + step * 0.5) <= r) {
          ctx.fillRect(cx + x, cy + y, step, step);
        }
      }
    }
  }

  function drawBackground(ctx, W, H, floorY, t, cheering) {
    // 1. 풍부한 다단계 도트 하늘
    const skyBands = [
      [0, 30, '#366cc2'],
      [30, 32, '#4a85d6'],
      [62, 34, '#66a4eb'],
      [96, 32, '#8cc5f7'],
      [128, 28, '#b5dfff'],
      [156, 16, '#d9f1ff'],
    ];
    for (const [y, h, col] of skyBands) {
      ctx.fillStyle = col;
      ctx.fillRect(0, y, W, h);
    }

    // 둥근 도트 태양 + 후광
    ctx.fillStyle = 'rgba(255, 243, 184, 0.35)';
    drawPixelDisc(ctx, 320, 30, 22, 2);
    ctx.fillStyle = '#fff2a6';
    drawPixelDisc(ctx, 320, 30, 15, 2);
    ctx.fillStyle = '#ffd447';
    drawPixelDisc(ctx, 320, 30, 11, 2);

    // 푹신한 음영 구름 2개
    const c1 = ((t * 0.16) % (W + 100)) - 70;
    const c2 = ((t * 0.10 + 195) % (W + 100)) - 70;
    drawCloud(ctx, Math.round(c1), 32, 1);
    drawCloud(ctx, Math.round(c2), 56, 0.8);

    // 갈매기 2마리
    for (let g = 0; g < 2; g++) {
      const gx = Math.round(((t * (0.45 + g * 0.15) + g * 160) % (W + 40)) - 20);
      const gy = 42 + g * 18;
      const wing = ((t + g * 5) >> 3) % 2 === 0 ? -2 : 2;
      ctx.fillStyle = '#f5faff';
      ctx.fillRect(gx, gy, 4, 2);
      ctx.fillRect(gx - 4, gy + wing, 4, 2);
      ctx.fillRect(gx + 4, gy + wing, 4, 2);
    }

    // 2. 반짝이는 바다 + 태양 반사길 + 작은 돛단배
    ctx.fillStyle = '#2f72b0';
    ctx.fillRect(0, 168, W, 28);
    ctx.fillStyle = '#4791cf';
    ctx.fillRect(0, 174, W, 16);
    // 바다 위 햇빛 반사
    for (let wy = 172; wy < 192; wy += 4) {
      const rw = 24 - (wy - 172) * 0.6;
      const off = Math.round(Math.sin(t / 10 + wy) * 3);
      ctx.fillStyle = '#fff1b8';
      ctx.fillRect(Math.round(320 - rw / 2 + off), wy, Math.round(rw), 2);
    }
    // 파도 물결
    for (let wx = 0; wx < W; wx += 26) {
      const shift = Math.round(Math.sin(t / 14 + wx * 0.1) * 3);
      ctx.fillStyle = '#c4e8ff';
      ctx.fillRect(wx + shift, 178 + ((wx / 26) % 2) * 6, 10, 2);
    }
    // 작은 돛단배
    const boatX = Math.round(((t * 0.08 + 90) % 160) + 70);
    ctx.fillStyle = '#7d4a26';
    ctx.fillRect(boatX, 166, 14, 4);
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(boatX + 6, 156, 2, 10);
    ctx.fillRect(boatX + 8, 158, 4, 6);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(boatX + 4, 160, 2, 4);

    // 왼쪽 원경: 퇴사한 대형 빌딩 (안테나 & 창문 디테일)
    ctx.fillStyle = '#4c6594';
    ctx.fillRect(10, 124, 30, 46);
    ctx.fillStyle = '#364b73';
    ctx.fillRect(10, 124, 30, 3);
    ctx.fillRect(24, 114, 2, 10);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(24, 112, 2, 2);
    for (let ry = 132; ry < 166; ry += 8) {
      ctx.fillStyle = (ry % 16 === 0) ? '#ffe999' : '#85a5d4';
      ctx.fillRect(15, ry, 6, 4);
      ctx.fillRect(27, ry, 6, 4);
    }

    // 오른쪽 원경: 우리 회계사무소 (지붕, 간판, 차양, 창문)
    ctx.fillStyle = '#c98e55';
    ctx.fillRect(294, 144, 54, 28);
    ctx.fillStyle = '#7d4f24';
    ctx.fillRect(292, 142, 58, 4);
    ctx.fillStyle = '#3fb89c';
    ctx.fillRect(298, 134, 46, 9);
    ctx.fillStyle = '#1d6b58';
    ctx.fillRect(298, 132, 46, 2);
    // 창문 & 문
    ctx.fillStyle = '#fff0a6';
    ctx.fillRect(302, 150, 16, 12);
    ctx.fillStyle = '#7d4f24';
    ctx.fillRect(309, 150, 2, 12);
    ctx.fillStyle = '#8c5a2b';
    ctx.fillRect(326, 152, 14, 20);
    ctx.fillStyle = '#ffd447';
    ctx.fillRect(336, 162, 2, 2);

    // 3. 나무 울타리 & 응원하는 퇴사 동료 2명 (득점 시 깃발 흔들며 점프!)
    ctx.fillStyle = '#c79356';
    ctx.fillRect(0, 192, W, 14);
    ctx.fillStyle = '#8c5b28';
    ctx.fillRect(0, 192, W, 2);
    ctx.fillRect(0, 204, W, 2);
    for (let fx = 8; fx < W; fx += 24) {
      ctx.fillStyle = '#9e6830';
      ctx.fillRect(fx, 192, 4, 14);
    }
    const specBounce = cheering ? (Math.sin(t * 0.55) > 0 ? -7 : 0) : (Math.sin(t / 14) > 0 ? -1 : 0);
    drawSprite(ctx, cheering ? SPR_WIN : SPR_IDLE_1, PAL_SPEC_A, 132, 184 + specBounce, 0.85, false);
    drawSprite(ctx, cheering ? SPR_WIN : SPR_IDLE_2, PAL_P1, 228, 184 + specBounce, 0.85, true);
    if (cheering) {
      // 응원 깃발
      ctx.fillStyle = '#e43b44';
      ctx.fillRect(144, 168 + specBounce, 8, 5);
      ctx.fillStyle = '#3b7dd8';
      ctx.fillRect(208, 168 + specBounce, 8, 5);
    }

    // 왼쪽 야자수 (줄기 마디 + 코코넛 + 잎)
    ctx.fillStyle = '#8c582b';
    ctx.fillRect(16, 160, 6, 42);
    ctx.fillStyle = '#6b3f1a';
    for (let py = 166; py < 200; py += 8) ctx.fillRect(16, py, 6, 2);
    ctx.fillStyle = '#2d8a4e';
    ctx.fillRect(2, 152, 34, 8);
    ctx.fillRect(6, 146, 26, 6);
    ctx.fillStyle = '#52c478';
    ctx.fillRect(8, 148, 22, 4);
    ctx.fillStyle = '#6b3f1a';
    ctx.fillRect(14, 158, 4, 4);
    ctx.fillRect(20, 158, 4, 4);

    // 4. 입체감 있는 도트 모래 코트
    ctx.fillStyle = '#f2d085';
    ctx.fillRect(0, 206, W, H - 206);
    ctx.fillStyle = '#e3bb68';
    ctx.fillRect(0, floorY - 2, W, H - floorY + 2);
    ctx.fillStyle = '#d4a853';
    ctx.fillRect(0, floorY + 18, W, H - floorY - 18);

    // 원근감 있는 코트 경계선 (하얀 테이프)
    ctx.fillStyle = '#fff9eb';
    ctx.fillRect(14, floorY - 3, W - 28, 3);
    ctx.fillRect(10, floorY + 15, W - 20, 2);
    ctx.fillRect(12, floorY - 3, 3, 20);
    ctx.fillRect(W - 15, floorY - 3, 3, 20);

    // 모래 결 도트
    ctx.fillStyle = '#c49441';
    for (let sx = 20; sx < W - 16; sx += 28) {
      ctx.fillRect(sx, floorY + 5 + ((sx * 7) % 10), 4, 2);
      ctx.fillRect(sx + 12, floorY + 12 + ((sx * 3) % 10), 3, 2);
    }
  }

  function drawCloud(ctx, x, y, sc) {
    const w = Math.round(54 * sc);
    const h = Math.round(14 * sc);
    ctx.fillStyle = '#f5faff';
    ctx.fillRect(x, y, w, h);
    ctx.fillRect(x + Math.round(10 * sc), y - Math.round(8 * sc), Math.round(30 * sc), Math.round(10 * sc));
    ctx.fillRect(x + Math.round(24 * sc), y - Math.round(12 * sc), Math.round(18 * sc), Math.round(8 * sc));
    ctx.fillStyle = '#cfe5fc';
    ctx.fillRect(x + 2, y + h - 3, w - 4, 3);
  }

  function drawNet(ctx, netX, netTopY, floorY, wobble) {
    const wob = Math.round(Math.sin(wobble * 1.4) * Math.min(3, wobble * 0.35));
    // 바닥 그림자
    ctx.fillStyle = 'rgba(130, 88, 28, 0.35)';
    ctx.fillRect(netX - 10, floorY + 2, 20, 5);

    // 기둥 (3D 하이라이트 + 어두운 네이비 외곽선)
    ctx.fillStyle = '#2d395c';
    ctx.fillRect(netX - 5, netTopY - 2, 10, floorY - netTopY + 8);
    ctx.fillStyle = '#6c7fa8';
    ctx.fillRect(netX - 3, netTopY, 6, floorY - netTopY + 4);
    ctx.fillStyle = '#9fb2d9';
    ctx.fillRect(netX - 2, netTopY, 2, floorY - netTopY + 4);

    // 상단 빨강-흰색 줄무늬 테이프
    ctx.fillStyle = '#fff9eb';
    ctx.fillRect(netX - 6 + wob, netTopY - 4, 12, 9);
    ctx.fillStyle = '#e43b44';
    ctx.fillRect(netX - 6 + wob, netTopY - 4, 12, 3);
    ctx.fillStyle = '#9c222a';
    ctx.fillRect(netX - 6 + wob, netTopY + 5, 12, 2);

    // 촘촘한 그물망
    for (let ny = netTopY + 8; ny < floorY - 2; ny += 6) {
      ctx.fillStyle = '#e3ecff';
      ctx.fillRect(netX - 4 + wob, ny, 8, 2);
      ctx.fillStyle = '#475882';
      ctx.fillRect(netX - 3 + wob, ny + 2, 6, 2);
    }

    // 받침대
    ctx.fillStyle = '#3d4c73';
    ctx.fillRect(netX - 8, floorY - 2, 16, 6);
    ctx.fillStyle = '#6c7fa8';
    ctx.fillRect(netX - 6, floorY - 2, 12, 2);
  }

  function pickSprite(p, isWinner, isLoser, pauseTicks) {
    if (pauseTicks > 0) {
      if (isWinner) return SPR_WIN;
      if (isLoser) return SPR_LOSE;
    }
    if (p.diveT > 0) return SPR_DIVE;
    if (p.spikeAnimT > 0) return SPR_SPIKE;
    if (!p.onGround) return SPR_JUMP;
    if (Math.abs(p.vx) > 0.4) return ((frame >> 2) % 2 === 0) ? SPR_MOVE_1 : SPR_MOVE_2;
    return ((frame >> 4) % 2 === 0) ? SPR_IDLE_1 : SPR_IDLE_2;
  }

  function draw(canvas, state, p1Name, p2Name, mySide) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const W = canvas.width;
    const H = canvas.height;
    const FLOOR_Y = 236;
    const NET_X = 180;
    const NET_TOP_Y = 140;
    frame++;

    if (state && state.hitEvent && state.hitEvent.tick !== lastHitTick) {
      lastHitTick = state.hitEvent.tick;
      const ev = state.hitEvent;
      if (ev.type === 'spike') {
        shakeT = 10;
        shakeAmp = 4;
        spawnBurst(ev.x, ev.y, 16, ['#fff2a6', '#ff6b57', '#ffd447', '#ffffff'], 4.4, 24, 4);
        if (window.SFX && SFX.vbSpike) SFX.vbSpike();
      } else if (ev.type === 'normal') {
        spawnBurst(ev.x, ev.y, 9, ['#fff8e6', '#ffd447', '#7ef2d4'], 2.6, 16, 3);
        if (window.SFX && SFX.vbHit) SFX.vbHit();
      } else if (ev.type === 'net') {
        netWobble = 10;
        spawnBurst(ev.x, ev.y, 6, ['#dbe6ff', '#e43b44'], 2.0, 14, 2);
        if (window.SFX && SFX.vbNet) SFX.vbNet();
      } else if (ev.type === 'floor') {
        shakeT = 8;
        shakeAmp = 3;
        spawnBurst(ev.x, FLOOR_Y, 14, ['#faecc8', '#e8b658', '#fff8e6'], 3.4, 22, 3);
      } else if (ev.type === 'dive') {
        spawnDust(ev.x, FLOOR_Y, ev.dir || 1, 8);
        if (window.SFX && SFX.vbDive) SFX.vbDive();
      }
    }

    if (state) {
      if (state.score1 !== lastScore1 || state.score2 !== lastScore2) {
        const who = state.score1 > lastScore1 ? 1 : 2;
        lastScore1 = state.score1;
        lastScore2 = state.score2;
        scorePopT = 34;
        scorePopText = '+1 득점!';
        scorePopX = who === 1 ? 90 : 270;
        scorePopY = 104;
      }
      if (state.p1.onGround && Math.abs(state.p1.vx) > 2 && frame % 6 === 0) {
        spawnDust(state.p1.x, FLOOR_Y, Math.sign(state.p1.vx), 3);
      }
      if (state.p2.onGround && Math.abs(state.p2.vx) > 2 && frame % 6 === 0) {
        spawnDust(state.p2.x, FLOOR_Y, Math.sign(state.p2.vx), 3);
      }
      trail.push({ x: state.ball.x, y: state.ball.y, spiked: Boolean(state.ball.isSpiked) });
      if (trail.length > (state.ball.isSpiked ? 8 : 4)) trail.shift();
    }

    if (shakeT > 0) shakeT--;
    if (netWobble > 0) netWobble = Math.max(0, netWobble - 0.6);
    if (scorePopT > 0) scorePopT--;

    ctx.save();
    if (shakeT > 0) {
      const sx = Math.round((Math.random() - 0.5) * shakeAmp * 2);
      const sy = Math.round((Math.random() - 0.5) * shakeAmp * 2);
      ctx.translate(sx, sy);
    }

    const cheering = Boolean(state && state.pauseTicks > 0 && (state.score1 > 0 || state.score2 > 0));
    drawBackground(ctx, W, H, FLOOR_Y, frame, cheering);

    if (!state) {
      drawNet(ctx, NET_X, NET_TOP_Y, FLOOR_Y, 0);
      ctx.restore();
      return;
    }

    // 동적 타원/픽셀 그림자
    const ballH = Math.max(0, FLOOR_Y - state.ball.y);
    const bShadW = Math.max(12, Math.round(32 - ballH * 0.09));
    ctx.fillStyle = 'rgba(128, 84, 24, 0.36)';
    ctx.fillRect(Math.round(state.p1.x - 24), FLOOR_Y + 2, 48, 6);
    ctx.fillRect(Math.round(state.p2.x - 24), FLOOR_Y + 2, 48, 6);
    ctx.fillStyle = 'rgba(110, 70, 20, 0.40)';
    ctx.fillRect(Math.round(state.ball.x - bShadW / 2), FLOOR_Y + 3, bShadW, 5);

    // 네트
    drawNet(ctx, NET_X, NET_TOP_Y, FLOOR_Y, netWobble);

    // 큼직한 28x28 * 2 = 56x56px 캐릭터 (클래식 피카츄배구 비율!)
    const lastScorer = state.lastScorer || 0;
    const spr1 = pickSprite(state.p1, lastScorer === 1, lastScorer === 2, state.pauseTicks);
    const spr2 = pickSprite(state.p2, lastScorer === 2, lastScorer === 1, state.pauseTicks);

    drawSprite(ctx, spr1, PAL_P1, state.p1.x, state.p1.y - 2, 2, state.p1.dir < 0);
    drawSprite(ctx, spr2, PAL_P2, state.p2.x, state.p2.y - 2, 2, state.p2.dir < 0);

    // 캐릭터 발밑 닉네임 태그
    drawMiniName(ctx, state.p1.x, FLOOR_Y + 12, p1Name, '#ffd447', mySide === 1);
    drawMiniName(ctx, state.p2.x, FLOOR_Y + 12, p2Name, '#5ce0c0', mySide === 2);

    // 서브 표시기
    if (state.serveReady) {
      const sy = Math.round(state.ball.y - 24 + Math.sin(frame / 5) * 3);
      ctx.fillStyle = '#253154';
      ctx.fillRect(Math.round(state.ball.x - 24), sy - 14, 48, 15);
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 2;
      ctx.strokeRect(Math.round(state.ball.x - 24), sy - 14, 48, 15);
      ctx.fillStyle = '#ffd447';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('▼ 서브', Math.round(state.ball.x), sy - 3);
      ctx.textAlign = 'left';
    }

    // 완벽한 원형 도트 배구공
    drawRoundPixelBall(ctx, state.ball);

    // 파티클
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.g;
      pt.life--;
      if (pt.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = pt.life / pt.maxLife;
      ctx.fillStyle = pt.col;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;

    // 스코어 팝업
    if (scorePopT > 0) {
      const py = scorePopY - (34 - scorePopT) * 0.65;
      ctx.font = 'bold 16px monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#7a3e1b';
      ctx.fillText(scorePopText, scorePopX + 2, Math.round(py) + 2);
      ctx.fillStyle = '#fff2a6';
      ctx.fillText(scorePopText, scorePopX, Math.round(py));
      ctx.textAlign = 'left';
    }

    // 매치 포인트
    if ((state.score1 === 14 || state.score2 === 14) && !state.pointBanner) {
      ctx.fillStyle = 'rgba(163, 36, 44, 0.90)';
      ctx.fillRect(126, 8, 108, 20);
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 2;
      ctx.strokeRect(126, 8, 108, 20);
      ctx.fillStyle = '#fff8e6';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('🔥 매치 포인트!', 180, 22);
      ctx.textAlign = 'left';
    }

    // 득점 / 시작 배너 (상단 고정)
    if (state.pointBanner) {
      ctx.fillStyle = 'rgba(30, 39, 68, 0.92)';
      ctx.fillRect(66, 10, 228, 30);
      ctx.strokeStyle = '#ffd447';
      ctx.lineWidth = 3;
      ctx.strokeRect(66, 10, 228, 30);
      ctx.fillStyle = '#ffd447';
      ctx.font = 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(state.pointBanner, 180, 30);
      ctx.textAlign = 'left';
    }

    ctx.restore();
  }

  function drawMiniName(ctx, cx, y, name, col, isMe) {
    const label = isMe ? '★ ' + name : name;
    ctx.font = 'bold 10px monospace';
    const w = ctx.measureText(label).width + 8;
    const x = Math.max(4, Math.min(356 - w, Math.round(cx - w / 2)));
    ctx.fillStyle = 'rgba(29, 36, 61, 0.85)';
    ctx.fillRect(x, y, w, 14);
    ctx.fillStyle = col;
    ctx.fillText(label, x + 4, y + 10);
  }

  return { draw, resetEffects };
})();
