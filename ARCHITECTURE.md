# 하루 시티 (Haru City) — 구조 문서

Three.js r128(`js/lib/three.min.js`), 빌드 없음, 전역 네임스페이스 `window.HC`.
모든 브랜드·회사·가게 이름은 **가상의 이름**입니다(실제 상표 금지). 나라 이름은 실제 이름을 씁니다.
화면 글자는 전부 한국어입니다.

## 파일

| 파일 | 내용 |
|---|---|
| js/core.js | 유틸(HC.won, HC.josa, HC.rng), 재질 HC.mat, 글자 텍스처 HC.textTex, 합치기 HC.Builder, 충돌 HC.Colliders / HC.moveBody, 입력 HC.Input |
| js/data.js | `HC.DATA`: 물건·음식·옷·가구·동물·차·집·직업·주식·나라·행사·물고기·레시피 등 모든 표 |
| js/city.js | `HC.buildCity(scene)` → 한국 도시 월드(아래 World 규약) |
| js/abroad.js | `HC.buildAbroad(scene, countryId)` → 해외 월드(산·등산로·케이블카) |
| js/sky.js | 시간·하늘·해/달·계절·눈 |
| js/actors.js | 플레이어 캐릭터(옷), 행인 NPC, 차량, 반려동물 |
| js/interiors.js | 건물 안 공간(문으로 들어가면 별도 Scene) |
| js/life.js | 돈·은행·주식·복권·직업·가게·요리·집·저장 |
| js/ui.js | HUD·창·휴대폰·가방 |
| js/main.js | 게임 루프 |

## 좌표·단위
- 1 단위 = 1m, y 위, 지면 y=0 (강바닥 등은 음수 가능).
- `rotY` 는 Three.js 의 y축 회전. 문 `rotY` 는 **바깥(길 쪽)을 보는 방향**: 바깥 방향 벡터 = (sin rotY, 0, cos rotY).

## World 규약 (city.js · abroad.js 가 반환)

```js
{
  id: 'korea',                 // 또는 해외 나라 id
  group: THREE.Group,          // scene 에 이미 추가된 루트
  colliders: HC.Colliders,     // 벽/건물/가로등 등. 'walk' 태그 = 위를 걸을 수 있는 바닥(옆은 안 막음)
  groundAt(x, z) -> number,    // 지형 높이(평지는 0)
  waterAt(x, z) -> number|null,// 그 위치 물 표면 높이(강/바다/호수), 없으면 null
  bounds: {x0, x1, z0, z1},    // 걸어다닐 수 있는 범위
  spawn: {x, y, z, rotY},      // 시작(원룸 건물 문 앞)
  points: [ Point ],           // E 키로 쓰는 모든 것 (아래)
  roads: [{x0, z0, x1, z1, w}],// 차도 중심선(직선) 과 폭 — 차량 AI 용. 교차로는 선분 끝이 맞닿음
  walks: [{x0, z0, x1, z1}],   // 인도 중심선 — 행인 AI 용
  river: {axis:'x'|'z', c, half, y, x0, x1, z0, z1} | null,   // 강 띠(겨울에 얼음)
  seasonal: {                  // 계절별로 sky.js 가 색을 바꿈
    leaf: [Material],          // 가로수·공원 나무 잎 (봄 연두/벚꽃 · 여름 초록 · 가을 주황 · 겨울 숨김)
    blossom: [Object3D],       // 벚꽃 나무 등 봄에만 보일 것(없어도 됨)
    grass: [Material],         // 잔디
    snow: THREE.Group,         // 겨울에만 보이는 눈(지붕·길가)
    water: [Mesh], ice: [Mesh] // 겨울엔 water 숨기고 ice 보이기 (ice 위는 걸을 수 있게 colliders 에 'ice' 태그로 넣어 둠 — 겨울에만 유효)
  },
  night: [Material],           // 밤에 켜질 것(창문 불빛, 간판, 가로등) — emissiveIntensity 를 0~1 로 조절함
  lamps: [{x, y, z}],          // 가로등 머리 위치(밤에 가까운 몇 개만 실제 PointLight)
  update(dt, t) {}             // 관람차 회전 등 애니메이션 (선택)
}
```

