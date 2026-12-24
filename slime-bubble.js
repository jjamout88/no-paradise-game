// 슬라임 말풍선 꾸미기 — 상점 말풍선 뽑기 (색 7 + 모양 5 = 12종, 4랭크)
// 색 하나와 모양 하나를 각각 착용. 착용한 게 없으면(null) 원래 기본 말풍선 모습 그대로.
// 기본 모습: 사무소 슬라임 위 말풍선 = 흰색(#fffdf5) 바탕 + 네모, 채팅 탭 = 남색 바탕 + 네모.
// 그래서 흰색 말풍선과 네모 모양은 처음부터 가진 것으로 처리.
// 테두리는 같은 색 계열의 어두운 색. 순수 검정 없음.
window.SlimeBubble = (function () {
  const RANKS = (window.SlimeHats && SlimeHats.RANKS) || {
    normal: { key: 'normal', label: '일반', chance: 60, color: '#c9d3ea' },
    rare:   { key: 'rare',   label: '희귀', chance: 27, color: '#6fb4ff' },
    epic:   { key: 'epic',   label: '영웅', chance: 10, color: '#c79bff' },
    legend: { key: 'legend', label: '전설', chance: 3,  color: '#ffd45a' },
  };
  const ITEMS = [
    // 색
    { id: 'bubble_white',   name: '흰색 말풍선',   kind: 'color', rank: 'normal', fill: '#fffdf5', border: '#3b4568', text: '#252f4d' },
    { id: 'bubble_yellow',  name: '노랑 말풍선',   kind: 'color', rank: 'normal', fill: '#fff1a0', border: '#8a6410', text: '#3a2c08' },
    { id: 'bubble_sky',     name: '하늘색 말풍선', kind: 'color', rank: 'normal', fill: '#cdeeff', border: '#2a6a98', text: '#16324a' },
    { id: 'bubble_pink',    name: '분홍 말풍선',   kind: 'color', rank: 'rare',   fill: '#ffd3e6', border: '#9a2f60', text: '#4a1430' },
    { id: 'bubble_green',   name: '초록 말풍선',   kind: 'color', rank: 'rare',   fill: '#cff3c8', border: '#2a6e3a', text: '#143a1e' },
    { id: 'bubble_gold',    name: '금색 말풍선',   kind: 'color', rank: 'epic',   fill: '#ffd95a', border: '#8a5a10', text: '#3e2806', shine: '#fff6c0' },
    { id: 'bubble_rainbow', name: '무지개 말풍선', kind: 'color', rank: 'legend', fill: '#fffdf5', border: '#5a3a78', text: '#252f4d', rainbow: true },
    // 모양
    { id: 'shape_round',  name: '둥근 모양', kind: 'shape', rank: 'normal', shape: 'round' },
    { id: 'shape_square', name: '네모 모양', kind: 'shape', rank: 'normal', shape: 'square' },
    { id: 'shape_cloud',  name: '구름 모양', kind: 'shape', rank: 'normal', shape: 'cloud' },
    { id: 'shape_star',   name: '별 모양',   kind: 'shape', rank: 'rare',   shape: 'star' },
    { id: 'shape_heart',  name: '하트 모양', kind: 'shape', rank: 'epic',   shape: 'heart' },
  ];
  const RAINBOW = ['#e8504a', '#f09a3a', '#e0c020', '#3fae5a', '#3a7fd8', '#8a5ad0'];
  const DEFAULT_OWNED = ['bubble_white', 'shape_square'];
  const BY_ID = {};
  ITEMS.forEach((d) => { BY_ID[d.id] = d; });
  function get(id) { return id && BY_ID[id] ? BY_ID[id] : null; }
  function rankOf(id) { const d = get(id); return d ? RANKS[d.rank] : null; }

  function stored(id) {
    try {
      const obj = JSON.parse(localStorage.getItem('paradise_avatar_bubbles') || '{}');
      return obj && obj[id] ? obj[id] : null;
    } catch (_) { return null; }
  }
  function clean(v) { return v === undefined || v === null || v === '' || v === 'none' ? null : v; }
  // 플레이어의 착용 말풍선 { color, shape }. 서버 값 > 이 기기 저장값
  function resolve(player) {
    const p = (player && typeof player === 'object') ? player : { id: player };
    if (p.bubbleColor !== undefined || p.bubbleShape !== undefined) {
      return { color: clean(p.bubbleColor), shape: clean(p.bubbleShape) };
    }
    const id = p.id !== undefined && p.id !== null ? String(p.id) : '';
    const st = id ? stored(id) : null;
    if (st) return { color: clean(st.color), shape: clean(st.shape) };
    return { color: null, shape: null };
  }

  // ---------- 캔버스(사무소) 말풍선 ----------
  // b: { x, y, w, h, lines, cx, bottom }  (pixel-art.js bubbleBox 결과)
  // style: { color, shape }, defaults: { fill, border, text } 그 자리의 기본 색
  function rect(ctx, x, y, w, h, c) { if (w <= 0 || h <= 0) return; ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }

  // 모양별 테두리 포함 실루엣을 그림. 반환: 안쪽 영역은 그대로, 바깥으로 튀어나온 장식은 그림
  function silhouette(ctx, x, y, w, h, shape, c, grow) {
    const g = grow; // 테두리면 2, 안쪽이면 0
    const X = x - g, Y = y - g, W = w + g * 2, H = h + g * 2;
    if (shape === 'round') {
      const r = 3 + g;
      rect(ctx, X + r, Y, W - r * 2, H, c);
      rect(ctx, X, Y + r, W, H - r * 2, c);
      rect(ctx, X + 2, Y + 1, W - 4, H - 2, c);
      rect(ctx, X + 1, Y + 2, W - 2, H - 4, c);
      return;
    }
    if (shape === 'cloud') {
      rect(ctx, X, Y, W, H, c);
      // 위쪽 봉우리 3개
      const n = 3, bw = Math.max(6, Math.floor(W / n));
      for (let i = 0; i < n; i++) {
        const bx = X + Math.round((W - bw) * i / (n - 1));
        const bh = 3 + g + (i === 1 ? 2 : 0);
        rect(ctx, bx + 2, Y - bh, bw - 4, bh + 2, c);
        rect(ctx, bx + 1, Y - bh + 1, bw - 2, bh + 1, c);
        rect(ctx, bx, Y - bh + 2, bw, bh, c);
      }
      // 옆 봉우리
      rect(ctx, X - 2 - (g ? 0 : 0), Y + Math.round(H / 2) - 3, 3, 6, c);
      rect(ctx, X + W - 1, Y + Math.round(H / 2) - 3, 3, 6, c);
      return;
    }
    rect(ctx, X, Y, W, H, c);
    if (shape === 'star') {
      // 위 가운데 별 꼭지 + 양옆 꼭지
      const mx = X + Math.round(W / 2);
      const s = g; // 테두리 두께
      for (let k = 0; k < 5 + s; k++) {
        const half = Math.max(1, Math.round((k + 1) / 2)) + (s ? 1 : 0);
        rect(ctx, mx - half, Y - (5 + s) + k, half * 2, 1, c);
      }
      rect(ctx, X - 3 - s, Y + 2, 3 + s, 3, c);
      rect(ctx, X - 1 - s, Y + 1, 2 + s, 5, c);
      rect(ctx, X + W, Y + 2, 3 + s, 3, c);
      rect(ctx, X + W - 1, Y + 1, 2 + s, 5, c);
    } else if (shape === 'heart') {
      // 위쪽 하트 봉우리 두 개
      const s = g;
      const qw = Math.max(6, Math.round(W / 3));
      [[X + 1, qw], [X + W - 1 - qw, qw]].forEach(([bx, ww]) => {
        rect(ctx, bx, Y - 3 - s, ww, 4 + s, c);
        rect(ctx, bx + 1, Y - 4 - s, ww - 2, 2, c);
      });
    }
  }

  function rainbowBorder(ctx, x, y, w, h, g) {
    // 테두리 띠를 가로 구간별로 무지개 색으로
    const X = x - g, Y = y - g, W = w + g * 2, H = h + g * 2;
    const seg = Math.max(2, Math.round(W / 12));
    for (let sx = X; sx < X + W; sx += seg) {
      const c = RAINBOW[Math.floor((sx - X) / seg) % RAINBOW.length];
      const ww = Math.min(seg, X + W - sx);
      rect(ctx, sx, Y, ww, g, c);
      rect(ctx, sx, Y + H - g, ww, g, c);
    }
    for (let sy = Y; sy < Y + H; sy += seg) {
      const c = RAINBOW[Math.floor((sy - Y) / seg) % RAINBOW.length];
      const hh = Math.min(seg, Y + H - sy);
      rect(ctx, X, sy, g, hh, c);
      rect(ctx, X + W - g, sy, g, hh, c);
    }
  }

  function drawCanvasBubble(ctx, b, style, defaults) {
    const st = style || {};
    const col = get(st.color);
    const shp = get(st.shape);
    const shape = shp ? shp.shape : 'square';
    const fill = col ? col.fill : defaults.fill;
    const border = col ? col.border : defaults.border;
    const text = col ? col.text : defaults.text;
    const { x, y, w, h, lines, cx } = b;
    const G = 2;
    // 테두리
    silhouette(ctx, x, y, w, h, shape, border, G);
    if (col && col.rainbow) rainbowBorder(ctx, x, y, w, h, G);
    // 안쪽
    silhouette(ctx, x, y, w, h, shape, fill, 0);
    if (col && col.shine) { rect(ctx, x + 2, y + 1, 4, 1, col.shine); rect(ctx, x + 1, y + 2, 1, 3, col.shine); }
    // 꼬리
    const tx = Math.max(x + 4, Math.min(x + w - 7, Math.round(cx)));
    const tailEnd = Math.max(y + h + 5, Math.min(b.bottom + 5, y + h + 40));
    if (shape === 'heart') {
      // 하트는 아래 뾰족한 끝이 꼬리 역할
      const mx = x + Math.round(w / 2);
      rect(ctx, mx - 5, y + h, 10, G, border);
      rect(ctx, mx - 3, y + h + G, 6, 2, border);
      rect(ctx, mx - 1, y + h + G + 2, 2, 2, border);
      rect(ctx, mx - 3, y + h, 6, G, fill);
      rect(ctx, mx - 1, y + h + G, 2, 2, fill);
    } else if (tailEnd > y + h + 6) {
      rect(ctx, tx - 3, y + h, 7, tailEnd - y - h - 2 + (shape === 'square' ? 0 : 0), border);
      rect(ctx, tx - 1, y + h, 3, tailEnd - y - h - 3, fill);
    } else {
      rect(ctx, tx - 3, y + h, 7, 3 + G, border);
      rect(ctx, tx - 2, y + h + 3 + G, 5, 2, border);
      rect(ctx, tx - 2, y + h, 5, 3, fill);
      rect(ctx, tx - 1, y + h + 3, 3, 2, fill);
    }
    // 글자
    ctx.fillStyle = text;
    lines.forEach((l, i) => {
      const lw = ctx.measureText(l).width;
      ctx.fillText(l, Math.round(x + (w - lw) / 2), y + 15 + i * 14);
    });
  }

  // ---------- 채팅 탭(DOM) 말풍선 ----------
  // el: .chat-bubble, style: { color, shape }, mine: 내 글인지
  function applyDom(el, style, mine) {
    const st = style || {};
    const col = get(st.color);
    const shp = get(st.shape);
    el.classList.remove('sb-round', 'sb-square', 'sb-cloud', 'sb-star', 'sb-heart', 'sb-rainbow', 'sb-custom');
    el.style.removeProperty('--sb-fill');
    el.style.removeProperty('--sb-border');
    el.style.removeProperty('--sb-text');
    if (!col && !shp) return; // 기본 모습 그대로
    el.classList.add('sb-custom');
    const shape = shp ? shp.shape : 'square';
    el.classList.add('sb-' + shape);
    const fill = col ? col.fill : (mine ? '#2b5c52' : '#333f66');
    const border = col ? col.border : (mine ? '#3ec9a7' : '#4c5d91');
    const text = col ? col.text : '';
    el.style.setProperty('--sb-fill', fill);
    el.style.setProperty('--sb-border', border);
    if (text) el.style.setProperty('--sb-text', text);
    if (col && col.rainbow) el.classList.add('sb-rainbow');
  }

  // 상점 결과/목록용: 작은 캔버스에 견본 말풍선
  function drawSample(canvas, style, text) {
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'bold 11px monospace';
    const t = text || '안녕!';
    const w = Math.max(44, ctx.measureText(t).width + 14);
    const h = 20;
    const x = Math.round((canvas.width - w) / 2), y = Math.round((canvas.height - h) / 2) - 5;
    drawCanvasBubble(ctx, { x, y, w, h, lines: [t], cx: x + w / 2, bottom: y + h }, style, { fill: '#fffdf5', border: '#3b4568', text: '#252f4d' });
  }

  return { ITEMS, RANKS, DEFAULT_OWNED, get, rankOf, resolve, stored, drawCanvasBubble, applyDom, drawSample };
})();
