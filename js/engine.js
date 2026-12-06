/* =====================================================================
 * engine.js — 가위바위보 전투 판정 (순수 로직, DOM/시간/프레임 무관)
 * 결과는 전투 시작 시 한 번에 계산되고, 애니메이션은 events를 재생만 합니다.
 * ===================================================================== */
(function (root) {
  const AFFINITIES = ['scissors', 'rock', 'paper'];
  const AFF_INFO = {
    scissors: { name: '가위', icon: '✌️' },
    rock:     { name: '바위', icon: '✊' },
    paper:    { name: '보',   icon: '✋' },
  };
  // 가위 > 보, 바위 > 가위, 보 > 바위
  const BEATS = { scissors: 'paper', rock: 'scissors', paper: 'rock' };

  /** 한 번의 충돌: 'ally' | 'enemy' | 'tie' */
  function resolveClash(allyAff, enemyAff) {
    if (allyAff === enemyAff) return 'tie';
    return BEATS[allyAff] === enemyAff ? 'ally' : 'enemy';
  }

  /**
   * 전투 시뮬레이션
   * @param {string[]} allyAffs  아군 상성 (index 0 = 선두)
   * @param {string[]} enemyAffs 적군 상성
   * @returns {{events, outcome, allySurvivors, enemySurvivors, allyEliminated, enemyEliminated, allyKOIndices, enemyKOIndices}}
   *   events[k] = { ally: 아군 index, enemy: 적 index, result, allyStreak, enemyStreak }
   */
  function simulate(allyAffs, enemyAffs) {
    const A = allyAffs.length, E = enemyAffs.length;
    let i = 0, j = 0, allyStreak = 0, enemyStreak = 0;
    const events = [];
    while (i < A && j < E) {
      const result = resolveClash(allyAffs[i], enemyAffs[j]);
      if (result === 'ally') { allyStreak++; enemyStreak = 0; }
      else if (result === 'enemy') { enemyStreak++; allyStreak = 0; }
      else { allyStreak = 0; enemyStreak = 0; }
      events.push({ ally: i, enemy: j, result, allyStreak, enemyStreak });
      if (result === 'ally') j++;
      else if (result === 'enemy') i++;
      else { i++; j++; }
    }
    const allyWiped = i >= A, enemyWiped = j >= E;
    const outcome = allyWiped && enemyWiped ? 'draw' : enemyWiped ? 'win' : 'lose';
    const range = (n) => Array.from({ length: n }, (_, k) => k);
    return {
      events,
      outcome,
      allySurvivors: A - i,
      enemySurvivors: E - j,
      allyEliminated: i,
      enemyEliminated: j,
      allyKOIndices: range(i),
      enemyKOIndices: range(j),
    };
  }

  function randomAffinity(rng) {
    return AFFINITIES[Math.floor(rng() * AFFINITIES.length)];
  }

  const ENGINE = { AFFINITIES, AFF_INFO, BEATS, resolveClash, simulate, randomAffinity };
  if (typeof module !== 'undefined' && module.exports) module.exports = ENGINE;
  else root.ENGINE = ENGINE;
})(this);