### Point (E 키 상호작용)
```js
{ kind, id, name, x, y, z, r /*반경, 기본 2*/, rotY, data /*kind 별 추가 정보*/ }
```
`kind` 목록:
- `door` — 건물 입구. `data.type` = 실내 종류(아래), `data.biz` = 가게 고유 id(같은 종류 여러 개 구분), `name` = 간판 이름.
- `atm` · `bus` (data.line, data.stop) · `subway` (data.station) · `gas` (주유기) · `vending` (자판기)
- `fish` (낚시 자리: 부두/다리 위) · `boat` (배 빌리는 곳) · `icefish` (겨울 얼음낚시 자리)
- `ride` (놀이공원·워터파크 놀이기구: data.ride = 'ferris'|'coaster'|'carousel'|'drop'|'slide'|'wave'|'lazy')
- `bench` (앉기) · `view` (전망 포인트) · `cablecar` (해외) · `trail` (등산로 시작/정상)
- `carlot` (내 차 세워두는 자리: 집 앞 주차장)

### 실내 종류 `data.type`
`oneroom`(시작 원룸 건물), `apt`(아파트 동), `house`(주택), `mart`, `conv`(편의점), `gym`, `hospital`, `pharmacy`, `fire`, `police`,
`adopt`(동물 입양센터), `realty`(부동산), `motors`(자동차 판매), `restaurant`, `cafe`, `bakery`, `bar`, `mall`(대형 쇼핑몰 — 안에 여러 가게),
`cinema`, `karaoke`, `stationery`, `clothes`, `hair`, `bank`, `casino`, `library`, `office`(회사; data.company = 회사 id),
`observatory`(전망대 타워), `airport`, `subway`(역 입구), `amuse`(놀이공원 매표소), `waterpark`(워터파크 매표소), `pcbang`, `school`, `post`.

## HC.DATA 규약 (data.js)
가격은 모두 **원(정수)**. 각 항목 `id` 는 영문 소문자_밑줄, 전체에서 유일.

```js
HC.DATA = {
  items: { [id]: { name, emoji, cat, price, w /*무게(가방 칸)*/, use?: {hunger, thirst, energy, mood, health}, desc,
                   cook? /*재료면 true*/, stores: ['mart','conv',...] } },
  recipes: [{ id, name, emoji, need: {itemId: n}, tool: 'stove'|'oven'|'micro'|'none', time /*게임 분*/, out: itemId }],
  menus: { cafe: [itemId...], restaurant_kr: [...], bar: [...], bakery: [...], ... },   // 가게에서 바로 먹는 메뉴(아이템 id)
  clothes: { [id]: { name, slot: 'top'|'bottom'|'shoes'|'hat'|'outer'|'acc', color: 0xrrggbb, price, warm /*0~3*/, style, store } },
  furniture: { [id]: { name, emoji, price, kind: 'tv'|'pc'|'fridge'|'stove'|'bed'|'wardrobe'|'sofa'|'table'|'calendar'|'plant'|'lamp'|..., desc } },
  pets: { [id]: { name, species: 'dog'|'cat'|'rabbit'|'hamster'|'parrot'|..., breed, color, size, fee, food: itemId, desc } },
  cars: { [id]: { name, maker /*가상*/, shape: 'small'|'sedan'|'suv'|'ev'|'sport'|'super'|'truck'|'van', color, price, vmax /*m/s*/, acc, fuelEff /*km/L*/, tank /*L*/, ev? } },
  homes: { [id]: { name, kind: 'oneroom'|'officetel'|'apt'|'house'|'villa'|'penthouse', country, price, rentMonthly?, rooms, desc } },
  jobs: { [id]: { name, kind: 'parttime'|'company'|'abroad', place: 실내종류, wage /*시급(알바) 또는 월급(회사)*/, hours: [시작, 끝], req?: {edu, skill, ...}, game: 미니게임 id, desc } },
  companies: { [id]: { name, sector, desc } },       // 회사이자 상장 주식
  stocks: { [id]: { name, sector, price, beta /*경기 민감도*/, vol /*변동성*/, div } },
  countries: { [id]: { name, flag, city, currency, rate /*1 현지화폐 = 원*/, flight /*원*/, hours, lang, mountain, cablecar, festivals: [...] } },
  festivals: { korea: [{ month, day?, name, desc, effect }], [countryId]: [...] },
  fish: { [id]: { name, emoji, price, where: ['river','sea','lake','ice'], season: ['spring','summer','autumn','winter'], rarity, size: [min,max] } },
  lottery: {...}, casino: {...}, gym: {...}, hospital: {...}, hair: {...}
}
```
