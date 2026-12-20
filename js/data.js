// =====================================================================
// 하루 시티 — 데이터 카탈로그 HC.DATA
// 규약: ARCHITECTURE.md "HC.DATA 규약". 모든 가격은 원(정수), 모든 id 는 전체에서 유일.
// 모든 브랜드·회사·제조사·상품 이름은 가상입니다. 나라 이름만 실제입니다.
//
// ── 규약 외에 추가한 필드/표 ─────────────────────────────────────────
// items[id]
//   sub        : 세부 분류 (instant, frozen, snack, bakery, dessert, water, juice, coffee, tea, soda, milk,
//                alcohol, veg, fruit, meat, seafood, grain, sauce, household, beauty, medicine, stationery,
//                book, pet, fishing, outdoor, electronics, gift, seasonal, car, travel, local, souvenir, meal, menu)
//   use        : {hunger, thirst, energy, mood, health} — 먹거나 쓸 때 각 게이지(0~100, 높을수록 좋음)에 더하는 값.
//                음수 가능(술 → health -). use 가 null 이면 그냥은 못 먹음(재료·도구).
//   cook       : true = 요리 재료(레시피 need 에 쓰임)
//   portions   : 한 개로 레시피에 여러 번 쓸 수 있는 횟수(양념·기름·쌀 등). 레시피 need 의 1 = 1회분.
//                없으면 1개 = 1회분.
//   perish     : 상하기까지 게임 일수(냉장고에 넣으면 x3 권장). 없으면 안 상함.
//   adult      : true = 만 19세 이상(술). 계산대에서 신분증 확인.
//   season     : ['spring'|'summer'|'autumn'|'winter'] — 그 계절에만 진열(또는 그 계절에 특히 필요한 물건)
//   species    : 반려동물 용품의 대상 종 ('dog','cat',... 'all')
//   tier       : 장비 등급 1~5 (낚싯대 등)
//   learn      : 책을 읽을 때 1시간마다 오르는 스킬 {skillId: 양}, cert = 이 책이 돕는 자격증 id
//   country    : 해외 현지 상품/음식이면 나라 id
//   fx         : 특수 효과 (예: {warm:1} 손난로, {rain:true} 우산, {sun:true} 선크림, {fishBonus:0.1})
//   menuOnly   : true = 가게 메뉴로만 사 먹는 음식(진열 판매 안 함). stores 는 [] 일 수 있음.
// recipes[i].needFish : 직접 잡은 물고기 n 마리 필요(종류 무관, D.fish 의 아무거나)
// clothes[id] : season, model(옷 모양 힌트), swim(수영복), uniform(직업 id — 그 직업 출근 시 지급, price 0)
// furniture[id]: tier 1~3, fx(효과), tool('stove'|'oven'|'micro' — 레시피 도구가 이 가구 kind 와 대응), w/h/d(대략 크기 m)
// pets[id]   : monthly(월 유지비), walk(산책 필요), toy, bed(용품 item id), life(수명 년), speed
// cars[id]   : fuel('gasoline'|'diesel'|'electric'|'hybrid'), seats, used(중고), colors(고를 수 있는 색).
//              ev:true 이면 fuelEff = km/kWh, tank = 배터리 kWh.
// homes[id]  : price(매매가, 0=매매 불가), deposit(월세 보증금), rentMonthly, jeonse(전세금, 0=없음),
//              area(㎡), floor, slots(가구 칸 수), parking(주차 칸), start(시작 집)
// jobs[id]   : company(회사 id), levels(회사 직급표), country(해외), uniform(옷 id), days(근무 요일 0=일~6=토),
//              season(계절 한정), req: {edu, cert:[...], skill:{...}, exp:{jobId: 일수}, age, visa, license}
// 표: stores, minigames, skills, education, certs, sectors, economy, seasons, climate, gas, transit, bank,
//     lottery, casino, gym, hospital, hair, cinema, karaoke, library, amuse, waterpark, observatory, pcbang,
//     post, phoneApps, tv, _dupes(중복 id 검사 결과 — 비어 있어야 함)
// =====================================================================
window.HC = window.HC || {};
HC.DATA = (function () {
  'use strict';
  const D = {};
  const dupes = [];
  const NEED = ['hunger', 'thirst', 'energy', 'mood', 'health'];
  const U = (a) => {
    if (!a) return null;
    const o = {};
    for (let i = 0; i < NEED.length; i++) if (a[i]) o[NEED[i]] = a[i];
    return o;
  };
  const allIds = {};
  const claim = (id) => { if (allIds[id]) dupes.push(id); allIds[id] = true; };

  // ---------------------------------------------------------------
  // 가게(진열대) id — items[].stores 에 쓰는 값. in = 이 가게가 있는 실내 종류(data.type)
  // ---------------------------------------------------------------
  D.stores = {
    mart:          { name: '하루마트', in: ['mart'], desc: '없는 게 없는 대형 마트. 신선식품·생활용품·주류까지.' },
    conv:          { name: '24시 편의점', in: ['conv'], desc: '24시간 여는 동네 편의점. 도시락·간식·상비약.' },
    pharmacy:      { name: '온누리 약국', in: ['pharmacy'], desc: '약사가 상담해 주는 약국. 의약품·영양제.' },
    stationery:    { name: '연필나무 문구', in: ['stationery'], desc: '학용품·사무용품·포장용품.' },
    clothes:       { name: '데일리룩 옷가게', in: ['clothes'], desc: '계절별 데일리 옷과 신발.' },
    mall:          { name: '하루몰', in: ['mall'], desc: '쇼핑몰 안 잡화·전자·서점·꽃집·뷰티 매장.' },
    outdoor:       { name: '산바람 아웃도어', in: ['mall'], desc: '쇼핑몰 안 등산·캠핑·낚시 전문 매장.' },
    bakery:        { name: '밀향기 베이커리', in: ['bakery'], desc: '매일 아침 굽는 빵과 케이크.' },
    cafe:          { name: '구름 한 잔 카페', in: ['cafe'], desc: '커피와 디저트.' },
    bar:           { name: '달빛 포차 & 바', in: ['bar'], desc: '술과 안주. 만 19세 이상.' },
    restaurant:    { name: '식당', in: ['restaurant'], desc: '포장 가능한 반찬·음료 일부.' },
    gas:           { name: '주유소 매점', in: ['gas'], desc: '주유소 옆 작은 매점. 음료·간식·차량용품. (gas 포인트 근처)' },
    pet:           { name: '포근 펫샵', in: ['adopt'], desc: '입양센터 안 반려동물 용품점.' },
    fish:          { name: '물결 낚시점', in: ['boat'], desc: '마리나(배 빌리는 곳) 옆 낚시 용품점. (boat 포인트)' },
    airport:       { name: '하루 면세점', in: ['airport'], desc: '공항 면세점·여행용품.' },
    abroad_market: { name: '현지 마켓', in: ['abroad'], desc: '해외 도시의 시장·마트. 현지 음식과 기념품.' },
    post:          { name: '우체국 창구', in: ['post'], desc: '우표·택배 상자·엽서.' },
    waterpark:     { name: '워터파크 매점', in: ['waterpark'], desc: '수영복·튜브·물놀이용품.' },
    amuse:         { name: '놀이공원 기념품점', in: ['amuse'], desc: '머리띠·인형·기념품.' },
    observatory:   { name: '전망대 기념품점', in: ['observatory'], desc: '도시 기념품과 엽서.' },
    hair:          { name: '미용실 제품 코너', in: ['hair'], desc: '헤어 제품.' },
    cinema:        { name: '영화관 매점', in: ['cinema'], desc: '팝콘과 음료(메뉴).' },
  };

  // ---------------------------------------------------------------
  // 미니게임 — jobs[].game 에서 참조
  // ---------------------------------------------------------------
  D.minigames = {
    cashier:   { name: '계산하기', skill: 'service', rules: '손님이 올린 물건의 바코드를 차례로 찍고, 받은 돈에서 거스름돈을 정확히 내주세요. 빠르고 정확할수록 점수가 올라요.' },
    barista:   { name: '음료 만들기', skill: 'service', rules: '주문표 순서대로 컵 크기 → 에스프레소 → 우유/시럽 → 얼음을 넣어요. 순서가 틀리면 다시 만들어야 해요.' },
    serve:     { name: '서빙하기', skill: 'service', rules: '주방에서 나온 음식을 맞는 테이블 번호로 가져다 주세요. 쟁반이 기울지 않게 천천히!' },
    cook:      { name: '요리하기', skill: 'cooking', rules: '레시피 카드대로 재료를 썰고, 볶고, 끓이는 타이밍에 맞춰 키를 눌러요. 너무 늦으면 타요.' },
    shelf:     { name: '진열하기', skill: 'service', rules: '상자에서 나온 상품을 같은 종류 칸에 맞춰 놓아요. 유통기한이 짧은 것을 앞으로!' },
    delivery:  { name: '배달하기', skill: 'driving', rules: '지도에 표시된 주소로 제한 시간 안에 배달해요. 신호를 지키고 음식을 쏟지 마세요.' },
    clean:     { name: '청소하기', skill: 'service', rules: '얼룩과 쓰레기를 찾아 걸레질·분리수거를 해요. 구석까지 깨끗하면 보너스.' },
    reception: { name: '안내 데스크', skill: 'service', rules: '손님의 질문을 듣고 알맞은 안내(층·창구·시간)를 골라 주세요. 웃는 얼굴 유지!' },
    fitness:   { name: '트레이닝 지도', skill: 'fitness', rules: '회원의 동작을 보고 틀린 자세를 고쳐 주세요. 리듬에 맞춰 카운트를 세요.' },
    lifeguard: { name: '안전 요원', skill: 'fitness', rules: '물놀이하는 사람들을 지켜보다가 허우적거리는 사람을 빨리 찾아 호루라기를 불고 구조해요.' },
    ticket:    { name: '매표·검표', skill: 'service', rules: '손님이 원하는 시간·좌석(또는 이용권)을 골라 발권하고, 입장할 때 표를 확인해요.' },
    typing:    { name: '문서 작업', skill: 'typing', rules: '화면에 나오는 문장을 정확히 빠르게 입력해요. 오타가 적을수록 좋은 평가.' },
    coding:    { name: '코딩', skill: 'coding', rules: '빈칸에 맞는 코드 블록을 끼워 버그를 고치세요. 테스트가 모두 통과하면 성공!' },
    sales:     { name: '영업·판매', skill: 'sales', rules: '손님의 취향 힌트를 보고 어울리는 상품을 추천해요. 맞히면 판매 성공, 무리하게 권하면 손님이 떠나요.' },
    design:    { name: '디자인', skill: 'design', rules: '의뢰서에 맞는 색·글꼴·배치를 골라 시안을 완성해요. 의뢰인의 만족도가 점수예요.' },
    nurse:     { name: '간호 업무', skill: 'care', rules: '환자 차트를 보고 체온·혈압을 재고, 처방된 약과 시간을 맞게 챙겨 드려요.' },
    vet:       { name: '동물 진료', skill: 'care', rules: '동물이 놀라지 않게 천천히 다가가 증상을 확인하고 알맞은 처치를 골라요.' },
    fuel:      { name: '주유하기', skill: 'service', rules: '차종에 맞는 연료(휘발유/경유/전기)를 고르고, 주문한 금액에 딱 맞게 멈춰요.' },
    library:   { name: '도서 정리', skill: 'typing', rules: '반납된 책의 청구기호를 보고 맞는 서가 칸에 꽂아요. 대출 문의에도 답해요.' },
    fishing:   { name: '낚시', skill: 'fishing', rules: '찌가 깊게 잠길 때 챔질! 줄 장력 게이지가 빨간색에 닿지 않게 감았다 풀었다 하세요.' },
    guide:     { name: '관광 안내', skill: 'english', rules: '관광객을 이끌고 명소를 돌며 질문에 알맞은 설명을 골라요. 길을 잃지 않게!' },
    ski:       { name: '스키', skill: 'fitness', rules: '깃발 사이를 지나며 슬로프를 내려가요. 강습 때는 학생이 넘어지지 않게 속도를 맞춰요.' },
  };

  // ---------------------------------------------------------------
  // 스킬 · 학력 · 자격증
  // ---------------------------------------------------------------
  D.skills = {
    service:  { name: '서비스', desc: '친절한 응대. 알바 미니게임으로 올라요.' },
    cooking:  { name: '요리', desc: '집에서 요리하거나 주방 알바로 올라요. 높을수록 음식 효과 +.' },
    typing:   { name: '사무', desc: '문서 작업·타자.' },
    coding:   { name: '코딩', desc: '프로그래밍. 컴퓨터로 독학하거나 책으로 공부.' },
    design:   { name: '디자인', desc: '그림·시각 디자인.' },
    sales:    { name: '영업', desc: '말솜씨와 협상.' },
    fitness:  { name: '체력', desc: '헬스장·등산·수영으로 올라요.' },
    care:     { name: '돌봄', desc: '사람과 동물을 돌보는 능력.' },
    driving:  { name: '운전', desc: '운전할수록 올라요. 연비 +.' },
    fishing:  { name: '낚시', desc: '물고기를 잡을수록 올라요. 희귀 어종 확률 +.' },
    english:  { name: '영어', desc: '해외 취업·여행에 필요.' },
    japanese: { name: '일본어', desc: '일본 취업에 도움.' },
    finance:  { name: '재테크', desc: '경제 뉴스·책으로 올라요. 주식 정보가 더 정확해져요.' },
  };
  // 학력: 낮은 것부터. 플레이어 시작 학력은 'univ'(대학교 졸업) 권장.
  D.education = {
    none:    { name: '무관', order: 0 },
    high:    { name: '고등학교 졸업', order: 1 },
    college: { name: '전문대 졸업', order: 2, cost: 9000000, months: 24, desc: '야간 전문대 과정(school)' },
    univ:    { name: '대학교 졸업', order: 3, cost: 18000000, months: 48, desc: '사이버 대학 학위 과정(school)' },
    grad:    { name: '대학원 졸업', order: 4, cost: 24000000, months: 24, desc: '야간 대학원 석사(school)' },
  };
  // 자격증: fee = 응시료, skill = 응시 가능 최소 스킬, book = 도움 되는 책 item id, pass = 기본 합격률
  D.certs = {
    cert_computer:   { name: '컴퓨터활용능력 1급', fee: 25000, skill: { typing: 30 }, book: 'book_cert_computer', pass: 0.5, desc: '사무직 필수 자격.' },
    cert_accounting: { name: '전산회계 1급', fee: 25000, skill: { typing: 25, finance: 15 }, book: 'book_finance', pass: 0.5, desc: '은행·사무직 우대.' },
    cert_info:       { name: '정보처리기사', fee: 40000, skill: { coding: 40 }, book: 'book_coding', pass: 0.4, desc: '개발자 우대.' },
    cert_design:     { name: '시각디자인기사', fee: 40000, skill: { design: 40 }, book: 'book_design', pass: 0.4, desc: '디자이너 우대.' },
    cert_cook:       { name: '한식조리기능사', fee: 30000, skill: { cooking: 30 }, book: 'book_cert_cook', pass: 0.45, desc: '주방·메뉴 개발 직무 필수.' },
    cert_barista:    { name: '바리스타 2급', fee: 50000, skill: { service: 15 }, book: 'book_barista', pass: 0.7, desc: '카페 시급 +10%.' },
    cert_lifeguard:  { name: '수상 인명구조요원', fee: 120000, skill: { fitness: 35 }, pass: 0.6, desc: '워터파크 안전요원 필수.' },
    cert_trainer:    { name: '생활스포츠지도사 2급', fee: 60000, skill: { fitness: 50 }, pass: 0.5, desc: '퍼스널 트레이너 필수.' },
    cert_driver:     { name: '2종 보통 운전면허', fee: 18000, skill: {}, pass: 0.8, desc: '자동차 운전 필수. 배달 알바 필수.' },
    cert_boat:       { name: '동력수상레저 조종면허', fee: 48000, skill: { fishing: 10 }, pass: 0.7, desc: '배를 직접 빌려 몰 수 있어요.' },
    cert_english:    { name: '영어 능력 시험 800점', fee: 52000, skill: { english: 40 }, book: 'book_english_test', pass: 0.5, desc: '해외 취업·승무원·분석가 우대.' },
    cert_nurse:      { name: '간호사 면허', fee: 90000, skill: { care: 50 }, book: 'book_nursing', pass: 0.6, edu: 'univ', desc: '간호학 학위 필요(대학교 졸업).' },
    cert_vet:        { name: '수의사 면허', fee: 120000, skill: { care: 60 }, book: 'book_vet', pass: 0.5, edu: 'univ', desc: '동물병원 수의사.' },
    cert_realtor:    { name: '공인중개사', fee: 40000, skill: { sales: 30, finance: 30 }, book: 'book_realty', pass: 0.25, desc: '부동산 거래 수수료 할인 + 중개 업무.' },
    cert_ski:        { name: '스키 지도자 자격', fee: 150000, skill: { fitness: 45 }, pass: 0.5, desc: '해외 스키 강사 취업.' },
  };

  // 경제 섹터
  D.sectors = {
    tech:          { name: '전자·IT' },
    bio:           { name: '바이오·제약' },
    finance:       { name: '금융' },
    auto:          { name: '자동차' },
    food:          { name: '식품' },
    entertainment: { name: '엔터테인먼트' },
    energy:        { name: '에너지' },
    construction:  { name: '건설' },
    retail:        { name: '유통' },
    travel:        { name: '여행·항공' },
    game:          { name: '게임' },
    shipping:      { name: '해운·물류' },
  };

  // 계절 (북반구 기준 월). 남반구 나라는 countries[].seasonShift = 6
  D.seasons = {
    spring: { name: '봄', months: [3, 4, 5] },
    summer: { name: '여름', months: [6, 7, 8] },
    autumn: { name: '가을', months: [9, 10, 11] },
    winter: { name: '겨울', months: [12, 1, 2] },
  };
  // 월 평균기온(℃, 1~12월). 옷 warm 합계 권장: 기온 ≥ 20 → 0, 10~20 → 1~2, 0~10 → 3~5, < 0 → 6+
  D.climate = {
    korea:       [-2, 1, 7, 13, 19, 23, 26, 27, 22, 15, 8, 1],
    switzerland: [-3, -2, 3, 7, 12, 15, 18, 17, 13, 8, 2, -2],
    japan:       [5, 6, 9, 15, 19, 22, 26, 27, 24, 18, 13, 8],
    canada:      [-11, -8, -3, 3, 8, 12, 15, 14, 9, 4, -5, -10],
    newzealand:  [17, 17, 14, 11, 7, 4, 3, 5, 8, 10, 13, 15],
    norway:      [-3, -3, 0, 4, 9, 13, 15, 14, 10, 6, 1, -2],
    france:      [-2, 0, 4, 7, 11, 15, 17, 17, 13, 9, 3, -1],
  };

  // =================================================================
  // 물건 items
  // 행: [id, 이름, 이모지, 가격, 무게(kg·가방 칸 무게), use[배고픔,목마름,기력,기분,건강], 설명, stores?, extra?]
  // =================================================================
  const items = D.items = {};
  function addItems(cat, sub, stores, common, rows) {
    rows.forEach((r) => {
      const o = { name: r[1], emoji: r[2], cat: cat, sub: sub, price: r[3], w: r[4], use: U(r[5]), desc: r[6],
        stores: (r[7] || stores).slice() };
      let k;
      if (common) for (k in common) o[k] = common[k];
      if (r[8]) for (k in r[8]) o[k] = r[8][k];
      claim(r[0]);
      items[r[0]] = o;
    });
  }
  const MC = ['mart', 'conv'];
  const MCG = ['mart', 'conv', 'gas'];

  // ---------------- 즉석·간편식 ----------------
  addItems('food', 'instant', MC, null, [
    ['cup_ramen', '얼큰 컵라면', '🍜', 1500, 0.15, [28, -5, 0, 6, -1], '뜨거운 물만 부으면 3분 완성. 편의점 온수기로 바로 먹을 수 있어요.', MCG],
    ['cup_ramen_big', '왕컵 라면', '🍜', 1900, 0.2, [38, -6, 0, 7, -2], '양이 넉넉한 큰 컵라면.', MCG],
    ['ramen_pack', '봉지 라면', '🍜', 1000, 0.13, null, '냄비에 끓여 먹는 기본 라면. 달걀·파를 넣으면 더 맛있어요.', MC, { cook: true }],
    ['jjajang_ramen', '짜장 라면', '🍝', 1300, 0.14, null, '물을 조금 남기고 짜장 스프에 비벼 먹는 라면.', MC, { cook: true }],
    ['instant_rice', '즉석밥', '🍚', 1600, 0.21, [22, 0, 2, 1, 0], '전자레인지 2분. 반찬만 있으면 한 끼 해결.', MC, { cook: true }],
    ['tuna_can', '참치 통조림', '🥫', 2800, 0.15, [12, 0, 2, 1, 1], '기름에 담근 참치. 김치찌개·주먹밥에 넣어도 좋아요.', MC, { cook: true }],
    ['spam_can', '햄 통조림', '🥫', 5200, 0.34, null, '짭짤한 통조림 햄. 부대찌개 필수 재료.', MC, { cook: true }],
    ['canned_corn', '스위트콘 통조림', '🌽', 2200, 0.34, [8, 1, 1, 1, 0], '달콤한 옥수수 알갱이.', ['mart'], { cook: true }],
    ['curry_3min', '3분 카레', '🍛', 2000, 0.2, [18, -2, 2, 3, 0], '데우기만 하면 되는 레토르트 카레. 즉석밥과 찰떡.', MC],
    ['jjajang_3min', '3분 짜장', '🍛', 2000, 0.2, [18, -2, 2, 3, 0], '데워서 밥에 부어 먹는 레토르트 짜장.', MC],
    ['tri_kimbap_tuna', '참치마요 삼각김밥', '🍙', 1400, 0.12, [16, 0, 2, 3, 0], '편의점 스테디셀러. 비닐 1-2-3 순서로 뜯어요.', ['conv']],
    ['tri_kimbap_bulgogi', '불고기 삼각김밥', '🍙', 1500, 0.12, [16, 0, 2, 3, 0], '달짝지근한 불고기가 쏙.', ['conv']],
    ['dosirak_basic', '실속 도시락', '🍱', 4900, 0.45, [45, -2, 4, 5, 1], '제육볶음·계란말이·김치가 든 편의점 도시락.', ['conv']],
    ['dosirak_premium', '프리미엄 한상 도시락', '🍱', 6500, 0.55, [55, -2, 5, 8, 2], '반찬 여섯 가지가 든 든든한 도시락.', ['conv']],
    ['sandwich_egg', '에그 샐러드 샌드위치', '🥪', 3200, 0.2, [20, 0, 3, 4, 1], '부드러운 달걀 샐러드가 가득.', ['conv', 'bakery', 'airport']],
    ['burger_conv', '편의점 불고기 버거', '🍔', 3500, 0.25, [26, -2, 3, 4, -1], '전자레인지 30초 데우면 더 맛있어요.', ['conv']],
    ['hotbar', '핫바', '🌭', 2200, 0.1, [10, -1, 1, 3, 0], '꼬치에 꽂은 어묵 핫바.', MCG],
    ['instant_porridge', '즉석 전복죽', '🥣', 3800, 0.3, [20, 2, 3, 3, 3], '속이 불편할 때 좋은 죽.', MC],
    ['cereal', '곡물 시리얼', '🥣', 5500, 0.5, [15, 0, 3, 2, 1], '우유에 말아 먹는 아침 시리얼. 한 상자에 10번 먹을 수 있어요.', ['mart'], { portions: 10 }],
    ['oatmeal', '오트밀', '🥣', 6900, 0.5, [14, 0, 3, 1, 3], '건강한 아침. 우유나 물에 불려 먹어요.', ['mart'], { portions: 10 }],
  ]);

  // ---------------- 냉동식품 ----------------
  addItems('food', 'frozen', ['mart'], { cook: true }, [
    ['frozen_dumpling', '냉동 고기만두', '🥟', 7900, 0.6, null, '팬에 구우면 군만두, 찌면 찐만두.', MC],
    ['frozen_pizza', '냉동 피자', '🍕', 8900, 0.45, null, '오븐에 15분. 바삭한 도우.'],
    ['frozen_fried_rice', '냉동 새우볶음밥', '🍳', 5500, 0.45, null, '전자레인지나 프라이팬으로 5분.', MC],
    ['frozen_tteokbokki', '냉동 국물떡볶이', '🍢', 4500, 0.5, null, '소스까지 들어 있는 간편 떡볶이.', MC],
    ['frozen_chicken_nugget', '치킨너겟', '🍗', 8500, 0.6, null, '오븐이나 에어프라이어에 구워요.'],
    ['frozen_fries', '냉동 감자튀김', '🍟', 6500, 0.8, null, '바삭하게 구워 케첩과 함께.'],
    ['frozen_udon', '냉동 우동면', '🍜', 3900, 0.5, null, '쫄깃한 사누키식 면 2인분.'],
    ['frozen_shrimp', '냉동 새우살', '🦐', 12900, 0.4, null, '손질된 새우살 300g. 볶음밥·파스타에.'],
  ]);
  addItems('food', 'dessert', MC, null, [
    ['ice_cream_bar', '쭈쭈 아이스바', '🍦', 1500, 0.08, [3, 4, 1, 6, 0], '더운 날 한 입에 시원하게.', ['mart', 'conv', 'gas', 'waterpark']],
    ['ice_cream_cone', '콘 아이스크림', '🍦', 2200, 0.12, [5, 3, 1, 7, 0], '바삭한 콘과 바닐라 아이스크림.'],
    ['ice_cream_tub', '아이스크림 파인트', '🍨', 9900, 0.5, [12, 4, 2, 12, -1], '영화 한 편과 함께 숟가락으로 푹푹. 세 가지 맛.', ['mart', 'conv']],
    ['pudding', '커스터드 푸딩', '🍮', 3500, 0.12, [6, 1, 1, 6, 0], '탱글탱글 달콤한 푸딩.'],
  ]);

  // ---------------- 과자·간식 ----------------
  addItems('food', 'snack', MCG, null, [
    ['chips_potato', '감자칩 오리지널', '🥔', 1700, 0.07, [6, -3, 1, 5, -1], '얇고 바삭한 감자칩.'],
    ['chips_shrimp', '새우맛 과자', '🦐', 1500, 0.09, [6, -3, 1, 5, -1], '손이 가요 손이 가는 새우 과자.'],
    ['chips_corn', '콘 스낵', '🌽', 1500, 0.08, [6, -3, 1, 5, -1], '고소한 옥수수 스낵.'],
    ['choco_bar', '초코 바', '🍫', 1500, 0.05, [5, -1, 4, 5, -1], '땅콩과 캐러멜이 든 초코바. 기력 회복.'],
    ['choco_pie_box', '마시멜로 초코파이 12개입', '🍪', 4800, 0.4, [8, -1, 3, 6, -1], '우유와 먹으면 최고. 한 상자 = 여러 번.', null, { portions: 6 }],
    ['gum', '자일리톨 껌', '🍬', 1000, 0.02, [0, 1, 0, 2, 0], '입 냄새 제거. 상쾌함.'],
    ['candy', '과일 사탕', '🍭', 1200, 0.05, [1, 0, 1, 3, 0], '새콤달콤 과일 맛.'],
    ['jelly', '곰돌이 젤리', '🍬', 1500, 0.06, [2, 0, 1, 4, 0], '말랑말랑 과일 젤리.'],
    ['peanuts', '볶음 땅콩', '🥜', 3000, 0.15, [6, -3, 2, 2, 1], '맥주 안주로 딱.'],
    ['beef_jerky', '소고기 육포', '🥩', 6500, 0.05, [8, -3, 3, 4, 0], '쫄깃한 육포. 등산 간식.', ['mart', 'conv', 'gas', 'outdoor']],
    ['cookies_butter', '버터 쿠키', '🍪', 3500, 0.15, [6, -2, 2, 5, -1], '버터 향 가득한 쿠키.'],
    ['crackers', '참깨 크래커', '🍘', 2000, 0.1, [5, -2, 1, 2, 0], '담백하고 바삭한 크래커.'],
    ['rice_cracker', '쌀과자', '🍘', 2500, 0.1, [5, -1, 1, 3, 0], '아이들도 좋아하는 바삭한 쌀과자.'],
    ['popcorn_micro', '전자레인지 팝콘', '🍿', 2500, 0.1, null, '전자레인지 3분이면 팝콘 완성.', MC, { cook: true }],
    ['nuts_daily', '하루 견과', '🥜', 1200, 0.03, [4, 0, 2, 2, 2], '하루 한 봉 건강 견과.'],
    ['energy_bar', '단백질 에너지바', '🍫', 2200, 0.05, [8, -1, 6, 2, 1], '운동·등산 전 빠른 에너지 충전.', ['mart', 'conv', 'outdoor', 'abroad_market']],
    ['seaweed_snack', '김 스낵', '🍘', 2000, 0.05, [3, -2, 1, 3, 0], '바삭한 김부각 스낵.'],
    ['squid_snack', '버터구이 오징어 스낵', '🦑', 2500, 0.08, [5, -3, 1, 4, 0], '짭짤한 오징어 맛 과자.'],
  ]);

  // ---------------- 빵 ----------------
  addItems('food', 'bakery', ['bakery'], { perish: 3 }, [
    ['bread_white', '우유 식빵', '🍞', 4500, 0.4, [10, -1, 2, 2, 0], '토스트·샌드위치용 식빵 한 봉.', ['bakery', 'mart', 'conv'], { cook: true, portions: 6 }],
    ['croissant', '버터 크루아상', '🥐', 3800, 0.08, [12, -1, 3, 5, 0], '겹겹이 바삭한 크루아상.', ['bakery', 'cafe']],
    ['cream_bread', '생크림빵', '🍞', 3500, 0.12, [12, -1, 3, 6, -1], '부드러운 빵에 생크림이 가득.'],
    ['red_bean_bread', '단팥빵', '🍞', 2500, 0.12, [13, -1, 3, 4, 0], '팥앙금이 꽉 찬 단팥빵.', ['bakery', 'conv']],
    ['soboro', '소보로빵', '🍞', 2500, 0.1, [12, -1, 3, 4, 0], '고소한 땅콩 소보로.'],
    ['baguette', '바게트', '🥖', 4500, 0.25, [18, -2, 3, 3, 0], '겉바속촉 프랑스 빵.', ['bakery'], { cook: true }],
    ['bagel', '플레인 베이글', '🥯', 3500, 0.12, [15, -1, 3, 3, 0], '쫄깃한 베이글. 크림치즈와 함께.', ['bakery', 'cafe']],
    ['donut_glazed', '글레이즈드 도넛', '🍩', 2200, 0.08, [9, -1, 3, 6, -1], '설탕 코팅 반짝 도넛.', ['bakery', 'conv', 'airport']],
    ['donut_choco', '초코 도넛', '🍩', 2500, 0.09, [9, -1, 3, 6, -1], '초콜릿을 듬뿍 입힌 도넛.'],
    ['muffin_blueberry', '블루베리 머핀', '🧁', 3500, 0.1, [11, -1, 3, 5, 0], '블루베리가 톡톡 씹히는 머핀.', ['bakery', 'cafe']],
    ['castella', '꿀 카스텔라', '🍰', 6500, 0.3, [16, -1, 3, 6, 0], '촉촉한 꿀 카스텔라.'],
    ['garlic_bread', '마늘 바게트', '🥖', 4500, 0.15, [14, -2, 3, 5, 0], '버터 마늘 소스를 바른 바게트.'],
    ['salt_bread', '소금빵', '🥐', 3200, 0.08, [11, -2, 3, 5, 0], '버터가 녹아드는 짭짤한 소금빵. 요즘 인기 1위.'],
    ['egg_tart', '에그타르트', '🥧', 2800, 0.07, [8, 0, 2, 6, 0], '바삭한 페이스트리에 달걀 커스터드.'],
    ['pretzel', '버터 프레첼', '🥨', 3800, 0.1, [12, -2, 3, 4, 0], '쫄깃 짭짤한 프레첼.'],
    ['sandwich_cafe', '클럽 샌드위치', '🥪', 7500, 0.25, [28, -1, 4, 6, 1], '햄·치즈·베이컨·채소를 겹겹이.', ['bakery', 'cafe', 'airport']],
  ]);

  // ---------------- 디저트·케이크 ----------------
  addItems('food', 'dessert', ['bakery', 'cafe'], { perish: 3 }, [
    ['cake_strawberry', '딸기 생크림 케이크(홀)', '🎂', 32000, 1.2, [30, -2, 4, 25, -1], '생일이나 기념일에. 8조각.', ['bakery'], { portions: 8 }],
    ['cake_slice_cheese', '뉴욕 치즈케이크 조각', '🍰', 6500, 0.15, [12, -1, 2, 9, -1], '진하고 꾸덕한 치즈케이크.'],
    ['cake_slice_choco', '초코 케이크 조각', '🍰', 6500, 0.15, [12, -1, 2, 9, -1], '진한 가나슈 초콜릿 케이크.'],
    ['tiramisu', '티라미수', '🍰', 7000, 0.15, [10, -1, 3, 9, -1], '에스프레소에 적신 부드러운 티라미수.'],
    ['macaron', '마카롱', '🍬', 2800, 0.03, [3, 0, 1, 6, 0], '알록달록 쫀득한 마카롱.'],
    ['madeleine', '레몬 마들렌', '🧁', 2500, 0.05, [6, -1, 2, 5, 0], '조개 모양 버터 케이크.'],
    ['roll_cake', '생크림 롤케이크', '🍥', 12000, 0.5, [18, -1, 3, 12, -1], '부드러운 시트에 생크림을 돌돌.', ['bakery'], { portions: 4 }],
    ['waffle', '생크림 와플', '🧇', 6000, 0.15, [14, -1, 3, 8, -1], '바삭한 와플에 생크림과 과일.', ['cafe'], { menuOnly: true }],
    ['patbingsu', '팥빙수', '🍧', 11000, 0.5, [14, 12, 2, 14, 0], '곱게 간 얼음에 팥·떡·연유. 여름 필수!', ['cafe'], { menuOnly: true, season: ['summer'] }],
    ['tteok_assorted', '모둠 떡', '🍡', 7000, 0.4, [18, -1, 3, 5, 1], '인절미·꿀떡·절편 한 팩.', ['mart', 'bakery']],
    ['yakgwa', '약과', '🍪', 5000, 0.2, [8, -1, 2, 6, 0], '조청에 재운 전통 과자. 요즘 다시 유행.', ['mart', 'bakery', 'conv']],
    ['songpyeon', '송편', '🥟', 8000, 0.4, [16, -1, 3, 10, 1], '추석에 빚는 반달 모양 떡. 깨·콩 소.', ['mart', 'bakery'], { season: ['autumn'] }],
    ['cake_christmas', '크리스마스 케이크', '🎂', 39000, 1.3, [30, -2, 4, 30, -1], '산타 장식이 올라간 한정 케이크.', ['bakery'], { season: ['winter'], portions: 8 }],
  ]);

  // ---------------- 음료 ----------------
  addItems('drink', 'water', MCG, null, [
    ['water_500', '생수 500ml', '💧', 800, 0.5, [0, 25, 0, 1, 1], '깨끗한 먹는 샘물.', ['mart', 'conv', 'gas', 'outdoor', 'airport', 'abroad_market', 'waterpark']],
    ['water_2l', '생수 2L', '💧', 1500, 2.0, [0, 30, 0, 1, 1], '집에 두고 마시는 큰 생수. 여러 번 마실 수 있어요.', ['mart', 'conv'], { portions: 4 }],
    ['sparkling_water', '레몬 탄산수', '🫧', 1500, 0.5, [0, 22, 0, 3, 0], '톡 쏘는 무가당 탄산수.', null, { cook: true }],
  ]);
  addItems('drink', 'juice', MC, null, [
    ['juice_orange', '오렌지 주스', '🧃', 2800, 1.0, [3, 22, 2, 4, 2], '100% 착즙 오렌지 주스.'],
    ['juice_apple', '사과 주스', '🧃', 2800, 1.0, [3, 22, 2, 4, 2], '새콤달콤 사과 주스.'],
    ['juice_grape', '포도 주스', '🧃', 2500, 1.0, [3, 22, 2, 4, 1], '진한 포도 주스.'],
    ['juice_tomato', '토마토 주스', '🍅', 2500, 1.0, [3, 20, 1, 2, 3], '저염 토마토 주스.'],
    ['sikhye', '식혜', '🥤', 1800, 0.25, [4, 18, 2, 4, 1], '밥알 동동 전통 음료.'],
  ]);
  addItems('drink', 'coffee', MCG, null, [
    ['coffee_can', '캔커피', '☕', 1500, 0.2, [0, 10, 12, 3, 0], '달콤한 밀크 캔커피. 졸음 퇴치.'],
    ['coffee_bottle', '콜드브루 병커피', '☕', 2800, 0.3, [0, 12, 15, 4, 0], '무가당 콜드브루.'],
    ['coffee_mix', '커피믹스 20개입', '☕', 6500, 0.25, [0, 8, 10, 4, 0], '사무실 필수품. 한 봉지 = 한 잔.', ['mart', 'conv'], { portions: 20 }],
    ['coffee_beans', '원두 200g', '🫘', 15000, 0.2, null, '핸드드립용 원두. 집에서 커피를 내려요.', ['mart', 'cafe'], { cook: true, portions: 10 }],
  ]);
  addItems('drink', 'tea', MC, null, [
    ['tea_green', '녹차 티백 25개', '🍵', 5500, 0.1, [0, 15, 3, 4, 2], '은은한 녹차. 한 봉 = 한 잔.', ['mart'], { portions: 25 }],
    ['tea_barley', '보리차 페트', '🍵', 1600, 0.5, [0, 24, 0, 2, 1], '구수한 보리차.'],
    ['tea_corn', '옥수수수염차', '🍵', 1800, 0.5, [0, 24, 0, 2, 1], '깔끔한 옥수수수염차.'],
    ['hot_choco_mix', '핫초코 믹스', '🍫', 5000, 0.3, null, '우유에 타 먹는 핫초코 분말.', ['mart'], { cook: true, portions: 10 }],
  ]);
  addItems('drink', 'soda', MCG, null, [
    ['soda_cola', '콜라', '🥤', 1800, 0.5, [0, 18, 3, 5, -1], '톡 쏘는 콜라 500ml.'],
    ['soda_cider', '사이다', '🥤', 1800, 0.5, [0, 18, 2, 5, -1], '맑고 시원한 사이다 500ml.', null, { cook: true }],
    ['soda_orange', '오렌지 탄산', '🥤', 1700, 0.5, [0, 18, 2, 5, -1], '오렌지 맛 탄산음료.'],
    ['energy_drink', '번쩍 에너지 드링크', '⚡', 2200, 0.25, [0, 10, 25, 3, -2], '카페인 듬뿍. 많이 마시면 몸에 안 좋아요.'],
    ['sports_drink', '이온 음료', '🥤', 2000, 0.6, [0, 28, 3, 2, 1], '운동 후 수분 보충.', ['mart', 'conv', 'gas', 'outdoor']],
  ]);
  addItems('drink', 'milk', MC, null, [
    ['milk', '흰 우유 1L', '🥛', 3000, 1.0, [6, 18, 2, 2, 2], '신선한 1등급 우유.', null, { cook: true, portions: 4, perish: 7 }],
    ['milk_banana', '바나나 우유', '🍌', 1700, 0.25, [5, 12, 2, 6, 0], '단지 모양 병에 든 바나나 우유.'],
    ['milk_choco', '초코 우유', '🍫', 1600, 0.25, [5, 12, 2, 6, 0], '달콤한 초코 우유.'],
    ['milk_strawberry', '딸기 우유', '🍓', 1600, 0.25, [5, 12, 2, 6, 0], '분홍빛 딸기 우유.'],
    ['soy_milk', '검은콩 두유', '🥛', 1200, 0.2, [5, 12, 2, 2, 2], '고소한 검은콩 두유.'],
    ['yogurt_drink', '발효유 5개입', '🥛', 2500, 0.4, [2, 8, 1, 3, 2], '작은 병 요구르트. 장 건강.'],
    ['yogurt', '플레인 요거트', '🥣', 3500, 0.45, [8, 4, 2, 3, 3], '무가당 떠먹는 요거트.', null, { cook: true, perish: 10 }],
  ]);
  // 술 — 만 19세 이상
  addItems('drink', 'alcohol', MC, { adult: true }, [
    ['beer_can', '캔맥주 500ml', '🍺', 3000, 0.52, [2, 10, -2, 10, -3], '시원한 라거 캔맥주.'],
    ['beer_bottle', '병맥주 330ml', '🍺', 2500, 0.55, [1, 8, -2, 8, -2], '라거 병맥주.'],
    ['soju', '초록병 소주', '🍶', 1900, 0.4, [0, 2, -5, 12, -6], '초록 병 소주. 한 병에 360ml.'],
    ['fruit_soju', '청포도 과일 소주', '🍶', 2000, 0.4, [0, 3, -4, 12, -5], '달콤한 과일 맛 소주.'],
    ['makgeolli', '생막걸리', '🍶', 2000, 0.8, [6, 6, -3, 10, -3], '파전과 찰떡궁합. 흔들어 드세요.'],
    ['cheongju', '맑은 청주', '🍶', 9000, 0.4, [0, 3, -3, 10, -3], '차례상에도 오르는 맑은 술.', ['mart']],
    ['highball_can', '레몬 하이볼 캔', '🍋', 4500, 0.38, [0, 8, -2, 10, -3], '위스키에 탄산과 레몬.'],
    ['wine_red', '하우스 레드와인', '🍷', 15900, 1.3, [0, 4, -3, 14, -3], '부드러운 칠레산 레드와인 한 병.', ['mart'], { portions: 4 }],
    ['wine_white', '하우스 화이트와인', '🥂', 14900, 1.3, [0, 5, -3, 14, -3], '상큼한 화이트와인 한 병.', ['mart'], { portions: 4 }],
    ['whisky', '하이랜드 위스키 700ml', '🥃', 59000, 1.2, [0, 2, -3, 15, -4], '12년 숙성 위스키. 선물용으로도.', ['mart', 'airport'], { portions: 10 }],
  ]);
  addItems('drink', 'soda', MC, null, [
    ['nonalcohol_beer', '무알코올 맥주', '🍺', 2200, 0.36, [1, 14, 0, 6, 0], '맥주 맛은 그대로, 알코올은 0.0%.'],
    ['vitamin_drink', '비타민 음료', '🍋', 1300, 0.1, [0, 6, 5, 2, 2], '작은 병 비타민C 음료.', ['conv', 'mart', 'pharmacy']],
  ]);

  // ---------------- 요리 재료: 채소 ----------------
  addItems('ingredient', 'veg', ['mart'], { cook: true, perish: 7 }, [
    ['onion', '양파', '🧅', 1200, 0.25, null, '볶으면 달콤해지는 기본 채소.', ['mart', 'abroad_market']],
    ['green_onion', '대파', '🌿', 2500, 0.3, null, '국·찌개·볶음 어디에나.'],
    ['garlic', '깐마늘 100g', '🧄', 3000, 0.1, null, '한식의 기본. 한 봉 = 4회분.', null, { portions: 4 }],
    ['potato', '감자', '🥔', 1500, 0.3, null, '찌개·조림·매시드 포테이토.', ['mart', 'abroad_market']],
    ['sweet_potato', '고구마', '🍠', 2000, 0.3, null, '오븐에 구우면 달콤한 군고구마.'],
    ['carrot', '당근', '🥕', 1500, 0.2, null, '볶음밥·카레·김밥 재료.'],
    ['cabbage_napa', '배추 한 포기', '🥬', 4500, 2.5, null, '김장철엔 더 저렴해져요.', null, { perish: 14 }],
    ['cabbage', '양배추 반 통', '🥬', 2500, 0.8, null, '닭갈비·토스트·샐러드에.'],
    ['kimchi', '배추김치 500g', '🥬', 6000, 0.5, [4, -3, 0, 2, 1], '맛있게 익은 포기김치. 한 통 = 3회분. 식당에서 포장 판매도 해요.', ['mart', 'conv', 'restaurant'], { portions: 3, perish: 30 }],
    ['cucumber', '오이', '🥒', 1200, 0.2, [2, 6, 0, 1, 1], '아삭한 백오이.'],
    ['zucchini', '애호박', '🥒', 1800, 0.3, null, '된장찌개·전에 넣는 호박.'],
    ['tomato', '토마토', '🍅', 1500, 0.2, [3, 5, 0, 2, 2], '빨갛게 잘 익은 토마토.', ['mart', 'abroad_market']],
    ['lettuce', '상추', '🥬', 2500, 0.15, null, '고기 쌈 채소.'],
    ['spinach', '시금치', '🥬', 2500, 0.2, null, '나물·김밥·비빔밥.'],
    ['bean_sprouts', '콩나물', '🌱', 1500, 0.3, null, '시원한 콩나물국의 주인공.'],
    ['mushroom', '표고버섯', '🍄', 3500, 0.15, null, '향긋한 표고버섯.'],
    ['enoki', '팽이버섯', '🍄', 1000, 0.15, null, '찌개·전골에 넣는 팽이버섯.'],
    ['radish', '무', '🥕', 2500, 1.2, null, '국물 맛을 시원하게.'],
    ['bell_pepper', '파프리카', '🫑', 2000, 0.2, null, '빨강·노랑 파프리카.'],
    ['chili_pepper', '청양고추', '🌶️', 1500, 0.1, null, '아주 매운 고추. 한 봉 = 3회분.', null, { portions: 3 }],
    ['broccoli', '브로콜리', '🥦', 2900, 0.3, null, '데쳐서 초고추장에.'],
    ['corn', '찰옥수수 2개', '🌽', 3000, 0.6, null, '쪄 먹는 쫀득한 찰옥수수.', null, { season: ['summer'] }],
    ['perilla', '깻잎', '🌿', 1500, 0.05, null, '향긋한 쌈 채소.'],
    ['tofu', '부침 두부', '🧈', 2000, 0.3, null, '찌개·부침용 두부.', ['mart', 'conv']],
  ]);
  // 과일 — 그냥 먹어도 됨
  addItems('ingredient', 'fruit', ['mart'], { cook: true, perish: 10 }, [
    ['apple', '사과', '🍎', 2000, 0.3, [6, 6, 2, 3, 3], '아삭한 부사 사과.', ['mart', 'abroad_market']],
    ['banana', '바나나 한 송이', '🍌', 3500, 0.8, [10, 2, 4, 3, 2], '바로 먹는 에너지 과일.', ['mart', 'conv', 'abroad_market']],
    ['strawberry', '딸기 한 팩', '🍓', 12900, 0.5, [6, 6, 2, 8, 3], '겨울~봄 제철 딸기 500g.', null, { season: ['winter', 'spring'] }],
    ['orange', '오렌지', '🍊', 1500, 0.25, [5, 8, 2, 3, 3], '과즙 가득 오렌지.'],
    ['grape', '샤인 청포도', '🍇', 14900, 0.6, [6, 8, 2, 8, 2], '껍질째 먹는 달콤한 청포도.', null, { season: ['summer', 'autumn'] }],
    ['watermelon', '수박 한 통', '🍉', 22000, 7.0, [10, 30, 2, 10, 2], '한여름 수박. 무거워요! 8번 나눠 먹어요.', null, { season: ['summer'], portions: 8 }],
    ['peach', '복숭아', '🍑', 3000, 0.3, [6, 8, 2, 6, 2], '말랑한 백도.', null, { season: ['summer'] }],
    ['tangerine', '귤 1kg', '🍊', 6900, 1.0, [6, 8, 2, 6, 3], '겨울엔 이불 속에서 귤. 6번 먹어요.', ['mart', 'conv'], { season: ['winter'], portions: 6 }],
    ['lemon', '레몬', '🍋', 1200, 0.15, null, '상큼한 레몬. 레모네이드·생선 요리.'],
    ['blueberry', '블루베리 한 컵', '🫐', 7900, 0.2, [4, 3, 2, 4, 4], '눈 건강에 좋은 블루베리.'],
    ['pear', '배', '🍐', 4500, 0.6, [6, 12, 2, 4, 3], '시원하고 단 배. 명절 선물로도.', null, { season: ['autumn'] }],
    ['persimmon', '단감', '🟠', 1500, 0.25, [6, 5, 2, 4, 2], '가을 단감.', null, { season: ['autumn'] }],
    ['kiwi', '골드 키위', '🥝', 1000, 0.1, [4, 4, 2, 3, 3], '달콤한 골드 키위.'],
    ['mango', '망고', '🥭', 4900, 0.4, [6, 6, 2, 6, 2], '노랗게 익은 망고.'],
    ['avocado', '아보카도', '🥑', 2500, 0.2, [8, 0, 2, 2, 3], '샐러드·토스트 위에.'],
  ]);
  // 고기
  addItems('ingredient', 'meat', ['mart'], { cook: true, perish: 3 }, [
    ['pork_belly', '삼겹살 300g', '🥓', 8900, 0.3, null, '구워 먹는 국민 고기.'],
    ['pork_neck', '목살 300g', '🥩', 8500, 0.3, null, '제육볶음·구이용.'],
    ['pork_mince', '다진 돼지고기 200g', '🥩', 4500, 0.2, null, '만두·볶음·소스용.'],
    ['beef_bulgogi', '불고기용 소고기 300g', '🥩', 12900, 0.3, null, '얇게 썬 불고기감.'],
    ['beef_steak', '스테이크용 등심 250g', '🥩', 22000, 0.25, null, '두툼한 소고기 등심.'],
    ['beef_brisket', '국거리 양지 200g', '🥩', 13900, 0.2, null, '미역국·떡국용 소고기.'],
    ['chicken_whole', '생닭 한 마리', '🐔', 7900, 1.0, null, '삼계탕·백숙용 영계.'],
    ['chicken_breast', '닭가슴살', '🍗', 4500, 0.2, null, '운동하는 사람의 단백질.'],
    ['chicken_thigh', '닭다리살', '🍗', 6900, 0.3, null, '쫄깃한 닭갈비용.'],
    ['chicken_wings', '닭날개', '🍗', 6900, 0.4, null, '구이·튀김용 날개.'],
    ['bacon', '베이컨', '🥓', 4900, 0.15, null, '파스타·샌드위치용 베이컨.'],
    ['ham_slice', '슬라이스 햄', '🍖', 3900, 0.15, [6, -1, 1, 2, 0], '김밥·샌드위치용 햄.', ['mart', 'conv']],
    ['sausage', '비엔나 소시지', '🌭', 4500, 0.2, null, '문어 모양으로 볶아요.', ['mart', 'conv']],
  ]);
  // 해산물
  addItems('ingredient', 'seafood', ['mart'], { cook: true, perish: 2 }, [
    ['mackerel', '손질 고등어', '🐟', 4900, 0.3, null, '노릇하게 구워 먹는 고등어 한 손.'],
    ['salmon', '생연어 필렛 200g', '🍣', 13900, 0.2, null, '스테이크·덮밥용 연어.'],
    ['squid', '오징어', '🦑', 6900, 0.3, null, '볶음·파전용 오징어.'],
    ['clam', '바지락', '🐚', 5900, 0.4, null, '해감된 바지락. 순두부·칼국수.'],
    ['cod', '대구 토막', '🐟', 9900, 0.4, null, '맑은 탕·전용 대구.'],
    ['fish_cake', '사각 어묵', '🍢', 3500, 0.3, null, '떡볶이·어묵탕.', ['mart', 'conv'], { perish: 10 }],
    ['crab_stick', '게맛살', '🦀', 2500, 0.15, [5, 0, 1, 2, 0], '김밥·샐러드용 맛살.', ['mart', 'conv'], { perish: 10 }],
    ['anchovy_dried', '국물용 멸치', '🐟', 8900, 0.2, null, '육수 내는 멸치.', null, { perish: 0, portions: 8 }],
    ['seaweed_dried', '자른 미역', '🌿', 4500, 0.1, null, '생일엔 미역국.', null, { perish: 0, portions: 4 }],
    ['laver', '김밥용 김 10장', '🟩', 3500, 0.05, null, '김밥·떡국 고명.', ['mart', 'conv'], { perish: 0, portions: 5 }],
  ]);
  // 곡물·면
  addItems('ingredient', 'grain', ['mart'], { cook: true }, [
    ['rice', '햅쌀 4kg', '🌾', 15900, 4.0, null, '밥 짓는 쌀. 한 포대 = 20공기.', null, { portions: 20 }],
    ['glutinous_rice', '찹쌀 1kg', '🌾', 6900, 1.0, null, '삼계탕·약밥용 찹쌀.', null, { portions: 4 }],
    ['rice_flour', '습식 쌀가루', '🌾', 5500, 0.8, null, '떡·송편 반죽용.', null, { portions: 3 }],
    ['flour', '중력 밀가루 1kg', '🌾', 2900, 1.0, null, '전·수제비·빵.', null, { portions: 5 }],
    ['noodles_somen', '소면', '🍜', 2900, 0.9, null, '잔치국수·비빔국수.', null, { portions: 5 }],
    ['spaghetti', '스파게티면 500g', '🍝', 3500, 0.5, null, '파스타 4인분.', ['mart', 'abroad_market'], { portions: 4 }],
    ['rice_cake_tteok', '떡볶이 떡', '🍡', 3500, 0.5, null, '쫄깃한 밀떡.', null, { perish: 7 }],
    ['rice_cake_soup', '떡국 떡', '🍘', 4500, 0.6, null, '설날 떡국용 가래떡.', null, { perish: 7 }],
    ['dangmyeon', '당면', '🍜', 3900, 0.3, null, '잡채·찜닭용 당면.', null, { portions: 3 }],
    ['tortilla', '또띠아 6장', '🫓', 4500, 0.3, null, '피자·랩 만들기.', null, { portions: 3 }],
    ['bread_crumbs', '빵가루', '🍞', 2500, 0.3, null, '돈가스·튀김옷.', null, { portions: 5 }],
  ]);
  // 양념·소스 — portions 여러 번
  addItems('ingredient', 'sauce', ['mart'], { cook: true }, [
    ['soy_sauce', '양조간장 500ml', '🫙', 5900, 0.6, null, '한식 양념의 기본.', null, { portions: 20 }],
    ['gochujang', '태양초 고추장', '🌶️', 7900, 0.5, null, '매콤달콤 고추장.', null, { portions: 15 }],
    ['doenjang', '재래식 된장', '🫙', 6900, 0.5, null, '구수한 된장.', null, { portions: 15 }],
    ['sesame_oil', '참기름', '🫙', 8900, 0.35, null, '고소함 한 방울.', null, { portions: 20 }],
    ['olive_oil', '올리브유', '🫒', 11900, 0.5, null, '파스타·샐러드용.', ['mart', 'abroad_market'], { portions: 20 }],
    ['cooking_oil', '식용유 900ml', '🫙', 6900, 0.9, null, '볶음·부침용 기름.', null, { portions: 20 }],
    ['sugar', '백설탕 1kg', '🍚', 3500, 1.0, null, '단맛 내기.', null, { portions: 30 }],
    ['salt', '천일염', '🧂', 2500, 0.5, null, '간 맞추기.', null, { portions: 40 }],
    ['pepper', '후추', '🧂', 3900, 0.05, null, '톡 쏘는 후추.', null, { portions: 30 }],
    ['chili_powder', '고춧가루 200g', '🌶️', 12900, 0.2, null, '김치·찌개용 고춧가루.', null, { portions: 15 }],
    ['vinegar', '양조식초', '🫙', 2500, 0.5, null, '새콤한 맛.', null, { portions: 20 }],
    ['ketchup', '토마토 케첩', '🍅', 3500, 0.5, null, '오므라이스·감자튀김.', ['mart', 'conv'], { portions: 15 }],
    ['mayo', '마요네즈', '🫙', 4500, 0.5, null, '참치마요·샐러드.', ['mart', 'conv'], { portions: 15 }],
    ['curry_powder', '카레 가루', '🍛', 3500, 0.1, null, '노란 카레 4인분 두 번.', null, { portions: 2 }],
    ['butter', '무염 버터', '🧈', 7900, 0.45, null, '빵·스테이크·베이킹.', null, { portions: 10, perish: 30 }],
    ['cheese_slice', '슬라이스 치즈 10매', '🧀', 5900, 0.2, [4, -1, 1, 2, 0], '토스트·라면 위에.', ['mart', 'conv'], { portions: 10, perish: 20 }],
    ['mozzarella', '모짜렐라 치즈', '🧀', 7900, 0.25, null, '쭉 늘어나는 피자 치즈.', null, { portions: 2, perish: 14 }],
    ['tomato_sauce', '토마토 파스타 소스', '🥫', 5900, 0.6, null, '바질 토마토 소스.', null, { portions: 3 }],
    ['cream_sauce', '크림 파스타 소스', '🥫', 6500, 0.6, null, '진한 크림 소스.', null, { portions: 3 }],
    ['oyster_sauce', '굴소스', '🫙', 5500, 0.3, null, '볶음 요리 감칠맛.', null, { portions: 15 }],
    ['fish_sauce', '멸치액젓', '🫙', 5500, 0.5, null, '김치·국 간 맞추기.', null, { portions: 20 }],
    ['chicken_stock', '치킨스톡', '🫙', 4500, 0.1, null, '수프·리조또 육수.', null, { portions: 10 }],
    ['honey', '아카시아 꿀', '🍯', 15900, 0.6, [2, 2, 4, 3, 2], '달콤한 국산 꿀.', null, { portions: 15 }],
    ['jam', '딸기잼', '🍓', 4900, 0.4, null, '식빵에 발라 먹는 딸기잼.', null, { portions: 10 }],
    ['sesame_seeds', '볶은 통깨', '🫙', 3900, 0.1, null, '고소한 깨. 송편 소.', null, { portions: 15 }],
    ['dressing', '오리엔탈 드레싱', '🥗', 4200, 0.3, null, '샐러드 드레싱.', null, { portions: 10 }],
    ['whipping_cream', '생크림 500ml', '🥛', 4900, 0.5, null, '케이크·크림 파스타.', null, { portions: 2, perish: 10 }],
    ['chocolate_baking', '베이킹 초콜릿', '🍫', 4900, 0.2, [3, -1, 3, 5, 0], '쿠키·브라우니용 초콜릿.', null, { portions: 2 }],
    ['baking_powder', '베이킹파우더', '🧂', 2500, 0.1, null, '빵·팬케이크를 부풀게.', null, { portions: 10 }],
  ]);

  // ---------------- 생활용품 ----------------
  addItems('goods', 'household', ['mart'], null, [
    ['tissue_roll', '3겹 화장지 30롤', '🧻', 18900, 3.0, null, '집에 꼭 있어야 하는 두루마리 휴지.'],
    ['tissue_box', '각티슈 3개', '🧻', 4500, 0.6, null, '책상 위 각티슈.', ['mart', 'conv']],
    ['wet_wipes', '물티슈 100매', '🧻', 2500, 0.5, null, '어디서나 슥슥.', ['mart', 'conv', 'gas', 'pet']],
    ['detergent', '액체 세탁 세제', '🧴', 12900, 2.5, null, '빨래 30회분. 옷장 옷을 깨끗하게.', null, { portions: 30 }],
    ['fabric_softener', '섬유유연제', '🧴', 9900, 2.0, null, '포근한 향기.', null, { portions: 30 }],
    ['dish_soap', '주방 세제', '🧴', 4500, 0.8, null, '설거지 필수품.', ['mart', 'conv'], { portions: 30 }],
    ['sponge', '수세미 3개', '🧽', 2000, 0.05, null, '설거지용 수세미.'],
    ['trash_bags', '종량제 봉투 20L 10매', '🗑️', 5500, 0.2, null, '쓰레기는 꼭 종량제 봉투에.', ['mart', 'conv']],
    ['rubber_gloves', '고무장갑', '🧤', 3000, 0.1, null, '설거지·청소용.'],
    ['led_bulb', 'LED 전구', '💡', 6900, 0.1, null, '나간 전구 교체용.', ['mart', 'mall']],
    ['batteries', 'AA 건전지 4개', '🔋', 4500, 0.1, null, '리모컨·시계용.', ['mart', 'conv', 'gas']],
    ['food_wrap', '위생 랩', '🎞️', 3900, 0.3, null, '남은 음식 보관.'],
    ['ziplock', '지퍼백 30매', '👝', 4500, 0.2, null, '식재료 소분 보관.'],
    ['air_freshener', '방향제', '🌸', 6900, 0.3, null, '방 안을 향기롭게. 집에 두면 기분 +.', ['mart', 'mall'], { fx: { homeMood: 2 } }],
    ['candle_scented', '향초', '🕯️', 15000, 0.4, [0, 0, 0, 6, 0], '켜 두면 마음이 편안해져요.', ['mall'], { fx: { homeMood: 3 } }],
    ['mask_kf94', 'KF94 마스크 5매', '😷', 4500, 0.05, null, '미세먼지 심한 날 필수.', ['mart', 'conv', 'pharmacy'], { fx: { dust: true } }],
    ['toilet_cleaner', '변기 세정제', '🧴', 5500, 0.6, null, '욕실 청소용.'],
    ['mop', '밀대 걸레', '🧹', 15900, 1.2, null, '방 청소 효율 +.', ['mart', 'mall']],
    ['insect_spray', '모기 스프레이', '🦟', 6900, 0.3, null, '여름밤 모기 퇴치.', ['mart', 'conv'], { season: ['summer'] }],
    ['dehumidifier_pack', '옷장 제습제 3개', '💧', 5900, 0.6, null, '장마철 옷장 곰팡이 방지.', null, { season: ['summer'] }],
    ['slippers', '실내 슬리퍼', '🩴', 6900, 0.3, null, '집에서 신는 폭신한 슬리퍼.', ['mart', 'mall']],
    ['towel', '호텔 수건', '🧺', 5900, 0.3, null, '부드러운 면 수건.', ['mart', 'mall']],
    ['mug', '머그컵', '☕', 8900, 0.3, null, '아침 커피용 머그.', ['mart', 'mall']],
    ['laundry_basket', '빨래 바구니', '🧺', 9900, 0.8, null, '빨랫감 정리.'],
  ]);
  addItems('goods', 'car', ['gas', 'mart'], null, [
    ['car_freshener', '차량용 방향제', '🌲', 8900, 0.1, null, '차 안을 상쾌하게. 운전 중 기분 +.', null, { fx: { carMood: 2 } }],
    ['washer_fluid', '워셔액 1.8L', '🧴', 3000, 1.8, null, '앞유리를 깨끗하게.'],
    ['car_phone_holder', '차량용 휴대폰 거치대', '📱', 19000, 0.2, null, '내비게이션 볼 때 편해요.', ['gas', 'mall']],
    ['snow_brush', '차량용 눈 제거 브러시', '🧹', 12000, 0.5, null, '겨울 아침 앞유리 눈 치우기.', ['gas', 'mart'], { season: ['winter'] }],
  ]);

  // ---------------- 세면·화장품 ----------------
  addItems('goods', 'beauty', ['mart', 'conv'], null, [
    ['toothbrush', '칫솔', '🪥', 3000, 0.02, null, '부드러운 미세모 칫솔.', ['mart', 'conv', 'pharmacy']],
    ['toothpaste', '치약', '🦷', 4500, 0.15, null, '상쾌한 민트 치약.', null, { portions: 60 }],
    ['shampoo', '샴푸', '🧴', 12900, 0.8, null, '향기로운 샴푸. 씻으면 기분 +.', ['mart', 'conv', 'hair'], { portions: 40 }],
    ['conditioner', '린스', '🧴', 12900, 0.8, null, '부드러운 머릿결.', ['mart', 'hair'], { portions: 40 }],
    ['body_wash', '바디워시', '🧴', 11900, 0.9, null, '보습 바디워시.', null, { portions: 40 }],
    ['soap', '세안 비누', '🧼', 2000, 0.1, null, '순한 비누.'],
    ['razor', '면도기', '🪒', 9900, 0.1, null, '5중날 면도기.'],
    ['shaving_foam', '면도 크림', '🧴', 6900, 0.25, null, '부드러운 면도.', ['mart']],
    ['skin_toner', '수분 토너', '💧', 16000, 0.25, null, '세안 후 첫 단계.', ['mart', 'mall']],
    ['lotion', '수분 로션', '🧴', 18000, 0.25, null, '촉촉한 피부.', ['mart', 'mall']],
    ['lip_balm', '립밤', '💄', 5900, 0.02, null, '겨울철 입술 보습.', ['mart', 'conv', 'pharmacy']],
    ['hand_cream', '핸드크림', '🧴', 7900, 0.08, null, '건조한 손에.', ['mart', 'conv', 'mall', 'airport']],
    ['face_mask_sheet', '마스크팩 10매', '🧖', 15000, 0.3, [0, 0, 2, 8, 0], '자기 전 15분 붙이면 피부가 촉촉.', ['mart', 'conv', 'mall', 'airport'], { portions: 10 }],
    ['cleansing_foam', '클렌징 폼', '🧴', 9900, 0.2, null, '저자극 세안제.'],
    ['perfume', '시트러스 향수 50ml', '🌸', 69000, 0.3, null, '상큼한 향. 뿌리면 하루 동안 매력 +.', ['mall', 'airport'], { fx: { charm: 5 } }],
    ['lipstick', '벨벳 립스틱', '💄', 25000, 0.03, null, '촉촉한 벨벳 컬러.', ['mall', 'airport']],
    ['cushion_foundation', '쿠션 팩트', '🪞', 32000, 0.1, null, '자연스러운 피부 표현.', ['mall', 'airport']],
    ['deodorant', '데오드란트', '🧴', 8900, 0.15, null, '여름철 땀 냄새 방지.', ['mart', 'mall']],
    ['hair_wax', '헤어 왁스', '💇', 12000, 0.1, null, '스타일 고정.', ['mart', 'hair', 'mall']],
    ['hair_dryer_spray', '헤어 에센스', '💇', 15000, 0.15, null, '푸석한 머릿결 개선.', ['hair', 'mall']],
    ['cotton_pads', '화장솜', '⚪', 3000, 0.05, null, '토너용 화장솜.'],
    ['dental_floss', '치실', '🦷', 4000, 0.03, null, '치아 사이 깨끗하게.', ['mart', 'pharmacy']],
    ['nail_clipper', '손톱깎이', '✂️', 5000, 0.05, null, '튼튼한 손톱깎이.', ['mart', 'conv']],
    ['skincare_set', '기초 화장품 세트', '🎁', 89000, 1.0, null, '토너·에센스·크림 3종. 면세가.', ['airport', 'mall']],
  ]);

  // ---------------- 의약품 (약국 / 일부 편의점 안전상비의약품) ----------------
  addItems('goods', 'medicine', ['pharmacy'], null, [
    ['painkiller', '해열진통제', '💊', 3500, 0.02, [0, 0, 0, 2, 12], '두통·몸살·열에. 하루 3번까지.', ['pharmacy', 'conv'], { portions: 10 }],
    ['cold_medicine', '종합감기약', '💊', 5000, 0.03, [0, 0, -2, 2, 15], '콧물·기침·열. 먹으면 졸려요.', ['pharmacy', 'conv'], { portions: 6 }],
    ['digestive', '소화제', '💊', 3000, 0.02, [0, 0, 0, 3, 8], '과식했을 때.', ['pharmacy', 'conv'], { portions: 10 }],
    ['bandage', '상처 밴드', '🩹', 3000, 0.02, [0, 0, 0, 1, 5], '작은 상처에 붙여요.', ['pharmacy', 'conv', 'outdoor'], { portions: 20 }],
    ['antiseptic', '상처 소독약', '🧴', 4000, 0.1, [0, 0, 0, 0, 5], '넘어져 까진 곳 소독.'],
    ['ointment', '상처 연고', '🧴', 7000, 0.03, [0, 0, 0, 1, 8], '흉터를 줄여 주는 연고.'],
    ['vitamin_c', '비타민C 60정', '🍊', 15000, 0.1, [0, 0, 2, 1, 3], '하루 한 알. 매일 먹으면 감기 확률 ↓.', ['pharmacy', 'mart'], { portions: 60 }],
    ['multivitamin', '종합비타민 30일분', '💊', 29000, 0.1, [0, 0, 3, 1, 4], '매일 한 알 건강 관리.', null, { portions: 30 }],
    ['omega3', '오메가3 30일분', '🐟', 32000, 0.15, [0, 0, 1, 1, 4], '혈행 건강.', null, { portions: 30 }],
    ['probiotics', '유산균 30포', '🦠', 25000, 0.1, [0, 0, 1, 1, 4], '장 건강.', null, { portions: 30 }],
    ['eye_drops', '인공눈물', '💧', 8000, 0.05, [0, 0, 2, 2, 3], '모니터 오래 본 날.', null, { portions: 30 }],
    ['cough_syrup', '기침 시럽', '🧴', 7000, 0.15, [0, 2, 0, 1, 10], '목이 칼칼할 때.', null, { portions: 8 }],
    ['allergy_med', '알레르기약', '💊', 6000, 0.02, [0, 0, -1, 2, 8], '봄철 꽃가루 알레르기.', null, { portions: 10 }],
    ['pain_patch', '근육통 파스', '🩹', 5000, 0.05, [0, 0, 3, 2, 6], '운동·등산 후 결리는 곳에.', ['pharmacy', 'conv', 'outdoor'], { portions: 5 }],
    ['motion_sickness', '멀미약', '💊', 4000, 0.02, [0, 0, 0, 1, 3], '배·비행기 타기 30분 전에. 낚싯배 멀미 방지.', ['pharmacy', 'airport', 'fish'], { fx: { seasick: false } }],
    ['hangover_drink', '숙취해소 음료', '🧃', 5000, 0.1, [0, 6, 5, 4, 8], '술자리 전후로.', ['pharmacy', 'conv']],
    ['fatigue_drink', '피로회복 드링크', '🧪', 1000, 0.1, [0, 4, 10, 1, 2], '작은 갈색 병. 기력 충전.', ['pharmacy', 'conv']],
    ['red_ginseng', '홍삼 스틱 30포', '🌱', 49000, 0.5, [0, 2, 6, 2, 5], '면역력 관리. 명절 선물로 인기.', ['pharmacy', 'mall', 'airport'], { portions: 30 }],
    ['thermometer', '귀 체온계', '🌡️', 25000, 0.15, null, '열이 나는지 재 봐요.'],
    ['first_aid_kit', '구급 상자', '🧰', 15000, 0.6, null, '밴드·소독약·붕대 세트. 등산 필수.', ['pharmacy', 'outdoor'], { fx: { firstAid: 3 } }],
  ]);

  // ---------------- 문구 ----------------
  addItems('goods', 'stationery', ['stationery'], null, [
    ['pencil', '연필', '✏️', 800, 0.01, null, 'HB 연필.'],
    ['pen_ball', '볼펜', '🖊️', 1000, 0.01, null, '부드럽게 써지는 볼펜.', ['stationery', 'conv']],
    ['pen_gel', '젤펜 3색', '🖊️', 3500, 0.03, null, '다이어리 꾸미기용 젤펜.'],
    ['highlighter', '형광펜 5색', '🖍️', 4000, 0.05, null, '공부할 때 밑줄 쫙.'],
    ['eraser', '지우개', '🧽', 800, 0.01, null, '깨끗하게 지워지는 지우개.'],
    ['notebook', '스프링 노트', '📓', 2500, 0.2, null, '공부·업무 기록. 자격증 공부 효율 +5%.', ['stationery', 'conv'], { fx: { study: 0.05 } }],
    ['diary_planner', '2027 다이어리', '📔', 15000, 0.4, null, '한 해 계획 세우기. 달력과 함께 쓰면 일정 알림.', ['stationery', 'mall'], { season: ['winter'] }],
    ['sticky_notes', '포스트잇', '🟨', 2500, 0.05, null, '할 일 메모.'],
    ['scissors', '가위', '✂️', 3500, 0.1, null, '잘 드는 가위.'],
    ['glue_stick', '딱풀', '🧴', 1500, 0.03, null, '종이 붙이기.'],
    ['tape', '투명 테이프', '🎞️', 1500, 0.05, null, '포장·정리용.', ['stationery', 'post']],
    ['ruler', '30cm 자', '📏', 1000, 0.05, null, '반듯하게.'],
    ['colored_pencils', '색연필 24색', '🖍️', 12000, 0.4, null, '그림 그리기. 디자인 스킬 연습.', null, { learn: { design: 1 } }],
    ['sketchbook', '스케치북', '📒', 4000, 0.4, null, '드로잉용 스케치북.', null, { learn: { design: 1 } }],
    ['watercolor', '수채화 물감 세트', '🎨', 18000, 0.5, null, '취미 수채화. 그리면 기분 +.', null, { learn: { design: 2 } }],
    ['envelope', '편지 봉투 10매', '✉️', 1500, 0.05, null, '편지 보내기.', ['stationery', 'post']],
    ['letter_set', '편지지 세트', '💌', 4500, 0.1, null, '예쁜 편지지와 봉투.', ['stationery', 'post']],
    ['birthday_card', '생일 축하 카드', '🎂', 3500, 0.03, null, '선물과 함께 주면 호감 +.', ['stationery', 'mall', 'conv']],
    ['stapler', '스테이플러', '📎', 6000, 0.2, null, '서류 묶기.'],
    ['calculator', '공학용 계산기', '🧮', 15000, 0.2, null, '재테크·회계 공부.'],
    ['file_folder', '클리어 파일', '📂', 2500, 0.1, null, '서류 정리.'],
    ['pencil_case', '필통', '👝', 8000, 0.15, null, '귀여운 필통.'],
    ['wrapping_paper', '선물 포장지', '🎁', 3000, 0.1, null, '선물을 포장하면 받는 사람 기분 +.', ['stationery', 'mall']],
    ['new_year_envelope', '세뱃돈 봉투 5매', '🧧', 2000, 0.02, null, '설날 세뱃돈 담기.', ['stationery', 'mart'], { season: ['winter'] }],
    ['stamp', '우표', '📮', 430, 0.0, null, '보통 편지 한 통 요금.', ['post', 'stationery']],
    ['postcard', '그림 엽서', '🖼️', 1500, 0.01, null, '여행지에서 보내는 엽서.', ['stationery', 'post', 'observatory', 'abroad_market']],
    ['parcel_box', '택배 상자 (중)', '📦', 1500, 0.3, null, '소포 보내기용 상자.', ['post', 'stationery']],
  ]);

  // ---------------- 책 (쇼핑몰 서점) — learn: 읽을 때 1시간당 스킬 ----------------
  addItems('goods', 'book', ['mall'], null, [
    ['book_cert_computer', '컴활 1급 한 권으로 끝내기', '📘', 28000, 0.9, null, '컴퓨터활용능력 1급 수험서.', null, { learn: { typing: 3 }, cert: 'cert_computer' }],
    ['book_cert_cook', '한식조리기능사 실기 비법', '📗', 22000, 0.7, null, '조리기능사 33가지 실기 메뉴.', null, { learn: { cooking: 3 }, cert: 'cert_cook' }],
    ['book_barista', '바리스타 2급 필기·실기', '📗', 19000, 0.6, null, '에스프레소 추출과 우유 스티밍.', null, { learn: { service: 2 }, cert: 'cert_barista' }],
    ['book_english', '영어 회화 첫걸음', '📙', 16000, 0.5, null, '여행·직장 영어 표현.', ['mall', 'airport'], { learn: { english: 2 } }],
    ['book_english_test', '영어 능력 시험 실전 모의고사', '📙', 22000, 0.8, null, '800점 돌파 실전 문제집.', null, { learn: { english: 3 }, cert: 'cert_english' }],
    ['book_japanese', '하루 10분 일본어', '📙', 15000, 0.4, null, '히라가나부터 차근차근.', ['mall', 'airport'], { learn: { japanese: 3 } }],
    ['book_coding', '처음 배우는 코딩', '💻', 32000, 1.0, null, '변수부터 웹 서비스까지.', null, { learn: { coding: 3 }, cert: 'cert_info' }],
    ['book_design', '디자인 기초 레시피', '🎨', 28000, 0.8, null, '색·글꼴·레이아웃 원리.', null, { learn: { design: 3 }, cert: 'cert_design' }],
    ['book_finance', '월급쟁이 주식 투자 입문', '📈', 19000, 0.5, null, '재무제표 읽기와 분산 투자.', null, { learn: { finance: 3 }, cert: 'cert_accounting' }],
    ['book_realty', '공인중개사 기본서', '🏠', 35000, 1.2, null, '부동산학개론·민법.', null, { learn: { finance: 2, sales: 1 }, cert: 'cert_realtor' }],
    ['book_nursing', '임상 간호 핸드북', '🩺', 38000, 1.0, null, '간호사 국가고시 대비.', null, { learn: { care: 3 }, cert: 'cert_nurse' }],
    ['book_vet', '수의학 개론', '🐾', 45000, 1.3, null, '수의사 국가고시 대비.', null, { learn: { care: 3 }, cert: 'cert_vet' }],
    ['book_sales', '말 한마디로 파는 법', '🗣️', 17000, 0.4, null, '영업 화법의 기술.', null, { learn: { sales: 3 } }],
    ['book_cookbook', '자취생 집밥 100', '🍳', 18000, 0.6, null, '쉬운 집밥 레시피 모음. 읽으면 요리 스킬 +.', ['mall', 'mart'], { learn: { cooking: 2 } }],
    ['book_fitness', '홈트레이닝 바이블', '🏋️', 17000, 0.5, null, '맨몸 운동 루틴.', null, { learn: { fitness: 1 } }],
    ['book_pet', '반려동물과 함께 사는 법', '🐶', 16000, 0.5, null, '산책·훈련·건강 관리.', ['mall', 'pet'], { learn: { care: 2 } }],
    ['book_fishing', '낚시 첫걸음', '🎣', 15000, 0.4, null, '채비·미끼·포인트 고르기.', ['mall', 'fish', 'outdoor'], { learn: { fishing: 3 } }],
    ['book_novel', '장편소설 「바다를 건너는 고양이」', '📕', 15800, 0.5, [0, 0, 0, 6, 0], '잔잔한 감동 소설. 읽으면 기분 +.'],
    ['book_essay', '에세이 「오늘도 무사히」', '📕', 14000, 0.3, [0, 0, 0, 6, 0], '지친 하루를 위로하는 글.'],
    ['book_comic', '만화책 「별빛 탐정」 1권', '📒', 6000, 0.2, [0, 0, 0, 5, 0], '인기 추리 만화.', ['mall', 'conv']],
    ['book_travel_guide', '세계 여행 가이드북', '🗺️', 19000, 0.6, null, '해외 여행 정보. 읽으면 여행 중 현지어 인사 가능.', ['mall', 'airport'], { learn: { english: 1 } }],
    ['magazine', '월간 라이프 잡지', '📰', 9000, 0.4, [0, 0, 0, 3, 0], '패션·여행·맛집 소식.', ['mall', 'conv']],
    ['newspaper', '오늘의 경제 신문', '🗞️', 1500, 0.2, null, '읽으면 오늘의 경제 이벤트 힌트를 얻어요.', ['conv'], { learn: { finance: 1 }, fx: { econHint: true } }],
  ]);

  // ---------------- 반려동물 용품 (species) ----------------
  addItems('goods', 'pet', ['pet'], null, [
    ['dog_food_small', '소형견 사료 2kg', '🦴', 25000, 2.0, null, '작은 알갱이 소형견 사료. 한 봉 = 20끼.', ['pet', 'mart'], { species: 'dog', portions: 20 }],
    ['dog_food_large', '대형견 사료 6kg', '🦴', 59000, 6.0, null, '관절 영양 강화 대형견 사료. 한 봉 = 25끼.', ['pet', 'mart'], { species: 'dog', portions: 25 }],
    ['dog_treat', '강아지 육포 간식', '🍖', 6000, 0.1, null, '훈련 보상용. 친밀도 +.', ['pet', 'mart'], { species: 'dog', portions: 10 }],
    ['dog_chew', '개껌', '🦴', 5000, 0.1, null, '이빨 건강. 심심함 해소.', null, { species: 'dog', portions: 5 }],
    ['dog_toy_ball', '삑삑이 공', '🎾', 4500, 0.1, null, '던지면 물어 와요.', null, { species: 'dog' }],
    ['dog_toy_rope', '터그 로프', '🪢', 6000, 0.2, null, '당기기 놀이용 로프.', null, { species: 'dog' }],
    ['dog_leash', '리드줄', '🦮', 18000, 0.2, null, '산책 필수! 없으면 산책 못 해요.', null, { species: 'dog' }],
    ['dog_harness', '하네스', '🦺', 25000, 0.3, null, '목에 부담 없는 산책용 하네스.', null, { species: 'dog' }],
    ['dog_bed', '강아지 방석', '🛏️', 35000, 1.5, null, '폭신한 강아지 방석.', null, { species: 'dog' }],
    ['dog_poop_bags', '배변 봉투 120매', '🛍️', 3000, 0.1, null, '산책 매너. 안 치우면 벌금!', null, { species: 'dog', portions: 120 }],
    ['dog_pad', '배변 패드 50매', '🧻', 12000, 1.5, null, '실내 배변용.', ['pet', 'mart'], { species: 'dog', portions: 50 }],
    ['dog_shampoo', '강아지 샴푸', '🧴', 12000, 0.5, null, '목욕시키면 청결 +.', null, { species: 'dog', portions: 10 }],
    ['dog_padding', '강아지 패딩', '🧥', 29000, 0.3, null, '겨울 산책용 따뜻한 옷.', null, { species: 'dog', season: ['winter'] }],
    ['cat_food', '고양이 사료 2kg', '🐟', 28000, 2.0, null, '실내묘 전용 사료. 한 봉 = 25끼.', ['pet', 'mart'], { species: 'cat', portions: 25 }],
    ['cat_can', '고양이 습식 캔', '🥫', 2000, 0.1, null, '참치 습식 캔. 친밀도 +.', ['pet', 'mart'], { species: 'cat' }],
    ['cat_treat_stick', '고양이 짜먹는 간식 4개', '🍬', 3500, 0.05, null, '고양이가 환장하는 짜먹는 간식.', ['pet', 'mart', 'conv'], { species: 'cat', portions: 4 }],
    ['cat_litter', '두부 고양이 모래 7L', '🪣', 13000, 3.0, null, '화장실 모래.', null, { species: 'cat', portions: 14 }],
    ['cat_tower', '캣타워', '🗼', 69000, 8.0, null, '오르내리며 놀아요. 고양이 기분 ++.', null, { species: 'cat' }],
    ['cat_toy_wand', '낚싯대 장난감', '🪶', 5000, 0.1, null, '깃털 달린 사냥 놀이 장난감.', null, { species: 'cat' }],
    ['cat_scratcher', '스크래처', '📦', 12000, 1.0, null, '발톱 긁기용. 가구를 지켜요.', null, { species: 'cat' }],
    ['cat_bed', '숨숨집', '🏠', 29000, 1.2, null, '고양이가 숨는 아늑한 집.', null, { species: 'cat' }],
    ['rabbit_food', '토끼 펠릿 사료', '🥕', 12000, 1.0, null, '토끼 전용 사료.', null, { species: 'rabbit', portions: 20 }],
    ['hay_timothy', '티모시 건초', '🌾', 15000, 1.0, null, '토끼·기니피그 주식 건초.', null, { species: 'rabbit', portions: 20 }],
    ['rabbit_cage', '토끼 울타리', '🏠', 79000, 6.0, null, '넓은 토끼 울타리.', null, { species: 'rabbit' }],
    ['guinea_food', '기니피그 사료', '🥬', 11000, 1.0, null, '비타민C 강화 기니피그 사료.', null, { species: 'guinea', portions: 20 }],
    ['hamster_food', '햄스터 사료', '🌻', 7000, 0.5, null, '해바라기씨가 든 햄스터 사료.', null, { species: 'hamster', portions: 30 }],
    ['hamster_wheel', '햄스터 쳇바퀴', '🎡', 15000, 0.4, null, '밤새 달려요.', null, { species: 'hamster' }],
    ['hamster_cage', '햄스터 케이지', '🏠', 45000, 2.5, null, '2층 햄스터 집.', null, { species: 'hamster' }],
    ['bedding', '톱밥 베딩', '🪵', 8000, 1.0, null, '햄스터·고슴도치 바닥재.', null, { species: 'all', portions: 4 }],
    ['bird_seed', '앵무새 모이', '🌰', 9000, 0.8, null, '씨앗 믹스 모이.', null, { species: 'parrot', portions: 30 }],
    ['bird_cage', '새장', '🪺', 69000, 4.0, null, '넓은 새장.', null, { species: 'parrot' }],
    ['bird_toy', '새 그네 장난감', '🪀', 8000, 0.1, null, '앵무새 놀이용 그네.', null, { species: 'parrot' }],
    ['turtle_food', '거북이 사료', '🐢', 6000, 0.2, null, '물에 뜨는 거북이 사료.', null, { species: 'turtle', portions: 40 }],
    ['aquarium_set', '수조 세트', '🫧', 59000, 6.0, null, '여과기·히터 포함 수조.', null, { species: 'all' }],
    ['fish_flakes', '열대어 플레이크', '🐠', 5000, 0.05, null, '금붕어·열대어 사료.', null, { species: 'goldfish', portions: 60 }],
    ['hedgehog_food', '고슴도치 사료', '🦔', 12000, 0.5, null, '고단백 고슴도치 사료.', null, { species: 'hedgehog', portions: 25 }],
    ['mealworms', '건조 밀웜', '🐛', 8000, 0.1, null, '고슴도치·앵무새 간식.', null, { species: 'all', portions: 15 }],
    ['ferret_food', '페럿 사료', '🍖', 25000, 1.5, null, '육식성 페럿 전용 사료.', null, { species: 'ferret', portions: 25 }],
    ['ferret_hammock', '페럿 해먹', '🛏️', 15000, 0.3, null, '페럿이 늘어져 자는 해먹.', null, { species: 'ferret' }],
    ['pet_carrier', '이동장', '🧳', 35000, 2.0, null, '병원·여행 갈 때. 해외 출국 시 필수.', null, { species: 'all' }],
    ['pet_vitamin', '반려동물 영양제', '💊', 18000, 0.2, null, '매일 주면 반려동물 건강 +.', null, { species: 'all', portions: 30 }],
    ['pet_brush', '빗 브러시', '🪮', 9000, 0.1, null, '털 빗질. 친밀도 +.', null, { species: 'all' }],
  ]);

  // ---------------- 낚시 용품 (마리나 낚시점·아웃도어) ----------------
  addItems('gear', 'fishing', ['fish', 'outdoor'], null, [
    ['rod_basic', '입문용 민물 낚싯대', '🎣', 25000, 0.8, null, '강·호수용 기본 낚싯대. 흔한 물고기 위주.', null, { tier: 1, fx: { fishBonus: 0 } }],
    ['rod_carbon', '카본 낚싯대', '🎣', 89000, 0.6, null, '가볍고 튼튼. 중형 어종도 거뜬.', null, { tier: 2, fx: { fishBonus: 0.08 } }],
    ['rod_sea', '바다 원투 낚싯대', '🎣', 150000, 1.0, null, '멀리 던지는 바다용. 배낚시 가능.', null, { tier: 3, fx: { fishBonus: 0.15, sea: true } }],
    ['rod_pro', '프로 루어 낚싯대', '🎣', 390000, 0.7, null, '감도가 뛰어난 상급자용.', ['fish'], { tier: 4, fx: { fishBonus: 0.25, sea: true } }],
    ['rod_master', '명인 대물 낚싯대', '🎣', 1200000, 1.2, null, '전설의 대물을 노리는 장인 제작 낚싯대.', ['fish'], { tier: 5, fx: { fishBonus: 0.4, sea: true } }],
    ['rod_ice', '얼음낚시 짧은 낚싯대', '🎣', 19000, 0.3, null, '얼음 구멍용 짧은 대. 빙어·산천어.', ['fish', 'outdoor', 'mart'], { tier: 1, season: ['winter'], fx: { ice: true } }],
    ['reel_spin', '스피닝 릴', '⚙️', 35000, 0.3, null, '낚싯대에 달면 줄 감기 쉬워요. 장력 게이지 여유 +.', null, { fx: { tension: 0.1 } }],
    ['fishing_line', '낚싯줄 100m', '🧵', 8000, 0.05, null, '끊어진 줄 교체용.', null, { portions: 5 }],
    ['hooks', '낚싯바늘 세트', '🪝', 4000, 0.02, null, '크기별 바늘 묶음.', null, { portions: 20 }],
    ['bait_worm', '지렁이 미끼', '🪱', 3000, 0.1, null, '민물 만능 미끼. 10회.', ['fish', 'outdoor', 'conv'], { portions: 10 }],
    ['bait_krill', '크릴 새우 미끼', '🦐', 5000, 0.3, null, '바다 낚시 미끼. 10회.', ['fish'], { portions: 10 }],
    ['bait_lure', '루어 세트', '🐟', 12000, 0.1, null, '가짜 물고기 미끼. 육식 어종(쏘가리·배스·농어). 30회.', null, { portions: 30 }],
    ['bait_squid', '오징어 살 미끼', '🦑', 6000, 0.2, null, '갈치·참돔용 미끼. 10회.', ['fish'], { portions: 10 }],
    ['bait_maggot', '구더기 미끼', '🐛', 3500, 0.05, null, '얼음낚시용 작은 미끼. 15회.', ['fish', 'mart'], { portions: 15, season: ['winter'] }],
    ['ice_drill', '얼음 끌(오거)', '🪓', 45000, 3.0, null, '얼음에 구멍 뚫기. 개인 포인트 개척.', ['fish', 'outdoor'], { season: ['winter'] }],
    ['ice_chair', '얼음낚시 의자', '🪑', 25000, 2.0, null, '앉아서 기다리면 체온 유지 +.', ['fish', 'outdoor'], { season: ['winter'] }],
    ['ice_tent', '얼음낚시 텐트', '⛺', 89000, 5.0, null, '바람막이 텐트. 추위 걱정 없이.', ['fish', 'outdoor'], { season: ['winter'], fx: { warm: 2 } }],
    ['cooler_box', '아이스박스 25L', '🧊', 39000, 3.0, null, '잡은 물고기 신선 보관(값 하락 방지).', ['fish', 'outdoor', 'mart']],
    ['life_vest', '구명조끼', '🦺', 45000, 1.0, null, '배낚시 필수! 없으면 배를 못 빌려요.', ['fish', 'outdoor', 'waterpark']],
    ['landing_net', '뜰채', '🥅', 22000, 1.0, null, '대물을 놓치지 않게.', null, { fx: { landBonus: 0.1 } }],
    ['tackle_box', '태클박스', '🧰', 18000, 0.8, null, '미끼·바늘 정리. 미끼 무게 -50%.'],
  ]);

  // ---------------- 등산·캠핑 ----------------
  addItems('gear', 'outdoor', ['outdoor'], null, [
    ['hiking_poles', '등산 스틱 (2개)', '🦯', 45000, 0.5, null, '내리막 무릎 부담 ↓. 등산 기력 소모 -15%.', ['outdoor', 'abroad_market'], { fx: { hikeStamina: 0.15 } }],
    ['backpack_30l', '등산 배낭 30L', '🎒', 89000, 1.2, null, '가방 무게 한도 +8.', ['outdoor', 'abroad_market'], { fx: { bag: 8 } }],
    ['backpack_50l', '대형 배낭 50L', '🎒', 159000, 1.8, null, '캠핑용 대형 배낭. 가방 무게 한도 +15.', null, { fx: { bag: 15 } }],
    ['thermos', '보온 물병 500ml', '🍶', 25000, 0.4, null, '따뜻한 차를 담아 가면 추위 속 체온 +.', ['outdoor', 'mall'], { fx: { warm: 1 } }],
    ['headlamp', '헤드랜턴', '🔦', 29000, 0.1, null, '어두운 산길·새벽 낚시.', ['outdoor', 'fish']],
    ['tent_2p', '2인용 돔 텐트', '⛺', 159000, 3.5, null, '캠핑장에서 하룻밤. 숙박비 절약.'],
    ['sleeping_bag', '동계 침낭', '🛌', 99000, 1.6, null, '영하에도 따뜻하게 잠.', null, { fx: { warm: 2 } }],
    ['camping_chair', '캠핑 의자', '🪑', 49000, 1.5, null, '경치 보며 쉬면 기분 +.', ['outdoor', 'fish']],
    ['camping_stove', '휴대용 버너', '🔥', 35000, 1.2, null, '야외에서 라면 끓이기(stove 도구 대신 사용 가능).', ['outdoor', 'mart'], { tool: 'stove' }],
    ['gas_canister', '부탄가스 4개', '🧯', 5500, 1.0, null, '휴대용 버너 연료.', ['outdoor', 'mart', 'conv'], { portions: 8 }],
    ['camping_lantern', 'LED 캠핑 랜턴', '🏮', 39000, 0.6, null, '감성 캠핑 조명.'],
    ['camping_mat', '캠핑 매트', '🟫', 39000, 1.0, null, '바닥 냉기 차단.'],
    ['trail_mix', '트레일 믹스', '🥜', 6500, 0.2, [10, -2, 8, 3, 1], '견과·건과일 등산 간식.', ['outdoor', 'mart', 'abroad_market']],
    ['crampons', '체인 아이젠', '⛓️', 35000, 0.6, null, '겨울 빙판 산길 미끄럼 방지.', ['outdoor', 'abroad_market'], { season: ['winter'], fx: { grip: true } }],
    ['rain_poncho', '일회용 우비', '🧥', 5000, 0.1, null, '갑자기 비 올 때.', ['outdoor', 'conv', 'amuse', 'waterpark'], { fx: { rain: true } }],
    ['compass', '나침반', '🧭', 15000, 0.1, null, '등산로에서 길 잃을 확률 ↓.'],
    ['binoculars', '쌍안경', '🔭', 79000, 0.6, null, '정상·전망대에서 멀리 보기. 야생동물 관찰.', ['outdoor', 'observatory']],
    ['hiking_map', '등산 지도', '🗺️', 5000, 0.05, null, '현지 등산로 지도.', ['abroad_market', 'outdoor']],
  ]);

  // ---------------- 전자·휴대폰 용품 ----------------
  addItems('goods', 'electronics', ['mall'], null, [
    ['phone_charger', '고속 충전기', '🔌', 19000, 0.15, null, '휴대폰 빠른 충전.', ['mall', 'conv']],
    ['charging_cable', 'C타입 충전 케이블', '🔌', 9900, 0.05, null, '1m 충전 케이블.', ['mall', 'conv', 'gas']],
    ['power_bank', '보조배터리 10000mAh', '🔋', 29000, 0.25, null, '밖에서도 휴대폰 배터리 걱정 끝.', ['mall', 'conv', 'airport', 'abroad_market']],
    ['earphones', '유선 이어폰', '🎧', 15000, 0.03, null, '음악 들으면 걷는 동안 기분 +.', ['mall', 'conv'], { fx: { walkMood: 1 } }],
    ['wireless_earbuds', '무선 이어폰', '🎧', 159000, 0.06, null, '노이즈 캔슬링 무선 이어폰.', ['mall', 'airport'], { fx: { walkMood: 2 } }],
    ['phone_case', '휴대폰 케이스', '📱', 19000, 0.05, null, '떨어뜨려도 안심.', ['mall', 'conv']],
    ['screen_protector', '강화유리 필름', '📱', 12000, 0.02, null, '액정 보호.'],
    ['selfie_stick', '셀카봉 삼각대', '🤳', 15000, 0.2, null, '여행 사진 필수.', ['mall', 'airport', 'abroad_market', 'observatory']],
    ['bt_speaker', '블루투스 스피커', '🔊', 59000, 0.5, null, '캠핑·집에서 음악 감상. 기분 +.', null, { fx: { homeMood: 2 } }],
    ['smartwatch', '스마트워치', '⌚', 299000, 0.05, null, '걸음 수·심박. 운동 효과 +5%.', ['mall', 'airport'], { fx: { fitness: 0.05 } }],
    ['usb_drive', 'USB 메모리 64GB', '💾', 12000, 0.01, null, '과제·업무 파일 저장.'],
    ['mouse_wireless', '무선 마우스', '🖱️', 25000, 0.1, null, '컴퓨터 작업 효율 +.', null, { fx: { pcWork: 0.03 } }],
    ['keyboard_mech', '기계식 키보드', '⌨️', 89000, 0.9, null, '타자 미니게임 점수 +5%.', null, { fx: { typing: 0.05 } }],
    ['game_console', '휴대용 게임기 「포켓스타」', '🎮', 399000, 0.4, null, '어디서나 게임. 기분 ++.', null, { fx: { play: true } }],
    ['game_title', '게임 타이틀 「섬마을 라이프」', '💿', 64800, 0.05, null, '휴대용 게임기용 힐링 게임.'],
    ['camera_instant', '즉석 카메라', '📷', 119000, 0.5, null, '찍자마자 사진이 나와요. 사진첩에 추억 저장.', ['mall', 'amuse', 'airport']],
    ['camera_film', '즉석 카메라 필름 10매', '🎞️', 15000, 0.05, null, '즉석 카메라용 필름.', ['mall', 'amuse', 'observatory'], { portions: 10 }],
    ['phone_basic', '보급형 스마트폰 「루미 A」', '📱', 399000, 0.2, null, '기본 앱이 잘 돌아가는 보급형 폰.'],
    ['phone_flagship', '플래그십 스마트폰 「루미 울트라」', '📱', 1450000, 0.23, null, '카메라 최고급. 주식 앱 실시간 시세.', null, { fx: { stockLive: true } }],
    ['tablet', '태블릿 「루미 탭」', '📟', 699000, 0.5, null, '전자책·그림. 공부 효율 +5%.', null, { fx: { study: 0.05 } }],
    ['travel_adapter', '여행용 멀티 어댑터', '🔌', 15000, 0.15, null, '해외 콘센트 변환. 없으면 해외에서 충전 불가!', ['mall', 'airport']],
  ]);

  // ---------------- 선물·꽃 ----------------
  addItems('goods', 'gift', ['mall'], null, [
    ['bouquet_rose', '장미 꽃다발', '💐', 45000, 0.8, null, '빨간 장미 스무 송이. 고백·기념일에.', null, { fx: { gift: 30 } }],
    ['bouquet_season', '계절 꽃다발', '💐', 35000, 0.7, null, '그 계절 가장 예쁜 꽃으로.', null, { fx: { gift: 25 } }],
    ['rose_single', '장미 한 송이', '🌹', 5000, 0.05, null, '작지만 마음은 크게.', ['mall', 'conv'], { fx: { gift: 8 } }],
    ['carnation', '카네이션 바구니', '🌸', 25000, 0.6, null, '어버이날·스승의날 감사 선물.', ['mall', 'mart'], { season: ['spring'], fx: { gift: 25 } }],
    ['potted_plant', '작은 다육 화분', '🪴', 15000, 1.0, null, '방에 두면 공기 정화·기분 +.', ['mall', 'mart'], { fx: { homeMood: 2, gift: 12 } }],
    ['teddy_bear', '곰인형', '🧸', 35000, 0.8, null, '포근한 곰인형.', ['mall', 'amuse'], { fx: { gift: 20 } }],
    ['gift_fruit', '명절 과일 선물세트', '🎁', 59000, 5.0, null, '사과·배 선물 세트. 설·추석.', ['mart'], { fx: { gift: 30 } }],
    ['gift_ham', '햄 선물세트', '🎁', 35000, 2.5, null, '통조림 햄 9캔 세트.', ['mart'], { fx: { gift: 20 } }],
    ['gift_hanwoo', '한우 선물세트', '🎁', 159000, 2.0, null, '1++ 한우 등심·불고기 세트.', ['mart'], { fx: { gift: 60 } }],
    ['gift_card', '하루 상품권 5만원', '🎫', 50000, 0.0, null, '하루마트·하루몰에서 현금처럼.', ['mart', 'mall', 'conv'], { fx: { gift: 25, voucher: 50000 } }],
    ['chocolate_box', '수제 초콜릿 상자', '🍫', 25000, 0.3, [4, -1, 3, 12, 0], '발렌타인데이 선물.', ['mall', 'airport', 'bakery'], { fx: { gift: 20 } }],
    ['photo_frame', '원목 액자', '🖼️', 15000, 0.5, null, '사진을 넣어 방에 걸어요.', ['mall', 'stationery'], { fx: { homeMood: 1 } }],
    ['keyring', '캐릭터 열쇠고리', '🔑', 8000, 0.02, null, '귀여운 기념품.', ['mall', 'amuse', 'observatory', 'abroad_market'], { fx: { gift: 5 } }],
    ['magnet_souvenir', '도시 기념 자석', '🧲', 6000, 0.03, null, '냉장고에 붙이는 여행 기념품.', ['observatory', 'airport', 'abroad_market'], { fx: { gift: 5 } }],
    ['headband_amuse', '동물 귀 머리띠', '🐰', 15000, 0.1, null, '놀이공원 필수템. 쓰면 기분 +.', ['amuse'], { fx: { amuseMood: 5 } }],
    ['plush_mascot', '마스코트 인형', '🧸', 25000, 0.4, null, '놀이공원 마스코트 「토토」 인형.', ['amuse'], { fx: { gift: 15 } }],
    ['luggage', '여행용 캐리어 24인치', '🧳', 159000, 4.0, null, '해외여행 필수. 가방 무게 한도 +20(여행 중).', ['mall', 'airport'], { fx: { bag: 20 } }],
    ['neck_pillow', '여행용 목베개', '💤', 19000, 0.3, null, '비행 중 숙면. 시차 피로 -30%.', ['mall', 'airport'], { fx: { jetlag: 0.3 } }],
  ]);

  // ---------------- 계절 상품 ----------------
  addItems('goods', 'seasonal', MC, null, [
    ['umbrella', '장우산', '☂️', 15000, 0.6, null, '튼튼한 자동 장우산. 비 오는 날 젖지 않아요.', ['mart', 'mall'], { fx: { rain: true } }],
    ['umbrella_compact', '3단 접이식 우산', '🌂', 9900, 0.3, null, '가방에 쏙. 편의점 비상 우산.', ['mart', 'conv', 'abroad_market'], { fx: { rain: true } }],
    ['sunscreen', '선크림 SPF50+', '🧴', 15000, 0.1, null, '여름·워터파크·등산 필수. 햇볕 피로 ↓.', ['mart', 'conv', 'pharmacy', 'waterpark', 'abroad_market'], { season: ['summer'], fx: { sun: true } }],
    ['hand_warmer', '흔드는 손난로', '🔥', 1000, 0.05, null, '흔들면 8시간 따뜻. 체온 +.', ['mart', 'conv', 'gas', 'fish', 'abroad_market'], { season: ['winter'], fx: { warm: 1 } }],
    ['heat_patch', '붙이는 핫팩', '🔥', 1500, 0.05, null, '옷 안에 붙이는 핫팩.', ['mart', 'conv', 'pharmacy', 'fish'], { season: ['winter'], fx: { warm: 1 } }],
    ['fan_handheld', '휴대용 미니 선풍기', '🌀', 19000, 0.2, null, '여름 더위 피로 ↓.', ['mart', 'conv', 'mall'], { season: ['summer'], fx: { cool: 1 } }],
    ['swim_goggles', '수경', '🥽', 12000, 0.1, null, '수영장·워터파크.', ['mart', 'waterpark', 'mall'], { season: ['summer'] }],
    ['swim_cap', '수모', '🧢', 8000, 0.05, null, '실내 수영장 필수.', ['waterpark', 'mall']],
    ['swim_tube', '튜브', '🛟', 15000, 0.5, null, '파도풀에서 둥실둥실. 기분 +.', ['mart', 'waterpark'], { season: ['summer'] }],
    ['beach_towel', '비치 타월', '🏖️', 15000, 0.6, null, '큼직한 비치 타월.', ['mart', 'waterpark', 'mall'], { season: ['summer'] }],
    ['water_gun', '물총', '🔫', 9900, 0.3, null, '여름 물총 축제!', ['mart', 'waterpark'], { season: ['summer'] }],
    ['sparkler', '손 불꽃 10개', '🎇', 5000, 0.1, null, '여름밤 강변에서. 기분 ++.', ['mart', 'conv'], { season: ['summer'], fx: { fireworks: 'small' } }],
    ['fireworks_set', '불꽃놀이 세트', '🎆', 15000, 0.6, null, '분수 불꽃·폭죽 세트. 허용된 곳에서만!', ['mart'], { season: ['summer', 'winter'], fx: { fireworks: 'big' } }],
    ['snowman_kit', '눈사람 만들기 키트', '⛄', 9900, 0.4, null, '눈·코·모자·목도리 세트. 눈 오는 날 마당에서.', ['mart', 'mall'], { season: ['winter'], fx: { snowman: true } }],
    ['sled', '눈썰매', '🛷', 25000, 2.0, null, '눈 쌓인 언덕에서 쓩.', ['mart', 'outdoor'], { season: ['winter'] }],
    ['christmas_tree', '크리스마스 트리 120cm', '🎄', 49000, 4.0, null, '집에 두면 겨울 내내 기분 +.', ['mart', 'mall'], { season: ['winter'], fx: { homeMood: 4, deco: 'xmas' } }],
    ['christmas_lights', '트리 전구', '✨', 15000, 0.4, null, '반짝이는 장식 전구.', ['mart', 'mall'], { season: ['winter'], fx: { homeMood: 2 } }],
    ['kite', '방패연', '🪁', 8000, 0.3, null, '설날 강변에서 연날리기.', ['mart', 'stationery'], { season: ['winter'] }],
    ['yut_set', '윷놀이 세트', '🎲', 6000, 0.3, null, '명절 가족 놀이.', ['mart', 'stationery'], { season: ['winter', 'autumn'] }],
    ['lotus_lantern_kit', '연등 만들기 키트', '🏮', 7000, 0.3, null, '부처님오신날 연등.', ['stationery', 'mart'], { season: ['spring'] }],
    ['picnic_mat', '피크닉 돗자리', '🧺', 12000, 0.8, null, '벚꽃·한강 피크닉.', ['mart', 'mall'], { season: ['spring', 'autumn'] }],
    ['mosquito_patch', '모기 기피 패치', '🦟', 4500, 0.02, null, '캠핑·낚시 모기 퇴치.', ['mart', 'pharmacy', 'outdoor', 'fish'], { season: ['summer'] }],
  ]);

  // =================================================================
  // 음식(완성 요리·가게 메뉴) — cat 'meal'. price = 가게 메뉴 가격(집에서 만든 건 판매 시 가치).
  // stores 가 [] 인 것은 가게 메뉴(menus)로 사 먹거나 레시피로 만들어요. perish 2일.
  // =================================================================
  const MEAL = { perish: 2 };
  // 집밥·한식 (레시피 결과 + 한식당 메뉴 공용)
  addItems('meal', 'korean', [], MEAL, [
    ['ramen_bowl', '끓인 라면', '🍜', 4500, 0.6, [40, -6, 3, 10, -2], '달걀 하나 톡, 파 송송.'],
    ['jjajang_bowl', '짜장 라면', '🍝', 4500, 0.5, [38, -4, 3, 9, -2], '꾸덕한 짜장 라면.'],
    ['kimchi_fried_rice', '김치볶음밥', '🍳', 7000, 0.5, [45, -3, 5, 10, 1], '달걀 프라이를 올린 김치볶음밥.'],
    ['egg_fried_rice', '달걀볶음밥', '🍳', 6000, 0.5, [42, -2, 5, 8, 1], '파기름에 볶은 고슬고슬 볶음밥.'],
    ['kimchi_stew', '김치찌개', '🍲', 9000, 0.8, [50, 5, 6, 12, 3], '푹 익은 김치와 돼지고기. 밥도둑.'],
    ['doenjang_stew', '된장찌개', '🍲', 9000, 0.8, [48, 5, 6, 11, 5], '구수한 된장에 두부·애호박.'],
    ['bulgogi_dish', '불고기 정식', '🥩', 13000, 0.7, [55, -2, 7, 14, 4], '달콤 짭짤한 소불고기.'],
    ['jeyuk', '제육볶음', '🌶️', 10000, 0.6, [52, -4, 7, 12, 2], '매콤한 돼지고기 볶음.'],
    ['bibimbap', '비빔밥', '🥗', 9500, 0.6, [50, -1, 6, 11, 6], '나물과 고추장을 쓱쓱.'],
    ['gyeranmari', '달걀말이', '🥚', 6000, 0.3, [22, -1, 3, 7, 2], '도톰한 채소 달걀말이.'],
    ['tteokbokki', '떡볶이', '🍢', 5000, 0.5, [35, -6, 3, 14, -1], '매콤달콤 분식 대표.'],
    ['miyeokguk', '미역국', '🍲', 8000, 0.7, [35, 10, 4, 10, 6], '생일 아침엔 미역국.'],
    ['tteokguk', '떡국', '🍲', 9000, 0.8, [48, 8, 5, 14, 4], '설날에 먹으면 한 살 더!'],
    ['japchae', '잡채', '🍝', 12000, 0.5, [40, -2, 5, 12, 3], '잔칫날 단골 잡채.'],
    ['kimbap', '김밥', '🍙', 4000, 0.4, [35, -2, 4, 9, 2], '소풍·나들이 김밥 한 줄.'],
    ['samgyeopsal_grill', '삼겹살 구이', '🥓', 17000, 0.6, [55, -4, 7, 18, -1], '상추쌈에 마늘 한 점.'],
    ['dakgalbi', '닭갈비', '🍗', 14000, 0.7, [55, -5, 7, 15, 2], '철판에 볶는 매콤 닭갈비.'],
    ['samgyetang', '삼계탕', '🐔', 18000, 1.0, [60, 8, 12, 14, 10], '여름 복날 보양식.'],
    ['mackerel_grill', '고등어구이 정식', '🐟', 11000, 0.5, [45, -2, 6, 10, 6], '노릇노릇 고등어구이.'],
    ['sundubu', '순두부찌개', '🍲', 9500, 0.8, [46, 5, 6, 11, 5], '보들보들 순두부와 바지락.'],
    ['kongnamul_guk', '콩나물국', '🍲', 5000, 0.7, [25, 15, 4, 7, 5], '시원한 해장국.'],
    ['spinach_namul', '시금치나물', '🥬', 4000, 0.2, [12, 0, 2, 4, 6], '참기름 향 시금치 무침.'],
    ['pajeon', '해물파전', '🥞', 15000, 0.6, [45, -3, 5, 14, 1], '비 오는 날엔 파전에 막걸리.'],
    ['kimchijeon', '김치전', '🥞', 9000, 0.5, [38, -3, 4, 12, 1], '바삭한 김치전.'],
    ['gamjajorim', '감자조림', '🥔', 5000, 0.3, [20, -2, 3, 5, 2], '달짝지근한 밑반찬.'],
    ['budae_jjigae', '부대찌개', '🍲', 11000, 1.0, [58, 4, 7, 15, -1], '햄·소시지·라면사리 듬뿍.'],
    ['tuna_mayo_rice', '참치마요 덮밥', '🍚', 7500, 0.4, [42, -2, 5, 10, 1], '자취생 최애 덮밥.'],
    ['egg_rice', '간장계란밥', '🍚', 4000, 0.3, [32, -1, 4, 8, 1], '3분 완성 추억의 맛.'],
    ['janchi_guksu', '잔치국수', '🍜', 7000, 0.7, [40, 8, 5, 9, 3], '멸치 육수 잔치국수.'],
    ['bibim_guksu', '비빔국수', '🍜', 7500, 0.5, [40, -3, 5, 11, 2], '새콤달콤 비빔국수.'],
    ['ojingeo_bokkeum', '오징어볶음', '🦑', 12000, 0.6, [45, -4, 6, 12, 4], '불맛 오징어볶음.'],
    ['galbitang', '갈비탕', '🍲', 15000, 1.0, [55, 8, 8, 12, 6], '맑고 진한 소갈비 국물.'],
    ['naengmyeon', '물냉면', '🍜', 12000, 0.8, [42, 15, 5, 12, 2], '살얼음 동동 시원한 냉면.'],
    ['bossam', '보쌈 정식', '🥬', 16000, 0.7, [55, -3, 7, 14, 4], '수육과 김치 보쌈.'],
    ['grilled_catch', '직접 잡은 생선구이', '🐟', 12000, 0.5, [45, -2, 6, 16, 6], '내가 잡은 물고기로 만든 생선구이. 뿌듯함 두 배!'],
    ['maeuntang', '얼큰 매운탕', '🍲', 15000, 1.0, [50, 8, 7, 15, 5], '직접 잡은 생선으로 끓인 매운탕.'],
    ['sashimi_catch', '갓 잡은 생선회', '🍣', 25000, 0.4, [35, 0, 5, 18, 5], '싱싱한 회 한 접시.'],
  ]);
  // 양식·간편
  addItems('meal', 'western', [], MEAL, [
    ['spaghetti_tomato', '토마토 미트 스파게티', '🍝', 14000, 0.5, [48, -2, 6, 12, 2], '새콤한 토마토 소스와 고기.'],
    ['carbonara', '베이컨 크림 파스타', '🍝', 15000, 0.5, [50, -3, 6, 13, 0], '부드러운 크림 소스.'],
    ['aglio_olio', '알리오 올리오', '🍝', 13000, 0.4, [42, -2, 5, 11, 2], '마늘과 올리브유의 담백한 맛.'],
    ['steak_dish', '등심 스테이크', '🥩', 39000, 0.5, [55, -2, 10, 20, 4], '미디엄 레어 등심 스테이크.'],
    ['omurice', '오므라이스', '🍳', 12000, 0.5, [50, -2, 6, 13, 2], '폭신한 달걀 이불 덮은 볶음밥.'],
    ['curry_rice', '카레라이스', '🍛', 9000, 0.6, [52, -2, 6, 11, 3], '채소 듬뿍 노란 카레.'],
    ['toast_egg', '길거리 토스트', '🥪', 4500, 0.3, [30, -2, 4, 9, 1], '양배추 달걀부침과 설탕 한 꼬집.'],
    ['french_toast', '프렌치 토스트', '🍞', 7000, 0.3, [28, -1, 4, 11, 0], '달걀물에 적셔 구운 달콤한 토스트.'],
    ['sandwich_ham', '햄치즈 샌드위치', '🥪', 5500, 0.3, [30, -1, 4, 8, 2], '든든한 아침 샌드위치.'],
    ['salad_bowl', '그린 샐러드', '🥗', 9000, 0.3, [18, 5, 3, 6, 8], '신선한 채소 샐러드.'],
    ['chicken_salad', '닭가슴살 샐러드', '🥗', 11000, 0.4, [32, 4, 5, 7, 9], '단백질 가득 샐러드.'],
    ['pizza_home', '홈메이드 또띠아 피자', '🍕', 12000, 0.5, [42, -3, 5, 14, -1], '또띠아로 만든 얇은 피자.'],
    ['pizza_baked', '갓 구운 냉동 피자', '🍕', 10000, 0.6, [45, -3, 5, 12, -2], '오븐에서 막 나온 피자.'],
    ['gun_mandu', '군만두', '🥟', 6000, 0.4, [35, -3, 4, 10, 0], '바삭하게 구운 만두.'],
    ['fried_rice_hot', '데운 새우볶음밥', '🍳', 6000, 0.4, [40, -2, 4, 8, 0], '냉동 볶음밥을 따끈하게.'],
    ['nuggets_fries', '너겟 & 감자튀김', '🍟', 9000, 0.5, [40, -4, 4, 13, -3], '케첩 찍어 먹는 바삭 세트.'],
    ['popcorn_bowl', '팝콘 한 그릇', '🍿', 3000, 0.2, [12, -4, 1, 10, -1], '영화 볼 때 필수.'],
    ['mashed_potato', '매시드 포테이토', '🥔', 6000, 0.4, [28, -1, 4, 8, 2], '버터 향 부드러운 감자.'],
    ['udon_bowl', '어묵 우동', '🍜', 8000, 0.7, [42, 8, 5, 10, 2], '쫄깃한 면발과 어묵.'],
    ['shrimp_fried_rice', '새우볶음밥', '🍤', 9000, 0.5, [48, -2, 6, 11, 3], '통통한 새우가 듬뿍.'],
    ['salmon_steak', '레몬 연어 스테이크', '🍣', 22000, 0.4, [45, -1, 7, 15, 8], '버터에 구운 연어와 레몬.'],
    ['hamburger_steak', '함박스테이크', '🍖', 14000, 0.5, [50, -2, 6, 13, 2], '육즙 가득 함박스테이크.'],
    ['risotto', '버섯 크림 리조또', '🍚', 15000, 0.5, [48, -2, 6, 12, 2], '표고버섯 크림 리조또.'],
  ]);
  // 디저트·음료(집에서 만들기 + 카페 메뉴 공용)
  addItems('meal', 'dessert', [], MEAL, [
    ['pancake', '팬케이크', '🥞', 9000, 0.3, [28, -1, 4, 14, 0], '시럽 듬뿍 폭신한 팬케이크.'],
    ['cookies_baked', '수제 초코칩 쿠키', '🍪', 3000, 0.2, [12, -2, 3, 12, -1], '갓 구운 쿠키. 선물해도 좋아요.', [], { perish: 7, fx: { gift: 10 } }],
    ['fruit_smoothie', '딸기 바나나 스무디', '🥤', 6500, 0.4, [10, 22, 4, 10, 4], '과일을 갈아 만든 스무디.'],
    ['fruit_salad', '요거트 과일 샐러드', '🍓', 8000, 0.4, [16, 8, 4, 10, 6], '상큼한 과일과 요거트.'],
    ['hotteok', '꿀호떡', '🥞', 2000, 0.15, [16, -2, 3, 12, -1], '겨울 길거리 간식. 흑설탕 꿀이 주르륵.'],
    ['goguma_baked', '군고구마', '🍠', 4000, 0.3, [25, -3, 4, 12, 3], '겨울밤 호호 불어 먹는 군고구마.'],
    ['cake_home', '홈메이드 딸기 케이크', '🎂', 35000, 1.2, [30, -2, 4, 30, -1], '직접 만든 생일 케이크. 선물하면 감동!', [], { portions: 6, fx: { gift: 40 } }],
    ['hot_choco', '핫초코', '☕', 5500, 0.3, [6, 14, 3, 12, 0], '추운 날 달콤하게 몸을 녹여요.', [], { fx: { warm: 1 } }],
    ['coffee_drip', '핸드드립 커피', '☕', 5000, 0.3, [0, 14, 15, 8, 0], '직접 내린 향긋한 커피.'],
    ['subak_hwachae', '수박화채', '🍉', 9000, 0.6, [10, 25, 3, 14, 2], '한여름 시원한 화채.'],
    ['lemonade', '레모네이드', '🍋', 5000, 0.4, [2, 25, 3, 9, 2], '톡 쏘는 수제 레모네이드.'],
    ['boiled_corn', '찐 옥수수', '🌽', 3000, 0.4, [22, -1, 4, 8, 2], '쫀득한 여름 찰옥수수.'],
  ]);
  // 카페 음료
  addItems('meal', 'cafe', [], { perish: 1 }, [
    ['americano', '아메리카노', '☕', 4500, 0.4, [0, 18, 15, 6, 0], '진한 에스프레소에 물. 뜨겁게/아이스.'],
    ['espresso', '에스프레소', '☕', 4000, 0.1, [0, 3, 18, 6, 0], '작은 잔 진한 한 샷.'],
    ['cafe_latte', '카페라테', '☕', 5000, 0.4, [4, 16, 12, 8, 1], '부드러운 우유와 에스프레소.'],
    ['vanilla_latte', '바닐라 라테', '☕', 5500, 0.4, [5, 15, 12, 9, 0], '달콤한 바닐라 시럽 라테.'],
    ['cappuccino', '카푸치노', '☕', 5000, 0.35, [4, 14, 12, 8, 1], '풍성한 우유 거품.'],
    ['caramel_macchiato', '카라멜 마키아토', '☕', 5800, 0.4, [5, 15, 12, 10, 0], '카라멜 드리즐.'],
    ['cold_brew', '콜드브루', '🧊', 5000, 0.4, [0, 18, 16, 7, 0], '오래 우린 차가운 커피.'],
    ['affogato', '아포가토', '🍨', 6000, 0.2, [5, 4, 12, 12, 0], '바닐라 아이스크림에 에스프레소.'],
    ['matcha_latte', '말차 라테', '🍵', 5800, 0.4, [4, 15, 8, 9, 2], '쌉싸름 달콤한 말차.'],
    ['iced_tea', '레몬 아이스티', '🧋', 4500, 0.4, [0, 22, 3, 7, 0], '새콤달콤 아이스티.'],
    ['yuja_tea', '유자차', '🍋', 5000, 0.35, [2, 18, 3, 8, 3], '따뜻한 유자차. 감기 기운에.'],
    ['chamomile', '캐모마일 티', '🌼', 5000, 0.35, [0, 18, -2, 10, 3], '잠들기 전 편안한 허브차. 수면 질 +.'],
    ['strawberry_latte', '생딸기 라테', '🍓', 6500, 0.4, [6, 14, 3, 11, 2], '겨울·봄 한정 생딸기 우유.'],
  ]);
  // 외식 메뉴(중식·일식·치킨·피자·국밥·분식·바·영화관·놀이공원·워터파크)
  addItems('meal', 'menu', [], MEAL, [
    // 중식
    ['jajangmyeon', '짜장면', '🍜', 7000, 0.7, [48, -4, 5, 12, 0], '이사한 날엔 짜장면.'],
    ['jjamppong', '짬뽕', '🍜', 9000, 0.9, [50, 4, 6, 12, 1], '얼큰한 해물 짬뽕.'],
    ['tangsuyuk', '탕수육(소)', '🍖', 18000, 0.7, [50, -3, 6, 16, -1], '부먹? 찍먹? 바삭한 탕수육.'],
    ['fried_rice_cn', '중화 볶음밥', '🍳', 8500, 0.6, [48, -2, 5, 10, 0], '불맛 볶음밥에 짜장 소스.'],
    ['mapo_rice', '마파두부밥', '🍛', 9000, 0.6, [46, -2, 5, 10, 2], '얼얼한 마파두부.'],
    ['japchaebap', '잡채밥', '🍚', 9000, 0.6, [46, -2, 5, 10, 1], '고추기름 잡채 덮밥.'],
    // 일식
    ['ramen_jp', '돈코츠 라멘', '🍜', 10000, 0.9, [50, 4, 6, 12, 0], '진한 돼지 뼈 육수 라멘.'],
    ['sushi_set', '모둠 초밥 12p', '🍣', 18000, 0.5, [45, -1, 6, 15, 5], '연어·광어·새우 초밥.'],
    ['donkatsu', '등심 돈카츠', '🍖', 11000, 0.6, [52, -3, 6, 13, 0], '바삭한 두툼 돈카츠.'],
    ['gyudon', '규동', '🍚', 9500, 0.6, [48, -1, 6, 11, 2], '달콤한 소고기 덮밥.'],
    ['salmon_don', '연어 덮밥', '🍣', 13000, 0.5, [45, -1, 6, 13, 5], '두툼한 생연어 덮밥.'],
    ['tempura', '모둠 튀김', '🍤', 12000, 0.4, [35, -3, 4, 12, -1], '새우·채소 튀김.'],
    // 치킨
    ['chicken_fried', '후라이드 치킨', '🍗', 21000, 1.2, [60, -6, 6, 20, -3], '겉바속촉 후라이드. 치맥!'],
    ['chicken_yangnyeom', '양념 치킨', '🍗', 23000, 1.2, [60, -6, 6, 21, -3], '매콤달콤 양념 치킨.'],
    ['chicken_soy', '간장 치킨', '🍗', 23000, 1.2, [60, -6, 6, 21, -3], '마늘 간장 치킨.'],
    ['chicken_boneless', '순살 치킨', '🍗', 23000, 1.0, [58, -6, 6, 20, -3], '뼈 없이 편하게.'],
    ['cheese_ball', '치즈볼 5개', '🧀', 5000, 0.2, [15, -2, 2, 9, -1], '쭉 늘어나는 치즈볼.'],
    // 피자
    ['pizza_pepperoni', '페퍼로니 피자(L)', '🍕', 25000, 1.3, [60, -5, 6, 18, -3], '짭짤한 페퍼로니 가득.', [], { portions: 4 }],
    ['pizza_combo', '콤비네이션 피자(L)', '🍕', 27000, 1.4, [60, -5, 6, 18, -2], '토핑이 골고루.', [], { portions: 4 }],
    ['pizza_potato', '포테이토 피자(L)', '🍕', 28000, 1.4, [62, -5, 6, 18, -3], '감자와 마요 소스.', [], { portions: 4 }],
    ['pizza_bulgogi', '불고기 피자(L)', '🍕', 28000, 1.4, [62, -5, 6, 18, -2], '한국인 입맛 불고기 피자.', [], { portions: 4 }],
    ['buffalo_wings', '버팔로 윙 8조각', '🍗', 9000, 0.4, [25, -4, 3, 12, -1], '매콤한 닭날개 구이.'],
    // 국밥
    ['dwaeji_gukbap', '돼지국밥', '🍲', 10000, 1.0, [58, 8, 8, 14, 4], '뽀얀 국물에 부추 듬뿍.'],
    ['sundae_gukbap', '순대국밥', '🍲', 10000, 1.0, [58, 8, 8, 13, 4], '든든한 순대국밥.'],
    ['kongnamul_gukbap', '콩나물국밥', '🍲', 8000, 1.0, [50, 10, 7, 12, 5], '해장에 최고.'],
    ['haejangguk', '뼈해장국', '🍲', 10000, 1.0, [56, 8, 8, 12, 4], '얼큰한 우거지 뼈해장국.'],
    ['suyuk', '모둠 수육', '🥩', 25000, 0.8, [55, -2, 8, 16, 4], '보들보들 돼지 수육.'],
    // 분식
    ['sundae', '순대 1인분', '🌭', 5000, 0.4, [30, -3, 4, 9, 1], '찹쌀 순대와 간·허파.'],
    ['twigim', '모둠 튀김', '🍤', 5000, 0.3, [28, -3, 3, 10, -1], '김말이·오징어·고구마 튀김.'],
    ['rabokki', '라볶이', '🍜', 6000, 0.6, [42, -6, 4, 13, -1], '라면사리 넣은 떡볶이.'],
    ['odeng_skewer', '어묵 꼬치 2개', '🍢', 2000, 0.2, [10, 8, 2, 7, 1], '뜨끈한 국물과 어묵.'],
    ['jjolmyeon', '쫄면', '🍜', 6500, 0.5, [40, -4, 4, 11, 1], '쫄깃 매콤 새콤.'],
    // 식당용 음료
    ['soju_rest', '소주 (매장)', '🍶', 5500, 0.4, [0, 2, -5, 12, -6], '식당·포차에서 시키는 소주 한 병.', [], { adult: true, perish: 0 }],
    ['beer_rest', '병맥주 (매장)', '🍺', 6000, 0.6, [1, 9, -2, 10, -3], '식당에서 시키는 맥주 한 병.', [], { adult: true, perish: 0 }],
    ['cola_glass', '콜라 (매장)', '🥤', 2500, 0.4, [0, 18, 3, 5, -1], '얼음 가득 콜라.', [], { perish: 0 }],
    ['cider_glass', '사이다 (매장)', '🥤', 2500, 0.4, [0, 18, 2, 5, -1], '얼음 가득 사이다.', [], { perish: 0 }],
    // 바
    ['bar_draft_beer', '생맥주 500cc', '🍺', 5500, 0.5, [1, 12, -2, 12, -3], '시원한 생맥주.', [], { adult: true }],
    ['bar_highball', '하이볼', '🥃', 9000, 0.4, [0, 10, -2, 13, -3], '위스키 소다에 레몬.', [], { adult: true }],
    ['bar_mojito', '모히토', '🍸', 12000, 0.3, [0, 10, -2, 15, -3], '라임·민트 칵테일.', [], { adult: true }],
    ['bar_whisky_glass', '위스키 한 잔', '🥃', 15000, 0.1, [0, 1, -3, 15, -4], '온더록.', [], { adult: true }],
    ['bar_wine_glass', '하우스 와인 한 잔', '🍷', 12000, 0.2, [0, 3, -2, 14, -2], '레드/화이트 선택.', [], { adult: true }],
    ['bar_makgeolli', '막걸리 한 주전자', '🍶', 8000, 0.9, [6, 6, -3, 12, -3], '파전과 함께.', [], { adult: true }],
    ['bar_fries', '감자튀김', '🍟', 9000, 0.3, [20, -3, 2, 9, -2], '맥주 안주 감자튀김.'],
    ['bar_nachos', '치즈 나초', '🧀', 11000, 0.3, [22, -3, 2, 10, -2], '할라피뇨·치즈 소스.'],
    ['bar_fruit_platter', '과일 안주', '🍇', 25000, 0.8, [18, 10, 3, 14, 4], '제철 과일 한 접시.'],
    ['bar_dried_snack', '마른안주', '🦑', 15000, 0.3, [15, -4, 2, 10, 0], '오징어·쥐포·땅콩.'],
    ['bar_mocktail', '무알코올 칵테일', '🍹', 8000, 0.3, [0, 18, 2, 10, 1], '술 없이 기분만.'],
    // 영화관
    ['cinema_popcorn', '고소한 팝콘(M)', '🍿', 6000, 0.3, [14, -5, 1, 10, -1], '영화관 오리지널 팝콘.'],
    ['cinema_popcorn_caramel', '카라멜 팝콘(M)', '🍿', 7000, 0.3, [15, -5, 2, 11, -2], '달콤한 카라멜 팝콘.'],
    ['cinema_combo', '팝콘 콤보', '🍿', 13000, 0.8, [16, 18, 3, 14, -2], '팝콘(L) + 탄산음료 2잔.'],
    ['cinema_hotdog', '칠리 핫도그', '🌭', 5500, 0.3, [22, -3, 2, 8, -1], '영화관 핫도그.'],
    ['cinema_nachos', '나초 & 치즈딥', '🧀', 5500, 0.3, [15, -3, 1, 9, -1], '치즈 소스에 쏙.'],
    ['cinema_squid', '버터구이 오징어', '🦑', 6500, 0.2, [12, -4, 1, 9, 0], '고소한 버터 오징어.'],
    ['cinema_soda', '탄산음료(L)', '🥤', 3500, 0.6, [0, 22, 3, 5, -1], '콜라·사이다 중 선택.'],
    // 놀이공원
    ['amuse_churros', '츄러스', '🥖', 5000, 0.15, [12, -2, 3, 10, -1], '시나몬 설탕 츄러스.'],
    ['amuse_corndog', '모짜렐라 핫도그', '🌭', 4500, 0.2, [18, -2, 3, 9, -1], '설탕 솔솔 치즈 핫도그.'],
    ['amuse_cotton_candy', '솜사탕', '🍭', 4000, 0.1, [4, -1, 2, 12, -1], '구름 같은 솜사탕.'],
    ['amuse_soft_ice', '소프트 아이스크림', '🍦', 3500, 0.15, [5, 4, 2, 10, 0], '바닐라 소프트콘.'],
    ['amuse_turkey_leg', '칠면조 다리', '🍗', 14000, 0.5, [40, -3, 5, 14, 0], '한 손에 들고 먹는 큼직한 다리.'],
    ['amuse_lemon_slush', '레몬 슬러시', '🧊', 4500, 0.4, [0, 20, 2, 9, 0], '얼음 알갱이 레몬 슬러시.'],
    // 워터파크
    ['wp_cup_chicken', '컵치킨', '🍗', 9000, 0.3, [28, -4, 3, 12, -2], '물놀이 후 꿀맛 컵치킨.'],
    ['wp_cup_ramen', '매점 컵라면', '🍜', 4000, 0.3, [30, -5, 2, 10, -1], '물놀이 후 컵라면은 진리.'],
    ['wp_slush', '블루 슬러시', '🧊', 4500, 0.4, [0, 22, 2, 9, -1], '혀가 파래지는 슬러시.'],
    ['wp_hotdog', '워터파크 핫도그', '🌭', 5000, 0.2, [18, -2, 2, 8, -1], '튀긴 핫도그.'],
    // PC방
    ['pc_ramen', 'PC방 라면', '🍜', 4500, 0.5, [38, -6, 3, 10, -2], '게임하며 먹는 라면은 왜 맛있을까.'],
    ['pc_tteok_fried_rice', 'PC방 볶음밥', '🍳', 6500, 0.5, [42, -3, 4, 10, 0], '김치 볶음밥에 달걀.'],
  ]);
  // 해외 현지 음식·기념품 (country). 가격은 원 환산.
  addItems('meal', 'local', [], MEAL, [
    ['ch_fondue', '치즈 퐁뒤', '🫕', 52000, 0.8, [50, -3, 8, 22, 2], '빵을 녹은 치즈에 푹. 스위스 산장 요리.', [], { country: 'switzerland' }],
    ['ch_raclette', '라클레트', '🧀', 42000, 0.6, [45, -3, 7, 20, 2], '녹인 치즈를 감자 위에 긁어 올려요.', [], { country: 'switzerland' }],
    ['ch_rosti', '뢰스티', '🥔', 33000, 0.5, [45, -2, 6, 15, 2], '바삭한 감자전과 달걀 프라이.', [], { country: 'switzerland' }],
    ['ch_hot_choco', '알프스 핫초코', '☕', 9000, 0.3, [6, 14, 4, 14, 0], '산 정상 카페의 진한 핫초코.', [], { country: 'switzerland', fx: { warm: 1 } }],
    ['jp_ramen', '미소 라멘', '🍜', 9800, 0.9, [50, 4, 6, 14, 0], '현지 골목 라멘집의 진한 된장 라멘.', [], { country: 'japan' }],
    ['jp_sushi', '회전초밥 10접시', '🍣', 22000, 0.5, [48, -1, 6, 18, 5], '눈앞을 지나가는 초밥 골라 먹기.', [], { country: 'japan' }],
    ['jp_onigiri', '연어 주먹밥', '🍙', 1900, 0.12, [16, 0, 2, 5, 1], '편의점 연어 오니기리.', ['abroad_market'], { country: 'japan' }],
    ['jp_takoyaki', '타코야키 8알', '🐙', 6000, 0.3, [20, -2, 3, 12, 0], '겉은 바삭 속은 촉촉 문어 완자.', [], { country: 'japan' }],
    ['ca_poutine', '푸틴', '🍟', 15000, 0.6, [48, -4, 5, 16, -3], '감자튀김에 치즈 커드와 그레이비.', [], { country: 'canada' }],
    ['ca_pancake', '메이플 팬케이크', '🥞', 17000, 0.4, [35, -1, 5, 16, 0], '메이플 시럽을 듬뿍.', [], { country: 'canada' }],
    ['ca_butter_tart', '버터 타르트', '🥧', 4500, 0.1, [10, -1, 3, 10, -1], '달콤한 캐나다 전통 타르트.', ['abroad_market'], { country: 'canada' }],
    ['nz_meat_pie', '미트 파이', '🥧', 8000, 0.3, [35, -2, 5, 12, 0], '뉴질랜드 국민 간식 고기 파이.', ['abroad_market'], { country: 'newzealand' }],
    ['nz_fish_chips', '피시 앤 칩스', '🐟', 18000, 0.6, [48, -4, 5, 15, -1], '호숫가에서 먹는 생선튀김.', [], { country: 'newzealand' }],
    ['nz_pavlova', '파블로바', '🍰', 9000, 0.2, [12, -1, 3, 14, 0], '머랭 위 생크림과 키위.', [], { country: 'newzealand' }],
    ['no_salmon_plate', '훈제 연어 플래터', '🐟', 35000, 0.4, [40, -2, 6, 16, 8], '노르웨이 연어 훈제 플래터.', [], { country: 'norway' }],
    ['no_fish_soup', '생선 크림 수프', '🍲', 28000, 0.6, [40, 10, 6, 14, 6], '베르겐 항구의 진한 생선 수프.', [], { country: 'norway', fx: { warm: 1 } }],
    ['no_waffle', '하트 와플', '🧇', 8000, 0.2, [16, -1, 3, 12, 0], '브라운 치즈를 올린 하트 모양 와플.', [], { country: 'norway' }],
    ['no_cinnamon_bun', '시나몬 번', '🥐', 7000, 0.15, [15, -1, 3, 11, 0], '카페에서 커피와 함께.', ['abroad_market'], { country: 'norway' }],
    ['fr_crepe', '버터 설탕 크레프', '🥞', 12000, 0.2, [22, -1, 3, 14, 0], '길거리 크레프.', [], { country: 'france' }],
    ['fr_tartiflette', '타르티플레트', '🧀', 38000, 0.7, [55, -3, 8, 18, 1], '감자·베이컨·치즈 오븐 요리. 알프스 산골 음식.', [], { country: 'france' }],
    ['fr_jambon_beurre', '잠봉뵈르 샌드위치', '🥖', 12000, 0.3, [35, -2, 5, 12, 1], '바게트에 버터와 햄.', ['abroad_market'], { country: 'france' }],
    ['fr_croissant', '정통 버터 크루아상', '🥐', 4000, 0.08, [14, -1, 3, 10, 0], '현지 빵집의 갓 구운 크루아상.', ['abroad_market'], { country: 'france' }],
  ]);
  addItems('goods', 'souvenir', ['abroad_market'], null, [
    ['ch_chocolate', '스위스 밀크 초콜릿', '🍫', 12000, 0.3, [4, -1, 3, 12, 0], '알프스 우유로 만든 초콜릿. 선물용.', null, { country: 'switzerland', fx: { gift: 18 } }],
    ['ch_cheese', '숙성 산악 치즈', '🧀', 25000, 0.5, null, '1년 숙성 치즈 한 덩이.', null, { country: 'switzerland', cook: true, fx: { gift: 15 } }],
    ['ch_cowbell', '기념 카우벨', '🔔', 18000, 0.4, null, '알프스 소 방울 기념품.', null, { country: 'switzerland', fx: { gift: 12 } }],
    ['jp_matcha_sweets', '말차 화과자 상자', '🍡', 15000, 0.3, [6, -1, 2, 10, 0], '정갈한 말차 화과자.', null, { country: 'japan', fx: { gift: 18 } }],
    ['jp_senbei', '간장 전병 상자', '🍘', 9000, 0.3, [6, -2, 2, 6, 0], '바삭한 쌀 전병.', null, { country: 'japan', fx: { gift: 10 } }],
    ['jp_furoshiki', '보자기 손수건', '🧣', 12000, 0.1, null, '전통 무늬 보자기.', null, { country: 'japan', fx: { gift: 10 } }],
    ['ca_maple_syrup', '메이플 시럽', '🍁', 18000, 0.6, null, '100% 단풍나무 시럽. 팬케이크에.', null, { country: 'canada', cook: true, fx: { gift: 18 } }],
    ['ca_smoked_salmon', '훈제 연어 포', '🐟', 22000, 0.3, [10, -3, 3, 8, 3], '쫄깃한 훈제 연어 육포.', null, { country: 'canada', fx: { gift: 15 } }],
    ['nz_manuka_honey', '마누카 꿀', '🍯', 45000, 0.5, [2, 2, 5, 5, 6], '면역에 좋다는 귀한 꿀.', null, { country: 'newzealand', fx: { gift: 30 } }],
    ['nz_kiwi_box', '골드키위 한 상자', '🥝', 15000, 2.0, [8, 8, 3, 8, 4], '현지 농장 골드키위.', null, { country: 'newzealand', portions: 8 }],
    ['nz_wool_socks', '메리노 울 양말', '🧦', 25000, 0.1, null, '따뜻한 양털 양말. 신으면 warm +1.', null, { country: 'newzealand', fx: { warm: 1, gift: 15 } }],
    ['no_brown_cheese', '브라운 치즈', '🧀', 18000, 0.5, null, '캐러멜 맛 노르웨이 치즈.', null, { country: 'norway', cook: true, fx: { gift: 12 } }],
    ['no_knit_mittens', '노르딕 니트 벙어리장갑', '🧤', 39000, 0.2, null, '눈꽃 무늬 손뜨개 장갑. warm +1.', null, { country: 'norway', fx: { warm: 1, gift: 20 } }],
    ['fr_macaron_box', '마카롱 선물 상자', '🍬', 25000, 0.3, [6, -1, 2, 14, 0], '파스텔 마카롱 12개.', null, { country: 'france', fx: { gift: 22 } }],
    ['fr_wine_local', '사부아 화이트와인', '🍾', 28000, 1.3, [0, 5, -3, 14, -3], '알프스 지방 화이트와인.', null, { country: 'france', adult: true, fx: { gift: 25 } }],
  ]);

  // ---------------- 총기 (가게에서 팔지 않음 — 새 게임 시작 때 가방에 있음, js/gun.js) ----------------
  addItems('gear', 'weapon', [], null, [
    ['m4a1', 'M4A1 소총', '🔫', 0, 3.0, null, '5.56mm 카빈 소총. 1 키로 꺼내기/넣기 · 좌클릭 사격 · 우클릭 조준 · R 재장전.', [], { gun: 'm4a1' }],
    ['ammo_556', '5.56mm 탄약', '🟡', 0, 0.012, null, 'M4A1 탄약 (낱발). R 로 재장전할 때 가방에서 꺼내 써요.', [], { ammo: '5.56mm' }],
  ]);

  // =================================================================
  // 레시피 — tool: stove(가스레인지) / oven / micro(전자레인지) / none. time = 게임 분.
  // =================================================================
  D.recipes = [
    { id: 'r_ramen', name: '라면 끓이기', emoji: '🍜', need: { ramen_pack: 1, egg: 1, green_onion: 1 }, tool: 'stove', time: 5, out: 'ramen_bowl' },
    { id: 'r_jjajang', name: '짜장 라면', emoji: '🍝', need: { jjajang_ramen: 1 }, tool: 'stove', time: 6, out: 'jjajang_bowl' },
    { id: 'r_kimchi_fried_rice', name: '김치볶음밥', emoji: '🍳', need: { rice: 1, kimchi: 1, egg: 1, cooking_oil: 1 }, tool: 'stove', time: 10, out: 'kimchi_fried_rice' },
    { id: 'r_egg_fried_rice', name: '달걀볶음밥', emoji: '🍳', need: { rice: 1, egg: 2, green_onion: 1, cooking_oil: 1, soy_sauce: 1 }, tool: 'stove', time: 8, out: 'egg_fried_rice' },
    { id: 'r_kimchi_stew', name: '김치찌개', emoji: '🍲', need: { kimchi: 1, pork_belly: 1, tofu: 1, green_onion: 1 }, tool: 'stove', time: 25, out: 'kimchi_stew' },
    { id: 'r_doenjang_stew', name: '된장찌개', emoji: '🍲', need: { doenjang: 1, tofu: 1, zucchini: 1, onion: 1, potato: 1 }, tool: 'stove', time: 25, out: 'doenjang_stew' },
    { id: 'r_bulgogi', name: '소불고기', emoji: '🥩', need: { beef_bulgogi: 1, onion: 1, soy_sauce: 1, sugar: 1, garlic: 1 }, tool: 'stove', time: 20, out: 'bulgogi_dish' },
    { id: 'r_jeyuk', name: '제육볶음', emoji: '🌶️', need: { pork_neck: 1, onion: 1, gochujang: 1, chili_powder: 1 }, tool: 'stove', time: 20, out: 'jeyuk' },
    { id: 'r_bibimbap', name: '비빔밥', emoji: '🥗', need: { rice: 1, bean_sprouts: 1, spinach: 1, egg: 1, gochujang: 1, sesame_oil: 1 }, tool: 'stove', time: 15, out: 'bibimbap' },
    { id: 'r_gyeranmari', name: '달걀말이', emoji: '🥚', need: { egg: 3, green_onion: 1, carrot: 1, salt: 1 }, tool: 'stove', time: 10, out: 'gyeranmari' },
    { id: 'r_tteokbokki', name: '떡볶이', emoji: '🍢', need: { rice_cake_tteok: 1, fish_cake: 1, gochujang: 1, sugar: 1, green_onion: 1 }, tool: 'stove', time: 15, out: 'tteokbokki' },
    { id: 'r_tteokbokki_frozen', name: '냉동 떡볶이 데우기', emoji: '🍢', need: { frozen_tteokbokki: 1 }, tool: 'stove', time: 7, out: 'tteokbokki' },
    { id: 'r_miyeokguk', name: '소고기 미역국', emoji: '🍲', need: { seaweed_dried: 1, beef_brisket: 1, soy_sauce: 1, sesame_oil: 1 }, tool: 'stove', time: 30, out: 'miyeokguk' },
    { id: 'r_tteokguk', name: '떡국', emoji: '🍲', need: { rice_cake_soup: 1, beef_brisket: 1, egg: 1, green_onion: 1, laver: 1 }, tool: 'stove', time: 20, out: 'tteokguk' },
    { id: 'r_japchae', name: '잡채', emoji: '🍝', need: { dangmyeon: 1, spinach: 1, carrot: 1, onion: 1, beef_bulgogi: 1, soy_sauce: 1, sesame_oil: 1 }, tool: 'stove', time: 30, out: 'japchae' },
    { id: 'r_kimbap', name: '김밥 말기', emoji: '🍙', need: { rice: 1, laver: 1, egg: 1, ham_slice: 1, carrot: 1, spinach: 1, sesame_oil: 1 }, tool: 'none', time: 20, out: 'kimbap' },
    { id: 'r_samgyeopsal', name: '삼겹살 구이', emoji: '🥓', need: { pork_belly: 1, lettuce: 1, garlic: 1, doenjang: 1 }, tool: 'stove', time: 15, out: 'samgyeopsal_grill' },
    { id: 'r_dakgalbi', name: '닭갈비', emoji: '🍗', need: { chicken_thigh: 1, cabbage: 1, sweet_potato: 1, gochujang: 1, rice_cake_tteok: 1 }, tool: 'stove', time: 25, out: 'dakgalbi' },
    { id: 'r_samgyetang', name: '삼계탕', emoji: '🐔', need: { chicken_whole: 1, glutinous_rice: 1, garlic: 1, green_onion: 1 }, tool: 'stove', time: 60, out: 'samgyetang' },
    { id: 'r_mackerel', name: '고등어구이', emoji: '🐟', need: { mackerel: 1, salt: 1, cooking_oil: 1 }, tool: 'stove', time: 15, out: 'mackerel_grill' },
    { id: 'r_sundubu', name: '순두부찌개', emoji: '🍲', need: { tofu: 1, clam: 1, egg: 1, chili_powder: 1, green_onion: 1 }, tool: 'stove', time: 20, out: 'sundubu' },
    { id: 'r_kongnamul_guk', name: '콩나물국', emoji: '🍲', need: { bean_sprouts: 1, garlic: 1, green_onion: 1, salt: 1 }, tool: 'stove', time: 15, out: 'kongnamul_guk' },
    { id: 'r_spinach_namul', name: '시금치나물', emoji: '🥬', need: { spinach: 1, garlic: 1, sesame_oil: 1, salt: 1 }, tool: 'stove', time: 10, out: 'spinach_namul' },
    { id: 'r_pajeon', name: '해물파전', emoji: '🥞', need: { flour: 1, green_onion: 1, egg: 1, squid: 1, cooking_oil: 1 }, tool: 'stove', time: 15, out: 'pajeon' },
    { id: 'r_kimchijeon', name: '김치전', emoji: '🥞', need: { flour: 1, kimchi: 1, cooking_oil: 1 }, tool: 'stove', time: 15, out: 'kimchijeon' },
    { id: 'r_gamjajorim', name: '감자조림', emoji: '🥔', need: { potato: 2, soy_sauce: 1, sugar: 1 }, tool: 'stove', time: 20, out: 'gamjajorim' },
    { id: 'r_budae', name: '부대찌개', emoji: '🍲', need: { spam_can: 1, sausage: 1, kimchi: 1, ramen_pack: 1, tofu: 1, gochujang: 1 }, tool: 'stove', time: 20, out: 'budae_jjigae' },
    { id: 'r_tuna_mayo', name: '참치마요 덮밥', emoji: '🍚', need: { instant_rice: 1, tuna_can: 1, mayo: 1, laver: 1 }, tool: 'micro', time: 3, out: 'tuna_mayo_rice' },
    { id: 'r_egg_rice', name: '간장계란밥', emoji: '🍚', need: { instant_rice: 1, egg: 1, soy_sauce: 1, sesame_oil: 1 }, tool: 'micro', time: 3, out: 'egg_rice' },
    { id: 'r_janchi_guksu', name: '잔치국수', emoji: '🍜', need: { noodles_somen: 1, anchovy_dried: 1, zucchini: 1, egg: 1, soy_sauce: 1 }, tool: 'stove', time: 20, out: 'janchi_guksu' },
    { id: 'r_bibim_guksu', name: '비빔국수', emoji: '🍜', need: { noodles_somen: 1, gochujang: 1, cucumber: 1, vinegar: 1, sugar: 1 }, tool: 'stove', time: 10, out: 'bibim_guksu' },
    { id: 'r_ojingeo', name: '오징어볶음', emoji: '🦑', need: { squid: 1, onion: 1, cabbage: 1, gochujang: 1, chili_powder: 1 }, tool: 'stove', time: 15, out: 'ojingeo_bokkeum' },
    { id: 'r_grilled_catch', name: '잡은 생선 굽기', emoji: '🐟', need: { salt: 1, cooking_oil: 1 }, needFish: 1, tool: 'stove', time: 15, out: 'grilled_catch' },
    { id: 'r_maeuntang', name: '매운탕', emoji: '🍲', need: { radish: 1, chili_powder: 1, green_onion: 1, garlic: 1 }, needFish: 1, tool: 'stove', time: 30, out: 'maeuntang' },
    { id: 'r_sashimi', name: '생선회 뜨기', emoji: '🍣', need: { lettuce: 1, gochujang: 1 }, needFish: 1, tool: 'none', time: 15, out: 'sashimi_catch' },
    { id: 'r_spaghetti', name: '토마토 미트 스파게티', emoji: '🍝', need: { spaghetti: 1, tomato_sauce: 1, onion: 1, garlic: 1, pork_mince: 1 }, tool: 'stove', time: 20, out: 'spaghetti_tomato' },
    { id: 'r_carbonara', name: '베이컨 크림 파스타', emoji: '🍝', need: { spaghetti: 1, cream_sauce: 1, bacon: 1, mushroom: 1 }, tool: 'stove', time: 20, out: 'carbonara' },
    { id: 'r_aglio', name: '알리오 올리오', emoji: '🍝', need: { spaghetti: 1, garlic: 1, olive_oil: 1, chili_pepper: 1 }, tool: 'stove', time: 15, out: 'aglio_olio' },
    { id: 'r_steak', name: '등심 스테이크', emoji: '🥩', need: { beef_steak: 1, butter: 1, garlic: 1, salt: 1, pepper: 1 }, tool: 'stove', time: 20, out: 'steak_dish' },
    { id: 'r_omurice', name: '오므라이스', emoji: '🍳', need: { rice: 1, egg: 2, onion: 1, carrot: 1, ketchup: 1, ham_slice: 1 }, tool: 'stove', time: 20, out: 'omurice' },
    { id: 'r_curry', name: '카레라이스', emoji: '🍛', need: { rice: 1, curry_powder: 1, potato: 1, carrot: 1, onion: 1, chicken_breast: 1 }, tool: 'stove', time: 30, out: 'curry_rice' },
    { id: 'r_toast', name: '길거리 토스트', emoji: '🥪', need: { bread_white: 1, egg: 1, cabbage: 1, ham_slice: 1, cheese_slice: 1, butter: 1 }, tool: 'stove', time: 10, out: 'toast_egg' },
    { id: 'r_french_toast', name: '프렌치 토스트', emoji: '🍞', need: { bread_white: 1, egg: 1, milk: 1, sugar: 1, butter: 1 }, tool: 'stove', time: 10, out: 'french_toast' },
    { id: 'r_sandwich', name: '햄치즈 샌드위치', emoji: '🥪', need: { bread_white: 1, ham_slice: 1, cheese_slice: 1, lettuce: 1, tomato: 1 }, tool: 'none', time: 5, out: 'sandwich_ham' },
    { id: 'r_salad', name: '그린 샐러드', emoji: '🥗', need: { lettuce: 1, tomato: 1, cucumber: 1, bell_pepper: 1, dressing: 1 }, tool: 'none', time: 5, out: 'salad_bowl' },
    { id: 'r_chicken_salad', name: '닭가슴살 샐러드', emoji: '🥗', need: { chicken_breast: 1, lettuce: 1, tomato: 1, dressing: 1 }, tool: 'stove', time: 15, out: 'chicken_salad' },
    { id: 'r_pizza_home', name: '또띠아 피자', emoji: '🍕', need: { tortilla: 1, tomato_sauce: 1, mozzarella: 1, bell_pepper: 1, sausage: 1 }, tool: 'oven', time: 20, out: 'pizza_home' },
    { id: 'r_pizza_frozen', name: '냉동 피자 굽기', emoji: '🍕', need: { frozen_pizza: 1 }, tool: 'oven', time: 15, out: 'pizza_baked' },
    { id: 'r_gun_mandu', name: '군만두', emoji: '🥟', need: { frozen_dumpling: 1, cooking_oil: 1 }, tool: 'stove', time: 10, out: 'gun_mandu' },
    { id: 'r_fried_rice_micro', name: '냉동 볶음밥 데우기', emoji: '🍳', need: { frozen_fried_rice: 1 }, tool: 'micro', time: 5, out: 'fried_rice_hot' },
    { id: 'r_nuggets', name: '너겟 & 감자튀김', emoji: '🍟', need: { frozen_chicken_nugget: 1, frozen_fries: 1, ketchup: 1 }, tool: 'oven', time: 15, out: 'nuggets_fries' },
    { id: 'r_popcorn', name: '팝콘 튀기기', emoji: '🍿', need: { popcorn_micro: 1 }, tool: 'micro', time: 3, out: 'popcorn_bowl' },
    { id: 'r_mashed', name: '매시드 포테이토', emoji: '🥔', need: { potato: 2, butter: 1, milk: 1, salt: 1 }, tool: 'stove', time: 20, out: 'mashed_potato' },
    { id: 'r_udon', name: '어묵 우동', emoji: '🍜', need: { frozen_udon: 1, fish_cake: 1, green_onion: 1 }, tool: 'stove', time: 8, out: 'udon_bowl' },
    { id: 'r_shrimp_rice', name: '새우볶음밥', emoji: '🍤', need: { rice: 1, frozen_shrimp: 1, egg: 1, green_onion: 1, cooking_oil: 1 }, tool: 'stove', time: 12, out: 'shrimp_fried_rice' },
    { id: 'r_salmon', name: '레몬 연어 스테이크', emoji: '🍣', need: { salmon: 1, butter: 1, lemon: 1, salt: 1 }, tool: 'oven', time: 20, out: 'salmon_steak' },
    { id: 'r_risotto', name: '버섯 크림 리조또', emoji: '🍚', need: { rice: 1, mushroom: 1, whipping_cream: 1, chicken_stock: 1, butter: 1 }, tool: 'stove', time: 25, out: 'risotto' },
    { id: 'r_pancake', name: '팬케이크', emoji: '🥞', need: { flour: 1, egg: 1, milk: 1, sugar: 1, butter: 1, baking_powder: 1 }, tool: 'stove', time: 15, out: 'pancake' },
    { id: 'r_cookies', name: '초코칩 쿠키 굽기', emoji: '🍪', need: { flour: 1, butter: 1, sugar: 1, egg: 1, chocolate_baking: 1 }, tool: 'oven', time: 30, out: 'cookies_baked' },
    { id: 'r_smoothie', name: '딸기 바나나 스무디', emoji: '🥤', need: { strawberry: 1, banana: 1, milk: 1 }, tool: 'none', time: 3, out: 'fruit_smoothie' },
    { id: 'r_fruit_salad', name: '요거트 과일 샐러드', emoji: '🍓', need: { apple: 1, banana: 1, kiwi: 1, yogurt: 1 }, tool: 'none', time: 5, out: 'fruit_salad' },
    { id: 'r_hotteok', name: '꿀호떡', emoji: '🥞', need: { flour: 1, sugar: 1, cooking_oil: 1 }, tool: 'stove', time: 20, out: 'hotteok' },
    { id: 'r_goguma', name: '군고구마', emoji: '🍠', need: { sweet_potato: 1 }, tool: 'oven', time: 40, out: 'goguma_baked' },
    { id: 'r_cake', name: '딸기 생크림 케이크', emoji: '🎂', need: { flour: 1, egg: 3, sugar: 1, whipping_cream: 1, strawberry: 1, butter: 1 }, tool: 'oven', time: 60, out: 'cake_home' },
    { id: 'r_hot_choco', name: '핫초코', emoji: '☕', need: { hot_choco_mix: 1, milk: 1 }, tool: 'micro', time: 2, out: 'hot_choco' },
    { id: 'r_coffee', name: '핸드드립 커피', emoji: '☕', need: { coffee_beans: 1 }, tool: 'stove', time: 5, out: 'coffee_drip' },
    { id: 'r_hwachae', name: '수박화채', emoji: '🍉', need: { watermelon: 1, milk: 1, soda_cider: 1 }, tool: 'none', time: 10, out: 'subak_hwachae' },
    { id: 'r_songpyeon', name: '송편 빚기', emoji: '🥟', need: { rice_flour: 1, honey: 1, sesame_seeds: 1 }, tool: 'stove', time: 40, out: 'songpyeon' },
    { id: 'r_lemonade', name: '레모네이드', emoji: '🍋', need: { lemon: 2, sugar: 1, sparkling_water: 1 }, tool: 'none', time: 3, out: 'lemonade' },
    { id: 'r_corn', name: '찐 옥수수', emoji: '🌽', need: { corn: 1, salt: 1 }, tool: 'stove', time: 20, out: 'boiled_corn' },
    { id: 'r_maple_pancake', name: '메이플 팬케이크', emoji: '🥞', need: { flour: 1, egg: 1, milk: 1, ca_maple_syrup: 1, butter: 1 }, tool: 'stove', time: 15, out: 'ca_pancake' },
    { id: 'r_raclette', name: '라클레트', emoji: '🧀', need: { ch_cheese: 1, potato: 2 }, tool: 'oven', time: 20, out: 'ch_raclette' },
  ];

  // =================================================================
  // 가게 메뉴 — 들어가서 바로 사 먹는 것(아이템 id)
  // restaurant_* 키 = 식당 종류(door data.biz 또는 간판에 맞춰 고르기)
  // =================================================================
  D.menus = {
    cafe: ['americano', 'espresso', 'cafe_latte', 'vanilla_latte', 'cappuccino', 'caramel_macchiato', 'cold_brew', 'affogato',
      'matcha_latte', 'iced_tea', 'yuja_tea', 'chamomile', 'strawberry_latte', 'hot_choco', 'fruit_smoothie', 'lemonade',
      'waffle', 'patbingsu', 'cake_slice_cheese', 'cake_slice_choco', 'tiramisu', 'macaron', 'croissant', 'bagel',
      'muffin_blueberry', 'sandwich_cafe'],
    bakery: ['bread_white', 'croissant', 'cream_bread', 'red_bean_bread', 'soboro', 'baguette', 'bagel', 'donut_glazed',
      'donut_choco', 'muffin_blueberry', 'castella', 'garlic_bread', 'salt_bread', 'egg_tart', 'pretzel', 'sandwich_cafe',
      'sandwich_egg', 'cake_strawberry', 'roll_cake', 'macaron', 'madeleine', 'americano', 'milk'],
    restaurant_kr: ['kimchi_stew', 'doenjang_stew', 'bulgogi_dish', 'jeyuk', 'bibimbap', 'samgyetang', 'mackerel_grill',
      'sundubu', 'galbitang', 'naengmyeon', 'bossam', 'samgyeopsal_grill', 'dakgalbi', 'pajeon', 'soju_rest', 'beer_rest', 'cola_glass'],
    restaurant_cn: ['jajangmyeon', 'jjamppong', 'tangsuyuk', 'fried_rice_cn', 'mapo_rice', 'japchaebap', 'gun_mandu', 'soju_rest', 'cola_glass'],
    restaurant_jp: ['ramen_jp', 'sushi_set', 'donkatsu', 'gyudon', 'salmon_don', 'tempura', 'udon_bowl', 'beer_rest', 'cola_glass'],
    restaurant_west: ['spaghetti_tomato', 'carbonara', 'aglio_olio', 'steak_dish', 'omurice', 'hamburger_steak', 'risotto',
      'salmon_steak', 'chicken_salad', 'salad_bowl', 'bar_wine_glass', 'cola_glass', 'cider_glass'],
    restaurant_chicken: ['chicken_fried', 'chicken_yangnyeom', 'chicken_soy', 'chicken_boneless', 'cheese_ball', 'beer_rest', 'bar_draft_beer', 'cola_glass'],
    restaurant_pizza: ['pizza_pepperoni', 'pizza_combo', 'pizza_potato', 'pizza_bulgogi', 'buffalo_wings', 'garlic_bread', 'cola_glass', 'cider_glass'],
    restaurant_gukbap: ['dwaeji_gukbap', 'sundae_gukbap', 'kongnamul_gukbap', 'haejangguk', 'galbitang', 'suyuk', 'soju_rest', 'cider_glass'],
    restaurant_bunsik: ['tteokbokki', 'kimbap', 'sundae', 'twigim', 'rabokki', 'odeng_skewer', 'jjolmyeon', 'ramen_bowl', 'hotteok', 'cola_glass'],
    bar: ['bar_draft_beer', 'soju_rest', 'bar_highball', 'bar_mojito', 'bar_whisky_glass', 'bar_wine_glass', 'bar_makgeolli',
      'bar_mocktail', 'nonalcohol_beer', 'bar_fries', 'bar_nachos', 'bar_fruit_platter', 'bar_dried_snack', 'pajeon', 'odeng_skewer'],
    cinema: ['cinema_popcorn', 'cinema_popcorn_caramel', 'cinema_combo', 'cinema_hotdog', 'cinema_nachos', 'cinema_squid', 'cinema_soda', 'water_500'],
    amuse: ['amuse_churros', 'amuse_corndog', 'amuse_cotton_candy', 'amuse_soft_ice', 'amuse_turkey_leg', 'amuse_lemon_slush', 'water_500', 'cola_glass'],
    waterpark: ['wp_cup_chicken', 'wp_cup_ramen', 'wp_slush', 'wp_hotdog', 'ice_cream_bar', 'water_500', 'sports_drink'],
    airport: ['americano', 'cafe_latte', 'sandwich_cafe', 'sandwich_egg', 'bibimbap', 'ramen_jp', 'donut_glazed', 'water_500', 'bar_draft_beer'],
    pcbang: ['pc_ramen', 'pc_tteok_fried_rice', 'cheese_ball', 'cola_glass', 'cider_glass', 'energy_drink', 'cup_ramen'],
    karaoke: ['cola_glass', 'cider_glass', 'sports_drink', 'beer_can', 'chips_potato', 'peanuts'],
    observatory: ['americano', 'cafe_latte', 'hot_choco', 'amuse_soft_ice', 'waffle', 'macaron'],
    abroad_switzerland: ['ch_fondue', 'ch_raclette', 'ch_rosti', 'ch_hot_choco', 'americano'],
    abroad_japan: ['jp_ramen', 'jp_sushi', 'jp_onigiri', 'jp_takoyaki', 'matcha_latte', 'gyudon'],
    abroad_canada: ['ca_poutine', 'ca_pancake', 'ca_butter_tart', 'americano', 'salmon_steak'],
    abroad_newzealand: ['nz_meat_pie', 'nz_fish_chips', 'nz_pavlova', 'cafe_latte'],
    abroad_norway: ['no_salmon_plate', 'no_fish_soup', 'no_waffle', 'no_cinnamon_bun', 'americano'],
    abroad_france: ['fr_crepe', 'fr_tartiflette', 'fr_jambon_beurre', 'fr_croissant', 'espresso'],
  };

  // 달걀·유제품
  addItems('ingredient', 'dairy', ['mart', 'conv'], { cook: true, perish: 14 }, [
    ['egg', '달걀', '🥚', 550, 0.06, null, '신선한 특란 한 알(한 판에서 나눠 담아요). 라면·볶음밥·달걀말이.'],
    ['egg_boiled', '구운 달걀 2개', '🥚', 2000, 0.12, [12, -2, 3, 3, 2], '찜질방 감성 구운 달걀. 바로 먹어요.', ['conv'], { cook: false }],
  ]);

  // =================================================================
  // 옷 clothes — slot: top|bottom|shoes|hat|outer|acc, warm 0~3, store = 파는 가게 id (stores 표)
  // model: 캐릭터 메시 힌트, full: true = 상하의 한 벌(원피스·수영복 → bottom 숨김), swim: 수영복
  // uniform: true = 회사·알바 지급 유니폼(jobs[].uniform 에서 참조, 팔지 않음 store 'job')
  // =================================================================
  const clothes = D.clothes = {};
  const COL = {
    white: ['화이트', 0xf4f4f2], black: ['블랙', 0x222226], gray: ['그레이', 0x8c8c90], navy: ['네이비', 0x1f2a48],
    beige: ['베이지', 0xd9c4a3], red: ['레드', 0xc0392b], pink: ['핑크', 0xf2a7bb], yellow: ['옐로', 0xf2c94c],
    green: ['그린', 0x3f8f5f], khaki: ['카키', 0x6b6b3e], blue: ['블루', 0x2f80d1], sky: ['스카이블루', 0x9cc9e8],
    brown: ['브라운', 0x7a4a2c], purple: ['퍼플', 0x8e62a8], orange: ['오렌지', 0xe67e22], mint: ['민트', 0x9be0c9],
    denim: ['진청', 0x34507e], lightdenim: ['연청', 0x86a9cf], ivory: ['아이보리', 0xf3ead6], camel: ['카멜', 0xc19a6b],
    charcoal: ['차콜', 0x3b3d42], silver: ['실버', 0xc4c7cc], gold: ['골드', 0xd4af37],
  };
  // base: id 앞부분, colors: COL 키 배열 → id = base_색
  function addClothes(base, name, slot, price, warm, style, store, colors, extra) {
    colors.forEach((c) => {
      const id = base + '_' + c;
      const o = { name: COL[c][0] + ' ' + name, slot: slot, color: COL[c][1], price: price, warm: warm, style: style, store: store };
      if (extra) for (const k in extra) o[k] = extra[k];
      claim(id);
      clothes[id] = o;
    });
  }
  const SS = ['spring', 'summer'], AW = ['autumn', 'winter'], SA = ['spring', 'autumn'], ALL4 = ['spring', 'summer', 'autumn', 'winter'];
  // 상의
  addClothes('tee', '반팔 티셔츠', 'top', 15000, 0, 'casual', 'clothes', ['white', 'black', 'gray', 'navy', 'yellow', 'mint', 'pink'], { season: SS, model: 'tshirt' });
  addClothes('longtee', '긴팔 티셔츠', 'top', 19000, 1, 'casual', 'clothes', ['white', 'black', 'navy', 'beige'], { season: SA, model: 'longsleeve' });
  addClothes('oxford', '옥스퍼드 셔츠', 'top', 35000, 1, 'casual', 'clothes', ['white', 'sky', 'pink'], { season: SA, model: 'shirt' });
  addClothes('hoodie', '후드티', 'top', 45000, 2, 'street', 'clothes', ['gray', 'black', 'navy', 'green', 'purple'], { season: SA, model: 'hoodie' });
  addClothes('sweater', '꽈배기 니트', 'top', 49000, 2, 'casual', 'mall', ['beige', 'red', 'brown', 'ivory', 'green'], { season: AW, model: 'sweater' });
  addClothes('turtleneck', '목폴라 니트', 'top', 39000, 2, 'formal', 'mall', ['black', 'beige'], { season: ['winter'], model: 'sweater' });
  addClothes('dress_shirt', '정장 셔츠', 'top', 45000, 1, 'formal', 'mall', ['white', 'sky'], { season: ALL4, model: 'shirt' });
  addClothes('blouse', '블라우스', 'top', 39000, 1, 'formal', 'clothes', ['white', 'pink'], { season: SA, model: 'shirt' });
  addClothes('sleeveless', '민소매 티', 'top', 12000, 0, 'casual', 'clothes', ['white', 'black'], { season: ['summer'], model: 'tank' });
  addClothes('dress', '롱 원피스', 'top', 59000, 1, 'cute', 'clothes', ['yellow', 'navy', 'red'], { season: SS, model: 'dress', full: true });
  addClothes('hiking_top', '기능성 등산 티', 'top', 39000, 1, 'outdoor', 'outdoor', ['orange', 'blue'], { season: ALL4, model: 'longsleeve' });
  addClothes('thermal_top', '발열 내의 상의', 'top', 19900, 2, 'casual', 'mart', ['black', 'beige'], { season: ['winter'], model: 'longsleeve' });
  // 하의
  addClothes('jeans', '청바지', 'bottom', 49000, 1, 'casual', 'clothes', ['denim', 'lightdenim', 'black'], { season: ALL4, model: 'pants' });
  addClothes('slacks', '슬랙스', 'bottom', 45000, 1, 'formal', 'clothes', ['black', 'gray', 'beige'], { season: ALL4, model: 'pants' });
  addClothes('shorts', '반바지', 'bottom', 25000, 0, 'casual', 'clothes', ['beige', 'denim', 'navy'], { season: ['summer'], model: 'shorts' });
  addClothes('skirt', '플리츠 스커트', 'bottom', 39000, 0, 'cute', 'clothes', ['black', 'beige', 'navy'], { season: SS, model: 'skirt' });
  addClothes('jogger', '조거 팬츠', 'bottom', 35000, 1, 'street', 'clothes', ['gray', 'black'], { season: SA, model: 'pants' });
  addClothes('hiking_pants', '등산 바지', 'bottom', 79000, 1, 'outdoor', 'outdoor', ['black', 'khaki'], { season: ALL4, model: 'pants' });
  addClothes('fleece_pants', '기모 바지', 'bottom', 39000, 2, 'casual', 'clothes', ['black', 'charcoal'], { season: ['winter'], model: 'pants' });
  addClothes('ski_pants', '스키 바지', 'bottom', 159000, 3, 'outdoor', 'outdoor', ['black', 'navy'], { season: ['winter'], model: 'pants' });
  // 정장
  addClothes('suit_jacket', '정장 재킷', 'outer', 249000, 1, 'formal', 'mall', ['navy', 'charcoal', 'black'], { season: ALL4, model: 'blazer', office: true });
  addClothes('suit_pants', '정장 바지', 'bottom', 99000, 1, 'formal', 'mall', ['navy', 'charcoal', 'black'], { season: ALL4, model: 'pants', office: true });
  // 신발
  addClothes('sneakers', '캔버스 운동화', 'shoes', 69000, 0, 'casual', 'clothes', ['white', 'black'], { season: ALL4, model: 'sneakers' });
  addClothes('running', '러닝화', 'shoes', 99000, 0, 'sporty', 'mall', ['blue', 'pink'], { season: ALL4, model: 'sneakers', fx: { run: 0.1 } });
  addClothes('loafers', '가죽 로퍼', 'shoes', 89000, 0, 'formal', 'mall', ['black', 'brown'], { season: ALL4, model: 'loafers', office: true });
  addClothes('heels', '펌프스 구두', 'shoes', 79000, 0, 'formal', 'mall', ['black', 'beige'], { season: ALL4, model: 'heels', office: true });
  addClothes('boots', '워커 부츠', 'shoes', 109000, 1, 'street', 'clothes', ['black', 'brown'], { season: AW, model: 'boots' });
  addClothes('snow_boots', '방한 부츠', 'shoes', 79000, 2, 'casual', 'clothes', ['black', 'beige'], { season: ['winter'], model: 'boots', fx: { grip: true } });
  addClothes('sandals', '스트랩 샌들', 'shoes', 29000, 0, 'casual', 'clothes', ['black', 'brown'], { season: ['summer'], model: 'sandals' });
  addClothes('slides', '슬리퍼', 'shoes', 15000, 0, 'casual', 'mart', ['black', 'white'], { season: ['summer'], model: 'sandals' });
  addClothes('hiking_boots', '고어 등산화', 'shoes', 169000, 1, 'outdoor', 'outdoor', ['brown', 'gray'], { season: ALL4, model: 'boots', fx: { hikeStamina: 0.1 } });
  addClothes('rain_boots', '장화', 'shoes', 39000, 0, 'cute', 'clothes', ['yellow', 'khaki'], { season: ['summer'], model: 'boots', fx: { rain: true } });
  // 모자
  addClothes('cap', '볼캡', 'hat', 25000, 0, 'casual', 'clothes', ['black', 'navy', 'white', 'red'], { season: ALL4, model: 'cap' });
  addClothes('bucket', '버킷햇', 'hat', 29000, 0, 'street', 'clothes', ['beige', 'black'], { season: SS, model: 'bucket' });
  addClothes('beanie', '비니', 'hat', 19000, 1, 'casual', 'clothes', ['gray', 'red', 'navy'], { season: AW, model: 'beanie' });
  addClothes('straw_hat', '밀짚모자', 'hat', 25000, 0, 'cute', 'mall', ['beige'], { season: ['summer'], model: 'brim', fx: { sun: true } });
  addClothes('earmuffs', '털 귀마개', 'hat', 15000, 1, 'cute', 'clothes', ['white', 'pink'], { season: ['winter'], model: 'earmuffs' });
  addClothes('santa_hat', '산타 모자', 'hat', 8000, 1, 'cute', 'mall', ['red'], { season: ['winter'], model: 'santa' });
  addClothes('hiking_hat', '등산 모자', 'hat', 35000, 0, 'outdoor', 'outdoor', ['khaki', 'beige'], { season: ALL4, model: 'brim', fx: { sun: true } });
  // 겉옷
  addClothes('long_padding', '롱패딩', 'outer', 259000, 3, 'casual', 'mall', ['black', 'navy', 'white'], { season: ['winter'], model: 'longcoat' });
  addClothes('short_padding', '숏패딩', 'outer', 189000, 3, 'street', 'clothes', ['beige', 'black', 'red'], { season: ['winter'], model: 'puffer' });
  addClothes('wool_coat', '울 코트', 'outer', 229000, 2, 'formal', 'mall', ['camel', 'charcoal', 'black'], { season: AW, model: 'longcoat', office: true });
  addClothes('trench', '트렌치코트', 'outer', 169000, 1, 'formal', 'mall', ['beige', 'navy'], { season: SA, model: 'longcoat' });
  addClothes('denim_jacket', '청재킷', 'outer', 69000, 1, 'casual', 'clothes', ['denim', 'lightdenim'], { season: SA, model: 'jacket' });
  addClothes('cardigan', '가디건', 'outer', 45000, 1, 'cute', 'clothes', ['ivory', 'gray', 'pink'], { season: SA, model: 'cardigan' });
  addClothes('fleece', '뽀글이 플리스', 'outer', 59000, 2, 'casual', 'clothes', ['beige', 'green'], { season: AW, model: 'jacket' });
  addClothes('leather_jacket', '가죽 재킷', 'outer', 199000, 2, 'street', 'mall', ['black', 'brown'], { season: SA, model: 'jacket' });
  addClothes('raincoat', '레인코트', 'outer', 49000, 1, 'cute', 'clothes', ['yellow'], { season: ['summer'], model: 'longcoat', fx: { rain: true } });
  addClothes('windbreaker', '바람막이', 'outer', 89000, 1, 'outdoor', 'outdoor', ['green', 'orange', 'navy'], { season: SA, model: 'jacket', fx: { rain: true } });
  addClothes('shell_jacket', '고어 등산 재킷', 'outer', 329000, 2, 'outdoor', 'outdoor', ['red', 'blue'], { season: ALL4, model: 'jacket', fx: { rain: true, hikeStamina: 0.05 } });
  addClothes('ski_jacket', '스키 재킷', 'outer', 259000, 3, 'outdoor', 'outdoor', ['red', 'blue'], { season: ['winter'], model: 'puffer' });
  addClothes('nordic_sweater', '노르딕 울 스웨터', 'outer', 149000, 3, 'casual', 'abroad_market', ['red', 'navy'], { season: ['winter'], model: 'sweater', country: 'norway' });
  // 소품
  addClothes('muffler', '목도리', 'acc', 29000, 1, 'casual', 'clothes', ['red', 'gray', 'beige'], { season: ['winter'], model: 'scarf' });
  addClothes('gloves', '가죽 장갑', 'acc', 19000, 1, 'casual', 'clothes', ['black', 'brown'], { season: ['winter'], model: 'gloves' });
  addClothes('sunglasses', '선글라스', 'acc', 89000, 0, 'street', 'mall', ['black', 'brown'], { season: SS, model: 'glasses', fx: { sun: true } });
  addClothes('watch', '손목시계', 'acc', 159000, 0, 'formal', 'mall', ['silver', 'gold'], { season: ALL4, model: 'watch' });
  addClothes('backpack', '데일리 백팩', 'acc', 79000, 0, 'casual', 'mall', ['black', 'navy'], { season: ALL4, model: 'backpack', fx: { bag: 5 } });
  addClothes('ecobag', '에코백', 'acc', 15000, 0, 'casual', 'clothes', ['beige', 'white'], { season: ALL4, model: 'tote', fx: { bag: 3 } });
  addClothes('necktie', '넥타이', 'acc', 39000, 0, 'formal', 'mall', ['navy', 'red'], { season: ALL4, model: 'tie', office: true });
  addClothes('necklace', '목걸이', 'acc', 99000, 0, 'formal', 'mall', ['gold', 'silver'], { season: ALL4, model: 'necklace' });
  // 수영복
  addClothes('swim_trunks', '수영 반바지', 'bottom', 35000, 0, 'sporty', 'mall', ['blue', 'orange', 'navy'], { season: ['summer'], model: 'shorts', swim: true });
  addClothes('rashguard', '래시가드', 'top', 49000, 0, 'sporty', 'waterpark', ['black', 'mint'], { season: ['summer'], model: 'longsleeve', swim: true });
  addClothes('swimsuit', '원피스 수영복', 'top', 59000, 0, 'sporty', 'mall', ['navy', 'red', 'pink'], { season: ['summer'], model: 'swimsuit', swim: true, full: true });
  addClothes('aqua_shoes', '아쿠아 슈즈', 'shoes', 25000, 0, 'sporty', 'waterpark', ['black', 'blue'], { season: ['summer'], model: 'sneakers', swim: true });
  // 유니폼 (price 0, store 'job')
  const UNI = { uniform: true, season: ALL4 };
  addClothes('uni_conv', '편의점 조끼', 'outer', 0, 0, 'uniform', 'job', ['blue'], UNI);
  addClothes('uni_mart', '마트 조끼', 'outer', 0, 0, 'uniform', 'job', ['green'], UNI);
  addClothes('uni_cafe', '카페 앞치마', 'outer', 0, 0, 'uniform', 'job', ['brown'], UNI);
  addClothes('uni_chef', '조리복', 'top', 0, 1, 'uniform', 'job', ['white'], UNI);
  addClothes('uni_server', '홀 서빙 셔츠', 'top', 0, 1, 'uniform', 'job', ['black'], UNI);
  addClothes('uni_nurse', '간호복', 'top', 0, 1, 'uniform', 'job', ['sky'], UNI);
  addClothes('uni_vet', '진료복', 'top', 0, 1, 'uniform', 'job', ['green'], UNI);
  addClothes('uni_lifeguard', '안전요원 티', 'top', 0, 0, 'uniform', 'job', ['red'], UNI);
  addClothes('uni_trainer', '트레이너 티', 'top', 0, 0, 'uniform', 'job', ['black'], UNI);
  addClothes('uni_cinema', '영화관 유니폼', 'top', 0, 1, 'uniform', 'job', ['red'], UNI);
  addClothes('uni_crew', '승무원 유니폼', 'outer', 0, 1, 'uniform', 'job', ['navy'], UNI);
  addClothes('uni_delivery', '배달 조끼', 'outer', 0, 1, 'uniform', 'job', ['orange'], UNI);
  addClothes('uni_helmet', '배달 헬멧', 'hat', 0, 0, 'uniform', 'job', ['white'], UNI);
  addClothes('uni_gas', '주유소 조끼', 'outer', 0, 0, 'uniform', 'job', ['yellow'], UNI);
  addClothes('uni_staff', '안내 데스크 셔츠', 'top', 0, 1, 'uniform', 'job', ['navy'], UNI);
  addClothes('uni_guide', '가이드 조끼', 'outer', 0, 1, 'uniform', 'job', ['khaki'], UNI);
  addClothes('uni_ski', '스키 강사복', 'outer', 0, 3, 'uniform', 'job', ['red'], UNI);
  addClothes('uni_bar', '바텐더 조끼', 'outer', 0, 0, 'uniform', 'job', ['black'], UNI);
  addClothes('uni_post', '우편 배달복', 'outer', 0, 1, 'uniform', 'job', ['orange'], UNI);
  addClothes('uni_fisher', '어선 방수복', 'outer', 0, 2, 'uniform', 'job', ['yellow'], UNI);

  // =================================================================
  // 가구 furniture — kind 별 tier 1~3. tool: 레시피 도구. fx: 효과
  // =================================================================
  const furniture = D.furniture = {};
  // [id, 이름, 이모지, 가격, kind, tier, 설명, fx?, tool?]
  [
    ['tv_small', '32인치 TV', '📺', 249000, 'tv', 1, '원룸에 딱 맞는 작은 TV. 채널 시청 가능.', { mood: 1 }],
    ['tv_mid', '55인치 4K TV', '📺', 890000, 'tv', 2, '선명한 4K 화면. 시청 기분 +.', { mood: 2 }],
    ['tv_oled', '77인치 OLED TV', '📺', 3290000, 'tv', 3, '극장 같은 대화면. 영화 채널 기분 ++.', { mood: 4 }],
    ['pc_laptop', '보급형 노트북', '💻', 790000, 'pc', 1, '문서·코딩 공부·주식 거래.', { study: 0.0, apps: true }],
    ['pc_desktop', '사무용 데스크톱', '🖥️', 1490000, 'pc', 2, '빠른 작업. 독학 효율 +10%.', { study: 0.1, apps: true }],
    ['pc_gaming', '게이밍 PC', '🖥️', 2990000, 'pc', 3, '최고 사양. 게임하면 기분 ++, 디자인·코딩 독학 +20%.', { study: 0.2, apps: true, game: true }],
    ['fridge_small', '1도어 소형 냉장고', '🧊', 299000, 'fridge', 1, '음식 20칸. 상하는 속도 1/2.', { slots: 20, perish: 2 }],
    ['fridge_2door', '양문형 냉장고', '🧊', 1590000, 'fridge', 2, '음식 60칸. 상하는 속도 1/3.', { slots: 60, perish: 3 }],
    ['fridge_4door', '4도어 김치냉장고 세트', '🧊', 2890000, 'fridge', 3, '음식 120칸. 상하는 속도 1/4. 김치 맛 유지.', { slots: 120, perish: 4 }],
    ['stove_single', '1구 전기레인지', '🍳', 59000, 'stove', 1, '라면 끓이기엔 충분. 요리 시간 +20%.', { cookTime: 1.2 }, 'stove'],
    ['stove_gas', '2구 가스레인지', '🔥', 189000, 'stove', 2, '불맛 볶음 요리. 기본 속도.', { cookTime: 1.0 }, 'stove'],
    ['stove_induction', '3구 인덕션', '🔥', 890000, 'stove', 3, '빠르고 깔끔. 요리 시간 -25%, 요리 효과 +10%.', { cookTime: 0.75, cookBonus: 0.1 }, 'stove'],
    ['oven_airfryer', '에어프라이어', '🍟', 89000, 'oven', 1, '튀김·군고구마·냉동식품. 오븐 요리 가능.', { cookTime: 1.1 }, 'oven'],
    ['oven_mini', '미니 전기 오븐', '🔥', 159000, 'oven', 2, '쿠키·피자·케이크 굽기.', { cookTime: 1.0 }, 'oven'],
    ['oven_built', '빌트인 스팀 오븐', '🔥', 1290000, 'oven', 3, '전문가급 베이킹. 요리 효과 +15%.', { cookTime: 0.8, cookBonus: 0.15 }, 'oven'],
    ['micro_basic', '전자레인지', '📦', 99000, 'micro', 1, '데우기·즉석밥·팝콘.', { cookTime: 1.0 }, 'micro'],
    ['micro_combo', '광파 오븐레인지', '📦', 389000, 'micro', 2, '전자레인지 + 간단 그릴. 데우기 속도 +30%.', { cookTime: 0.7 }, 'micro'],
    ['bed_mattress', '바닥 매트리스', '🛏️', 149000, 'bed', 1, '자고 일어나면 기력 회복 ×1.0.', { sleep: 1.0 }],
    ['bed_single', '원목 싱글 침대', '🛏️', 390000, 'bed', 2, '포근한 침대. 회복 ×1.15.', { sleep: 1.15 }],
    ['bed_queen', '퀸 사이즈 침대', '🛏️', 1290000, 'bed', 3, '호텔 같은 숙면. 회복 ×1.3.', { sleep: 1.3 }],
    ['bed_motion', '모션 킹 침대', '🛏️', 3900000, 'bed', 3, '리모컨으로 각도 조절. 회복 ×1.4, 기분 +.', { sleep: 1.4, mood: 2 }],
    ['wardrobe_hanger', '스탠드 행거', '🧥', 39000, 'wardrobe', 1, '옷 20벌 보관.', { slots: 20 }],
    ['wardrobe_2door', '2도어 옷장', '🚪', 290000, 'wardrobe', 2, '옷 60벌 보관.', { slots: 60 }],
    ['wardrobe_walkin', '드레스룸 시스템', '👗', 1590000, 'wardrobe', 3, '옷 200벌 보관 + 전신 거울.', { slots: 200, mirror: true }],
    ['sofa_floor', '좌식 소파', '🛋️', 99000, 'sofa', 1, '바닥에 놓는 1인 소파. 쉬기 기분 +1.', { rest: 1 }],
    ['sofa_2seat', '2인 패브릭 소파', '🛋️', 459000, 'sofa', 2, '친구와 함께 TV 보기.', { rest: 2 }],
    ['sofa_recliner', '가죽 리클라이너 소파', '🛋️', 2490000, 'sofa', 3, '발받침이 올라오는 소파. 쉬기 기분 +4.', { rest: 4 }],
    ['table_folding', '접이식 좌식 테이블', '🪵', 29000, 'table', 1, '밥상 겸 책상.', { eat: 1 }],
    ['table_dining', '4인 원목 식탁', '🍽️', 399000, 'table', 2, '식탁에서 먹으면 식사 기분 +2.', { eat: 2 }],
    ['table_marble', '대리석 6인 식탁', '🍽️', 1890000, 'table', 3, '손님 초대용 고급 식탁. 기분 +4.', { eat: 4 }],
    ['desk_basic', '컴퓨터 책상', '🪑', 89000, 'desk', 1, '공부·업무 기본 책상.', { study: 0.0 }],
    ['desk_standing', '모션 데스크', '🪑', 590000, 'desk', 2, '서서 일하기. 공부 효율 +5%, 피로 ↓.', { study: 0.05 }],
    ['chair_basic', '사무용 의자', '🪑', 69000, 'chair', 1, '기본 의자.', { study: 0.0 }],
    ['chair_ergo', '인체공학 의자', '🪑', 890000, 'chair', 2, '허리가 편해요. 컴퓨터 작업 피로 -20%.', { study: 0.05, fatigue: 0.8 }],
    ['calendar_wall', '벽걸이 달력', '📅', 9000, 'calendar', 1, '이번 달 축제·행사와 월세 날짜 확인.', { events: true }],
    ['calendar_desk', '탁상 달력', '🗓️', 12000, 'calendar', 2, '다음 달 일정까지 미리 보기.', { events: true, ahead: 1 }],
    ['calendar_digital', '디지털 액자 달력', '🖼️', 159000, 'calendar', 3, '일정 + 내일 날씨 예보 + 사진 슬라이드.', { events: true, ahead: 3, weather: true, mood: 1 }],
    ['phone_dock', '무선 충전 스탠드', '📱', 49000, 'phone', 1, '자는 동안 휴대폰 완충. 아침 알림 표시.', { charge: true }],
    ['plant_small', '테이블 야자', '🪴', 25000, 'plant', 1, '작은 초록 식물. 물 주면 기분 +1.', { mood: 1, water: 3 }],
    ['plant_monstera', '몬스테라', '🪴', 89000, 'plant', 2, '큰 잎 인테리어 식물. 기분 +2.', { mood: 2, water: 5 }],
    ['plant_olive', '올리브 나무', '🌳', 199000, 'plant', 3, '거실의 작은 나무. 기분 +3.', { mood: 3, water: 7 }],
    ['lamp_desk', 'LED 스탠드', '💡', 29000, 'lamp', 1, '밤 공부용 스탠드.', { light: 1 }],
    ['lamp_floor', '플로어 장스탠드', '🛋️', 129000, 'lamp', 2, '은은한 간접 조명. 밤 기분 +1.', { light: 2, mood: 1 }],
    ['lamp_smart', '스마트 무드등', '🌈', 239000, 'lamp', 3, '색이 바뀌는 무드등. 잠들기 전 기분 +2.', { light: 2, mood: 2 }],
    ['aircon_window', '창문형 에어컨', '❄️', 590000, 'aircon', 1, '여름 실내 더위 해소(원룸용).', { cool: 2 }],
    ['aircon_stand', '스탠드 에어컨', '❄️', 2190000, 'aircon', 2, '거실까지 시원하게.', { cool: 3 }],
    ['heater_fan', '전기 온풍기', '♨️', 59000, 'heater', 1, '겨울 실내 난방 +1. 전기세 주의.', { warm: 1, power: 30000 }],
    ['heater_mat', '전기장판', '♨️', 89000, 'heater', 2, '이불 속 뜨끈. 잠잘 때 회복 +.', { warm: 2, sleep: 0.05, power: 15000 }],
    ['washer_mini', '소형 통돌이 세탁기', '🧺', 390000, 'washer', 1, '옷을 빨면 청결 +.', { wash: 1 }],
    ['washer_drum', '드럼 세탁기 + 건조기', '🧺', 2390000, 'washer', 2, '빨래 시간 1/2, 건조까지.', { wash: 2 }],
    ['shelf_basic', '5단 책장', '📚', 59000, 'bookshelf', 1, '책 30권 보관.', { slots: 30 }],
    ['shelf_wall', '원목 벽 책장', '📚', 490000, 'bookshelf', 2, '책 100권 보관. 서재 분위기 기분 +1.', { slots: 100, mood: 1 }],
    ['rug_basic', '극세사 러그', '🟫', 49000, 'rug', 1, '발이 따뜻한 러그.', { warm: 0.5, mood: 1 }],
    ['rug_persian', '수입 페르시안 카펫', '🟥', 690000, 'rug', 2, '거실 분위기 업. 기분 +2.', { warm: 0.5, mood: 2 }],
    ['console_home', '거실 게임기 「놀이상자 X」', '🎮', 549000, 'console', 2, 'TV와 연결해서 게임. 기분 ++.', { mood: 3, game: true }],
    ['audio_turntable', '턴테이블 오디오', '🎶', 390000, 'audio', 2, 'LP 음악 감상. 쉬는 동안 기분 +2.', { mood: 2 }],
    ['mirror_full', '전신 거울', '🪞', 69000, 'mirror', 1, '옷 갈아입을 때 미리보기.', { mirror: true }],
    ['massage_chair', '안마의자', '💺', 3490000, 'massage', 3, '30분 안마로 기력 +30, 피로 회복.', { energy: 30 }],
    ['treadmill', '러닝머신', '🏃', 890000, 'fitness', 2, '집에서 달리기. 헬스장 없이 체력 +.', { fitness: 0.6 }],
    ['coffee_machine', '캡슐 커피머신', '☕', 199000, 'coffee', 2, '아침마다 아메리카노(원두 1회분 사용).', { makes: 'americano', uses: 'coffee_beans' }],
    ['curtain_blackout', '암막 커튼', '🪟', 59000, 'curtain', 1, '낮에도 푹 잘 수 있어요. 낮잠 회복 +.', { sleep: 0.05 }],
  ].forEach((r) => {
    claim(r[0]);
    furniture[r[0]] = { name: r[1], emoji: r[2], price: r[3], kind: r[4], tier: r[5], desc: r[6], fx: r[7] || {} };
    if (r[8]) furniture[r[0]].tool = r[8];
  });

  // =================================================================
  // 반려동물 pets — fee 입양비(접종·중성화·등록 포함), monthly 월 유지비, food 사료 item id
  // =================================================================
  const pets = D.pets = {};
  // [id, 이름(품종 표기), species, breed, color, size, fee, food, monthly, walk, toy, bed, life, speed, desc]
  [
    ['dog_maltese', '말티즈', 'dog', '말티즈', 0xffffff, 's', 300000, 'dog_food_small', 120000, true, 'dog_toy_ball', 'dog_bed', 15, 3.0, '하얀 솜뭉치. 사람을 정말 좋아해요.'],
    ['dog_poodle', '토이 푸들', 'dog', '토이 푸들', 0xb5793f, 's', 350000, 'dog_food_small', 130000, true, 'dog_toy_ball', 'dog_bed', 15, 3.2, '똑똑해서 훈련이 쉬운 곱슬 강아지.'],
    ['dog_pomeranian', '포메라니안', 'dog', '포메라니안', 0xf0a040, 's', 350000, 'dog_food_small', 120000, true, 'dog_toy_ball', 'dog_bed', 14, 3.0, '여우 같은 얼굴의 활발한 털뭉치.'],
    ['dog_bichon', '비숑 프리제', 'dog', '비숑 프리제', 0xfaf7f0, 's', 400000, 'dog_food_small', 140000, true, 'dog_toy_rope', 'dog_bed', 15, 3.2, '구름 같은 동그란 머리. 미용비가 조금 들어요.'],
    ['dog_shiba', '시바견', 'dog', '시바 이누', 0xd98b3a, 'm', 450000, 'dog_food_small', 150000, true, 'dog_toy_rope', 'dog_bed', 14, 4.0, '독립적이고 깔끔한 성격. 산책을 좋아해요.'],
    ['dog_corgi', '웰시코기', 'dog', '웰시 코기', 0xe0a050, 'm', 450000, 'dog_food_small', 160000, true, 'dog_toy_ball', 'dog_bed', 13, 3.8, '짧은 다리, 씰룩씰룩 엉덩이.'],
    ['dog_beagle', '비글', 'dog', '비글', 0xa86b3c, 'm', 300000, 'dog_food_small', 150000, true, 'dog_toy_rope', 'dog_bed', 14, 4.2, '에너지 넘치는 탐험가. 산책을 매일!'],
    ['dog_jindo', '진돗개', 'dog', '진돗개', 0xf2e6cf, 'm', 200000, 'dog_food_large', 180000, true, 'dog_toy_rope', 'dog_bed', 15, 4.5, '충성스럽고 영리한 우리 토종개.'],
    ['dog_golden', '골든 리트리버', 'dog', '골든 리트리버', 0xe5b567, 'l', 500000, 'dog_food_large', 250000, true, 'dog_toy_ball', 'dog_bed', 12, 4.5, '천사 같은 대형견. 공놀이와 수영을 좋아해요.'],
    ['dog_labrador', '래브라도 리트리버', 'dog', '래브라도 리트리버', 0x2b2622, 'l', 500000, 'dog_food_large', 250000, true, 'dog_toy_ball', 'dog_bed', 12, 4.5, '든든하고 다정한 친구.'],
    ['dog_husky', '시베리안 허스키', 'dog', '시베리안 허스키', 0x9aa3ad, 'l', 450000, 'dog_food_large', 260000, true, 'dog_toy_rope', 'dog_bed', 13, 5.0, '추위에 강하고 운동량이 엄청나요. 겨울 산책 최고.'],
    ['dog_mix', '믹스견 「복실이」', 'dog', '믹스', 0x8a6a4a, 'm', 50000, 'dog_food_small', 130000, true, 'dog_toy_ball', 'dog_bed', 15, 4.0, '보호소에서 새 가족을 기다리던 착한 강아지.'],
    ['cat_korean', '코리안 숏헤어', 'cat', '코리안 숏헤어', 0xc8a070, 's', 50000, 'cat_food', 90000, false, 'cat_toy_wand', 'cat_bed', 16, 3.5, '튼튼하고 영리한 길냥이 출신. 치즈 무늬.'],
    ['cat_russian', '러시안 블루', 'cat', '러시안 블루', 0x7d8a99, 's', 400000, 'cat_food', 100000, false, 'cat_toy_wand', 'cat_bed', 16, 3.5, '조용하고 우아한 회색 고양이.'],
    ['cat_persian', '페르시안', 'cat', '페르시안', 0xf5f0e8, 's', 450000, 'cat_food', 120000, false, 'cat_toy_wand', 'cat_bed', 14, 2.5, '느긋한 장모 고양이. 빗질 필수.'],
    ['cat_ragdoll', '랙돌', 'cat', '랙돌', 0xe8ddd0, 'm', 500000, 'cat_food', 120000, false, 'cat_toy_wand', 'cat_bed', 15, 2.8, '안기면 축 늘어지는 순둥이.'],
    ['cat_siamese', '샴', 'cat', '샴', 0xe6d3b3, 's', 350000, 'cat_food', 100000, false, 'cat_toy_wand', 'cat_bed', 15, 3.8, '말이 많은 수다쟁이 고양이.'],
    ['cat_black', '올블랙 고양이 「밤이」', 'cat', '코리안 숏헤어', 0x1c1c1c, 's', 50000, 'cat_food', 90000, false, 'cat_toy_wand', 'cat_bed', 16, 3.5, '노란 눈의 까만 고양이. 행운을 가져와요.'],
    ['rabbit_lop', '홀랜드 롭 토끼', 'rabbit', '홀랜드 롭', 0xd8b48a, 's', 80000, 'rabbit_food', 60000, false, 'pet_brush', 'rabbit_cage', 9, 2.5, '귀가 축 처진 순한 토끼.'],
    ['guinea_pig', '기니피그', 'guinea', '아비시니안', 0xb07040, 's', 50000, 'guinea_food', 40000, false, 'pet_brush', 'hamster_cage', 6, 1.5, '뀨잉뀨잉 우는 소리가 귀여워요.'],
    ['hamster_golden', '골든 햄스터', 'hamster', '골든 햄스터', 0xe0a860, 's', 15000, 'hamster_food', 20000, false, 'hamster_wheel', 'hamster_cage', 2, 1.0, '볼주머니 가득 해바라기씨.'],
    ['hamster_dwarf', '드워프 햄스터', 'hamster', '정글리안', 0xc8c8c8, 's', 10000, 'hamster_food', 15000, false, 'hamster_wheel', 'hamster_cage', 2, 1.0, '손바닥만 한 작은 햄스터.'],
    ['parrot_budgie', '사랑앵무', 'parrot', '사랑앵무', 0x6fd36a, 's', 30000, 'bird_seed', 20000, false, 'bird_toy', 'bird_cage', 8, 3.0, '노래하듯 지저귀는 작은 앵무새. 말을 배울 수도!'],
    ['parrot_cockatiel', '왕관앵무', 'parrot', '코카티엘', 0xf2e08a, 's', 150000, 'bird_seed', 30000, false, 'bird_toy', 'bird_cage', 18, 3.0, '볼터치와 왕관 깃. 휘파람을 잘 따라 해요.'],
    ['turtle_tortoise', '러시안 육지거북', 'turtle', '러시안 육지거북', 0x7a7a3a, 's', 200000, 'turtle_food', 30000, false, 'mealworms', 'aquarium_set', 40, 0.3, '느릿느릿 오래 사는 친구.'],
    ['hedgehog', '고슴도치', 'hedgehog', '피그미 고슴도치', 0x9a8470, 's', 120000, 'hedgehog_food', 30000, false, 'mealworms', 'bedding', 5, 1.2, '가시는 따끔해도 마음은 말랑.'],
    ['ferret', '페럿', 'ferret', '세이블 페럿', 0x6b4f3a, 's', 400000, 'ferret_food', 80000, false, 'ferret_hammock', 'ferret_hammock', 8, 3.0, '호기심 많은 장난꾸러기. 쉬지 않고 놀아요.'],
    ['goldfish', '금붕어 두 마리', 'goldfish', '유금', 0xf28c28, 's', 10000, 'fish_flakes', 10000, false, 'aquarium_set', 'aquarium_set', 10, 0.5, '수조 속 작은 평화. 보고 있으면 마음이 편해져요.'],
  ].forEach((r) => {
    claim(r[0]);
    pets[r[0]] = { name: r[1], species: r[2], breed: r[3], color: r[4], size: r[5], fee: r[6], food: r[7], monthly: r[8],
      walk: r[9], toy: r[10], bed: r[11], life: r[12], speed: r[13], desc: r[14] };
  });

  // =================================================================
  // 자동차 cars — 가상 제조사. vmax m/s, acc m/s², fuelEff km/L(전기차는 km/kWh), tank L(전기차는 kWh)
  // =================================================================
  const cars = D.cars = {};
  // [id, 이름, 제조사, shape, color, price, vmax, acc, fuelEff, tank, fuel, seats, extra]
  [
    ['car_used_mini', '도토리 (2015년식 중고)', '새솔모터스', 'small', 0xf2f2f2, 8000000, 40, 2.2, 13.5, 35, 'gasoline', 4, { used: true, desc: '연식은 있지만 아직 쌩쌩한 중고 경차.' }],
    ['car_used_sedan', '은하 (2017년식 중고)', '대양자동차', 'sedan', 0x9aa3ad, 12500000, 48, 2.8, 11.0, 60, 'gasoline', 5, { used: true, desc: '편안한 중고 중형 세단.' }],
    ['car_mini', '도토리', '새솔모터스', 'small', 0xf2c94c, 14500000, 42, 2.4, 15.0, 35, 'gasoline', 4, { desc: '주차가 쉬운 귀여운 경차. 통행료·주차비 할인.' }],
    ['car_hatch', '스텝', '한빛모터스', 'small', 0xc0392b, 21000000, 50, 3.0, 14.0, 45, 'gasoline', 5, { desc: '경쾌한 해치백. 첫 차로 인기.' }],
    ['car_sedan', '은하', '대양자동차', 'sedan', 0x1f2a48, 31000000, 55, 3.2, 12.5, 60, 'gasoline', 5, { desc: '국민 중형 세단.' }],
    ['car_hybrid', '은하 하이브리드', '대양자동차', 'sedan', 0xf4f4f2, 37500000, 53, 3.0, 19.5, 50, 'hybrid', 5, { desc: '도심 연비 최강 하이브리드.' }],
    ['car_lux_sedan', 'B7 리무진', '브렌홀트', 'sedan', 0x111111, 98000000, 68, 4.5, 9.5, 75, 'gasoline', 5, { desc: '수입 플래그십 세단. 뒷좌석 안마 시트.' }],
    ['car_suv_small', '바람', '한빛모터스', 'suv', 0x3f8f5f, 26000000, 50, 2.9, 13.0, 50, 'gasoline', 5, { desc: '도심형 소형 SUV.' }],
    ['car_suv_mid', '산들 디젤', '대양자동차', 'suv', 0x8c8c90, 38000000, 54, 3.0, 13.5, 67, 'diesel', 7, { desc: '7인승 중형 SUV. 캠핑·낚시 짐도 넉넉.' }],
    ['car_suv_large', 'XR9', '노르빅', 'suv', 0x222226, 92000000, 62, 3.8, 9.0, 80, 'gasoline', 7, { desc: '북유럽 감성 대형 SUV. 눈길에 강한 사륜구동.', awd: true }],
    ['car_ev_small', '반딧불 EV', '새솔모터스', 'ev', 0x9be0c9, 39000000, 45, 3.5, 5.8, 58, 'electric', 5, { ev: true, desc: '한 번 충전에 약 330km. 보조금 반영 가격.' }],
    ['car_ev_sedan', '라이트닝', '볼트라', 'ev', 0xf4f4f2, 55000000, 62, 5.0, 5.5, 77, 'electric', 5, { ev: true, desc: '조용하고 빠른 전기 세단. 약 420km.' }],
    ['car_ev_suv', '하늘 EV', '한빛모터스', 'ev', 0x2f80d1, 62000000, 55, 4.2, 4.8, 84, 'electric', 5, { ev: true, desc: '넓은 실내 전기 SUV. 약 400km.' }],
    ['car_sport', 'RZ 쿠페', '카제야', 'sport', 0xe67e22, 68000000, 70, 6.0, 10.0, 55, 'gasoline', 2, { desc: '경쾌한 후륜구동 스포츠카.' }],
    ['car_convertible', '스파이더 S', '벨로라', 'sport', 0xc0392b, 129000000, 78, 7.0, 8.5, 60, 'gasoline', 2, { desc: '지붕이 열리는 오픈카. 맑은 날 드라이브 기분 ++.', open: true }],
    ['car_super', '페가수스 V12', '아우리온', 'super', 0xd4af37, 400000000, 95, 9.5, 5.5, 85, 'gasoline', 2, { desc: '꿈의 슈퍼카. 최고 속도 340km/h.' }],
    ['car_super_ev', '볼테라 하이퍼', '아우리온', 'super', 0x34507e, 310000000, 90, 11.0, 4.2, 100, 'electric', 2, { ev: true, desc: '1초대 제로백의 전기 하이퍼카.' }],
    ['car_truck', '일꾼 1톤 트럭', '대양자동차', 'truck', 0x2f80d1, 24000000, 42, 2.2, 9.5, 65, 'diesel', 3, { desc: '짐칸이 있는 소형 트럭. 이사·낚시 장비 운반.', cargo: 40 }],
    ['car_van', '나들이 미니밴', '한빛모터스', 'van', 0xf4f4f2, 42000000, 50, 2.8, 10.5, 72, 'gasoline', 9, { desc: '가족·친구·반려동물 모두 태우는 미니밴.' }],
    ['car_camper', '노마드 캠핑카', '노르빅', 'van', 0xd9c4a3, 89000000, 42, 2.0, 8.0, 90, 'diesel', 4, { desc: '침대와 주방이 있는 캠핑카. 어디서나 잠잘 수 있어요(stove 도구 포함).', bed: true, tool: 'stove' }],
  ].forEach((r) => {
    claim(r[0]);
    const o = { name: r[1], maker: r[2], shape: r[3], color: r[4], price: r[5], vmax: r[6], acc: r[7], fuelEff: r[8], tank: r[9], fuel: r[10], seats: r[11],
      colors: [r[4], 0xf4f4f2, 0x222226, 0x9aa3ad, 0xc0392b, 0x1f2a48] };
    for (const k in r[12]) o[k] = r[12][k];
    cars[r[0]] = o;
  });

  // =================================================================
  // 집 homes — price 매매가(0=매매 불가), deposit/rentMonthly 월세, jeonse 전세금
  // =================================================================
  const homes = D.homes = {};
  // [id, 이름, kind, country, price, deposit, rentMonthly, jeonse, rooms, area, floor, slots, parking, desc, extra]
  [
    ['home_start', '하루빌 원룸 302호', 'oneroom', 'korea', 0, 5000000, 450000, 0, 1, 20, 3, 8, 0, '시작하는 집. 작지만 내 공간. 매달 1일 월세.', { start: true }],
    ['home_oneroom_new', '신축 풀옵션 원룸', 'oneroom', 'korea', 180000000, 10000000, 650000, 140000000, 1, 26, 5, 10, 0, '냉장고·세탁기·에어컨 기본 옵션.', { includes: ['fridge_small', 'washer_mini', 'aircon_window', 'stove_single'] }],
    ['home_officetel', '역세권 오피스텔', 'officetel', 'korea', 320000000, 10000000, 900000, 250000000, 1, 33, 12, 14, 1, '지하철역 1분. 출퇴근이 편해요.'],
    ['home_officetel_duplex', '복층 오피스텔', 'officetel', 'korea', 420000000, 20000000, 1200000, 330000000, 2, 40, 15, 18, 1, '위층은 침실, 아래층은 거실. 천장이 높아요.'],
    ['home_villa', '투룸 빌라', 'villa', 'korea', 260000000, 20000000, 800000, 200000000, 2, 45, 2, 18, 1, '조용한 골목의 투룸 빌라.'],
    ['home_apt_old', '하루주공 아파트 18평', 'apt', 'korea', 480000000, 50000000, 1200000, 300000000, 2, 59, 7, 22, 1, '재건축을 기다리는 오래된 아파트. 학교·시장 가까움.'],
    ['home_apt_25', '하루파크 신축 25평', 'apt', 'korea', 850000000, 50000000, 1800000, 500000000, 3, 84, 14, 28, 1, '커뮤니티 헬스장이 있는 신축 단지.'],
    ['home_apt_34', '리버뷰 34평', 'apt', 'korea', 1250000000, 100000000, 2800000, 700000000, 3, 112, 20, 34, 2, '거실 창으로 강이 보이는 국민 평형.'],
    ['home_apt_river', '한강 하이엔드 45평', 'apt', 'korea', 2800000000, 200000000, 6000000, 1500000000, 4, 148, 32, 44, 2, '강변 하이엔드 단지. 불꽃축제 명당.', { view: 'river' }],
    ['home_house_old', '마당 있는 구옥 단독주택', 'house', 'korea', 650000000, 30000000, 1300000, 350000000, 3, 99, 1, 30, 1, '작은 마당에 감나무. 반려견 키우기 좋아요.', { yard: true }],
    ['home_house_garden', '정원 있는 2층 주택', 'house', 'korea', 1400000000, 0, 0, 0, 4, 165, 2, 44, 2, '잔디 정원과 테라스. 대형견도 뛰어놀 수 있어요.', { yard: true }],
    ['home_house_lake', '호숫가 전원주택', 'house', 'korea', 980000000, 0, 0, 0, 3, 132, 2, 40, 2, '도시 외곽 호숫가. 겨울엔 집 앞 얼음낚시.', { yard: true, view: 'lake' }],
    ['home_penthouse', '스카이 펜트하우스', 'penthouse', 'korea', 6500000000, 0, 0, 0, 5, 280, 50, 70, 3, '도시 전체가 내려다보이는 최상층. 루프탑 수영장.', { view: 'city', pool: true }],
    ['home_ch_chalet', '알프스 통나무 샬레', 'house', 'switzerland', 1950000000, 0, 0, 0, 3, 140, 2, 40, 2, '창밖으로 만년설 봉우리. 벽난로가 있어요.', { view: 'mountain', fireplace: true }],
    ['home_ch_flat', '인터라켄 아파트', 'apt', 'switzerland', 0, 7800000, 2600000, 0, 2, 55, 3, 18, 1, '호수 사이 작은 마을의 월세 아파트.'],
    ['home_jp_mansion', '도쿄 원룸 맨션', 'oneroom', 'japan', 380000000, 2200000, 1100000, 0, 1, 25, 6, 9, 0, '역 근처 깔끔한 1K 맨션.'],
    ['home_jp_house', '교외 일본식 단독주택', 'house', 'japan', 620000000, 0, 0, 0, 3, 100, 2, 30, 1, '다다미방과 작은 정원.', { yard: true }],
    ['home_ca_cabin', '밴프 통나무 오두막', 'house', 'canada', 900000000, 0, 0, 0, 2, 90, 1, 28, 2, '숲속 오두막. 아침에 엘크가 지나가요.', { yard: true, fireplace: true }],
    ['home_ca_flat', '밴프 다운타운 아파트', 'apt', 'canada', 0, 2000000, 2000000, 0, 1, 50, 3, 14, 1, '워킹홀리데이 인기 월세 아파트.'],
    ['home_nz_lakehouse', '퀸스타운 호숫가 집', 'house', 'newzealand', 1300000000, 0, 0, 0, 3, 150, 2, 40, 2, '호수와 산이 한눈에. 데크에서 바비큐.', { yard: true, view: 'lake' }],
    ['home_nz_flat', '퀸스타운 셰어 플랫', 'apt', 'newzealand', 0, 1600000, 1500000, 0, 1, 30, 2, 10, 0, '여행자들과 함께 쓰는 플랫.'],
    ['home_no_fjord', '피오르 빨간 목조 주택', 'house', 'norway', 1100000000, 0, 0, 0, 3, 120, 2, 36, 1, '바닷가 빨간 집. 겨울밤 오로라 명당.', { view: 'fjord', aurora: true }],
    ['home_no_flat', '베르겐 항구 아파트', 'apt', 'norway', 0, 5000000, 2100000, 0, 1, 45, 4, 14, 0, '알록달록 항구가 보이는 월세 아파트.'],
    ['home_fr_studio', '샤모니 스튜디오', 'oneroom', 'france', 0, 3200000, 1600000, 0, 1, 28, 3, 10, 0, '몽블랑이 보이는 작은 스튜디오.'],
    ['home_fr_chalet', '샤모니 산장 아파트', 'apt', 'france', 980000000, 0, 0, 0, 2, 75, 3, 24, 1, '스키장까지 걸어서 5분.', { view: 'mountain' }],
  ].forEach((r) => {
    claim(r[0]);
    const o = { name: r[1], kind: r[2], country: r[3], price: r[4], deposit: r[5], rentMonthly: r[6], jeonse: r[7], rooms: r[8], area: r[9], floor: r[10],
      slots: r[11], parking: r[12], desc: r[13] };
    if (r[14]) for (const k in r[14]) o[k] = r[14][k];
    homes[r[0]] = o;
  });

  // =================================================================
  // 회사 companies (= 상장 주식, stocks 에 같은 id 로 있음)
  // =================================================================
  D.companies = {
    haneul_elec:   { name: '하늘전자', sector: 'tech', desc: '반도체·스마트폰을 만드는 국내 1위 전자 회사. 「루미」 스마트폰 제조사.' },
    nuri_soft:     { name: '누리소프트', sector: 'tech', desc: '메신저 「톡톡」과 지도 앱을 운영하는 IT 플랫폼 기업.' },
    bitgaram_bio:  { name: '빛가람바이오', sector: 'bio', desc: '항암 신약을 개발하는 바이오 기업. 임상 결과에 주가가 출렁여요.' },
    hana_medical:  { name: '하나메디컬', sector: 'bio', desc: '종합병원 체인 「사랑병원」과 의료기기 사업.' },
    hangang_bank:  { name: '한강금융', sector: 'finance', desc: '한강은행·한강증권을 거느린 금융 그룹. 배당이 넉넉해요.' },
    daeyang_motors:{ name: '대양자동차', sector: 'auto', desc: '「은하」 세단과 「산들」 SUV로 유명한 완성차 회사.' },
    matna_foods:   { name: '맛나식품', sector: 'food', desc: '라면·과자·음료를 만드는 식품 회사.' },
    byeolbit_ent:  { name: '별빛엔터', sector: 'entertainment', desc: '아이돌 그룹과 드라마를 만드는 엔터테인먼트 회사.' },
    pureun_energy: { name: '푸른에너지', sector: 'energy', desc: '주유소 체인과 태양광·수소 발전 사업.' },
    tunton_const:  { name: '튼튼건설', sector: 'construction', desc: '「하루파크」 아파트 브랜드를 짓는 건설사.' },
    haru_retail:   { name: '하루유통', sector: 'retail', desc: '하루마트·하루몰·24시 편의점을 운영하는 유통 그룹.' },
    gureum_air:    { name: '구름항공', sector: 'travel', desc: '국내 대표 항공사. 해외 노선과 면세점 사업.' },
    pixel_games:   { name: '픽셀게임즈', sector: 'game', desc: '힐링 게임 「섬마을 라이프」 개발사.' },
    bada_shipping: { name: '바다해운', sector: 'shipping', desc: '컨테이너선과 택배 물류를 운영하는 해운사.' },
    petlove:       { name: '펫러브', sector: 'retail', desc: '동물병원·펫샵·입양센터 「포근」 운영사.' },
    // 해외 도시의 관광청 사무실 (abroad.js office 문 data.company = '<나라>_tourism', 비상장)
    switzerland_tourism: { name: '인터라켄 관광청', sector: 'travel', country: 'switzerland', desc: '알프스 여행 안내와 워홀 일자리 소개.' },
    japan_tourism:       { name: '도쿄 관광 안내소', sector: 'travel', country: 'japan', desc: '관광 안내와 현지 아르바이트 소개.' },
    canada_tourism:      { name: '밴프 관광청', sector: 'travel', country: 'canada', desc: '국립공원 여행 안내와 시즌 일자리 소개.' },
    newzealand_tourism:  { name: '퀸스타운 관광청', sector: 'travel', country: 'newzealand', desc: '호수·트레킹 여행 안내와 워홀 일자리 소개.' },
    norway_tourism:      { name: '베르겐 관광청', sector: 'travel', country: 'norway', desc: '피오르·오로라 투어 안내와 일자리 소개.' },
    france_tourism:      { name: '샤모니 관광청', sector: 'travel', country: 'france', desc: '몽블랑 여행 안내와 스키 시즌 일자리 소개.' },
  };

  // 주식 stocks — price 원, beta 경기 민감도, vol 일간 변동성(표준편차), div 연 배당수익률
  D.stocks = {
    haneul_elec:    { name: '하늘전자', sector: 'tech', price: 78000, beta: 1.2, vol: 0.018, div: 0.020, company: 'haneul_elec' },
    nuri_soft:      { name: '누리소프트', sector: 'tech', price: 52000, beta: 1.3, vol: 0.024, div: 0.003, company: 'nuri_soft' },
    bitgaram_bio:   { name: '빛가람바이오', sector: 'bio', price: 186000, beta: 0.9, vol: 0.038, div: 0.0, company: 'bitgaram_bio' },
    hana_medical:   { name: '하나메디컬', sector: 'bio', price: 64000, beta: 0.5, vol: 0.015, div: 0.012, company: 'hana_medical' },
    hangang_bank:   { name: '한강금융', sector: 'finance', price: 71000, beta: 0.9, vol: 0.014, div: 0.055, company: 'hangang_bank' },
    daeyang_motors: { name: '대양자동차', sector: 'auto', price: 235000, beta: 1.1, vol: 0.019, div: 0.042, company: 'daeyang_motors' },
    matna_foods:    { name: '맛나식품', sector: 'food', price: 412000, beta: 0.4, vol: 0.011, div: 0.018, company: 'matna_foods' },
    byeolbit_ent:   { name: '별빛엔터', sector: 'entertainment', price: 48500, beta: 1.4, vol: 0.032, div: 0.004, company: 'byeolbit_ent' },
    pureun_energy:  { name: '푸른에너지', sector: 'energy', price: 128000, beta: 1.0, vol: 0.020, div: 0.035, company: 'pureun_energy' },
    tunton_const:   { name: '튼튼건설', sector: 'construction', price: 38500, beta: 1.3, vol: 0.022, div: 0.025, company: 'tunton_const' },
    haru_retail:    { name: '하루유통', sector: 'retail', price: 92000, beta: 0.8, vol: 0.015, div: 0.030, company: 'haru_retail' },
    gureum_air:     { name: '구름항공', sector: 'travel', price: 24500, beta: 1.5, vol: 0.025, div: 0.010, company: 'gureum_air' },
    pixel_games:    { name: '픽셀게임즈', sector: 'game', price: 156000, beta: 1.2, vol: 0.033, div: 0.008, company: 'pixel_games' },
    bada_shipping:  { name: '바다해운', sector: 'shipping', price: 21800, beta: 1.6, vol: 0.030, div: 0.060, company: 'bada_shipping' },
    petlove:        { name: '펫러브', sector: 'retail', price: 33500, beta: 0.7, vol: 0.021, div: 0.012, company: 'petlove' },
    byeol_chip:     { name: '별칩반도체', sector: 'tech', price: 198000, beta: 1.6, vol: 0.028, div: 0.010 },
    gureum_data:    { name: '구름데이터센터', sector: 'tech', price: 87000, beta: 1.4, vol: 0.026, div: 0.0 },
    jincell_pharma: { name: '진셀제약', sector: 'bio', price: 42000, beta: 0.8, vol: 0.035, div: 0.0 },
    mirae_insure:   { name: '미래생명보험', sector: 'finance', price: 58000, beta: 0.7, vol: 0.012, div: 0.065 },
    hangyeol_batt:  { name: '한결배터리', sector: 'energy', price: 315000, beta: 1.5, vol: 0.031, div: 0.003 },
    one_tire:       { name: '원타이어', sector: 'auto', price: 41000, beta: 1.0, vol: 0.017, div: 0.030 },
    siwon_bev:      { name: '시원음료', sector: 'food', price: 128000, beta: 0.5, vol: 0.013, div: 0.025 },
    melody_music:   { name: '멜로디뮤직', sector: 'entertainment', price: 27500, beta: 1.2, vol: 0.029, div: 0.005 },
    haeoreum_solar: { name: '해오름솔라', sector: 'energy', price: 18500, beta: 1.3, vol: 0.034, div: 0.0 },
    daegyo_const:   { name: '대교건설', sector: 'construction', price: 15200, beta: 1.4, vol: 0.026, div: 0.020 },
    baro_shop:      { name: '바로쇼핑', sector: 'retail', price: 56000, beta: 1.1, vol: 0.024, div: 0.0 },
    nalgae_tour:    { name: '날개투어', sector: 'travel', price: 31000, beta: 1.6, vol: 0.030, div: 0.015 },
    yongyong_games: { name: '용용게임즈', sector: 'game', price: 64000, beta: 1.3, vol: 0.036, div: 0.0 },
    pado_logistics: { name: '파도물류', sector: 'shipping', price: 47500, beta: 1.2, vol: 0.022, div: 0.035 },
  };

  // =================================================================
  // 경제 economy — 하루에 한 번 주가 갱신 권장:
  //   일간수익률 = (growth/365 + cycle) * beta + sectorDrift(이벤트) + N(0, vol)
  // events: prob = 매달 시작 확률, months = 지속, sectors = 지속 기간 동안 누적 영향(+0.15 = +15%)
  //         rate = 기준금리 변화, prices = 물가(가게 가격) 배율 변화, homes = 집값 변화, fx = 원화 환율 변화(+ = 원화 약세)
  // =================================================================
  D.economy = {
    baseGrowth: 0.021,        // 연 경제성장률
    interest: 0.025,          // 기준금리
    inflation: 0.021,         // 연 물가상승률 → 매달 가게 가격 소폭 상승
    unemployment: 0.031,
    marketReturn: 0.07,       // 주식시장 장기 연 기대수익률
    cycle: { periodMonths: 42, amplitude: 0.04 }, // 경기 순환(사인파)
    homeGrowth: 0.035,        // 집값 연 상승률 기본
    rateRange: [0.01, 0.05],
    fxVol: 0.004,             // 환율 일간 변동성
    newsLeadDays: 1,          // 신문·경제 채널이 이벤트를 하루 먼저 힌트
    events: [
      { id: 'rate_up', name: '기준금리 인상', desc: '물가를 잡기 위해 기준금리를 0.25%p 올렸어요.', prob: 0.06, months: 3, rate: 0.0025, homes: -0.03,
        sectors: { finance: 0.06, construction: -0.08, tech: -0.04, game: -0.05, bio: -0.06 } },
      { id: 'rate_down', name: '기준금리 인하', desc: '경기를 살리기 위해 기준금리를 0.25%p 내렸어요.', prob: 0.06, months: 3, rate: -0.0025, homes: 0.04,
        sectors: { finance: -0.04, construction: 0.08, tech: 0.05, bio: 0.06, game: 0.04 } },
      { id: 'export_boom', name: '수출 호조', desc: '수출이 역대 최대를 기록했어요.', prob: 0.05, months: 4,
        sectors: { tech: 0.08, auto: 0.10, shipping: 0.12, energy: 0.03 } },
      { id: 'chip_boom', name: '반도체 호황', desc: 'AI 서버 수요로 반도체 가격이 급등!', prob: 0.04, months: 6,
        sectors: { tech: 0.25 } },
      { id: 'chip_slump', name: '반도체 재고 쌓임', desc: '반도체 재고가 늘어 가격이 떨어지고 있어요.', prob: 0.03, months: 5,
        sectors: { tech: -0.18 } },
      { id: 'oil_spike', name: '국제 유가 급등', desc: '산유국 감산으로 기름값이 올라요. 주유비 상승!', prob: 0.04, months: 3, prices: 0.01, fuel: 0.15,
        sectors: { energy: 0.15, travel: -0.12, auto: -0.05, shipping: -0.06 } },
      { id: 'oil_drop', name: '국제 유가 하락', desc: '기름값이 내려 운전자들이 웃어요.', prob: 0.04, months: 3, fuel: -0.12,
        sectors: { energy: -0.10, travel: 0.08, shipping: 0.05 } },
      { id: 'drug_success', name: '신약 임상 성공', desc: '국산 신약이 임상 3상에 성공했어요.', prob: 0.03, months: 2,
        sectors: { bio: 0.30 }, stocks: { bitgaram_bio: 0.25 } },
      { id: 'drug_fail', name: '임상 중단 쇼크', desc: '기대를 모으던 신약 임상이 중단됐어요.', prob: 0.03, months: 2,
        sectors: { bio: -0.20 }, stocks: { jincell_pharma: -0.25 } },
      { id: 'hallyu', name: '한류 열풍', desc: '드라마와 아이돌이 세계에서 인기! 관광객도 늘어요.', prob: 0.04, months: 4,
        sectors: { entertainment: 0.25, travel: 0.06, food: 0.05, retail: 0.04 } },
      { id: 'game_hit', name: '대작 게임 흥행', desc: '국산 게임이 글로벌 1위를 기록했어요.', prob: 0.04, months: 3,
        sectors: { game: 0.25, tech: 0.02 } },
      { id: 'freight_surge', name: '해운 운임 급등', desc: '물류 대란으로 컨테이너 운임이 치솟았어요.', prob: 0.03, months: 4, prices: 0.01,
        sectors: { shipping: 0.30, retail: -0.04 } },
      { id: 'realty_reg', name: '부동산 규제 강화', desc: '대출 규제가 강화됐어요. 주택담보대출 한도 축소.', prob: 0.04, months: 6, homes: -0.06, ltv: -0.1,
        sectors: { construction: -0.12, finance: -0.03 } },
      { id: 'realty_supply', name: '주택 공급 확대', desc: '신도시 공급 계획 발표! 건설사 수주 기대.', prob: 0.04, months: 6, homes: -0.02,
        sectors: { construction: 0.12 } },
      { id: 'realty_boom', name: '집값 상승세', desc: '아파트 거래가 늘며 집값이 오르고 있어요.', prob: 0.04, months: 6, homes: 0.08,
        sectors: { construction: 0.06, finance: 0.03 } },
      { id: 'travel_peak', name: '여행 성수기', desc: '연휴를 맞아 해외여행 수요가 폭발! 항공권도 비싸져요.', prob: 0.06, months: 2, flight: 0.25,
        sectors: { travel: 0.12, retail: 0.03 } },
      { id: 'pandemic', name: '감염병 유행', desc: '감염병이 퍼져 외출이 줄었어요. 마스크 필수.', prob: 0.01, months: 6, crowd: 0.5,
        sectors: { travel: -0.35, entertainment: -0.15, bio: 0.20, game: 0.15, retail: 0.05, all: -0.08 } },
      { id: 'recession', name: '경기 침체', desc: '소비가 줄고 실업이 늘고 있어요. 알바 자리도 줄어요.', prob: 0.02, months: 8, jobs: -0.2,
        sectors: { all: -0.15, food: 0.05 } },
      { id: 'won_weak', name: '원화 약세', desc: '환율이 올랐어요. 해외여행은 비싸지고 수출은 유리.', prob: 0.04, months: 3, fx: 0.06,
        sectors: { auto: 0.06, tech: 0.04, travel: -0.08 } },
      { id: 'won_strong', name: '원화 강세', desc: '환율이 내려 해외여행·직구가 저렴해요.', prob: 0.04, months: 3, fx: -0.05,
        sectors: { travel: 0.07, auto: -0.04 } },
      { id: 'ev_subsidy', name: '전기차 보조금 확대', desc: '전기차 보조금이 늘어 EV 가격이 내려가요.', prob: 0.03, months: 6, carEv: -0.08,
        sectors: { auto: 0.06, energy: 0.06 }, stocks: { hangyeol_batt: 0.15 } },
      { id: 'car_recall', name: '대규모 리콜', desc: '자동차 결함으로 대규모 리콜이 발표됐어요.', prob: 0.02, months: 2,
        sectors: { auto: -0.10 }, stocks: { daeyang_motors: -0.08 } },
      { id: 'consumer_coupon', name: '소비 쿠폰 지급', desc: '정부가 소비 쿠폰을 나눠 줘요. 마트·식당 북적!', prob: 0.02, months: 2, cash: 150000,
        sectors: { retail: 0.08, food: 0.06 } },
      { id: 'hacking', name: '대형 해킹 사고', desc: '금융권 해킹으로 보안 우려가 커졌어요.', prob: 0.02, months: 2,
        sectors: { finance: -0.08, tech: 0.03 } },
      { id: 'heatwave', name: '기록적 폭염', desc: '전력 수요 급증! 에어컨·아이스크림이 불티나게 팔려요.', prob: 0.15, months: 1, season: 'summer',
        sectors: { energy: 0.06, food: 0.04 } },
      { id: 'coldwave', name: '북극 한파', desc: '영하 15도 한파. 얼음낚시 시즌이 길어져요.', prob: 0.15, months: 1, season: 'winter',
        sectors: { energy: 0.05, retail: 0.02 } },
    ],
  };

  // =================================================================
  // 직업 jobs — 알바 wage = 시급(원), 회사 wage = 인턴 월급(원, levels 참고), 해외 wage = 시급(원 환산)
  // hours [시작, 끝] (끝 < 시작 이면 다음 날까지 야간), days 근무 요일(0=일)
  // =================================================================
  const MIN = 10320; // 2026년 최저시급
  const WD = [1, 2, 3, 4, 5], WE = [0, 6], ALLD = [0, 1, 2, 3, 4, 5, 6];
  const LEVEL_NAMES = ['인턴', '사원', '대리', '과장', '차장', '부장', '임원'];
  const LEVEL_MUL = [0.75, 1.0, 1.25, 1.55, 1.85, 2.25, 3.6];
  const LEVEL_DAYS = [0, 60, 240, 360, 480, 600, 900];       // 이전 직급에서 근무해야 하는 일수
  const LEVEL_PERF = [0, 60, 65, 70, 75, 80, 88];            // 최근 평균 성과(미니게임 점수 %)
  // base = 사원 월급
  const levels = (base, extraNeeds) => LEVEL_NAMES.map((n, i) => {
    const o = { name: n, wage: Math.round(base * LEVEL_MUL[i] / 10000) * 10000, days: LEVEL_DAYS[i], perf: LEVEL_PERF[i] };
    if (extraNeeds && extraNeeds[i]) o.need = extraNeeds[i];
    return o;
  });
  const jobs = D.jobs = {};
  function addJob(id, o) { claim(id); jobs[id] = o; }
  // 알바 [id, 이름, place, 시급, hours, game, uniform, desc, req?, extra?]
  [
    ['pt_mart_cashier', '마트 계산원', 'mart', MIN, [10, 18], 'cashier', 'uni_mart_green', '하루마트 계산대에서 바코드를 찍어요.'],
    ['pt_mart_shelf', '마트 진열 스태프', 'mart', MIN + 300, [7, 13], 'shelf', 'uni_mart_green', '아침 일찍 상품을 진열해요.'],
    ['pt_conv_day', '편의점 주간 알바', 'conv', MIN, [9, 17], 'cashier', 'uni_conv_blue', '계산·택배 접수·물건 채우기.'],
    ['pt_conv_night', '편의점 야간 알바', 'conv', Math.round(MIN * 1.5), [22, 6], 'cashier', 'uni_conv_blue', '야간 수당 1.5배. 졸음 주의!', null, { night: true }],
    ['pt_cafe', '카페 바리스타', 'cafe', MIN + 500, [8, 15], 'barista', 'uni_cafe_brown', '커피 내리고 디저트 담기.', null, { bonusCert: { cert_barista: 0.1 } }],
    ['pt_bakery', '베이커리 판매원', 'bakery', MIN, [7, 14], 'cashier', 'uni_cafe_brown', '갓 구운 빵 포장과 계산. 남은 빵 하나 득템!', null, { perk: 'bread' }],
    ['pt_restaurant_serve', '식당 홀 서빙', 'restaurant', MIN + 700, [11, 20], 'serve', 'uni_server_black', '점심·저녁 피크 타임 서빙. 식사 제공.', null, { perk: 'meal' }],
    ['pt_restaurant_kitchen', '주방 보조', 'restaurant', MIN + 1200, [10, 19], 'cook', 'uni_chef_white', '재료 손질과 설거지. 요리 스킬 +.', null, { perk: 'meal' }],
    ['pt_bunsik', '분식집 조리', 'restaurant', MIN + 500, [11, 20], 'cook', 'uni_chef_white', '떡볶이 휘휘, 김밥 돌돌.', null, { perk: 'meal' }],
    ['pt_delivery', '배달 라이더', 'restaurant', 14000, [17, 23], 'delivery', 'uni_delivery_orange', '건당 수수료 포함 평균 시급. 비 오는 날 할증!', { cert: ['cert_driver'] }, { rainBonus: 0.3 }],
    ['pt_gym_desk', '헬스장 데스크', 'gym', MIN, [14, 22], 'reception', 'uni_trainer_black', '회원 출입 관리. 근무 후 운동 무료!', null, { perk: 'gym' }],
    ['pt_trainer', '퍼스널 트레이너', 'gym', 30000, [18, 22], 'fitness', 'uni_trainer_black', '1:1 PT 수업. 시급이 높아요.', { cert: ['cert_trainer'], skill: { fitness: 50 } }],
    ['pt_hospital_desk', '병원 접수 보조', 'hospital', MIN + 300, [9, 18], 'reception', 'uni_staff_navy', '환자 접수와 안내.', { edu: 'high' }],
    ['pt_hospital_clean', '병원 미화', 'hospital', MIN, [6, 12], 'clean', 'uni_staff_navy', '병실과 복도를 깨끗하게.'],
    ['pt_library', '도서관 사서 보조', 'library', MIN, [10, 17], 'library', 'uni_staff_navy', '반납 도서 정리. 쉬는 시간에 책 읽기 가능.', null, { perk: 'read' }],
    ['pt_cinema_ticket', '영화관 매표·검표', 'cinema', MIN, [13, 22], 'ticket', 'uni_cinema_red', '표 확인과 상영관 안내. 무료 관람 쿠폰!', null, { perk: 'movie' }],
    ['pt_cinema_snack', '영화관 매점', 'cinema', MIN, [13, 22], 'cashier', 'uni_cinema_red', '팝콘 튀기고 음료 따르기.'],
    ['pt_gas', '주유소 주유원', 'gas', MIN + 500, [8, 17], 'fuel', 'uni_gas_yellow', '셀프가 아닌 주유소 주유원. 세차 서비스도.'],
    ['pt_karaoke', '노래방 카운터', 'karaoke', MIN, [18, 2], 'clean', 'uni_staff_navy', '방 정리와 시간 추가 안내.', null, { night: true }],
    ['pt_pcbang', 'PC방 알바', 'pcbang', MIN, [14, 22], 'cashier', 'uni_staff_navy', '음식 조리·자리 정리. 쉬는 시간 게임 무료.', null, { perk: 'pc' }],
    ['pt_hair', '미용실 스태프', 'hair', MIN, [10, 19], 'clean', 'uni_server_black', '샴푸·바닥 정리. 무료 커트!', null, { perk: 'haircut' }],
    ['pt_lifeguard', '워터파크 안전요원', 'waterpark', 13500, [9, 18], 'lifeguard', 'uni_lifeguard_red', '여름 한정. 구조 자격증 필수.', { cert: ['cert_lifeguard'] }, { season: ['summer'] }],
    ['pt_amuse', '놀이공원 어트랙션 크루', 'amuse', MIN + 300, [10, 20], 'ticket', 'uni_staff_navy', '탑승 안내와 안전바 확인.', null, { perk: 'ride' }],
    ['pt_post_sort', '우체국 소포 분류', 'post', MIN + 800, [6, 12], 'shelf', 'uni_post_orange', '소포를 지역별로 분류해요. 명절엔 두 배로 바빠요.'],
    ['pt_post_delivery', '우편 집배 보조', 'post', MIN + 1500, [9, 16], 'delivery', 'uni_post_orange', '오토바이로 우편물 배달.', { cert: ['cert_driver'] }],
    ['pt_bar', '바텐더', 'bar', MIN + 2000, [19, 3], 'barista', 'uni_bar_black', '칵테일 만들고 손님과 대화. 만 19세 이상.', { age: 19 }, { night: true }],
    ['pt_clothes', '옷가게 판매원', 'clothes', MIN + 300, [11, 20], 'sales', 'uni_server_black', '코디 추천. 직원 할인 30%!', null, { perk: 'discount_clothes' }],
    ['pt_mall_clean', '쇼핑몰 미화', 'mall', MIN, [6, 12], 'clean', 'uni_staff_navy', '개장 전 쇼핑몰 청소.'],
    ['pt_adopt', '입양센터 돌봄 봉사·알바', 'adopt', MIN, [10, 16], 'clean', 'uni_vet_green', '강아지·고양이 밥 주고 산책시키기. 돌봄 스킬 +.'],
    ['pt_observatory', '전망대 안내원', 'observatory', MIN + 300, [12, 21], 'guide', 'uni_staff_navy', '관광객에게 도시 명소를 설명해요. 영어 가능하면 +.', { skill: { english: 10 } }],
    ['pt_airport', '공항 안내 데스크', 'airport', MIN + 1500, [7, 16], 'reception', 'uni_staff_navy', '외국인 여행객 안내. 영어 필수.', { skill: { english: 30 } }],
    ['pt_tutor', '수학 과외', 'school', 30000, [18, 21], 'typing', null, '중학생 수학 과외. 대학교 졸업 필요.', { edu: 'univ' }],
    ['pt_fishing_boat', '낚싯배 갑판원', 'boat', MIN + 2500, [5, 13], 'fishing', 'uni_fisher_yellow', '새벽 낚싯배에서 손님 채비를 도와요. 남는 시간에 낚시 가능!', { skill: { fishing: 15 } }, { perk: 'fish' }],
    ['pt_motors_wash', '자동차 전시장 세차', 'motors', MIN, [9, 15], 'clean', 'uni_staff_navy', '전시차를 반짝반짝.'],
    ['pt_realty', '부동산 사무 보조', 'realty', MIN, [10, 18], 'typing', null, '매물 정리와 전단지 제작.'],
    ['pt_stationery', '문구점 계산원', 'stationery', MIN, [13, 20], 'cashier', null, '학생들 하교 시간엔 바빠요.'],
    ['pt_police_desk', '경찰서 민원 보조', 'police', MIN + 500, [9, 18], 'reception', null, '분실물 접수와 민원 안내를 도와요.'],
    ['pt_police_patrol', '자율방범대 야간 순찰', 'police', MIN + 1500, [19, 23], 'guide', null, '경찰관과 함께 동네 골목을 순찰해요.'],
    ['pt_army_trainer', '예비군 훈련 조교', 'military', MIN + 3000, [8, 17], 'guide', null, '예비군 훈련장에서 사격·안전 교육을 도와요.', { skill: { fitness: 10 } }],
    ['pt_army_cook', '부대 취사 보조', 'military', MIN + 1000, [5, 12], 'cook', null, '장병들 아침·점심 식사를 준비해요.'],
    ['pt_army_guard', '부대 시설 경비', 'military', MIN + 2000, [22, 4], 'guide', null, '밤새 부대 정문과 담장을 지켜요. 야간 수당 포함.'],
  ].forEach((r) => {
    const o = { name: r[1], kind: 'parttime', place: r[2], wage: r[3], hours: r[4], game: r[5], desc: r[7], days: r[9] && r[9].days || ALLD };
    if (r[6]) o.uniform = r[6];
    if (r[8]) o.req = r[8];
    if (r[9]) for (const k in r[9]) if (k !== 'days') o[k] = r[9][k];
    addJob(r[0], o);
  });
  // 회사 [id, 이름, company, place, 사원월급, game, req, desc, uniform?, extraNeeds?]
  [
    ['co_haneul_dev', '하늘전자 소프트웨어 개발자', 'haneul_elec', 'office', 4400000, 'coding', { edu: 'univ', skill: { coding: 30 } }, '스마트폰 운영체제와 앱을 개발해요.'],
    ['co_haneul_semi', '하늘전자 반도체 공정 엔지니어', 'haneul_elec', 'office', 4600000, 'typing', { edu: 'univ', cert: ['cert_info'] }, '반도체 생산 라인 데이터를 분석해요. 호황기 성과급 ↑.'],
    ['co_haneul_admin', '하늘전자 경영지원 사무직', 'haneul_elec', 'office', 3600000, 'typing', { edu: 'college', cert: ['cert_computer'] }, '문서·회계·인사 업무.'],
    ['co_nuri_dev', '누리소프트 앱 개발자', 'nuri_soft', 'office', 4000000, 'coding', { edu: 'college', skill: { coding: 20 } }, '메신저 「톡톡」 기능 개발. 자율 출근.'],
    ['co_nuri_design', '누리소프트 UI 디자이너', 'nuri_soft', 'office', 3600000, 'design', { edu: 'college', skill: { design: 25 } }, '앱 화면과 아이콘 디자인.'],
    ['co_bank_teller', '한강은행 창구 직원', 'hangang_bank', 'bank', 3800000, 'cashier', { edu: 'college', cert: ['cert_accounting'] }, '예금·대출 상담. 직원 대출 금리 우대.', 'uni_staff_navy'],
    ['co_bank_analyst', '한강증권 투자 분석가', 'hangang_bank', 'office', 4800000, 'typing', { edu: 'univ', skill: { finance: 40 }, cert: ['cert_english'] }, '기업 분석 보고서 작성. 주식 정보 정확도 ↑.'],
    ['co_auto_sales', '대양자동차 영업 사원', 'daeyang_motors', 'motors', 3300000, 'sales', { edu: 'high', cert: ['cert_driver'] }, '차를 팔면 판매 수당! 자사 차량 직원 할인 15%.'],
    ['co_auto_design', '대양자동차 차량 디자이너', 'daeyang_motors', 'office', 4200000, 'design', { edu: 'univ', cert: ['cert_design'] }, '다음 세대 SUV의 외관을 그려요.'],
    ['co_food_marketing', '맛나식품 마케터', 'matna_foods', 'office', 3500000, 'sales', { edu: 'univ' }, '신제품 라면 광고 기획.'],
    ['co_food_rnd', '맛나식품 메뉴 개발 연구원', 'matna_foods', 'office', 3700000, 'cook', { edu: 'college', cert: ['cert_cook'] }, '새 과자·간편식 레시피 개발.'],
    ['co_ent_planner', '별빛엔터 공연 기획자', 'byeolbit_ent', 'office', 3300000, 'design', { edu: 'college' }, '콘서트 무대와 팬미팅 기획. 공연 무료 관람.'],
    ['co_energy_eng', '푸른에너지 설비 엔지니어', 'pureun_energy', 'office', 4300000, 'typing', { edu: 'univ', skill: { typing: 20 } }, '태양광 발전소 설비 관리.'],
    ['co_const_site', '튼튼건설 현장 관리자', 'tunton_const', 'office', 4100000, 'typing', { edu: 'college' }, '아파트 공사 현장 일정·안전 관리. 자사 아파트 분양 우선권.'],
    ['co_retail_manager', '하루유통 매장 관리자', 'haru_retail', 'mart', 3200000, 'shelf', { edu: 'high', exp: { pt_mart_cashier: 30 } }, '하루마트 매장 운영. 마트 알바 경력 30일 필요.', 'uni_mart_green'],
    ['co_air_crew', '구름항공 객실 승무원', 'gureum_air', 'airport', 3600000, 'serve', { edu: 'college', cert: ['cert_english'] }, '세계를 누비는 승무원. 직원 항공권 90% 할인.', 'uni_crew_navy'],
    ['co_air_ground', '구름항공 지상직', 'gureum_air', 'airport', 3200000, 'reception', { edu: 'college', skill: { english: 25 } }, '탑승 수속과 수하물 안내.', 'uni_staff_navy'],
    ['co_pixel_dev', '픽셀게임즈 게임 프로그래머', 'pixel_games', 'office', 4200000, 'coding', { edu: 'college', skill: { coding: 35 } }, '「섬마을 라이프」 업데이트 개발.'],
    ['co_pixel_art', '픽셀게임즈 그래픽 아티스트', 'pixel_games', 'office', 3600000, 'design', { edu: 'college', skill: { design: 30 } }, '캐릭터와 배경 그리기.'],
    ['co_ship_logistics', '바다해운 물류 관리', 'bada_shipping', 'office', 3800000, 'delivery', { edu: 'college', cert: ['cert_driver'] }, '항구 컨테이너와 택배 일정 관리.'],
    ['co_nurse', '사랑병원 간호사', 'hana_medical', 'hospital', 3900000, 'nurse', { edu: 'univ', cert: ['cert_nurse'] }, '3교대 간호사. 야간 수당 별도.', 'uni_nurse_sky'],
    ['co_vet', '포근 동물병원 수의사', 'petlove', 'adopt', 4500000, 'vet', { edu: 'univ', cert: ['cert_vet'] }, '반려동물 진료. 내 반려동물 진료비 무료.', 'uni_vet_green'],
    ['co_petlove_staff', '펫러브 펫샵 매니저', 'petlove', 'adopt', 2900000, 'sales', { edu: 'high', exp: { pt_adopt: 20 } }, '용품 판매와 입양 상담.', 'uni_vet_green'],
  ].forEach((r) => {
    const o = { name: r[1], kind: 'company', company: r[2], place: r[3], wage: 0, hours: [9, 18], days: WD, req: r[6], game: r[5], desc: r[7],
      levels: levels(r[4], r[9]) };
    o.wage = o.levels[0].wage;
    if (r[8]) o.uniform = r[8];
    addJob(r[0], o);
  });
  // 해외 [id, 이름, country, place, 시급(원), hours, game, req, desc, uniform?, season?]
  [
    ['ab_ch_ski', '스위스 스키 강사', 'switzerland', 'abroad', 41000, [9, 16], 'ski', { cert: ['cert_ski'], skill: { english: 20 } }, '알프스 슬로프에서 초보자 강습.', 'uni_ski_red', ['winter']],
    ['ab_ch_hotel', '산악 호텔 서빙', 'switzerland', 'abroad', 36000, [7, 15], 'serve', { skill: { english: 15 } }, '해발 2000m 호텔 레스토랑.', 'uni_server_black'],
    ['ab_jp_cafe', '도쿄 카페 점원', 'japan', 'abroad', 11500, [8, 16], 'barista', { skill: { japanese: 20 } }, '골목 카페에서 라테 아트.', 'uni_cafe_brown'],
    ['ab_jp_conv', '일본 편의점 알바', 'japan', 'abroad', 11000, [9, 17], 'cashier', { skill: { japanese: 15 } }, '도시락 데우기와 계산.', 'uni_conv_blue'],
    ['ab_jp_ryokan', '온천 료칸 스태프', 'japan', 'abroad', 12000, [15, 22], 'clean', { skill: { japanese: 10 } }, '다다미방 정리와 손님 맞이. 퇴근 후 온천 무료.'],
    ['ab_ca_guide', '밴프 국립공원 가이드', 'canada', 'abroad', 22000, [9, 17], 'guide', { skill: { english: 35 } }, '호수와 빙하 트레킹 안내.', 'uni_guide_khaki'],
    ['ab_ca_ski', '스키 리조트 리프트 요원', 'canada', 'abroad', 17500, [8, 16], 'ski', { skill: { english: 15 } }, '리프트 탑승 안내. 시즌 패스 무료.', 'uni_ski_red', ['winter']],
    ['ab_nz_fishing', '퀸스타운 낚시 가이드', 'newzealand', 'abroad', 21000, [6, 14], 'fishing', { skill: { fishing: 30, english: 20 } }, '호수 송어 낚시 투어 안내.', 'uni_guide_khaki'],
    ['ab_nz_farm', '키위 농장 수확', 'newzealand', 'abroad', 19500, [7, 15], 'shelf', {}, '워킹홀리데이 단골 알바. 골드키위 수확·선별.'],
    ['ab_no_fishing', '노르웨이 연어 어선 선원', 'norway', 'abroad', 30000, [5, 13], 'fishing', { skill: { fishing: 25 } }, '피오르 바다에서 대구·연어잡이.', 'uni_fisher_yellow'],
    ['ab_no_aurora', '오로라 투어 가이드', 'norway', 'abroad', 28000, [20, 2], 'guide', { skill: { english: 30 } }, '겨울밤 오로라 명소로 손님을 안내.', 'uni_guide_khaki', ['winter']],
    ['ab_fr_bakery', '샤모니 빵집 점원', 'france', 'abroad', 18600, [6, 13], 'cook', { skill: { english: 10, cooking: 15 } }, '새벽에 크루아상을 굽고 팔아요.', 'uni_chef_white'],
    ['ab_fr_ski', '스키 렌탈숍 직원', 'france', 'abroad', 18600, [8, 17], 'sales', { skill: { english: 15 } }, '부츠 사이즈 맞추고 스키 대여.', null, ['winter']],
  ].forEach((r) => {
    const o = { name: r[1], kind: 'abroad', country: r[2], place: r[3], wage: r[4], hours: r[5], game: r[6], req: r[7], desc: r[8], days: [1, 2, 3, 4, 5, 6] };
    o.req.visa = 'working_holiday';
    if (r[9]) o.uniform = r[9];
    if (r[10]) o.season = r[10];
    addJob(r[0], o);
  });

  // =================================================================
  // 해외 나라 countries — rate: 현지 화폐 1 = 원, flight: 편도 이코노미(원), hours: 비행시간
  // mountain: 등산(높이 m, 등산로 km, 왕복 게임 시간), cablecar: 정상 근처까지 (price 원, 왕복)
  // foods/jobs/homes 는 id 참조, menu = menus 키, tz = 한국과 시차(시간), seasonShift 6 = 남반구
  // =================================================================
  D.countries = {
    switzerland: {
      name: '스위스', flag: '🇨🇭', city: '인터라켄', currency: { code: 'CHF', name: '프랑' }, rate: 1660, flight: 1150000, hours: 13.5, tz: -8,
      lang: { name: '독일어', hello: 'Grüezi! (그뤼에치)', thanks: 'Merci vilmal! (메르시 빌말)' },
      mountain: { name: '융프라우', height: 4158, trailKm: 9, hours: 6, start: 1034, desc: '만년설로 덮인 알프스의 여왕. 산악 열차 대신 케이블카와 트레일로.' },
      cablecar: { name: '아이거 글레처 곤돌라', price: 150000, minutes: 15, top: 2320, desc: '빙하가 내려다보이는 곤돌라.' },
      sights: ['호수 유람선', '패러글라이딩 언덕', '빙하 전망대'], foods: ['ch_fondue', 'ch_raclette', 'ch_rosti', 'ch_hot_choco', 'ch_chocolate', 'ch_cheese'],
      jobs: ['ab_ch_ski', 'ab_ch_hotel'], homes: ['home_ch_chalet', 'home_ch_flat'], menu: 'abroad_switzerland', priceLevel: 1.8,
      visa: { type: 'working_holiday', ageMax: 30, months: 12, cost: 120000 }, terrain: { lake: true, glacier: true, snowLine: 2500 },
    },
    japan: {
      name: '일본', flag: '🇯🇵', city: '도쿄 · 후지산 가와구치코', currency: { code: 'JPY', name: '엔' }, rate: 9.4, flight: 280000, hours: 2.5, tz: 0,
      lang: { name: '일본어', hello: 'こんにちは! (곤니치와)', thanks: 'ありがとう! (아리가토)' },
      mountain: { name: '후지산', height: 3776, trailKm: 7.5, hours: 7, start: 2305, desc: '7~9월에만 정상 등반 가능. 해돋이(고라이코)가 명물.', openMonths: [7, 8, 9] },
      cablecar: { name: '호수 전망 로프웨이', price: 9000, minutes: 3, top: 1075, desc: '호수와 후지산을 한눈에.' },
      sights: ['온천 거리', '벚꽃 터널', '골목 라멘집'], foods: ['jp_ramen', 'jp_sushi', 'jp_onigiri', 'jp_takoyaki', 'jp_matcha_sweets', 'jp_senbei'],
      jobs: ['ab_jp_cafe', 'ab_jp_conv', 'ab_jp_ryokan'], homes: ['home_jp_mansion', 'home_jp_house'], menu: 'abroad_japan', priceLevel: 0.9,
      visa: { type: 'working_holiday', ageMax: 30, months: 12, cost: 0 }, terrain: { lake: true, onsen: true },
    },
    canada: {
      name: '캐나다', flag: '🇨🇦', city: '밴프', currency: { code: 'CAD', name: '캐나다 달러' }, rate: 1010, flight: 1050000, hours: 11, tz: -16,
      lang: { name: '영어', hello: 'Hello! (헬로)', thanks: 'Thanks, eh! (땡스)' },
      mountain: { name: '설퍼산', height: 2451, trailKm: 5.5, hours: 4, start: 1380, desc: '로키산맥 전망. 정상 산책로에서 산양을 만날지도.' },
      cablecar: { name: '로키 스카이 곤돌라', price: 85000, minutes: 8, top: 2281, desc: '로키산맥 360도 파노라마.' },
      sights: ['에메랄드 호수 카누', '온천 풀', '엘크 관찰'], foods: ['ca_poutine', 'ca_pancake', 'ca_butter_tart', 'ca_maple_syrup', 'ca_smoked_salmon'],
      jobs: ['ab_ca_guide', 'ab_ca_ski'], homes: ['home_ca_cabin', 'home_ca_flat'], menu: 'abroad_canada', priceLevel: 1.3,
      visa: { type: 'working_holiday', ageMax: 35, months: 12, cost: 360000 }, terrain: { lake: true, forest: true },
    },
    newzealand: {
      name: '뉴질랜드', flag: '🇳🇿', city: '퀸스타운', currency: { code: 'NZD', name: '뉴질랜드 달러' }, rate: 830, flight: 1100000, hours: 12.5, tz: 3,
      seasonShift: 6,
      lang: { name: '영어 · 마오리어', hello: 'Kia ora! (키아 오라)', thanks: 'Cheers! (치어스)' },
      mountain: { name: '벤 로몬드', height: 1748, trailKm: 11, hours: 7, start: 320, desc: '호수와 리마커블스 산맥이 한눈에 보이는 봉우리.' },
      cablecar: { name: '퀸스타운 언덕 곤돌라', price: 62000, minutes: 10, top: 790, desc: '전망대에서 루지와 번지점프!' },
      sights: ['호수 증기선', '번지점프 다리', '루지 트랙'], foods: ['nz_meat_pie', 'nz_fish_chips', 'nz_pavlova', 'nz_manuka_honey', 'nz_kiwi_box'],
      jobs: ['ab_nz_fishing', 'ab_nz_farm'], homes: ['home_nz_lakehouse', 'home_nz_flat'], menu: 'abroad_newzealand', priceLevel: 1.2,
      visa: { type: 'working_holiday', ageMax: 30, months: 12, cost: 420000 }, terrain: { lake: true, sheep: true },
    },
    norway: {
      name: '노르웨이', flag: '🇳🇴', city: '베르겐', currency: { code: 'NOK', name: '크로네' }, rate: 132, flight: 1250000, hours: 15, tz: -8,
      lang: { name: '노르웨이어', hello: 'Hei! (하이)', thanks: 'Takk! (탁)' },
      mountain: { name: '울리켄', height: 643, trailKm: 4, hours: 3, start: 10, desc: '베르겐 일곱 산 중 가장 높은 봉우리. 피오르 전망.' },
      cablecar: { name: '울리켄 케이블카', price: 48000, minutes: 5, top: 643, desc: '항구 도시와 바다가 발아래.' },
      sights: ['피오르 크루즈', '알록달록 부두 거리', '오로라 언덕'], foods: ['no_salmon_plate', 'no_fish_soup', 'no_waffle', 'no_cinnamon_bun', 'no_brown_cheese'],
      jobs: ['ab_no_fishing', 'ab_no_aurora'], homes: ['home_no_fjord', 'home_no_flat'], menu: 'abroad_norway', priceLevel: 1.7,
      visa: { type: 'working_holiday', ageMax: 30, months: 12, cost: 0 }, terrain: { fjord: true, aurora: true, sea: true },
    },
    france: {
      name: '프랑스', flag: '🇫🇷', city: '샤모니몽블랑', currency: { code: 'EUR', name: '유로' }, rate: 1560, flight: 1080000, hours: 14, tz: -8,
      lang: { name: '프랑스어', hello: 'Bonjour! (봉주르)', thanks: 'Merci! (메르시)' },
      mountain: { name: '몽블랑', height: 4808, trailKm: 12, hours: 10, start: 1035, desc: '서유럽 최고봉. 정상은 전문 장비 필수(아이젠).', needs: ['crampons'] },
      cablecar: { name: '에귀 전망 케이블카', price: 120000, minutes: 20, top: 3842, desc: '해발 3842m 전망대까지 단숨에.' },
      sights: ['빙하 동굴', '알프스 마을 시장', '패러글라이딩'], foods: ['fr_crepe', 'fr_tartiflette', 'fr_jambon_beurre', 'fr_croissant', 'fr_macaron_box', 'fr_wine_local'],
      jobs: ['ab_fr_bakery', 'ab_fr_ski'], homes: ['home_fr_studio', 'home_fr_chalet'], menu: 'abroad_france', priceLevel: 1.5,
      visa: { type: 'working_holiday', ageMax: 30, months: 12, cost: 99000 }, terrain: { glacier: true, snowLine: 2800 },
    },
  };
  D.flight = { bizMul: 3.5, firstMul: 7, baggageKg: 23, extraBagFee: 150000, jetlagPerHour: 0.5 }; // 비즈니스·퍼스트 배율

  // =================================================================
  // 축제·행사 festivals — month 1~12, day(없으면 그 달 내내), days(기간 일수)
  // effect: discount {store/cat: 할인율}, special [아이템 id], deco 장식 키, crowd NPC 배율, mood 하루 기분,
  //         event 연출 키, money 보너스, closed [쉬는 실내 종류], price {item: 배율}
  // =================================================================
  D.festivals = {
    korea: [
      { month: 1, day: 1, days: 1, name: '새해 해돋이', desc: '전망대와 산 정상에서 새해 첫 해를 봐요.', effect: { event: 'sunrise', crowd: 1.5, mood: 10, special: ['tteokguk'], place: 'observatory' } },
      { month: 1, day: 28, days: 3, name: '설날', desc: '떡국 먹고 한 살 더! 세뱃돈과 윷놀이.', effect: { deco: 'hanbok', special: ['rice_cake_soup', 'gift_fruit', 'gift_ham', 'yut_set', 'new_year_envelope', 'kite'], money: 100000, closed: ['bank', 'post', 'office'], crowd: 0.6, discount: { gift: 0.1 } } },
      { month: 2, day: 12, days: 1, name: '정월대보름', desc: '부럼 깨고 쥐불놀이. 견과류를 먹으면 한 해 건강!', effect: { special: ['peanuts', 'nuts_daily'], event: 'moon', mood: 5, health: 3 } },
      { month: 2, day: 14, days: 1, name: '발렌타인데이', desc: '좋아하는 사람에게 초콜릿을.', effect: { special: ['chocolate_box', 'chocolate_baking'], deco: 'hearts', discount: { chocolate_box: 0.1 } } },
      { month: 3, day: 14, days: 1, name: '화이트데이', desc: '사탕으로 마음 전하기.', effect: { special: ['candy', 'macaron', 'bouquet_rose'], deco: 'hearts' } },
      { month: 3, name: '봄맞이 꽃시장', desc: '쇼핑몰 꽃집과 마트에 화분이 가득. 이사 시즌.', effect: { discount: { gift: 0.15, furniture: 0.1 }, special: ['potted_plant', 'picnic_mat'] } },
      { month: 4, day: 1, days: 14, name: '벚꽃축제', desc: '강변 벚꽃길에 포장마차와 버스킹. 밤 벚꽃 조명.', effect: { deco: 'cherry', event: 'blossom_lights', crowd: 2.0, mood: 8, special: ['picnic_mat', 'kimbap'], stalls: ['hotteok', 'odeng_skewer', 'amuse_churros'] } },
      { month: 5, day: 5, days: 1, name: '어린이날', desc: '놀이공원 북적북적! 선물 할인.', effect: { crowd: 2.5, discount: { amuse: 0.2, teddy_bear: 0.2 }, special: ['teddy_bear', 'headband_amuse'], closed: ['office', 'bank'] } },
      { month: 5, day: 8, days: 1, name: '어버이날', desc: '부모님께 카네이션과 용돈을.', effect: { special: ['carnation', 'red_ginseng'], deco: 'carnation' } },
      { month: 5, day: 15, days: 7, name: '연등축제', desc: '부처님오신날을 맞아 거리에 연등 행렬.', effect: { deco: 'lantern', event: 'lantern_parade', crowd: 1.8, mood: 6, special: ['lotus_lantern_kit'] } },
      { month: 6, day: 10, days: 3, name: '단오', desc: '창포물에 머리 감고 그네 타기. 수리취떡.', effect: { special: ['tteok_assorted', 'fan_handheld'], mood: 4 } },
      { month: 7, day: 15, days: 1, name: '초복', desc: '삼계탕 먹는 날! 식당 앞에 긴 줄.', effect: { special: ['chicken_whole', 'samgyetang'], price: { samgyetang: 1.1 }, crowd: 1.3 } },
      { month: 7, day: 20, days: 21, name: '여름 해변 축제', desc: '워터파크 야간 개장과 해변 공연.', effect: { discount: { waterpark: 0.15 }, special: ['swim_tube', 'sunscreen', 'water_gun'], event: 'night_pool', crowd: 2.0 } },
      { month: 8, day: 15, days: 1, name: '여름 불꽃축제', desc: '강 위로 수만 발의 불꽃! 강변·전망대가 명당.', effect: { event: 'fireworks', deco: 'summer', crowd: 3.0, mood: 15, special: ['sparkler', 'chicken_fried', 'beer_can'], place: 'river' } },
      { month: 9, day: 24, days: 4, name: '추석', desc: '송편 빚고 보름달 보며 소원 빌기. 명절 선물.', effect: { deco: 'hanbok', event: 'full_moon', special: ['songpyeon', 'rice_flour', 'gift_fruit', 'gift_hanwoo', 'pear'], money: 150000, closed: ['bank', 'post', 'office'], crowd: 0.6 } },
      { month: 10, day: 9, days: 1, name: '한글날', desc: '도서관 책 읽기 이벤트. 독서 효과 2배.', effect: { library: 2.0, mood: 3 } },
      { month: 10, day: 15, days: 21, name: '단풍축제', desc: '산과 공원이 빨갛고 노랗게. 등산객 북적.', effect: { deco: 'maple', crowd: 1.8, mood: 8, special: ['hiking_poles', 'trail_mix'], discount: { outdoor: 0.15 } } },
      { month: 10, day: 31, days: 1, name: '핼러윈 파티', desc: '바와 놀이공원에서 분장 파티.', effect: { deco: 'pumpkin', crowd: 1.5, special: ['candy', 'jelly'], discount: { amuse: 0.1 } } },
      { month: 11, day: 15, days: 14, name: '김장 축제', desc: '배추·고춧가루 특가! 마을 사람들과 김치 담그기.', effect: { discount: { cabbage_napa: 0.3, chili_powder: 0.2, radish: 0.2 }, special: ['cabbage_napa', 'kimchi'], mood: 4 } },
      { month: 11, day: 25, days: 7, name: '블랙 프라이데이 세일', desc: '쇼핑몰·전자제품·옷 대할인.', effect: { discount: { mall: 0.25, clothes: 0.3, electronics: 0.2, furniture: 0.15 }, crowd: 2.0 } },
      { month: 12, day: 1, days: 31, name: '겨울 빛 축제', desc: '광장에 대형 트리와 빛 터널. 얼음 썰매장 개장.', effect: { deco: 'lights', event: 'light_tunnel', special: ['hand_warmer', 'snowman_kit', 'sled', 'hotteok', 'goguma_baked'], mood: 5 } },
      { month: 12, day: 25, days: 1, name: '크리스마스', desc: '케이크와 선물, 캐럴이 흐르는 거리.', effect: { deco: 'xmas', event: 'carol', crowd: 2.0, mood: 12, special: ['cake_christmas', 'christmas_tree', 'santa_hat_red', 'teddy_bear'], discount: { gift: 0.1 } } },
      { month: 12, day: 31, days: 1, name: '제야의 종', desc: '자정에 울리는 종소리와 함께 새해 카운트다운.', effect: { event: 'bell_countdown', crowd: 2.5, mood: 10 } },
    ],
    switzerland: [
      { month: 1, day: 20, days: 7, name: '눈 조각 축제', desc: '마을 광장에 커다란 눈 조각들.', effect: { event: 'snow_sculpture', crowd: 1.5, mood: 6 } },
      { month: 2, day: 22, days: 3, name: '카니발 「파스나흐트」', desc: '가면 행렬과 피콜로 연주.', effect: { deco: 'masks', crowd: 2.0, mood: 8 } },
      { month: 8, day: 1, days: 1, name: '스위스 건국기념일', desc: '호수 위 불꽃과 산 위 모닥불.', effect: { event: 'fireworks', crowd: 2.5, mood: 12 } },
      { month: 9, day: 25, days: 3, name: '알프 소 몰이 축제', desc: '꽃 장식한 소들이 산에서 내려와요.', effect: { event: 'cow_parade', crowd: 1.8, special: ['ch_cowbell', 'ch_cheese'] } },
      { month: 12, day: 1, days: 24, name: '크리스마스 마켓', desc: '따뜻한 와인과 수공예품 시장.', effect: { deco: 'xmas', special: ['ch_chocolate', 'ch_hot_choco'], crowd: 1.8 } },
    ],
    japan: [
      { month: 1, day: 1, days: 3, name: '하츠모데', desc: '신사에서 새해 소원 빌기와 운세 뽑기.', effect: { event: 'shrine', crowd: 2.5, mood: 8 } },
      { month: 4, day: 1, days: 10, name: '하나미(벚꽃놀이)', desc: '벚꽃 아래 도시락 피크닉.', effect: { deco: 'cherry', crowd: 2.5, mood: 10, special: ['jp_onigiri'] } },
      { month: 7, day: 26, days: 1, name: '강변 불꽃대회', desc: '유카타 입고 강변에서 불꽃 구경.', effect: { event: 'fireworks', crowd: 3.0, mood: 12, special: ['jp_takoyaki'] } },
      { month: 8, day: 13, days: 3, name: '오봉 본오도리', desc: '등불 아래 마을 사람들의 춤.', effect: { deco: 'lantern', event: 'bon_dance', crowd: 1.8 } },
      { month: 11, day: 10, days: 14, name: '단풍 라이트업', desc: '밤에 조명을 비춘 단풍 정원.', effect: { deco: 'maple', crowd: 1.6, mood: 8 } },
      { month: 12, day: 1, days: 30, name: '겨울 일루미네이션', desc: '거리 전체가 빛의 터널.', effect: { deco: 'lights', crowd: 1.5, mood: 6 } },
    ],
    canada: [
      { month: 1, day: 15, days: 14, name: '빙하 호수 얼음 축제', desc: '얼어붙은 호수 위 얼음 조각과 스케이트.', effect: { event: 'ice_festival', crowd: 1.8, mood: 8 } },
      { month: 7, day: 1, days: 1, name: '캐나다 데이', desc: '빨간 단풍잎 깃발과 불꽃놀이.', effect: { event: 'fireworks', deco: 'maple_flag', crowd: 2.5, mood: 12 } },
      { month: 10, day: 12, days: 1, name: '추수감사절', desc: '칠면조와 호박 파이.', effect: { special: ['ca_butter_tart'], mood: 6 } },
      { month: 12, day: 20, days: 10, name: '산타 퍼레이드', desc: '눈 덮인 거리의 크리스마스 퍼레이드.', effect: { deco: 'xmas', crowd: 2.0, mood: 10 } },
    ],
    newzealand: [
      { month: 1, day: 1, days: 7, name: '여름 새해 해변 축제', desc: '남반구는 지금 한여름! 호숫가 음악 축제.', effect: { crowd: 2.0, mood: 10 } },
      { month: 2, day: 6, days: 1, name: '와이탕이 데이', desc: '뉴질랜드 건국 기념일. 마오리 공연.', effect: { event: 'haka', crowd: 1.8, mood: 6 } },
      { month: 6, day: 20, days: 10, name: '겨울 축제 & 마타리키', desc: '마오리 새해. 겨울 불꽃과 스키 대회.', effect: { event: 'fireworks', crowd: 2.0, mood: 10 } },
      { month: 12, day: 25, days: 1, name: '한여름 크리스마스', desc: '반팔 입고 바비큐 크리스마스.', effect: { deco: 'xmas', mood: 10, special: ['nz_pavlova'] } },
    ],
    norway: [
      { month: 1, day: 10, days: 30, name: '오로라 시즌', desc: '맑은 밤이면 하늘에 초록 커튼이 춤춰요.', effect: { event: 'aurora', mood: 15 } },
      { month: 5, day: 17, days: 1, name: '제헌절 퍼레이드', desc: '전통 의상을 입은 아이들 행진.', effect: { crowd: 2.5, deco: 'flags', mood: 10 } },
      { month: 6, day: 23, days: 1, name: '하지 축제', desc: '해가 지지 않는 밤, 바닷가 모닥불.', effect: { event: 'bonfire', crowd: 1.8, mood: 10 } },
      { month: 12, day: 1, days: 24, name: '항구 크리스마스 마켓', desc: '진저브레드 마을과 크리스마스 마켓.', effect: { deco: 'xmas', special: ['no_cinnamon_bun', 'no_knit_mittens'], crowd: 1.6 } },
    ],
    france: [
      { month: 1, day: 6, days: 1, name: '왕의 과자 날', desc: '과자 속 작은 인형을 찾으면 그날의 왕!', effect: { special: ['fr_croissant'], mood: 6 } },
      { month: 6, day: 21, days: 1, name: '음악 축제', desc: '거리 곳곳에서 누구나 연주해요.', effect: { event: 'street_music', crowd: 2.0, mood: 10 } },
      { month: 7, day: 14, days: 1, name: '혁명기념일', desc: '몽블랑 아래 불꽃놀이.', effect: { event: 'fireworks', crowd: 2.5, mood: 12 } },
      { month: 12, day: 15, days: 15, name: '알프스 크리스마스 마켓', desc: '산골 마을의 따뜻한 크리스마스 마켓.', effect: { deco: 'xmas', special: ['fr_crepe', 'fr_macaron_box'], crowd: 1.6 } },
    ],
  };

  // =================================================================
  // 물고기 fish — price = 평균 크기 기준 판매가(크기에 비례), rarity 1(흔함)~5(전설), size cm
  // bait 선호 미끼 item id, time 'day'|'night'|'any', tier 최소 낚싯대 등급, country 해외 전용
  // =================================================================
  const fish = D.fish = {};
  // [id, 이름, emoji, price, where, season, rarity, size, bait, time, tier, country?]
  const ALLS = ['spring', 'summer', 'autumn', 'winter'], WARM3 = ['spring', 'summer', 'autumn'];
  [
    ['f_crucian', '붕어', '🐟', 5000, ['river', 'lake'], WARM3, 1, [10, 35], ['bait_worm'], 'any', 1],
    ['f_carp', '잉어', '🐟', 15000, ['river', 'lake'], WARM3, 2, [30, 90], ['bait_worm'], 'any', 1],
    ['f_catfish', '메기', '🐟', 18000, ['river', 'lake'], ['summer', 'autumn'], 2, [30, 80], ['bait_worm'], 'night', 1],
    ['f_mandarin', '쏘가리', '🐟', 60000, ['river'], ['summer', 'autumn'], 4, [20, 50], ['bait_lure'], 'day', 2],
    ['f_pale_chub', '피라미', '🐟', 1500, ['river'], ['spring', 'summer'], 1, [8, 15], ['bait_worm'], 'day', 1],
    ['f_skygager', '강준치', '🐟', 12000, ['river'], ['summer'], 2, [40, 90], ['bait_lure'], 'day', 2],
    ['f_steed', '누치', '🐟', 8000, ['river'], WARM3, 1, [25, 50], ['bait_worm'], 'day', 1],
    ['f_bagrid', '동자개(빠가사리)', '🐟', 14000, ['river'], ['summer'], 2, [15, 30], ['bait_worm'], 'night', 1],
    ['f_snakehead', '가물치', '🐍', 40000, ['lake', 'river'], ['summer'], 3, [40, 100], ['bait_lure'], 'day', 2],
    ['f_bass', '배스', '🐟', 6000, ['lake', 'river'], WARM3, 1, [20, 55], ['bait_lure'], 'day', 1],
    ['f_bluegill', '블루길', '🐟', 1000, ['lake', 'river'], WARM3, 1, [8, 20], ['bait_worm'], 'day', 1],
    ['f_eel', '뱀장어', '🐍', 70000, ['river'], ['summer'], 4, [40, 100], ['bait_worm'], 'night', 2],
    ['f_lenok', '열목어', '🐟', 120000, ['river'], ['spring', 'autumn'], 5, [30, 70], ['bait_lure'], 'day', 3],
    ['f_rainbow_trout', '무지개송어', '🐟', 15000, ['lake', 'ice'], ['autumn', 'winter', 'spring'], 2, [25, 60], ['bait_lure', 'bait_maggot'], 'day', 1],
    ['f_smelt', '빙어', '🐟', 1500, ['ice', 'lake'], ['winter'], 1, [7, 15], ['bait_maggot'], 'day', 1],
    ['f_masu', '산천어', '🐟', 12000, ['ice', 'river'], ['winter'], 2, [20, 40], ['bait_maggot', 'bait_lure'], 'day', 1],
    ['f_ice_trout', '얼음 아래 대물 송어', '🐟', 50000, ['ice'], ['winter'], 4, [50, 80], ['bait_lure'], 'day', 2],
    ['f_mackerel', '고등어', '🐟', 4000, ['sea'], ['summer', 'autumn'], 1, [25, 40], ['bait_krill'], 'day', 1],
    ['f_horse_mackerel', '전갱이', '🐟', 3000, ['sea'], ['summer', 'autumn'], 1, [15, 35], ['bait_krill'], 'any', 1],
    ['f_rockfish', '우럭(조피볼락)', '🐟', 15000, ['sea'], ALLS, 2, [20, 50], ['bait_krill', 'bait_squid'], 'any', 1],
    ['f_flounder', '광어', '🐟', 25000, ['sea'], ['spring', 'autumn', 'winter'], 3, [35, 80], ['bait_lure', 'bait_squid'], 'day', 3],
    ['f_flatfish', '도다리', '🐟', 12000, ['sea'], ['spring'], 2, [20, 40], ['bait_worm', 'bait_krill'], 'day', 1],
    ['f_greenling', '노래미', '🐟', 6000, ['sea'], ALLS, 1, [20, 40], ['bait_worm', 'bait_krill'], 'any', 1],
    ['f_black_porgy', '감성돔', '🐟', 45000, ['sea'], ['autumn', 'winter'], 3, [25, 60], ['bait_krill'], 'any', 3],
    ['f_red_seabream', '참돔', '🐟', 60000, ['sea'], ['spring', 'autumn'], 4, [30, 90], ['bait_squid', 'bait_lure'], 'day', 3],
    ['f_scorpionfish', '볼락', '🐟', 8000, ['sea'], ['winter', 'spring'], 2, [15, 30], ['bait_krill'], 'night', 1],
    ['f_hairtail', '갈치', '🐟', 20000, ['sea'], ['summer', 'autumn'], 2, [60, 140], ['bait_squid'], 'night', 3],
    ['f_spanish_mackerel', '삼치', '🐟', 22000, ['sea'], ['autumn'], 3, [50, 100], ['bait_lure'], 'day', 3],
    ['f_yellowtail', '방어', '🐟', 55000, ['sea'], ['winter'], 4, [60, 110], ['bait_lure'], 'day', 4],
    ['f_amberjack', '부시리', '🐟', 50000, ['sea'], ['summer'], 4, [60, 120], ['bait_lure'], 'day', 4],
    ['f_gizzard_shad', '전어', '🐟', 2500, ['sea'], ['autumn'], 1, [12, 25], ['bait_krill'], 'day', 1],
    ['f_halfbeak', '학공치', '🐟', 3000, ['sea'], ['autumn', 'winter'], 1, [20, 40], ['bait_krill'], 'day', 1],
    ['f_webfoot_octopus', '주꾸미', '🐙', 5000, ['sea'], ['spring', 'autumn'], 2, [10, 25], ['bait_lure'], 'day', 1],
    ['f_cuttlefish', '갑오징어', '🦑', 15000, ['sea'], ['spring', 'autumn'], 2, [15, 35], ['bait_lure'], 'day', 2],
    ['f_octopus', '문어', '🐙', 40000, ['sea'], ['summer', 'winter'], 3, [40, 150], ['bait_lure'], 'day', 3],
    ['f_filefish', '쥐치', '🐟', 7000, ['sea'], ['summer'], 2, [15, 30], ['bait_krill'], 'day', 1],
    ['f_mullet', '숭어', '🐟', 8000, ['sea', 'river'], ['winter', 'spring'], 1, [30, 70], ['bait_worm', 'bait_krill'], 'day', 1],
    ['f_seabass', '농어', '🐟', 35000, ['sea', 'river'], ['summer', 'autumn'], 3, [40, 100], ['bait_lure'], 'night', 2],
    ['f_pufferfish', '복어', '🐡', 10000, ['sea'], ['spring', 'autumn'], 2, [15, 40], ['bait_krill'], 'day', 1, null, { poison: true }],
    ['f_bluefin_tuna', '참다랑어', '🐟', 900000, ['sea'], ['summer', 'autumn'], 5, [100, 250], ['bait_lure', 'bait_squid'], 'day', 5],
    ['f_atlantic_salmon', '대서양 연어', '🐟', 60000, ['sea', 'river'], ['summer', 'autumn'], 3, [50, 110], ['bait_lure'], 'day', 2, 'norway'],
    ['f_cod', '대구', '🐟', 30000, ['sea'], ['winter', 'spring'], 2, [50, 120], ['bait_squid', 'bait_lure'], 'any', 2, 'norway'],
    ['f_arctic_char', '북극 곤들매기', '🐟', 45000, ['lake', 'ice'], ['winter', 'spring'], 3, [30, 70], ['bait_lure', 'bait_maggot'], 'day', 2, 'canada'],
    ['f_lake_trout', '레이크 트라우트', '🐟', 40000, ['lake', 'ice'], ALLS, 3, [40, 100], ['bait_lure'], 'day', 2, 'canada'],
    ['f_brown_trout', '브라운 송어', '🐟', 35000, ['lake', 'river'], ALLS, 3, [30, 80], ['bait_lure', 'bait_worm'], 'day', 2, 'newzealand'],
    ['f_alpine_char', '알프스 곤들매기', '🐟', 40000, ['lake'], WARM3, 3, [25, 55], ['bait_lure'], 'day', 2, 'switzerland'],
    ['f_ayu', '은어', '🐟', 18000, ['river'], ['summer'], 3, [15, 30], ['bait_lure'], 'day', 2, 'japan'],
    ['f_old_boot', '낡은 장화', '🥾', 0, ['river', 'lake', 'sea'], ALLS, 1, [25, 30], [], 'any', 1, null, { junk: true }],
    ['f_golden_carp', '황금 잉어', '✨', 1500000, ['lake'], ['spring'], 5, [60, 100], ['bait_worm'], 'day', 4, null, { legend: true }],
  ].forEach((r) => {
    claim(r[0]);
    fish[r[0]] = { name: r[1], emoji: r[2], price: r[3], where: r[4], season: r[5], rarity: r[6], size: r[7], bait: r[8], time: r[9], tier: r[10] };
    if (r[11]) fish[r[0]].country = r[11];
    if (r[12]) for (const k in r[12]) fish[r[0]][k] = r[12][k];
  });
  D.fishing = {
    rarityWeight: [0, 60, 25, 10, 4, 1],   // rarity 별 기본 가중치
    boatRent: { river: 30000, sea: 80000, hours: 2, needs: ['life_vest'], license: 'cert_boat', guidedBoat: 60000 }, // 면허 없으면 guidedBoat(선장 동승) 요금
    iceSeason: [12, 1, 2], iceMinTemp: -3, // 월, 이 기온 이하가 3일 이상이면 얼음낚시 가능
    sellPlaces: ['fish', 'mart', 'abroad_market'],
  };

  // =================================================================
  // 복권 lottery
  // =================================================================
  D.lottery = {
    lotto: {
      name: '하루로또 6/45', price: 1000, jackpotChance: 0.0000123, maxPerDraw: 100000, drawDay: 6, drawHour: 20, pick: 6, of: 45,
      sold: ['conv', 'mart'],
      tiers: [
        { rank: 1, name: '1등', match: '6개', odds: 0.0000123, prize: 2100000000 }, // 한 장당 1등 확률 0.00123% · 21억
        { rank: 2, name: '2등', match: '5개+보너스', odds: 1 / 1357510, prize: 55000000, pari: true },
        { rank: 3, name: '3등', match: '5개', odds: 1 / 35724, prize: 1500000, pari: true },
        { rank: 4, name: '4등', match: '4개', odds: 1 / 733, prize: 50000 },
        { rank: 5, name: '5등', match: '3개', odds: 1 / 45, prize: 5000 },
      ],
      tax: [{ over: 3000000, rate: 0.22 }, { over: 300000000, rate: 0.33 }], // 200만원 초과분 과세(게임 간소화: 300만 이상 22%, 3억 초과분 33%)
    },
    scratch: {
      name: '하루 즉석 복권', price: 1000, sold: ['conv'],
      tiers: [
        { name: '1등', odds: 1 / 1000000, prize: 500000000 },
        { name: '2등', odds: 1 / 100000, prize: 10000000 },
        { name: '3등', odds: 1 / 10000, prize: 1000000 },
        { name: '4등', odds: 1 / 1000, prize: 50000 },
        { name: '5등', odds: 1 / 50, prize: 5000 },
        { name: '6등', odds: 1 / 5, prize: 1000 },
      ],
    },
  };

  // =================================================================
  // 카지노 casino — 만 19세 이상. edge = 하우스 엣지
  // =================================================================
  D.casino = {
    name: '하루 리조트 카지노', entry: 9000, age: 19, open: [10, 6],
    chips: [1000, 5000, 10000, 50000, 100000, 500000, 1000000],
    chipColors: { 1000: 0xffffff, 5000: 0xc0392b, 10000: 0x2f80d1, 50000: 0x3f8f5f, 100000: 0x222226, 500000: 0x8e62a8, 1000000: 0xd4af37 },
    dailyLossLimit: 20000000,  // 하루 최대 손실 한도(도박 중독 방지)
    warnAfterMinutes: 120,     // 2시간마다 휴식 안내
    games: {
      slots: { name: '슬롯머신', min: 1000, max: 100000, edge: 0.05, rtp: 0.95,
        reels: 3, symbols: [
          { id: 'cherry', emoji: '🍒', weight: 30, pay3: 5, pay2: 1 },
          { id: 'lemon', emoji: '🍋', weight: 25, pay3: 10 },
          { id: 'bell', emoji: '🔔', weight: 18, pay3: 20 },
          { id: 'clover', emoji: '🍀', weight: 12, pay3: 40 },
          { id: 'star', emoji: '⭐', weight: 8, pay3: 80 },
          { id: 'seven', emoji: '7️⃣', weight: 5, pay3: 200 },
          { id: 'diamond', emoji: '💎', weight: 2, pay3: 1000 },
        ], desc: '레버를 당겨 같은 그림 3개를 맞추세요.' },
      blackjack: { name: '블랙잭', min: 10000, max: 3000000, edge: 0.005, decks: 6, blackjackPays: 1.5, dealerHitsSoft17: false,
        double: true, split: true, insurance: 0.5, desc: '21에 가깝게. 딜러보다 높으면 2배, 블랙잭은 2.5배.' },
      roulette: { name: '룰렛', min: 5000, max: 2000000, edge: 0.027, wheel: 'single_zero',
        bets: [
          { id: 'straight', name: '숫자 하나', pays: 35 },
          { id: 'split', name: '두 숫자', pays: 17 },
          { id: 'dozen', name: '12개 묶음', pays: 2 },
          { id: 'column', name: '세로줄', pays: 2 },
          { id: 'red', name: '빨강', pays: 1 }, { id: 'black', name: '검정', pays: 1 },
          { id: 'odd', name: '홀', pays: 1 }, { id: 'even', name: '짝', pays: 1 },
          { id: 'low', name: '1~18', pays: 1 }, { id: 'high', name: '19~36', pays: 1 },
        ], desc: '공이 멈출 칸을 맞혀요. 0이 나오면 대부분 집니다.' },
      baccarat: { name: '바카라', min: 10000, max: 5000000, banker: { pays: 0.95, edge: 0.0106 }, player: { pays: 1, edge: 0.0124 },
        tie: { pays: 8, edge: 0.1436 }, desc: '뱅커와 플레이어 중 9에 가까운 쪽을 맞히세요.' },
      poker: { name: '간단 포커(5장 드로우)', min: 5000, max: 500000, edge: 0.03,
        pays: { royal: 250, straight_flush: 50, four: 25, full_house: 9, flush: 6, straight: 4, three: 3, two_pair: 2, jacks_or_better: 1 },
        desc: '5장 받고 한 번 바꾸기. 잭 원페어 이상이면 당첨.' },
    },
  };

  // =================================================================
  // 헬스장 gym
  // =================================================================
  D.gym = {
    name: '파워업 피트니스',
    memberships: [
      { id: 'gym_day', name: '1일권', price: 15000, days: 1 },
      { id: 'gym_1m', name: '1개월', price: 70000, days: 30 },
      { id: 'gym_3m', name: '3개월', price: 180000, days: 90 },
      { id: 'gym_12m', name: '12개월', price: 550000, days: 365 },
      { id: 'gym_pt10', name: 'PT 10회 + 3개월', price: 650000, days: 90, pt: 10 },
    ],
    exercises: [
      { id: 'ex_treadmill', name: '러닝머신 30분', minutes: 30, fx: { fitness: 1.5, energy: -15, mood: 4, health: 2, hunger: -8, thirst: -12 } },
      { id: 'ex_weights', name: '웨이트 트레이닝', minutes: 45, fx: { fitness: 2.0, energy: -20, mood: 3, health: 2, hunger: -12, thirst: -10 } },
      { id: 'ex_spinning', name: '스피닝 수업', minutes: 40, fx: { fitness: 2.0, energy: -22, mood: 6, health: 2, hunger: -10, thirst: -15 } },
      { id: 'ex_yoga', name: '요가', minutes: 50, fx: { fitness: 0.8, energy: -5, mood: 8, health: 3 } },
      { id: 'ex_pilates', name: '필라테스', minutes: 50, fx: { fitness: 1.2, energy: -10, mood: 6, health: 3 } },
      { id: 'ex_swim', name: '실내 수영', minutes: 40, fx: { fitness: 2.2, energy: -20, mood: 6, health: 3, hunger: -14 }, needs: ['swim_cap'] },
      { id: 'ex_pt', name: 'PT 1회 (1:1)', minutes: 50, fx: { fitness: 4.0, energy: -25, mood: 4, health: 3, hunger: -12 }, pt: true },
      { id: 'ex_sauna', name: '사우나', minutes: 30, fx: { energy: 10, mood: 6, health: 1, thirst: -15 } },
    ],
    homeWorkout: { name: '홈트레이닝', minutes: 30, fx: { fitness: 0.6, energy: -10, mood: 3 } },
    fitnessDecayPerDay: 0.2, // 운동 안 하면 체력 스킬 감소
  };

  // =================================================================
  // 병원 hospital — cost = 건강보험 적용 전 총비용, insured = 본인부담률(건강보험)
  // =================================================================
  D.hospital = {
    name: '사랑병원',
    insurance: {
      national: { name: '국민건강보험', rate: 0.0719, employeeShare: 0.5, regionalMonthly: 120000, desc: '회사원은 월급의 3.6%를 내고, 무직·알바는 지역가입 월 12만원.' },
      privatePlans: [
        { id: 'ins_basic', name: '실손보험 기본', monthly: 25000, cover: 0.8, desc: '본인부담금의 80%를 돌려받아요.' },
        { id: 'ins_premium', name: '실손+입원 종합보험', monthly: 69000, cover: 0.9, hospitalDay: 50000, desc: '90% 보장 + 입원 하루 5만원.' },
        { id: 'ins_pet', name: '펫보험', monthly: 35000, cover: 0.7, pet: true, desc: '반려동물 진료비 70% 보장.' },
      ],
    },
    treatments: [
      { id: 'tr_checkup', name: '일반 진료', cost: 18000, insured: 0.3, minutes: 20, heal: 10 },
      { id: 'tr_cold', name: '감기 진료 + 처방', cost: 25000, insured: 0.3, minutes: 30, heal: 25, cures: ['cold'] },
      { id: 'tr_injury', name: '타박상·염좌 치료', cost: 45000, insured: 0.3, minutes: 40, heal: 25, cures: ['sprain'] },
      { id: 'tr_cast', name: '골절 깁스', cost: 350000, insured: 0.3, minutes: 90, heal: 30, cures: ['fracture'], rest: 14 },
      { id: 'tr_food_poison', name: '식중독 수액', cost: 90000, insured: 0.3, minutes: 120, heal: 40, cures: ['food_poison'] },
      { id: 'tr_frostbite', name: '동상·저체온 치료', cost: 120000, insured: 0.3, minutes: 90, heal: 35, cures: ['hypothermia'] },
      { id: 'tr_heatstroke', name: '열사병 치료', cost: 110000, insured: 0.3, minutes: 90, heal: 35, cures: ['heatstroke'] },
      { id: 'tr_dental', name: '치과 스케일링', cost: 60000, insured: 0.3, minutes: 30, heal: 5, mood: 3 },
      { id: 'tr_eye', name: '안과 검진', cost: 30000, insured: 0.3, minutes: 30, heal: 5 },
      { id: 'tr_flu_shot', name: '독감 예방접종', cost: 40000, insured: 1.0, minutes: 15, immune: { cold: 0.5 }, season: ['autumn', 'winter'] },
      { id: 'tr_health_check', name: '종합 건강검진', cost: 350000, insured: 1.0, minutes: 240, heal: 10, reveal: true },
      { id: 'tr_admit', name: '입원 (1일)', cost: 250000, insured: 0.2, minutes: 1440, heal: 50 },
      { id: 'tr_surgery', name: '맹장 수술', cost: 3000000, insured: 0.2, minutes: 2880, heal: 60, cures: ['appendicitis'], rest: 7 },
      { id: 'tr_vet_checkup', name: '반려동물 진료', cost: 35000, insured: 1.0, minutes: 30, pet: true, heal: 30 },
      { id: 'tr_vet_vaccine', name: '반려동물 예방접종', cost: 40000, insured: 1.0, minutes: 20, pet: true },
    ],
    ambulance: 0, // 119 구급차는 무료
  };

  // =================================================================
  // 미용실 hair — styles(모델 id), services(가격), colors
  // =================================================================
  D.hair = {
    name: '살롱 드 하루',
    styles: [
      { id: 'hs_buzz', name: '버즈컷', len: 0 }, { id: 'hs_short', name: '숏컷', len: 1 }, { id: 'hs_twoblock', name: '투블럭', len: 1 },
      { id: 'hs_dandy', name: '댄디컷', len: 1 }, { id: 'hs_comma', name: '쉼표 머리', len: 1 }, { id: 'hs_bob', name: '단발 보브', len: 2 },
      { id: 'hs_layered', name: '레이어드 컷', len: 2 }, { id: 'hs_curly', name: '히피 펌', len: 2, perm: true },
      { id: 'hs_wave', name: '물결 펌', len: 3, perm: true }, { id: 'hs_long', name: '긴 생머리', len: 3 },
      { id: 'hs_ponytail', name: '포니테일', len: 3 }, { id: 'hs_bun', name: '똥머리', len: 3 }, { id: 'hs_braid', name: '땋은 머리', len: 3 },
    ],
    services: [
      { id: 'cut', name: '커트', price: 20000, minutes: 30 },
      { id: 'cut_kid', name: '학생 커트', price: 13000, minutes: 20 },
      { id: 'down_perm', name: '다운펌', price: 30000, minutes: 40 },
      { id: 'perm', name: '디자인 펌', price: 90000, minutes: 120 },
      { id: 'straight', name: '매직 스트레이트', price: 130000, minutes: 150 },
      { id: 'color', name: '염색', price: 80000, minutes: 90 },
      { id: 'bleach', name: '탈색 + 염색', price: 160000, minutes: 180 },
      { id: 'clinic', name: '헤어 클리닉', price: 50000, minutes: 40, mood: 6 },
      { id: 'dry', name: '드라이·스타일링', price: 20000, minutes: 20, mood: 3 },
      { id: 'shave', name: '면도·눈썹 정리', price: 15000, minutes: 15 },
    ],
    colors: [
      { id: 'hc_black', name: '자연 흑발', color: 0x1a1a1a }, { id: 'hc_darkbrown', name: '다크 브라운', color: 0x3b2518 },
      { id: 'hc_ash', name: '애쉬 브라운', color: 0x6b5a4e }, { id: 'hc_milk', name: '밀크 브라운', color: 0x9b7a5c },
      { id: 'hc_blonde', name: '골드 블론드', color: 0xe0c070, bleach: true }, { id: 'hc_pink', name: '핑크', color: 0xe89ab0, bleach: true },
      { id: 'hc_blue', name: '블루 블랙', color: 0x1e2a44 }, { id: 'hc_red', name: '와인 레드', color: 0x6e1a2a },
      { id: 'hc_silver', name: '실버', color: 0xc8c8d0, bleach: true }, { id: 'hc_lavender', name: '라벤더', color: 0xb8a0d8, bleach: true },
    ],
    growthDaysPerLen: 45, // 머리가 한 단계 자라는 일수
  };

  // =================================================================
  // 영화관 cinema — 가상의 영화. months = 상영 월(없으면 상시)
  // =================================================================
  D.cinema = {
    name: '하루시네마',
    tickets: { normal: 15000, morning: 11000, night: 12000, special: 20000, couple: 28000, student: 12000 },
    // special = 4D·대형관. morning = 10시 이전, night = 23시 이후
    movies: [
      { id: 'mv_whale', title: '고래가 노래하는 밤', genre: '드라마', runtime: 118, rating: '전체', mood: 12, desc: '바닷가 마을 소녀와 늙은 어부의 우정.' },
      { id: 'mv_galaxy', title: '은하 정거장 7', genre: 'SF', runtime: 142, rating: '12', mood: 10, special: true, desc: '우주 정거장에 고립된 수리공의 생존기.' },
      { id: 'mv_tteok', title: '떡볶이 전쟁', genre: '코미디', runtime: 105, rating: '12', mood: 14, desc: '시장 분식집 두 곳의 좌충우돌 맛 대결.' },
      { id: 'mv_shadow', title: '그림자 수사대', genre: '범죄 액션', runtime: 128, rating: '15', mood: 9, desc: '사라진 금괴를 쫓는 형사들.' },
      { id: 'mv_ghost', title: '13층의 그녀', genre: '공포', runtime: 98, rating: '15', mood: 6, energy: 5, desc: '엘리베이터에 없는 13층 버튼을 누르면…' },
      { id: 'mv_cat', title: '고양이 우체부 모모', genre: '애니메이션', runtime: 95, rating: '전체', mood: 13, desc: '편지를 배달하는 고양이의 모험.', months: [5, 6, 7, 8] },
      { id: 'mv_spring', title: '벚꽃이 지기 전에', genre: '로맨스', runtime: 112, rating: '12', mood: 12, desc: '봄에만 만나는 두 사람.', months: [3, 4, 5] },
      { id: 'mv_summit', title: '정상에서 만나요', genre: '다큐멘터리', runtime: 90, rating: '전체', mood: 10, desc: '알프스 4000m 봉우리를 오른 평범한 직장인들.', unlock: 'trip_hint' },
      { id: 'mv_santa', title: '산타가 지각한 날', genre: '가족', runtime: 101, rating: '전체', mood: 15, desc: '크리스마스 이브, 산타의 썰매가 고장 났다!', months: [11, 12] },
      { id: 'mv_ghost_ship', title: '유령선의 보물', genre: '모험', runtime: 134, rating: '12', mood: 11, special: true, desc: '전설의 보물을 찾아 떠난 낚싯배 선원들.' },
      { id: 'mv_stock', title: '상한가', genre: '드라마', runtime: 125, rating: '15', mood: 8, desc: '개미 투자자가 증권가에 도전한다.', fx: { finance: 2 } },
      { id: 'mv_concert', title: '별빛 콘서트 무비', genre: '공연 실황', runtime: 120, rating: '전체', mood: 14, special: true, desc: '인기 아이돌의 월드 투어 실황.' },
    ],
  };

  // =================================================================
  // 노래방 karaoke — 가상의 노래. diff 1~5
  // =================================================================
  D.karaoke = {
    name: '별빛 코인노래방', perHour: 20000, perSong: 500, coinSongs: 4, // 500원에 1곡(코인방), 일반방 1시간
    songs: [
      { id: 'sg_01', title: '바람이 머무는 곳', artist: '윤슬', genre: '발라드', bpm: 72, diff: 4 },
      { id: 'sg_02', title: '여름 소나기', artist: '청춘밴드', genre: '록', bpm: 140, diff: 3 },
      { id: 'sg_03', title: 'STARLIGHT', artist: '루미나', genre: '댄스', bpm: 124, diff: 3 },
      { id: 'sg_04', title: '사랑의 정거장', artist: '강남순', genre: '트로트', bpm: 110, diff: 2 },
      { id: 'sg_05', title: '퇴근길', artist: 'DJ 하루', genre: '힙합', bpm: 92, diff: 4 },
      { id: 'sg_06', title: '너의 계절', artist: '윤슬', genre: '발라드', bpm: 68, diff: 5 },
      { id: 'sg_07', title: '불꽃처럼', artist: '레드문', genre: '록', bpm: 156, diff: 5 },
      { id: 'sg_08', title: 'Bubble Pop Pop', artist: '쿠키걸즈', genre: '댄스', bpm: 128, diff: 2 },
      { id: 'sg_09', title: '고향 가는 길', artist: '박태산', genre: '트로트', bpm: 100, diff: 2 },
      { id: 'sg_10', title: '작은 방', artist: '모래시계', genre: '인디', bpm: 84, diff: 2 },
      { id: 'sg_11', title: '산타의 편지', artist: '루미나', genre: '크리스마스', bpm: 116, diff: 2, season: 'winter' },
      { id: 'sg_12', title: '곰 세 마리 리믹스', artist: '키즈팡', genre: '동요', bpm: 120, diff: 1 },
      { id: 'sg_13', title: '은하 정거장 메인 테마', artist: '오케스트라 하루', genre: 'OST', bpm: 90, diff: 4 },
      { id: 'sg_14', title: '첫눈', artist: '하얀', genre: '발라드', bpm: 74, diff: 3, season: 'winter' },
      { id: 'sg_15', title: '봄바람 산책', artist: '봄봄', genre: '인디', bpm: 96, diff: 2, season: 'spring' },
      { id: 'sg_16', title: 'RUN RUN', artist: '7STAR', genre: '댄스', bpm: 132, diff: 4 },
      { id: 'sg_17', title: '파도', artist: '청춘밴드', genre: '록', bpm: 148, diff: 4, season: 'summer' },
      { id: 'sg_18', title: '내 인생 화이팅', artist: '강남순', genre: '트로트', bpm: 118, diff: 1 },
      { id: 'sg_19', title: '새벽 세 시', artist: '로우파이 클럽', genre: '힙합', bpm: 80, diff: 3 },
      { id: 'sg_20', title: '고래의 노래', artist: '윤슬', genre: 'OST', bpm: 76, diff: 4 },
      { id: 'sg_21', title: '월급날', artist: '쿠키걸즈', genre: '댄스', bpm: 126, diff: 2 },
      { id: 'sg_22', title: '단풍 편지', artist: '모래시계', genre: '인디', bpm: 88, diff: 3, season: 'autumn' },
    ],
    scoreMood: [[90, 15], [70, 10], [50, 6], [0, 3]], // [점수 이상, 기분 +]
  };

  // =================================================================
  // 도서관 library — 무료 대출. learn = 1시간 읽을 때 스킬, hours = 완독 시간
  // =================================================================
  D.library = {
    name: '하루 시립도서관', open: [9, 22], closedDay: 1, borrowMax: 5, borrowDays: 14, lateFeePerDay: 100,
    studyRoom: { price: 0, focus: 1.2, desc: '열람실에서 공부하면 효율 +20%' },
    books: [
      { id: 'lb_algo', title: '그림으로 배우는 알고리즘', author: '정하늘', genre: 'IT', hours: 10, learn: { coding: 2 } },
      { id: 'lb_web', title: '30일 웹 개발', author: '김누리', genre: 'IT', hours: 12, learn: { coding: 2 } },
      { id: 'lb_color', title: '색의 마음', author: '한빛나', genre: '디자인', hours: 6, learn: { design: 2 } },
      { id: 'lb_excel', title: '엑셀 실무 끝장내기', author: '오태준', genre: '실용', hours: 8, learn: { typing: 2 } },
      { id: 'lb_econ', title: '처음 읽는 경제 이야기', author: '문경제', genre: '경제', hours: 7, learn: { finance: 2 } },
      { id: 'lb_invest', title: '바보도 하는 분산 투자', author: '이현명', genre: '경제', hours: 6, learn: { finance: 3 } },
      { id: 'lb_kcook', title: '엄마의 집밥 노트', author: '박순자', genre: '요리', hours: 5, learn: { cooking: 2 } },
      { id: 'lb_baking', title: '오븐 없이도 베이킹', author: '최달콤', genre: '요리', hours: 5, learn: { cooking: 2 } },
      { id: 'lb_eng', title: '여행 영어 100문장', author: '제임스 리', genre: '어학', hours: 6, learn: { english: 2 } },
      { id: 'lb_jpn', title: '일본 골목 회화', author: '사토 유미', genre: '어학', hours: 6, learn: { japanese: 2 } },
      { id: 'lb_sales', title: '마음을 여는 대화', author: '배말솜', genre: '자기계발', hours: 5, learn: { sales: 2 } },
      { id: 'lb_care', title: '반려견 행동 교과서', author: '강멍멍', genre: '반려동물', hours: 6, learn: { care: 2 } },
      { id: 'lb_fish', title: '조황을 읽는 법', author: '조태공', genre: '취미', hours: 5, learn: { fishing: 2 } },
      { id: 'lb_hike', title: '알프스 트레킹 가이드', author: '산사랑', genre: '여행', hours: 4, learn: { fitness: 1 }, mood: 4 },
      { id: 'lb_novel1', title: '달빛 세탁소', author: '윤여름', genre: '소설', hours: 7, mood: 10 },
      { id: 'lb_novel2', title: '열두 번째 계절', author: '서하람', genre: '소설', hours: 8, mood: 10 },
      { id: 'lb_mystery', title: '밀실의 피아노', author: '추리단', genre: '추리', hours: 6, mood: 9 },
      { id: 'lb_poem', title: '오늘의 날씨는 맑음', author: '시인 한결', genre: '시', hours: 2, mood: 8 },
      { id: 'lb_comic', title: '별빛 탐정 전집', author: '김만화', genre: '만화', hours: 4, mood: 9 },
      { id: 'lb_driving', title: '초보 운전 탈출기', author: '노사고', genre: '실용', hours: 3, learn: { driving: 2 } },
    ],
  };

  // =================================================================
  // 놀이공원 amuse · 워터파크 waterpark — 놀이기구 id 는 Point data.ride 값
  // =================================================================
  D.amuse = {
    name: '하루랜드',
    tickets: [
      { id: 'am_day', name: '자유이용권', price: 62000, rides: 'all' },
      { id: 'am_after4', name: '오후 4시 이후 자유이용권', price: 52000, rides: 'all', fromHour: 16 },
      { id: 'am_entry', name: '입장권', price: 35000, rides: 0 },
      { id: 'am_single', name: '빅5 탑승권 1회', price: 9000, rides: 1 },
      { id: 'am_year', name: '연간 회원권', price: 210000, rides: 'all', days: 365 },
    ],
    rides: {
      ferris:   { name: '하늘 관람차', minutes: 15, thrill: 1, mood: 10, energy: 0, wait: 20, minHeight: 0, desc: '꼭대기에서 도시 야경이 한눈에.', night: true },
      coaster:  { name: '천둥 롤러코스터', minutes: 3, thrill: 5, mood: 18, energy: -6, wait: 60, minHeight: 130, desc: '최고 속도 100km/h 급하강!' },
      carousel: { name: '꿈의 회전목마', minutes: 5, thrill: 1, mood: 8, energy: 0, wait: 10, minHeight: 0, desc: '반짝이는 조명의 회전목마.' },
      drop:     { name: '자이로 드롭', minutes: 2, thrill: 5, mood: 16, energy: -8, wait: 45, minHeight: 130, desc: '70m 높이에서 자유낙하.' },
    },
    parade: { hour: 19, minutes: 30, mood: 10, name: '별빛 퍼레이드' },
  };
  D.waterpark = {
    name: '하루 아쿠아월드', season: ['summer'], openMonthsIndoor: 'all',
    tickets: [
      { id: 'wp_day_peak', name: '종일권(성수기)', price: 75000, season: ['summer'] },
      { id: 'wp_day', name: '종일권(비수기 실내)', price: 49000 },
      { id: 'wp_after', name: '오후권', price: 50000, fromHour: 14, season: ['summer'] },
      { id: 'wp_night', name: '야간 개장권', price: 39000, fromHour: 18, season: ['summer'] },
    ],
    extras: { locker: 3000, towel: 3000, cabana: 150000, tubeRent: 10000 },
    needs: { swim: true }, // 수영복(clothes swim:true) 입어야 입장
    rides: {
      slide: { name: '토네이도 슬라이드', minutes: 2, thrill: 4, mood: 14, energy: -6, wait: 40, minHeight: 120, desc: '깔때기 모양 대형 슬라이드.' },
      wave:  { name: '메가 파도풀', minutes: 20, thrill: 2, mood: 12, energy: -10, wait: 0, minHeight: 0, desc: '2.4m 인공 파도. 튜브 필수!' },
      lazy:  { name: '유수풀', minutes: 25, thrill: 1, mood: 9, energy: 2, wait: 0, minHeight: 0, desc: '튜브 타고 둥실둥실 한 바퀴.' },
    },
    lifeguardNeeded: true,
  };
  D.observatory = {
    name: '하루 스카이타워', height: 380,
    tickets: [{ id: 'ob_day', name: '전망대 입장권', price: 28000 }, { id: 'ob_night', name: '야간 입장권', price: 25000, fromHour: 18 }, { id: 'ob_sky', name: '스카이워크(유리 바닥)', price: 45000 }],
    mood: 12, nightMood: 16, sunriseMood: 20, binocularsFee: 1000,
  };
  D.pcbang = { name: '레벨업 PC방', perHour: 1500, nightPack: { price: 8000, hours: [0, 8] }, mood: 6,
    games: ['「섬마을 라이프」', '「드래곤 레이드 온라인」', '「카트 대작전」', '「별빛 RPG」', '「축구 매니저 2026」'] };
  D.post = {
    name: '하루 우체국',
    services: [
      { id: 'post_letter', name: '보통 편지', price: 430, days: 3 },
      { id: 'post_registered', name: '등기 우편', price: 2530, days: 1 },
      { id: 'post_parcel_s', name: '국내 소포(5kg 이하)', price: 4000, days: 1 },
      { id: 'post_parcel_l', name: '국내 소포(20kg 이하)', price: 9000, days: 2 },
      { id: 'post_ems', name: '국제 특급 EMS(2kg)', price: 38000, days: 4 },
      { id: 'post_sea', name: '국제 선편 소포(10kg)', price: 52000, days: 45 },
    ],
    sells: ['stamp', 'envelope', 'letter_set', 'postcard', 'parcel_box', 'tape'],
  };

  // =================================================================
  // 교통 transit · 연료 gas · 은행 bank
  // =================================================================
  D.transit = {
    bus: { fare: 1500, cash: 1600, transferFree: true, transferMinutes: 30 },
    subway: { fare: 1550, cash: 1650, perExtraKm: 100, freeKm: 10 },
    taxi: { base: 4800, baseKm: 1.6, per: 100, perMeters: 131, perSeconds: 30, night: 0.2, nightHours: [22, 4] },
    airportBus: { fare: 17000 },
    pass: { id: 'transit_pass', name: '월 대중교통 정기권', price: 62000, days: 30 },
    parking: { perHour: 3000, homeMonthly: 0, mallFreeHours: 2 },
    toll: 2500, // 고속도로 통행료(한 번)
  };
  D.gas = {
    gasoline: 1690,   // 원/L
    diesel: 1580,
    lpg: 1060,
    premium: 1980,
    electric: 347,    // 원/kWh 급속 충전
    electricSlow: 290,
    hybrid: 'gasoline', // 하이브리드는 휘발유 가격 사용
    carWash: { auto: 7000, hand: 25000 },
    repairs: { oil: 80000, tire: 480000, inspection: 50000 },
    insuranceYear: { small: 700000, sedan: 1000000, suv: 1100000, ev: 1200000, sport: 2200000, super: 9000000, truck: 900000, van: 1100000 },
    carTaxRate: 0.0007, // 연 자동차세 ≈ 차값 × 비율(간소화)
    acquisitionTax: 0.07, // 취득세
  };
  D.bank = {
    name: '한강은행',
    savings: { name: '보통예금', rate: 0.001 },
    deposits: [
      { id: 'dep_6m', name: '정기예금 6개월', months: 6, rate: 0.026, min: 1000000 },
      { id: 'dep_12m', name: '정기예금 1년', months: 12, rate: 0.029, min: 1000000 },
      { id: 'dep_24m', name: '정기예금 2년', months: 24, rate: 0.030, min: 1000000 },
    ],
    installments: [
      { id: 'ins_12m', name: '청년 적금 1년', months: 12, rate: 0.035, monthlyMax: 500000 },
      { id: 'ins_36m', name: '내집마련 적금 3년', months: 36, rate: 0.040, monthlyMax: 700000, homeBonus: true },
    ],
    loans: [
      { id: 'loan_credit', name: '신용대출', rate: 0.052, limitIncomeMul: 1.2, maxYears: 5, desc: '연소득의 1.2배까지. 무직이면 최대 300만원.', noIncomeMax: 3000000 },
      { id: 'loan_jeonse', name: '전세자금대출', rate: 0.038, ofDeposit: 0.8, max: 300000000, maxYears: 2, desc: '전세금의 80%까지.' },
      { id: 'loan_mortgage', name: '주택담보대출', rate: 0.041, ltv: 0.7, firstHomeLtv: 0.8, maxYears: 40, dsr: 0.4, desc: '집값의 70%(생애 첫 집 80%), 연소득 대비 원리금 40% 이내.' },
      { id: 'loan_car', name: '자동차 할부', rate: 0.059, ofPrice: 0.8, maxYears: 5, desc: '차값의 80%까지 할부.' },
    ],
    lateRate: 0.03,      // 연체 가산 금리
    atmFee: 1300,        // 영업시간 외 ATM 수수료
    fxSpread: 0.0175,    // 환전 수수료
    stockFee: 0.00015,   // 주식 매매 수수료
    stockTax: 0.0015,    // 증권거래세(매도)
    dividendMonths: [4, 8], // 배당 지급 월
  };

  // =================================================================
  // 휴대폰 앱 phoneApps · TV 채널 tv
  // =================================================================
  D.phoneApps = [
    { id: 'app_bank', name: '한강뱅크', emoji: '🏦', desc: '잔액·이체·예적금·대출.', price: 0 },
    { id: 'app_stock', name: '주식톡', emoji: '📈', desc: '주식 시세·매매·경제 뉴스.', price: 0 },
    { id: 'app_map', name: '길찾기', emoji: '🗺️', desc: '지도·버스·지하철 경로.', price: 0 },
    { id: 'app_chat', name: '톡톡', emoji: '💬', desc: '친구·회사 메시지.', price: 0 },
    { id: 'app_camera', name: '카메라', emoji: '📷', desc: '사진 찍기(셀카·풍경).', price: 0 },
    { id: 'app_gallery', name: '사진첩', emoji: '🖼️', desc: '찍은 사진과 여행 추억.', price: 0 },
    { id: 'app_music', name: '멜로디', emoji: '🎵', desc: '음악 스트리밍. 이어폰 끼고 걸으면 기분 +.', price: 10900, monthly: true },
    { id: 'app_delivery', name: '배달요정', emoji: '🛵', desc: '음식 배달 주문(배달비 3,000원).', price: 0, fee: 3000 },
    { id: 'app_taxi', name: '하루택시', emoji: '🚕', desc: '택시 호출.', price: 0 },
    { id: 'app_weather', name: '날씨', emoji: '🌤️', desc: '오늘·내일 날씨, 기온, 미세먼지.', price: 0 },
    { id: 'app_calendar', name: '캘린더', emoji: '📅', desc: '축제·월세·월급·자격증 시험 일정.', price: 0 },
    { id: 'app_shop', name: '바로쇼핑', emoji: '🛒', desc: '온라인 쇼핑(다음 날 집 앞 배송).', price: 0, shipping: 3000 },
    { id: 'app_news', name: '오늘뉴스', emoji: '📰', desc: '경제·사회 뉴스. 경제 이벤트 힌트.', price: 0 },
    { id: 'app_sns', name: '스냅로그', emoji: '📸', desc: '사진 올리고 좋아요 받기(기분 +).', price: 0 },
    { id: 'app_realty', name: '집구해', emoji: '🏠', desc: '매물·시세 확인, 방문 예약.', price: 0 },
    { id: 'app_car', name: '카마켓', emoji: '🚗', desc: '신차·중고차 시세.', price: 0 },
    { id: 'app_job', name: '알바하루', emoji: '💼', desc: '알바·채용 공고 검색과 지원.', price: 0 },
    { id: 'app_flight', name: '스카이티켓', emoji: '✈️', desc: '항공권·해외 숙소 예약.', price: 0 },
    { id: 'app_translate', name: '통역기', emoji: '🌐', desc: '해외에서 현지어 대화(언어 스킬 부족 보완).', price: 4900 },
    { id: 'app_pet', name: '펫다이어리', emoji: '🐾', desc: '반려동물 밥·산책·병원 기록.', price: 0 },
    { id: 'app_fish', name: '물때표', emoji: '🎣', desc: '물때·조황 정보. 오늘 잘 잡히는 어종.', price: 2900 },
    { id: 'app_health', name: '건강기록', emoji: '❤️', desc: '걸음 수·체력·수면 기록.', price: 0 },
  ];
  D.tv = [
    { id: 'ch_news', name: 'HBS 뉴스', no: 7, programs: [
      { name: '아침 뉴스 광장', hours: [6, 8], fx: { econHint: true } }, { name: 'HBS 9시 뉴스', hours: [21, 22], fx: { econHint: true } }, { name: '날씨와 생활', hours: [8, 9], fx: { weather: true } } ] },
    { id: 'ch_drama', name: '하루드라마', no: 11, programs: [
      { name: '드라마 「우리 집 앞 편의점」', hours: [20, 21], fx: { mood: 6 } }, { name: '사극 「달빛 왕세자」', hours: [22, 23], fx: { mood: 6 } }, { name: '아침 드라마 「며느리의 비밀」', hours: [9, 10], fx: { mood: 3 } } ] },
    { id: 'ch_variety', name: '웃음TV', no: 13, programs: [
      { name: '예능 「시골에서 한 달」', hours: [18, 19], fx: { mood: 8 } }, { name: '「노래 대결 판정단」', hours: [19, 20], fx: { mood: 8 } }, { name: '「동네 한 바퀴 먹방」', hours: [12, 13], fx: { mood: 6, hunger: -3 } } ] },
    { id: 'ch_cook', name: '쿡쿡채널', no: 21, programs: [
      { name: '「10분 자취 요리」', hours: [11, 12], fx: { cooking: 1 } }, { name: '「셰프의 비밀 레시피」', hours: [17, 18], fx: { cooking: 1, unlockRecipe: true } } ] },
    { id: 'ch_travel', name: '월드트래블', no: 24, programs: [
      { name: '「알프스 산장 일기」', hours: [14, 15], fx: { mood: 5, travelHint: 'switzerland' } }, { name: '「북유럽 오로라 기행」', hours: [23, 24], fx: { mood: 6, travelHint: 'norway' } }, { name: '「로키의 사계절」', hours: [10, 11], fx: { mood: 5, travelHint: 'canada' } } ] },
    { id: 'ch_econ', name: '머니톡 경제', no: 25, programs: [
      { name: '「장 마감 시황」', hours: [16, 17], fx: { finance: 1, econHint: true } }, { name: '「부동산 따라잡기」', hours: [20, 21], fx: { finance: 1, homeHint: true } } ] },
    { id: 'ch_sports', name: '스포츠하루', no: 30, programs: [
      { name: '프로야구 중계', hours: [18, 21], fx: { mood: 6 }, season: ['spring', 'summer', 'autumn'] }, { name: '겨울 스포츠 하이라이트', hours: [21, 22], fx: { mood: 5 }, season: ['winter'] }, { name: '「낚시 대물 열전」', hours: [6, 7], fx: { fishing: 1 } } ] },
    { id: 'ch_music', name: 'M하루', no: 33, programs: [
      { name: '「주간 음악 차트」', hours: [17, 18], fx: { mood: 6 } }, { name: '「한밤의 라이브」', hours: [0, 1], fx: { mood: 5 } } ] },
    { id: 'ch_kids', name: '꿈나무 키즈', no: 40, programs: [
      { name: '애니메이션 「고양이 우체부 모모」', hours: [16, 17], fx: { mood: 4 } }, { name: '「동물 친구 대백과」', hours: [8, 9], fx: { care: 1 } } ] },
    { id: 'ch_nature', name: '다큐 자연', no: 45, programs: [
      { name: '「바다의 사계」', hours: [15, 16], fx: { mood: 5, fishing: 1 } }, { name: '「반려동물 행동 교실」', hours: [19, 20], fx: { care: 1 } } ] },
    { id: 'ch_shopping', name: '하루홈쇼핑', no: 6, programs: [
      { name: '「오늘의 특가」', hours: [0, 24], fx: { shop: ['gift_hanwoo', 'face_mask_sheet', 'massage_chair', 'tv_mid', 'luggage'], discount: 0.15 } } ] },
  ];

  D._dupes = dupes;
  return D;
})();
