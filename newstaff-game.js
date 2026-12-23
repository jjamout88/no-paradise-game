// 신입 빠따 — 날아오는 신입사원(new staff)을 타이밍 맞춰 빠따로 치는 게임
// 타이밍 판정·타격감은 kbo-feel 타격 미니게임(mg_bat.js)의 방식을 새로 옮김: 히트스톱, 플래시, 임팩트 버스트, 슬로모션
// 캐쉬 연동 없음, 최고 기록은 브라우저에만 저장. 진동 없음.
window.NewStaffGame = (function () {
  const W = 360, H = 480;
  const BEST_KEY = 'npwwr_best_newstaff';
  const HIT = { x: 236, y: 318 };       // 빠따가 닿는 지점
  const START = { x: 150, y: 150 };     // 신입이 날아오기 시작하는 곳(멀리)
  const CONTACT_T = 0.92, LEAD = 0.085; // 원작과 같은 기준
  const PERF_BASE = 0.02, GOOD_BASE = 0.11;
  const WIN = 1.0;
  const PERF = PERF_BASE * WIN * WIN, GOOD = GOOD_BASE * WIN;
  const LIVES = 3;

  let cv = null, ctx = null, raf = 0, last = 0, running = false, hooks = {};
  const G = {};
  const R = Math.random;

  function bestKey() { return BEST_KEY + '_' + (hooks.nick ? hooks.nick() : 'guest'); }
  function getBest() { try { return Number(localStorage.getItem(bestKey()) || 0) || 0; } catch (_) { return 0; } }
  function setBest(v) { try { localStorage.setItem(bestKey(), String(v)); } catch (_) {} }

  // ---- 도트: 신입사원 (날아오는 모습, 정면) ----
  // 외곽선 o 는 각 캐릭터 색 계열의 어두운 색
  const STAFF = [
    { // 남자 신입: 남색 정장, 빨간 넥타이
      pal: { o: '#4a2c1a', s: '#f6cda4', h: '#5a3822', H: '#3e2414', e: '#3a2418', w: '#fbf6ea', n: '#2c3a66', N: '#1d2746', t: '#d8453f', T: '#8e2422', p: '#232c4e', b: '#3a2418', m: '#b5654a', c: '#f2a48a' },
      rows: [
        '.....oooooo.....',
        '...oohhhhhhoo...',
        '..ohhhhhhhhhho..',
        '..ohhsssssshho..',
        '..osssssssssso..',
        '..oseesssseeso..',
        '..osssssssssso..',
        '..oscssmmsscso..',
        '...osssssssso...',
        '....oossssoo....',
        '..oowwwooowwwoo.',
        '.onnnwttwwnnnnno',
        'onNnnnwttwnnnNno',
        'osNnnnwttwnnnNso',
        '.oNnnnnwwwnnnNo.',
        '.opppppoopppppo.',
        '.oppppo..oppppo.',
        '.obbbbo..obbbbo.',
      ],
    },
    { // 여자 신입: 회색 재킷, 하늘색 블라우스, 단발
      pal: { o: '#3b2418', s: '#f8d2ac', h: '#4a2e22', H: '#33201a', e: '#3a2418', w: '#bfe3f5', n: '#6d7488', N: '#474d60', k: '#3d4256', m: '#c4605a', c: '#f2a48a', b: '#3a2418' },
      rows: [
        '.....oooooo.....',
        '...oohhhhhhoo...',
        '..ohhhhhhhhhho..',
        '.ohhhsssssshhho.',
        '.ohhsssssssshho.',
        '.ohseesssseeshho',
        '.ohsssssssssshho',
        '.ohscssmmsscshho',
        '.ohhsssssssshh o'.replace(' ', '.'),
        '..ohhoosssoohho.',
        '..oowwwwwwwwoo..',
        '.onnnwwwwwwnnnno',
        'onNnnnwwwwwnnnNo',
        'osNnnnnwwwnnnNso',
        '.oNnnnnnnnnnnNo.',
        '.okkkkkkkkkkkko.',
        '..osssso.osssso.',
        '..obbbbo.obbbbo.',
      ],
    },
    { // 안경 쓴 남자 신입: 갈색 머리, 초록 니트 조끼 + 흰 셔츠
      pal: { o: '#4a2c1a', s: '#f6cda4', h: '#8a5a2b', H: '#5e3a18', e: '#3a2418', g: '#3d4256', w: '#fbf6ea', v: '#3f8a5a', V: '#27593a', p: '#6b5a48', m: '#b5654a', c: '#f2a48a', b: '#3a2418', t: '#3b5dc9' },
      rows: [
        '.....oooooo.....',
        '...oohhhhhhoo...',
        '..ohhhhhhhhhho..',
        '..ohhsssssshho..',
        '..oggggssggggo..',
        '..ogeggssgeggo..',
        '..osssssssssso..',
        '..oscssmmsscso..',
        '...osssssssso...',
        '....oossssoo....',
        '..owwwwoowwwwo..',
        '.owwvvvvwwvvwwo.',
        'oswvvvvvwwvvvvso',
        '.owvvvvvttvvvwo.',
        '.oVvvvvvvvvvvVo.',
        '.opppppoopppppo.',
        '.oppppo..oppppo.',
        '.obbbbo..obbbbo.',
      ],
    },
    { // 곱슬머리 여자 신입: 노란 가디건
      pal: { o: '#3b2418', s: '#f8d2ac', h: '#6b3f24', H: '#472816', e: '#3a2418', w: '#fbf6ea', y: '#e8b83c', Y: '#a67c1c', k: '#4a4460', m: '#c4605a', c: '#f2a48a', b: '#5a2e22' },
      rows: [
        '....oooooooo....',
        '..oohhhhhhhhoo..',
        '.ohhHhhhhhhHhho.',
        '.ohhhsssssshhho.',
        'ohhhsssssssshhho',
        'ohhseesssseeshho',
        'ohhhsssssssshhho',
        '.ohhscssmmsschho',
        '.ohhhsssssshhho.',
        '..ohhoosssoohho.',
        '..ooyywwwwyyoo..',
        '.oyyyyywwyyyyyyo',
        'osyyyyyywwyyyyso',
        '.oYyyyyyyyyyyYo.',
        '.okkkkkkkkkkkko.',
        '..osssso.osssso.',
        '..obbbbo.obbbbo.',
      ],
    },
  ];

  // 타자 (옆모습, 왼쪽의 신입을 바라봄) — 준비 / 스텝 / 임팩트 / 팔로스루 4프레임
  // 프레임마다 몸 + 팔 + 빠따 + 손을 한 장에 같이 찍어서 손이 항상 빠따에 붙어 있음
  const BATTER_PAL = {
    o: '#4a2c1a', h: '#3e2a20', H: '#2a1c16', s: '#f6cda4', S: '#d9a37c', e: '#2e1c12', m: '#b5654a',
    w: '#fbf6ea', W: '#cfc4ad', n: '#2c3a66', N: '#1d2746', t: '#d8453f', T: '#8e2422',
    p: '#232c4e', P: '#171d38', b: '#3a2418',
    a: '#d9a35a', l: '#f0c98a', A: '#a8702f', k: '#6e4318', g: '#f4f1e6', G: '#b9b29e',
  };
  const BATTER_FRAMES = {
    ready: [
      '................................................................',
      '...................................................kkkkkkk......',
      '..................................................kkkkllkk......',
      '.................................................kkkkllaak......',
      '................................HHHHHHH..........kkkllaaak......',
      '...............................HHhhhhhHH........kkkllaaakk......',
      '..............................HHhhhhhhhHH......kkkllaaakkk......',
      '..............................HhhhhhhhhhH......kkllaaakkkk......',
      '.............................oHhhhhhhhhhH.....kkklaaakkkk.......',
      '.............................oshhhhhhhhhH.....kklaaaakkk........',
      '............................oossshhhhhhhH....kkkaaakkkk.........',
      '............................ossssshhhhhhH....kkaakkkkk..........',
      '............................oosssshhhhhhH...kkkakkkk............',
      '.............................osesshhhhhhH..kkkkkkkk.............',
      '............................oossssshhhhhHGGkkkkkk...............',
      '............................osssssshhhhGGGGGGkkk................',
      '............................oomsssshhhhGggGgGGk.................',
      '.............................oossssshGGGggGgGG..................',
      '..............................oosssshGggggGgGG..................',
      '.............................NNoossssGggggGGGGN.................',
      '............................NNNNosssNGggggGGnNN.................',
      '...........................NNNnnNNNNNGGgggGnNNN.................',
      '...........................NNnnnnnnNnnGGGGGNNN..................',
      '...........................NNnnnnnnNnnnnnnNGNN..................',
      '...........................NNNnnnnnnNnnNNNNN....................',
      '............................NnNNNNNnnNNnNNN.....................',
      '............................NnwtwnnNNnnnN.......................',
      '............................NNwwwnnnnnnnN.......................',
      '.............................WnnnnnnnnnnNN......................',
      '.............................NnnnnnnnnnnnN......................',
      '.............................NnnnnnnnnnnnN......................',
      '.............................NnnnnnnnnnnnN......................',
      '............................PNnnnnnnppppPNP.....................',
      '...........................PPPppppPppppppPPP....................',
      '...........................PPPpppppPpppppPPP....................',
      '..........................PPPpppppPPPpppppPPP...................',
      '..........................PPppppppPPPppppppPP...................',
      '..........................PPpppppPPPPPpppppPPP..................',
      '.........................PPPppppPPP.PPPpppppPP..................',
      '.........................PPpppppPPP.PPPpppppPP..................',
      '.........................PPpppppPP...PPpppppPP..................',
      '.........................PPpppppPP...PPPppppPPP.................',
      '.........................PPpppppPP....PPpppppPP.................',
      '......................HHHPPpppppPP....PPpppppPPHHH..............',
      '......................HbbbbbbbbPPP....PPbbbbbbbbbH..............',
      '......................HbbbbbbbbPP.....PPbbbbbbbbbH..............',
      '......................HbbbbbbbbPP......HbbbbbbbbbH..............',
      '......................HHHHHPPPPHP......HHPPPPHHHHH..............'
    ],
    stride: [
      '................................................................',
      '................................................................',
      '......................................................kkk.......',
      '....................................................kkkkkkk.....',
      '................................HHHHHHH............kkkkllkk.....',
      '...............................HHhhhhhHH.........kkkklllaak.....',
      '..............................HHhhhhhhhHH.......kkkkllaaaak.....',
      '..............................HhhhhhhhhhH.......kkkllaaaakk.....',
      '.............................oHhhhhhhhhhH......kkkllaaaakkk.....',
      '.............................oshhhhhhhhhH.....kkklaaaaakkkk.....',
      '............................oossshhhhhhhH....kkkaaaaakkkk.......',
      '............................ossssshhhhhhH....kkkaaaakkkk........',
      '............................oosssshhhhhhH..kkkkaakkkkkk.........',
      '.............................osesshhhhhhHGGkkkkkkkkkk...........',
      '............................oossssshhhhGGGGGkkkkkk..............',
      '............................osssssshhhGGGggGkkkk................',
      '............................oomsssshGGGgGggGGk..................',
      '.............................oosssssGgggGgggGG..................',
      '..............................oossssGgggGggGGG..................',
      '.............................NNoosssGgggGGGGNG..................',
      '............................NNNNNNNNGGgggGnnNN..................',
      '...........................NNNnnnnnnNGGGGGnNNN..................',
      '...........................NNnnnnnnNnnnnnnNNN...................',
      '...........................NNnnnnnnNnnnnnNNNN...................',
      '...........................NNNnnnnnnNnnNNNNN....................',
      '............................NnNNNNNNNNNnNN......................',
      '............................NnwtwnnnnnnnN.......................',
      '............................NNwwwnnnnnnnN.......................',
      '.............................WnnnnnnnnnnNN......................',
      '.............................NnnnnnnnnnnnN......................',
      '.............................NnnnnnnnnnnnN......................',
      '............................PNnnnnnnnnnnnNP.....................',
      '...........................PPPnnnnnnppppPPPP....................',
      '..........................PPPpppppPppppppPPP....................',
      '.........................PPPpppppppPppppppPPP...................',
      '.......................PPPPpppppppPPPppppppPPP..................',
      '......................PPPPpppppppPPPPPppppppPP..................',
      '.....................PPPPpppppppPPPPPPPpppppPPP.................',
      '....................PPPppppppppPPP..PPPppppppPP.................',
      '.................HHHPPbbbpppppPPP....PPPpppppPP.................',
      '.................HbbbbbbbbppPPPP......PPpppppPP.................',
      '.................HbbbbbbbbpPPPP.......PPPppppPPP................',
      '.................HHbbbppppPPPP.........PPpppppPP................',
      '..................HHHHPPPPPP...........PPpppppPPHHH.............',
      '.....................PPPPPP............PPbbbbbbbbbH.............',
      '.......................................PPbbbbbbbbbH.............',
      '........................................HbbbbbbbbbH.............',
      '........................................HHPPPPHHHHH.............'
    ],
    contact: [
      '................................................................',
      '................................................................',
      '................................................................',
      '................................................................',
      '...............................HHHHHHH..........................',
      '..............................HHhhhhhHH.........................',
      '.............................HHhhhhhhhHH........................',
      '.............................HhhhhhhhhhH........................',
      '............................oHhhhhhhhhhH........................',
      '............................oshhhhhhhhhH........................',
      '...........................oossshhhhhhhH........................',
      '...........................ossssshhhhhhH........................',
      '...........................oosssshhhhhhH........................',
      '............................osesshhhhhhH........................',
      '...........................oossssshhhhhH........................',
      '...........................osssssshhhhhH........................',
      '...........................oomsssshhhhhH........................',
      '............................oossssshhhhH........................',
      '..kkkkkkkkkk.................oosssshhhHH........................',
      '.kkkkkkkkkkkkkkk.......GGGGGGGoossssHHHN........................',
      'kkaaaaaaaaakkkkkkkkk...GGGGGGGGGsssooNNNN.......................',
      'kaaaaaaaaaaaaaakkkkkkkkGGggGgggGGnnnNnnNNN......................',
      'kaaaaaaaaaaaaaaaaaakkkkkGggGggggGNNNnnnnNN......................',
      'kkllllllllllllkkkkkkkkkkGggGggggGNNnnnnnNN......................',
      '.kkkkkkkkkkkkkkkkkkkkkkkGGgggggGGnnnnnnNNN......................',
      '..kkkkkkkkkkkkk........GGGGGGGGGnnnnnNNNN.......................',
      '........................GGNnnNNnnnnnNNnnN.......................',
      '.........................NNNNNwNNnnNnnnnN.......................',
      '..........................NNNNnnnNNnnnnnN.......................',
      '.............................NnnnnnnnnnnN.......................',
      '.............................NnnnnnnnnnnNP......................',
      '...........................PPNnnnnnnnnnnPPP.....................',
      '..........................PPPPnnnnnppppppPPP....................',
      '.........................PPPPpppppPpppppppPPP...................',
      '........................PPPPpppppppPpppppppPPP..................',
      '.......................PPPpppppppPPPPpppppppPPP.................',
      '......................PPPpppppppPPPPPPpppppppPP.................',
      '......................PPPppppppPPPP.PPPppppppPPP................',
      '.....................PPPppppppPPPP...PPPppppppPP................',
      '.....................PPppppppPPP......PPPpppppPPP...............',
      '....................PPPpppppPPP........PPPpppppPP...............',
      '....................PPppppppPP.........PPPpppppPPP..............',
      '...................PPPpppppPPP..........PPpppppPPP..............',
      '................HHHPPppppppPP...........PPPpppppPPHHH...........',
      '...............HHbbbbbbbbpPPP............PPbbbbbbbbbH...........',
      '...............HbbbbbbbbbPPP.............PPbbbbbbbbbH...........',
      '...............HbbbbbbbbbPPP..............HbbbbbbbbbH...........',
      '...............HHHHHHPPPPHP...............HHPPPPHHHHH...........'
    ],
    follow: [
      '.............kkkkkkk............................................',
      '.............kkaakkk............................................',
      '............kklaaakkk...........................................',
      '............kkllaaakkk..........................................',
      '............kkklaaaakkk.........HHHHHHH.........................',
      '.............kkllaaakkk........HHhhhhhHH........................',
      '.............kkkllaaakk.......HHhhhhhhhHH.......................',
      '..............kkkllaakkk......HhhhhhhhhhH.......................',
      '...............kkkllaakk.....oHhhhhhhhhhH.......................',
      '................kkkkaakk.....oshhhhhhhhhH.......................',
      '.................kkkkakkk...oossshhhhhhhH.......................',
      '...................kkkkkkGGGossssshhhhhhH.......................',
      '....................kkGGGGGGoosssshhhhhhH.......................',
      '.....................GGggggGGosesshhhhhhH.......................',
      '.....................GGggggGGGssssshhhhhH.......................',
      '.....................GGggggggGssssshhhhhH.......................',
      '.....................GGGgggggGNNssshhhhhH.......................',
      '.....................GGGGggggGnnNNsshhhhH.......................',
      '......................GGGGggGGnnnnNNhhhHH.......................',
      '.......................GNGGGGnNnnnnNNHHH........................',
      '.......................NNNnnnnnNNnnnnNNNN.......................',
      '........................NNNnnnnnnNnnnnnNNN......................',
      '.........................NNNnnnnnnNnnnnnNN......................',
      '..........................NNNNnnnnNNnnnnNN......................',
      '...........................NNnNnnNnNNnnNNN......................',
      '............................NntNNnnnnNNnN.......................',
      '............................NnwtwnnnnnnnN.......................',
      '............................NNwwwnnnnnnnN.......................',
      '.............................WnnnnnnnnnnNN......................',
      '.............................NnnnnnnnnnnnN......................',
      '.............................NnnnnnnnnnnnN......................',
      '.............................NnnnnnnnnnnnN......................',
      '............................PNnnnnnnppppPNP.....................',
      '...........................PPPppppPppppppPPP....................',
      '...........................PPPpppppPpppppPPP....................',
      '..........................PPPpppppPPPpppppPPP...................',
      '..........................PPppppppPPPppppppPP...................',
      '..........................PPpppppPPPPPpppppPPP..................',
      '.........................PPPppppPPP.PPPpppppPP..................',
      '.........................PPpppppPPP.PPPpppppPP..................',
      '.........................PPpppppPP...PPpppppPP..................',
      '.........................PPpppppPP...PPPppppPPP.................',
      '.........................PPpppppPP....PPpppppPP.................',
      '......................HHHPPpppppPP....PPpppppPPHHH..............',
      '......................HbbbbbbbbPPP....PPbbbbbbbbbH..............',
      '......................HbbbbbbbbPP.....PPbbbbbbbbbH..............',
      '......................HbbbbbbbbPP......HbbbbbbbbbH..............',
      '......................HHHHHPPPPHP......HHPPPPHHHHH..............'
    ]
  };
  const B_SC = 2;            // 도트 한 칸 = 2px (64x48 도트 → 128x96). 3px 로 키우면 임팩트 때 뒷발이 화면 밖으로 나감
  const B_TIP = { x: 0, y: 21.5 };  // 임팩트 프레임에서 빠따 배럴 끝(왼쪽 끝) 위치
  // 임팩트 때 빠따 끝이 타격 지점 HIT 에 닿도록 스프라이트 원점 계산
  const B_OX = HIT.x - B_TIP.x * B_SC;
  const B_OY = Math.round(HIT.y - B_TIP.y * B_SC);

  function drawGrid(rows, pal, x, y, sc, flip) {
    for (let j = 0; j < rows.length; j++) {
      const r = rows[j];
      for (let i = 0; i < r.length; i++) {
        const ch = r[i];
        if (ch === '.' || !pal[ch]) continue;
        const px = flip ? r.length - 1 - i : i;
        ctx.fillStyle = pal[ch];
        ctx.fillRect(Math.round(x + px * sc), Math.round(y + j * sc), Math.ceil(sc), Math.ceil(sc));
      }
    }
  }

  // 신입이 날아오기 전에 하는 대사 (임시 목록 — 나중에 사용자가 고른 대사로 바꾸기 쉽게 여기 모아 둠)
  const ROOKIE_LINES = [
    '엑셀 저장은 어떻게 해요?',
    '복사기는 어디 눌러요?',
    '저 오늘 첫 출근인데 퇴근해도 돼요?',
    '프린터 종이 없어요... 원래 그래요?',
    '이거 제가 하면 안 되는 거죠?',
    '메일 보냈는데 왜 답이 없죠? 아, 안 보냈구나',
    'AI가 한거라 잘 모르는데요?',
    '저 이거 제 업무 아닌 것 같은데요?',
    '이거 굳이 해야 돼요?',
    '저 T라서 그런데요, 이건 아닌 듯',
    '칼퇴는 제 권리잖아요',
    '아 넵넵 확인했습니다 (확인 안 함)',
    '이거 왜 하는지 설명 좀요',
    '저 워라밸 지켜주세요',
    '아 그거 제가 안 했나요? 몰랐어요',
    '회의는 메일로 하면 안 돼요?',
    '저 오늘 컨디션 이슈 있어요',
    '이거 매뉴얼 어디 있어요? 아 귀찮다',
    '아 그건 원래 그런 거 아니었어요?',
    '저 이거 ChatGPT한테 물어볼게요',
    '팀장님이 하라고 하셨는데요? 아 아니구나',
    '이거 내일 하면 안 돼요?',
    '죄송한데 저 오늘 좀 바빠서요',
    '왜요? 이유가요?',
    '저는 그렇게 배운 적 없는데요',
    '아 저장 안 하고 껐어요 ㅋㅋ',
    '파일 어디 갔는지 모르겠는데요',
    '그거 누가 지웠어요? 저 아닌데요',
    '넵넵 이따가요~',
    '이따가가 언제냐고요? 글쎄요, 저도 몰라요',
    '저 원래 이런 스타일이에요',
    '피드백은 감사한데 상처받았어요',
    '전 질문하는 게 일인 줄 알았어요',
    '아 그거 읽씹했어요 죄송',
    '읽씹 아니고 안 읽었어요',
    '점심시간인데 왜 전화하세요?',
    '퇴근 10분 전인데 일을 주세요?',
    '저 오늘 칼퇴하기로 마음먹었는데요',
    '이거 제 연봉에 포함된 일이에요?',
    '저는 MZ라서 그런 거 못 해요',
    '라떼는 말고요, 결론만요',
    '아 넵... 근데 하기 싫은데요',
    '이거 누가 책임져요? 저 아니죠?',
    '저는 시키는 것만 해요',
    '시킨 것도 안 했다고요? 시킨 적이 없잖아요',
    '회의록이요? 누가 쓰기로 했죠?',
    '메일 참조에 저 있었어요? 몰랐어요',
    '비밀번호 까먹었어요 또',
    '아 전체 회신 눌렀어요 죄송',
    '단톡방에 팀장님 욕 올렸어요... 아 여기구나',
    '저 오늘 재택인데요? 말씀 안드렸나?',
    '늦었지만 안 한 것보단 낫죠',
    '저 칭찬받으면 일 잘해요, 근데 칭찬이 없네요',
    '이거 원래 이렇게 느려요?',
    '저 배울 의지는 있어요, 의지만요',
    '네 맞아요 제 잘못이에요, 근데 억울해요',
    '다음부터 잘할게요 (다음에도 똑같이 함)',
    '저 오늘 벌써 세 번 혼났어요, 신기록!',
    '이거 복붙하면 되는 거죠? 반대로 붙였네요',
    '합계가 왜 이렇죠? 엑셀이 틀렸나',
  ];
  // 칠 때 외치는 짧은 대사. 맞힐 때마다 순서대로 돌림
  const HIT_SHOUTS = ['그럼 죽어', '꺼져', '응 아니야', '아 제발'];
  let lastShout = -1;
  const TALK_TIME = 1.35;   // 대사 보여 주는 시간(초)
  let lastLine = -1;
  function pickLine() {
    if (ROOKIE_LINES.length < 2) return 0;
    let i = (R() * ROOKIE_LINES.length) | 0;
    if (i === lastLine) i = (i + 1 + ((R() * (ROOKIE_LINES.length - 1)) | 0)) % ROOKIE_LINES.length;
    lastLine = i;
    return i;
  }

  function reset() {
    G.state = 'ready';
    G.score = 0; G.hits = 0; G.perfects = 0; G.combo = 0; G.maxCombo = 0; G.lives = LIVES;
    G.pitchN = 0;
    G.phase = 'ready'; G.pt = 0;
    G.staff = null; G.talk = null;
    G.swing = -1; G.swingT = 0;
    G.freeze = 0; G.slow = 0; G.flash = 0; G.flashCol = '#fff8e6';
    G.shake = 0; G.contactHold = 0;
    G.burst = null; G.msg = null; G.trail = [];
    G.fly = null;
    G.parts = [];
    G.overT = 0; G.reported = false;
    G.stars = [];
  }

  function say(txt, col, big, sub) { G.msg = { txt, col, big, sub, t: 0 }; }

  function newStaff() {
    G.pitchN++;
    // 초반 0.52초에서 시작, 맞힐 때마다 0.028초씩 짧아지고 0.16초에서 멈춤
    const dur = Math.max(0.16, 0.52 - G.hits * 0.028) * (0.92 + R() * 0.16);
    // 가끔 변화구: 뒤로 갈수록 빨라짐 / 뒤로 갈수록 느려짐 / 중간에 멈칫
    let change = 'normal';
    if (G.pitchN >= 2 && R() < 0.38) {
      const kinds = ['rush', 'slow', 'hesitate'];
      change = kinds[(R() * kinds.length) | 0];
    }
    const kind = (R() * STAFF.length) | 0;
    const lane = (R() - 0.5) * 30;
    G.staff = { t: 0, dur, kind, lane, judged: 0, spin: R() < 0.5 ? 1 : -1, papers: R() < 0.5, change };
    G.swing = -1;
    G.trail = [];
  }

  // 위치: u 0(멀리) → 1(타격 지점). 가까워질수록 커짐
  function staffPos(s, t) {
    const u = Math.min(t, 1.2);
    const e = u * u * 0.35 + u * 0.65;
    const x = START.x + (HIT.x - START.x) * e + s.lane * (1 - u) + Math.sin(u * 6) * 4 * (1 - u);
    const y = START.y + (HIT.y - START.y) * e - Math.sin(u * Math.PI) * 40;
    const sc = 2.0 + 2.2 * u * u;   // 멀리서도 신입 모습이 보이게
    return { x, y, sc, u };
  }

  function swing() {
    if (!running) return;
    if (G.state === 'ready') { G.state = 'play'; G.phase = 'ready'; G.pt = 0; if (window.SFX) SFX.click(); return; }
    if (G.state !== 'play') return;
    if (G.phase !== 'pitch' || G.swing >= 0 || !G.staff || G.staff.t > 1.02) return;
    G.swing = 0; G.swingT = G.staff.t;
    if (window.SFX && SFX.batSwing) SFX.batSwing();
  }

  function judge() {
    const s = G.staff;
    if (G.swing < 0) return null;
    const ideal = CONTACT_T - LEAD / s.dur;
    const err = (G.swingT - ideal) * s.dur; // 초 단위, 음수 = 빠름
    const ae = Math.abs(err);
    const timing = ae <= PERF ? '저스트!' : err < 0 ? (ae > GOOD ? '너무 빨랐다' : '조금 빨랐다') : (ae > GOOD ? '너무 늦었다' : '조금 늦었다');
    if (ae <= PERF) return { type: 'perfect', q: 1, err, timing };
    if (ae > GOOD) return { type: 'miss', q: 0, err, timing };
    const q = Math.pow(1 - ae / GOOD, 1.8);
    return { type: q > 0.5 ? 'good' : 'weak', q, err, timing };
  }

  function contact(j) {
    const s = G.staff;
    const p = staffPos(s, s.t);
    const big = j.type === 'perfect';
    G.freeze = (0.05 + 0.1 * j.q) * (big ? 1.4 : 1);
    G.shake = 2 + 6 * j.q;
    G.flash = big ? 0.28 : j.q > 0.6 ? 0.25 : 0.12;   // 퍼펙트도 화면이 하얗게 덮이지 않게
    G.flashCol = big ? '#fff8e6' : '#fff3b0';
    G.burst = { x: p.x, y: p.y, t: 0, q: j.q, big };
    // 맞는 순간 서류가 사방으로 튐
    const np = 6 + Math.round(j.q * 8);
    for (let i = 0; i < np; i++) {
      const a = -Math.PI * (0.15 + 0.7 * R()) + (R() < 0.35 ? Math.PI : 0);
      const sp = 3 + R() * 5 + j.q * 3;
      G.parts.push({ x: p.x, y: p.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 1.5, rot: R() * 6, vr: (R() - 0.5) * 0.6, l: 0.55 + R() * 0.3, c: R() < 0.5 ? '#fff8e6' : '#f3e6c8', paper: true });
    }
    G.contactHold = 0.09;   // 맞은 순간엔 임팩트 프레임 고정
    if (window.SFX) {
      if (big && SFX.batKkang) SFX.batKkang();
      else if (j.q > 0.45 && SFX.batTtak) SFX.batTtak();
      else if (SFX.batTuk) SFX.batTuk();
    }
    G.combo++; G.maxCombo = Math.max(G.maxCombo, G.combo);
    G.hits++;
    const pts = big ? 3 : j.type === 'good' ? 2 : 1;
    const bonus = G.combo >= 5 ? 2 : G.combo >= 3 ? 1 : 0;
    G.score += pts + bonus;
    if (big) { G.perfects++; G.slow = 0.5; }
    const label = big ? 'PERFECT!' : j.type === 'good' ? '잘 맞았다!' : '맞았다';
    lastShout = (lastShout + 1) % HIT_SHOUTS.length;
    const shout = HIT_SHOUTS[lastShout];
    say(shout, big ? '#f7d560' : '#fff8e6', 3, label + ' · ' + (j.timing !== '저스트!' ? j.timing + ' · ' : '') + '+' + (pts + bonus) + (G.combo >= 2 ? '  ' + G.combo + ' COMBO' : ''));
    // 날아가는 신입
    const hr = big || j.q > 0.7;
    G.fly = { kind: s.kind, x: p.x, y: p.y, x0: p.x, y0: p.y, sc: p.sc, t: 0,
      x1: -40 - R() * 60, y1: hr ? 40 : 150 + R() * 80, arc: hr ? 120 : 60, dur: hr ? 1.3 : 0.95, spin: s.spin, hr, q: j.q };
    G.staff = null;
    G.phase = 'fly';
    if (hooks.onScore) hooks.onScore(G.score);
  }

  function strike(swung, timing) {
    G.lives--;
    G.combo = 0;
    G.shake = 3;
    if (window.SFX && SFX.batMiss) SFX.batMiss();
    say(swung ? '헛스윙!' : '놓쳤다!', '#8fb4ee', 2, (timing ? timing + ' · ' : '') + '남은 기회 ' + Math.max(0, G.lives));
    G.missFly = G.staff ? { kind: G.staff.kind, t: G.staff.t, s: G.staff } : null;
    G.staff = null;
    G.phase = 'result'; G.pt = 0;
  }

  function update(dt) {
    if (G.msg) G.msg.t += dt;
    if (G.burst) { G.burst.t += dt / 1000; if (G.burst.t > 0.42) G.burst = null; }
    if (G.flash > 0) G.flash -= dt / 1000 * 2.2;
    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt / 1000 * 20);
    if (G.contactHold > 0) G.contactHold -= dt / 1000;
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i];
      p.x += p.vx * dt / 16.67; p.y += p.vy * dt / 16.67; p.vy += 0.15 * dt / 16.67; p.rot += p.vr; p.l -= dt / 1000;
      if (p.l <= 0) G.parts.splice(i, 1);
    }
    if (G.state !== 'play') return;
    if (G.freeze > 0) { G.freeze -= dt / 1000; return; }   // 히트스톱
    if (G.slow > 0) { G.slow -= dt / 1000; dt *= 0.35; }    // 퍼펙트 슬로모션
    const dts = dt / 1000;
    G.pt += dts;
    if (G.swing >= 0) G.swing += dts;

    if (G.phase === 'ready' && G.pt > (G.pitchN ? 0.5 : 0.8)) {
      // 먼저 신입이 나타나 한마디 하고, 말풍선이 사라진 뒤 날아옴
      G.phase = 'talk'; G.pt = 0; newStaff();
      G.talk = { line: ROOKIE_LINES[pickLine()] };
    } else if (G.phase === 'talk') {
      if (G.pt >= TALK_TIME) { G.phase = 'pitch'; G.pt = 0; G.talk = null; if (G.staff) G.staff.t = 0; }
    }
    else if (G.phase === 'pitch') {
      const s = G.staff;
      let pace = 1;
      if (s.change === 'rush') pace = 0.62 + 0.95 * s.t;          // 처음엔 느리다가 끝에서 빨라짐
      else if (s.change === 'slow') pace = 1.45 - 0.9 * s.t;      // 처음엔 빠르다가 끝에서 느려짐
      else if (s.change === 'hesitate') pace = (s.t > 0.38 && s.t < 0.58) ? 0.22 : 1.18; // 중간에 멈칫
      s.t += dts / s.dur * pace;
      const p = staffPos(s, s.t);
      G.trail.push({ x: p.x, y: p.y, sc: p.sc }); if (G.trail.length > 6) G.trail.shift();
      if (!s.judged && s.t >= CONTACT_T) {
        const j = judge();
        if (j && j.type !== 'miss') { s.judged = 1; contact(j); return; }
        if (j) { s.judged = 1; s.missTiming = j.timing; }
      }
      if (s.t >= 1.08) strike(G.swing >= 0, s.missTiming);
    } else if (G.phase === 'result') {
      if (G.missFly) { G.missFly.t += dts / G.missFly.s.dur; }
      if (G.pt > 0.85) {
        G.swing = -1; G.msg = null; G.missFly = null;
        if (G.lives <= 0) { G.state = 'over'; G.overT = 0; }
        else { G.phase = 'ready'; G.pt = 0; }
      }
    } else if (G.phase === 'fly') {
      const f = G.fly;
      f.t += dts;
      const u = Math.min(1, f.t / f.dur);
      f.x = f.x0 + (f.x1 - f.x0) * u;
      f.y = f.y0 + (f.y1 - f.y0) * u - Math.sin(u * Math.PI) * f.arc;
      if (f.hr && R() < 0.5) G.parts.push({ x: f.x, y: f.y, vx: (R() - 0.5) * 2, vy: (R() - 0.5) * 2, rot: 0, vr: 0.2, l: 0.6, c: '#fff8e6', paper: true });
      if (f.t > f.dur + 0.25) {
        if (f.hr && window.SFX && SFX.batCheer) SFX.batCheer();
        G.fly = null; G.swing = -1; G.msg = null; G.slow = 0;
        G.phase = 'ready'; G.pt = 0.1;
      }
    }
  }

  function drawBg() {
    // 사무실 탕비실/복도 느낌 배경
    ctx.fillStyle = '#d9c7a6'; ctx.fillRect(0, 0, W, 300);
    ctx.fillStyle = '#c9b592';
    for (let y = 0; y < 300; y += 24) ctx.fillRect(0, y, W, 1);
    // 창
    ctx.fillStyle = '#6b4a2c'; ctx.fillRect(22, 28, 110, 80);
    ctx.fillStyle = '#8fc7ea'; ctx.fillRect(27, 33, 100, 70);
    ctx.fillStyle = '#b9e0f5'; ctx.fillRect(27, 33, 100, 24);
    ctx.fillStyle = '#6b4a2c'; ctx.fillRect(75, 33, 4, 70); ctx.fillRect(27, 66, 100, 4);
    // 벽시계
    ctx.fillStyle = '#5e3a1e'; ctx.fillRect(290, 36, 40, 40);
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(294, 40, 32, 32);
    ctx.fillStyle = '#3e2a20'; ctx.fillRect(309, 45, 2, 12); ctx.fillRect(309, 55, 9, 2);
    // 캐비닛
    ctx.fillStyle = '#7d8799'; ctx.fillRect(250, 190, 80, 110);
    ctx.fillStyle = '#5a6275'; ctx.fillRect(250, 190, 80, 3); ctx.fillRect(250, 226, 80, 3); ctx.fillRect(250, 262, 80, 3);
    ctx.fillStyle = '#c9d0dc'; ctx.fillRect(284, 204, 12, 4); ctx.fillRect(284, 240, 12, 4); ctx.fillRect(284, 276, 12, 4);
    // 화분
    ctx.fillStyle = '#b5653a'; ctx.fillRect(30, 262, 34, 38);
    ctx.fillStyle = '#8a4526'; ctx.fillRect(30, 262, 34, 4);
    ctx.fillStyle = '#3f8a5a'; ctx.fillRect(36, 226, 8, 38); ctx.fillRect(48, 214, 8, 50); ctx.fillRect(26, 238, 10, 26); ctx.fillRect(56, 236, 10, 28);
    ctx.fillStyle = '#2c6640'; ctx.fillRect(40, 236, 4, 26);
    // 바닥
    ctx.fillStyle = '#8a6a4a'; ctx.fillRect(0, 300, W, H - 300);
    ctx.fillStyle = '#9c7a56';
    for (let i = 0; i < 8; i++) { const y = 300 + i * 24; ctx.fillRect(0, y, W, 12); }
    ctx.fillStyle = '#6e5238';
    for (let i = 0; i < 8; i++) ctx.fillRect(0, 312 + i * 24, W, 1);
    // 원근 선
    ctx.fillStyle = 'rgba(80,56,36,0.35)';
    for (let x = -200; x < W + 200; x += 60) {
      for (let y = 300; y < H; y++) { const k = (y - 300) / (H - 300); const xx = 180 + (x - 180) * (0.6 + 0.6 * k); ctx.fillRect(Math.round(xx), y, 1, 1); }
    }
    // 홈플레이트 대신 서류 더미 (타석)
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(HIT.x - 34, HIT.y + 62, 60, 8);
    ctx.fillStyle = '#d8cdb4'; ctx.fillRect(HIT.x - 32, HIT.y + 70, 60, 6);
    ctx.fillStyle = '#fff8e6'; ctx.fillRect(HIT.x - 36, HIT.y + 76, 62, 6);
  }

  function drawStaff(kind, x, y, sc, rot, alpha, squash) {
    const st = STAFF[kind % STAFF.length];
    const w = st.rows[0].length * sc, h = st.rows.length * sc;
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x), Math.round(y));
    if (rot) ctx.rotate(rot);
    if (squash) ctx.scale(1 + squash, 1 - squash);
    // 겁먹은 팔 흔들림: 몸 옆에 작은 팔은 스프라이트에 포함
    drawGrid(st.rows, st.pal, -w / 2, -h / 2, sc, false);
    ctx.restore();
  }

  // 지금 보여 줄 타자 프레임
  function batterPose() {
    if (G.contactHold > 0) return 'contact';
    const sw = G.swing;
    if (sw < 0) return 'ready';
    // 스윙 시작 후 시간(초). 딱 맞춰 치면 약 0.085초에 신입이 타격 지점에 옴 → 그때 임팩트 프레임
    if (sw < 0.04) return 'stride';
    if (sw < 0.15) return 'contact';
    return 'follow';
  }

  function drawBatter() {
    const pose = batterPose();
    G.pose = pose;
    const feetY = B_OY + 48 * B_SC;
    // 그림자
    ctx.fillStyle = 'rgba(60,40,24,0.35)';
    ctx.fillRect(B_OX + 22 * B_SC, feetY - 3, 37 * B_SC, 6);
    // 스윙 잔상 (스텝 → 임팩트 사이)
    const sw = G.swing;
    if (sw >= 0.03 && sw < 0.15 && G.contactHold <= 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,248,230,0.5)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(B_OX + 31 * B_SC, B_OY + 22 * B_SC, 27 * B_SC, -1.15, -0.15);
      ctx.stroke();
      ctx.restore();
    }
    drawGrid(BATTER_FRAMES[pose], BATTER_PAL, B_OX, B_OY, B_SC, false);
  }

  function drawBubble(text, ax, ay, t) {
    // 말풍선: 위쪽 HUD 아래, 아래쪽 타자 위에만 그림
    ctx.save();
    ctx.font = 'bold 14px DungGeunMo, monospace';
    const maxW = 250;
    const lines = [];
    let cur = '';
    for (const ch of text) {
      if (ctx.measureText(cur + ch).width > maxW && cur) { lines.push(cur); cur = ch; }
      else cur += ch;
    }
    if (cur) lines.push(cur);
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const bw = Math.ceil(tw) + 18, bh = lines.length * 18 + 12;
    let bx = Math.round(ax - bw / 2 + 30);
    bx = Math.max(8, Math.min(W - bw - 8, bx));
    let by = Math.round(ay - bh - 8);
    by = Math.max(36, by);
    const pop = Math.min(1, t / 0.12);
    ctx.globalAlpha = pop;
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(bx - 2, by, bw + 4, bh); ctx.fillRect(bx, by - 2, bw, bh + 4);
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(bx, by, bw, bh);
    // 꼬리
    const tx = Math.round(Math.max(bx + 8, Math.min(bx + bw - 14, ax)));
    ctx.fillStyle = '#6b4a2c';
    ctx.fillRect(tx - 1, by + bh, 10, 3); ctx.fillRect(tx + 1, by + bh + 3, 7, 3); ctx.fillRect(tx + 3, by + bh + 6, 4, 3);
    ctx.fillStyle = '#fff8e6';
    ctx.fillRect(tx, by + bh - 2, 8, 4); ctx.fillRect(tx + 2, by + bh + 2, 5, 3); ctx.fillRect(tx + 4, by + bh + 5, 2, 2);
    ctx.fillStyle = '#3a2a20';
    ctx.textAlign = 'center';
    lines.forEach((l, i) => ctx.fillText(l, bx + bw / 2, by + 19 + i * 18));
    ctx.restore();
  }

  // 타격 충격 별 도트. 무료 도트 크리티컬 이펙트(튀었다가 속이 비고 파편으로 흩어짐)를 참고해 직접 찍음
  const HITFX_PAL = { o: '#9c4e16', d: '#d6761a', m: '#eeaa2a', y: '#f7d560', l: '#ffeca8', w: '#fffdf2' };
  const HITFX = [
    [
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '........................ooo.....................',
      '........................odo.....................',
      '....................ooooodo.....................',
      '....................odoomoo.....................',
      '....................oommmooo....................',
      '...................oomwlllmo....................',
      '...................ommlwwloo....................',
      '...................oomlwwloo....................',
      '...................ommllllmo....................',
      '...................odoomoooo....................',
      '...................oooooo.......................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
    [
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '.............................ooo................',
      '.............................odo................',
      '............................oooo................',
      '............................odo.................',
      '...........................oodo.................',
      '...........................oddo.................',
      '..........................oodoo.................',
      '.........................oommo..................',
      '..................ooo....ommmo..................',
      '..................omoo..oommoo..................',
      '..................oomoo.ommmo...................',
      '...................ommooommmo...................',
      '..........oooo.....oyyooyyyyo...................',
      '..........oddooooo.oyyyoyyyoo..ooo..............',
      '..........oommmmmoooyylyyyyooooomo..............',
      '...........ooommmyyylllllyyyyyymoo..............',
      '.............ooomyyyllwllllyyyyoo...............',
      '...............ooyyllwwwwllyyooo................',
      '................oooyllwwwwllooo.................',
      '...............ooyyyllwwwwllyyooo...............',
      '..............oomyyyyllwwllyyyymoo..............',
      '............ooommyyyyllllllyyyymmooo............',
      '............ommmooooyyyllyyoooymmmmooo..........',
      '............ooooo.ooyyyoyyyo.oooommmdoo.........',
      '..................oyyyyooyyo....ooooodo.........',
      '..................omyyoooyyo........ooo.........',
      '..................ommmo.oomo....................',
      '.................oommoo..ooo....................',
      '.................ommoo..........................',
      '.................ommo...........................',
      '.................odoo...........................',
      '................oodo............................',
      '................odoo............................',
      '................odo.............................',
      '...............oooo.............................',
      '...............odo..............................',
      '...............ooo..............................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
    [
      '................................................',
      '................................................',
      '................................................',
      '..............................ooo...............',
      '..............................odo...............',
      '.............................oooo...............',
      '............................oodo................',
      '............................oddo................',
      '...........................oodoo................',
      '...........................oddo.................',
      '..........................ooddo.................',
      '..........................ommdo.................',
      '..................ooo....oommoo.................',
      '..................omoo..oommmo..................',
      '..................ommo..ommmmo..................',
      '..................ommoooommmmo..................',
      '........ooo.......omyyooyyyyoo..................',
      '........odoooooo..oyyyyoyyyyo...................',
      '........ooddmmmooooyyyyyyyyyooooooo.............',
      '.........ooommmmmyyoyylyyyyoyyymmmo.............',
      '...........oommmyyyyllllllyyyyyymoo.............',
      '............ooomyyyyllwllllyyyyooo..............',
      '..............ooyyyllwwwwlllyyoo................',
      '...............oooyyllwwwwllyooo................',
      '..............oooyyyllwwwwllyyyoo...............',
      '.............oomyyyylllwwlllyyyyooo.............',
      '............oommyyyyyllllllyyyyymmooo...........',
      '............ommmyyyoyyllllyoyyyymmmmoo..........',
      '............oooooooyyyyyyyyyoooommmmmooo........',
      '..................oyyyyoyyyyo..ooooodddo........',
      '..................oyyyyooyyyo......ooooo........',
      '.................oomyyooooyyo...................',
      '.................ommmoo..oomo...................',
      '.................ommmo....ooo...................',
      '................oommoo..........................',
      '................ommmo...........................',
      '................oddoo...........................',
      '................oddo............................',
      '...............oodoo............................',
      '...............odoo.............................',
      '...............odo..............................',
      '...............ooo..............................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
    [
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '.............................ooo................',
      '............................oodo................',
      '............................oddo................',
      '...........................ooddo................',
      '..........................ooddoo................',
      '..........................odddo.................',
      '.........................oomddo.................',
      '..................ooo...oommmmo.................',
      '..................omoo..ommmmmo.................',
      '..................ommoooommmmoo.................',
      '..................ommmmommmmmo..................',
      '........ooo......oommyyyyyymmo..................',
      '........odoooooooomyyyyyyyyyyoo.................',
      '........ooddmmmmmmyyyyyyyyyyyyooooo.............',
      '.........oodmmmmmyyyyooooooyyyymmmo.............',
      '..........ooommmmyyyoo....ooyyymmoo.............',
      '............oommyyyoo......ooyyyoo..............',
      '.............oomyyyo........oyyyo...............',
      '..............ooyyyo........oyyoo...............',
      '.............oomyyyo........oyyyoo..............',
      '............oommyyyo........oyyymooo............',
      '...........oommmyyyoo......ooyyymmmoo...........',
      '...........ommmmmyyyoo....ooyyymmmmmooo.........',
      '...........oommmmyyyyooooooyyyymmmmmddoo........',
      '............ooooooyyyyyyyyyyoooooommdddo........',
      '.................omyyyyyyyyyo....ooooooo........',
      '.................ommmyyooyymo...................',
      '.................ommmmoooommo...................',
      '................oommmmo..oomo...................',
      '................ommmmoo...ooo...................',
      '................odmmoo..........................',
      '................oddoo...........................',
      '................oddo............................',
      '................odoo............................',
      '...............oooo.............................',
      '...............odo..............................',
      '...............ooo..............................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
    [
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '.............................ooo................',
      '.............................odo................',
      '............................oodo................',
      '...........................oodoo................',
      '..........................ooddo.................',
      '.........................oodddo.................',
      '.........................oddddo.................',
      '..................ooo...oomdddo.................',
      '..................omooooommmmdo.................',
      '.................oommmoommmmmmo.................',
      '.................ommmmmoommmmmo.................',
      '.................ommoooooooommo.................',
      '.........oooooooooooo......ooooooo..............',
      '.........oddddmmmo............ommoo.............',
      '.........ooddmmmmo............ommmo.............',
      '..........oodmmmoo............oommo.............',
      '...........oommmo..............omoo.............',
      '............oommo..............ooo..............',
      '.............oooo...............................',
      '.............oooo..............oooo.............',
      '............oommo..............ommoo............',
      '............ommmo..............ommmoo...........',
      '............ommmoo............oommmdoo..........',
      '............oommmo............ommmmddoo.........',
      '.............oooooo...........oommddddo.........',
      '................omooo......ooo.oooooooo.........',
      '................ommmoooooooomo..................',
      '................ommmmmmoommmoo..................',
      '................ommmmmooooomo...................',
      '................oddmmoo...ooo...................',
      '................odddoo..........................',
      '................odddo...........................',
      '................oddoo...........................',
      '................odoo............................',
      '................ooo.............................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
    [
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '....................ooo.........................',
      '...................oodoo........................',
      '..................oodydoo.........ooo...........',
      '.................oodyyydoo.......oodoo..........',
      '.................odyylyydo......oodydoo.........',
      '.................oodyyydoo......odylydo.........',
      '.........ooo......oodydoo.......oodydoo.........',
      '........oodoo......oodoo.........oodoo..........',
      '.......oodydoo......ooo...........ooo...........',
      '.......odylydo..................................',
      '.......oodydoo..................................',
      '........oodoo...................................',
      '.........ooo....................................',
      '................................................',
      '.....................................ooo........',
      '....................................oodoo.......',
      '...................................oodydoo......',
      '........ooo.......................oodyyydoo.....',
      '.......oodoo......................odyylyydo.....',
      '......oodydoo.....................oodyyydoo.....',
      '......odylydo......................oodydoo......',
      '......oodydoo.......................oodoo.......',
      '.......oodoo.........................ooo........',
      '........ooo.....................................',
      '................................................',
      '................................................',
      '................................................',
      '....................................ooo.........',
      '...................................oodoo........',
      '..................................oodydoo.......',
      '...........ooo....................odylydo.......',
      '..........oodoo.........ooo.......oodydoo.......',
      '.........oodydoo.......oodoo.......oodoo........',
      '.........odylydo......oodydoo.......ooo.........',
      '.........oodydoo.....oodyyydoo..................',
      '..........oodoo......odyylyydo..................',
      '...........ooo.......oodyyydoo..................',
      '......................oodydoo...................',
      '.......................oodoo....................',
      '........................ooo.....................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
    [
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '.......................y........................',
      '.......................ly.......................',
      '.......................d........................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '...........y....................................',
      '...........ly..........................y........',
      '...........d...........................ly.......',
      '..........y............................d........',
      '..........ly....................................',
      '..........d.....................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '.......y........................................',
      '.......ly.......................................',
      '.......d........................................',
      '.......................................y........',
      '.......................................ly.......',
      '.......................................d........',
      '................................................',
      '................................................',
      '................................................',
      '.....................y..........................',
      '.....................ly.........................',
      '.....................d..........................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
      '................................................',
    ],
  ];

  function drawBurst(b) {
    const k = Math.min(1, b.t / 0.42), q = b.q;
    const n = 8 + Math.round(q * 8), Rr = 10 + q * 34;
    ctx.save();
    ctx.globalAlpha = 1 - k;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + q;
      const r0 = Rr * k * 0.3, r1 = Rr * (0.4 + k * 0.8) * (i % 2 ? 0.6 : 1);
      for (let s = r0; s < r1; s += 2) {
        ctx.fillStyle = s < r0 + (r1 - r0) * 0.5 ? '#fff8e6' : '#f7d560';
        const sz = i % 2 ? 2 : 4;
        ctx.fillRect(Math.round(b.x + Math.cos(a) * s), Math.round(b.y + Math.sin(a) * s), sz, sz);
      }
    }
    ctx.fillStyle = '#ffffff';
    const cr = Math.max(2, Math.round(Rr * 0.35 * (1 - k)));
    ctx.fillRect(Math.round(b.x) - cr, Math.round(b.y) - cr, cr * 2, cr * 2);
    // 도트로 찍은 충격 별. 프레임이 넘어가며 속이 비고 파편으로 흩어짐
    {
      const fi = Math.min(HITFX.length - 1, Math.floor(b.t / 0.055));
      const rows = HITFX[fi];
      const sc = (b.big ? 2.6 : 2.1) * (1 + Math.min(0.12, b.t * 0.4));
      const w = rows[0].length * sc;
      ctx.globalAlpha = b.t > 0.30 ? Math.max(0, 1 - (b.t - 0.30) / 0.12) : 1;
      drawGrid(rows, HITFX_PAL, Math.round(b.x - w / 2), Math.round(b.y - w / 2), sc, false);
    }
    ctx.restore();
  }

  function drawMsg(m) {
    if (!m) return;
    const a = Math.min(1, m.t / 120);
    const sc = m.big >= 3 ? 40 : m.big >= 2 ? 30 : 20;
    const y = 92;
    ctx.save();
    ctx.globalAlpha = 0.7 * a;
    ctx.fillStyle = '#1f2540';
    ctx.fillRect(0, y - 8, W, sc + 16 + (m.sub ? 20 : 0));
    ctx.restore();
    ctx.fillStyle = '#43517d'; ctx.fillRect(0, y - 8, W, 2);
    ctx.textAlign = 'center';
    ctx.font = 'bold ' + sc + 'px DungGeunMo, monospace';
    ctx.fillStyle = '#2a1e3a';
    ctx.fillText(m.txt, W / 2 + 3, y + sc + 1);
    ctx.fillStyle = m.col;
    ctx.fillText(m.txt, W / 2, y + sc - 2);
    if (m.sub && a >= 1) {
      ctx.font = 'bold 15px DungGeunMo, monospace';
      ctx.fillStyle = '#fff8e6';
      ctx.fillText(m.sub, W / 2, y + sc + 24);
    }
  }


  function pxRing(cx, cy, r, col) {
    ctx.fillStyle = col;
    const steps = Math.max(36, Math.round(r * 6));
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 2, 2);
    }
  }

  // 신입이 실제로 맞는 지점(CONTACT_T)의 위치. 원은 여기 둔다
  function contactSpot(s) { return staffPos(s, CONTACT_T); }

  // 바깥 원이 안쪽 원에 겹치는 순간이 칠 타이밍
  function drawTimingRing(s) {
    const ideal = CONTACT_T - LEAD / s.dur;
    const spot = contactSpot(s);
    const inner = Math.round(spot.sc * 9);      // 맞는 순간의 신입을 둘러싸는 크기
    const outer0 = inner + 46;
    const k = s.t / ideal;
    let outer = inner + (outer0 - inner) * (1 - k);
    if (outer < 8) outer = 8;
    const near = Math.abs(s.t - ideal) * s.dur <= GOOD;
    // 힌트는 처음 두 번만 또렷하고, 그다음부터 옅어지다가 6번째부터 사라짐
    const n = G.pitchN;
    let fade = 1;
    if (n <= 2) fade = 1;
    else if (n >= 6) fade = 0;
    else fade = 1 - (n - 2) / 4;
    if (fade <= 0) return;
    ctx.save();
    ctx.globalAlpha = 0.30 * fade;
    pxRing(spot.x, spot.y, inner, near ? '#fffdf2' : '#f7d560');
    ctx.globalAlpha = 0.36 * fade;
    pxRing(spot.x, spot.y, outer, k > 1.02 ? '#8fb4ee' : '#fff8e6');
    ctx.restore();
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.save();
    if (G.shake > 0) ctx.translate((Math.random() - 0.5) * G.shake, (Math.random() - 0.5) * G.shake);
    drawBg();

    // 날아오는 궤적
    G.trail.forEach((t, i) => {
      ctx.globalAlpha = (i + 1) / G.trail.length * 0.35;
      ctx.fillStyle = '#fff8e6';
      const s = Math.max(2, t.sc * 3);
      ctx.fillRect(Math.round(t.x - s / 2), Math.round(t.y + t.sc * 6), s, s);
    });
    ctx.globalAlpha = 1;

    if (G.staff && (G.phase === 'pitch' || G.phase === 'talk')) {
      const p = staffPos(G.staff, G.staff.t);
      ctx.fillStyle = 'rgba(60,40,24,0.25)';
      ctx.fillRect(Math.round(p.x - p.sc * 6), 392, Math.round(p.sc * 12), 4);
      const rot = G.phase === 'talk' ? 0 : Math.sin(G.staff.t * 9) * 0.25 * G.staff.spin;
      drawStaff(G.staff.kind, p.x, p.y, p.sc, rot);
      if (G.phase === 'talk' && G.talk) drawBubble(G.talk.line, p.x, p.y - p.sc * 9 - 6, G.pt);
    }
    if (G.missFly) {
      const p = staffPos(G.missFly.s, G.missFly.t);
      drawStaff(G.missFly.kind, p.x + (G.missFly.t - 1) * 200, p.y + (G.missFly.t - 1) * 120, p.sc, (G.missFly.t - 1) * 4, 1);
    }
    if (G.fly) {
      const f = G.fly;
      const u = Math.min(1, f.t / f.dur);
      // 맞은 직후 몸이 눌렸다가 펴짐
      const sq = Math.max(0, 1 - f.t / 0.16) * (0.18 + 0.16 * (f.q || 0));
      drawStaff(f.kind, f.x, f.y, Math.max(1, f.sc * (1 - u * 0.5)), f.t * 9 * f.spin, 1, sq);
    }
    // 서류 파티클
    G.parts.forEach((p) => {
      ctx.save();
      ctx.globalAlpha = Math.min(1, p.l * 2);
      ctx.translate(p.x, p.y); ctx.rotate(p.rot);
      ctx.fillStyle = p.c; ctx.fillRect(-3, -4, 6, 8);
      ctx.fillStyle = '#9e8f76'; ctx.fillRect(-2, -2, 4, 1); ctx.fillRect(-2, 0, 3, 1);
      ctx.restore();
    });
    ctx.globalAlpha = 1;

    drawBatter();
    if (G.staff && G.phase === 'pitch') drawTimingRing(G.staff);
    if (G.burst) drawBurst(G.burst);

    // HUD
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px DungGeunMo, monospace';
    const hud = '점수 ' + G.score + '   최고 ' + Math.max(getBest(), G.score);
    ctx.fillStyle = 'rgba(38,46,73,0.85)';
    const hw = ctx.measureText(hud).width + 16;
    ctx.fillRect(Math.round(180 - hw / 2), 8, Math.round(hw), 22);
    ctx.fillStyle = '#fff8e6'; ctx.fillText(hud, 180, 24);
    // 남은 기회 (커피잔)
    for (let i = 0; i < LIVES; i++) {
      const x = W - 30 - i * 24, y = 12;
      const on = i < G.lives;
      ctx.fillStyle = on ? '#6e4318' : '#8a7a66';
      ctx.fillRect(x, y, 16, 14);
      ctx.fillStyle = on ? '#fbf6ea' : '#b0a493';
      ctx.fillRect(x + 2, y + 2, 12, 10);
      ctx.fillStyle = on ? '#6b3f24' : '#b0a493';
      ctx.fillRect(x + 3, y + 3, 10, 4);
      ctx.fillStyle = on ? '#fbf6ea' : '#b0a493';
      ctx.fillRect(x + 16, y + 4, 3, 6);
    }

    drawMsg(G.msg);

    if (G.flash > 0) {
      ctx.fillStyle = G.flashCol;
      ctx.globalAlpha = Math.min(0.26, G.flash);
      ctx.fillRect(0, 0, W, H);
      ctx.globalAlpha = 1;
    }

    if (G.state === 'ready') {
      ctx.fillStyle = 'rgba(27,32,52,0.62)';
      ctx.fillRect(26, 170, W - 52, 130);
      ctx.strokeStyle = '#f7d560'; ctx.lineWidth = 3; ctx.strokeRect(26, 170, W - 52, 130);
      ctx.textAlign = 'center';
      ctx.font = 'bold 28px DungGeunMo, monospace';
      ctx.fillStyle = '#f7d560'; ctx.fillText('신입 빠따', W / 2, 212);
      ctx.font = 'bold 15px DungGeunMo, monospace';
      ctx.fillStyle = '#fff8e6';
      ctx.fillText('신입사원이 날아오면', W / 2, 244);
      ctx.fillText('타이밍 맞춰 화면을 탭! (기회 3번)', W / 2, 266);
      ctx.fillStyle = '#f7d560';
      ctx.fillText('탭해서 시작', W / 2, 290);
    }
    ctx.restore();
  }

  function finish() {
    const best = getBest();
    const isNew = G.score > best;
    if (isNew) setBest(G.score);
    if (hooks.onOver) hooks.onOver({ score: G.score, hits: G.hits, perfects: G.perfects, maxCombo: G.maxCombo, best: Math.max(best, G.score), isNew });
  }

  function frame(ts) {
    if (!running) return;
    const dt = Math.min(50, ts - (last || ts));
    last = ts;
    update(dt);
    if (G.state === 'over') {
      G.overT += dt;
      if (G.overT > 900 && !G.reported) { G.reported = true; finish(); }
    }
    draw();
    raf = requestAnimationFrame(frame);
  }

  function onPointer(e) { e.preventDefault(); swing(); }
  function onKey(e) {
    if (!running) return;
    if (['Space', 'Enter', 'KeyZ'].includes(e.code)) {
      if (e.repeat) return;
      e.preventDefault();
      swing();
    }
  }

  return {
    init(canvas, h) {
      cv = canvas; ctx = cv.getContext('2d'); hooks = h || {};
      cv.addEventListener('pointerdown', onPointer);
      window.addEventListener('keydown', onKey);
    },
    start() {
      reset();
      running = true; last = 0;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(frame);
    },
    stop() { running = false; cancelAnimationFrame(raf); },
    getBest,
    debug() {
      const s = G.staff;
      return { state: G.state, phase: G.phase, score: G.score, lives: G.lives, combo: G.combo, swing: G.swing, pose: G.pose, line: G.talk ? G.talk.line : null, flash: G.flash,
        t: s ? s.t : null, ideal: s ? CONTACT_T - LEAD / s.dur : null, kind: s ? s.kind : null };
    },
    _staff: STAFF,
    _lines: ROOKIE_LINES,
  };
})();
