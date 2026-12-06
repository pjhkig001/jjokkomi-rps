/* =====================================================================
 * catalog.js — 캐릭터 카탈로그 (게임 데이터) [임시 데이터]
 * 외형 그림은 art.js(ASSETS)에서 같은 id로 매핑됩니다.
 * 새 캐릭터 추가: 여기 항목 추가 + art.js ASSETS에 같은 id로 그림 정의(또는 image 경로).
 * ===================================================================== */
(function (root) {
  const CATALOG = {
    // 아군(뽑기) 캐릭터 — rarity는 config.rarities의 id
    allies: [
      { id: 'kongtteok',  name: '콩떡이',   rarity: 'N',   desc: '머리에 새싹이 난 말랑 떡.' },
      { id: 'gyultteok',  name: '귤떡이',   rarity: 'N',   desc: '귤 모자를 쓰면 기분이 좋아진다.' },
      { id: 'jjokogom',   name: '쪼꼬곰',   rarity: 'N',   desc: '초코색 꼬마 곰.' },
      { id: 'gaeguri',    name: '개굴이',   rarity: 'N',   desc: '개구리 후드가 최애 옷.' },
      { id: 'ppojjakpeng',name: '뽀짝펭',   rarity: 'R',   desc: '펭귄 잠옷을 입은 떡.' },
      { id: 'somyang',    name: '솜양이',   rarity: 'R',   desc: '구름 같은 털뭉치.' },
      { id: 'kkulbeol',   name: '꿀벌이',   rarity: 'R',   desc: '더듬이가 쫑긋.' },
      { id: 'oridungjeol',name: '오리둥절', rarity: 'R',   desc: '늘 어리둥절한 오리.' },
      { id: 'yeoubi',     name: '여우비',   rarity: 'SR',  desc: '꼬리가 자랑인 꼬마 여우.' },
      { id: 'kulkulpanda',name: '쿨쿨판다', rarity: 'SR',  desc: '싸우는 중에도 졸고 있다.' },
      { id: 'dotoridaram',name: '도토리람', rarity: 'SR',  desc: '도토리를 꼭 쥔 다람쥐.' },
      { id: 'sangeo',     name: '상어후드', rarity: 'SSR', desc: '지느러미 후드를 쓴 용감한 떡.' },
      { id: 'kkotsasum',  name: '꽃사슴',   rarity: 'SSR', desc: '뿔에 꽃이 피었다.' },
      { id: 'gureumuni',  name: '구름유니', rarity: 'UR',  desc: '무지개 갈기의 전설.' },
      { id: 'kkomayong',  name: '꼬마용',   rarity: 'UR',  desc: '왕관을 쓴 아기 용.' },
    ],

    // 적 캐릭터 — 스테이지에서 사용
    enemies: [
      { id: 'e_slime',       name: '슬라임' },
      { id: 'e_slime_king',  name: '왕슬라임' },
      { id: 'e_bunny',       name: '심술토끼' },
      { id: 'e_bunny_boss',  name: '대장토끼' },
      { id: 'e_skull',       name: '해골' },
      { id: 'e_skull_king',  name: '해골왕' },
      { id: 'e_shroom',      name: '독버섯' },
      { id: 'e_ghost',       name: '유령' },
      { id: 'e_goblin',      name: '꼬마도깨비' },
      { id: 'e_goblin_boss', name: '대장도깨비' },
    ],
  };

  CATALOG.byId = {};
  CATALOG.allies.concat(CATALOG.enemies).forEach((c) => { CATALOG.byId[c.id] = c; });

  if (typeof module !== 'undefined' && module.exports) module.exports = CATALOG;
  else root.CATALOG = CATALOG;
})(this);
