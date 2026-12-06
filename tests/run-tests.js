/* 필수 검증 자동 테스트 — 실행: node tests/run-tests.js */
const assert = require('assert');
const CONFIG = require('../js/config.js');
const CATALOG = require('../js/catalog.js');
const ENGINE = require('../js/engine.js');
const LOGIC = require('../js/logic.js')(CONFIG, CATALOG, ENGINE);

let passed = 0;
function test(name, fn) {
  try { fn(); passed++; console.log('  ✓ ' + name); }
  catch (e) { console.log('  ✗ ' + name + '\n    ' + e.message); process.exitCode = 1; }
}
const S = 'scissors', R = 'rock', P = 'paper';
const fill = (a, n = 15) => Array.from({ length: n }, () => a);
const seq = (vals) => { let i = 0; return () => vals[i++ % vals.length]; };

function stateWithTeam(affs, durability) {
  const st = LOGIC.createNewState('2026-12-06');
  affs.forEach((aff, i) => {
    st.units.push({ id: 'u' + (i + 1), appearanceId: 'kongtteok', rarity: 'N', affinity: aff, durability: durability == null ? 10 : durability, maxDurability: 10 });
    st.team.push('u' + (i + 1));
  });
  st.nextUnitSeq = affs.length + 1;
  return st;
}
// 적 상성을 고정하는 rng: 스테이지 성향(weights) 구간의 가운데 값을 돌려줌. 카운터가 있으면 카운터 판정은 항상 빗나가게(0.999)
const enemyRng = (affs, stageId) => {
  const ai = CONFIG.stages[stageId - 1].ai || {};
  const w = ai.weights || { scissors: 1, rock: 1, paper: 1 };
  const total = ENGINE.AFFINITIES.reduce((t, k) => t + w[k], 0);
  const mid = {}; let acc = 0;
  for (const k of ENGINE.AFFINITIES) { mid[k] = (acc + w[k] / 2) / total; acc += w[k]; }
  const vals = [];
  affs.forEach((a) => { if (ai.counter) vals.push(0.999); vals.push(mid[a]); });
  return seq(vals);
};

console.log('전투 엔진');
test('9가지 상성 조합', () => {
  const table = {
    [S]: { [S]: 'tie', [R]: 'enemy', [P]: 'ally' },
    [R]: { [S]: 'ally', [R]: 'tie', [P]: 'enemy' },
    [P]: { [S]: 'enemy', [R]: 'ally', [P]: 'tie' },
  };
  for (const a of [S, R, P]) for (const e of [S, R, P]) assert.strictEqual(ENGINE.resolveClash(a, e), table[a][e], `${a} vs ${e}`);
});
test('동일 상성 동시 탈락 → 양쪽 전멸 무승부 (15회 충돌)', () => {
  const r = ENGINE.simulate(fill(R), fill(R));
  assert.strictEqual(r.outcome, 'draw');
  assert.strictEqual(r.events.length, 15);
  assert.strictEqual(r.allyEliminated, 15);
  assert.strictEqual(r.enemyEliminated, 15);
});
test('한 개체의 15연속 승리', () => {
  const r = ENGINE.simulate(fill(R), fill(S));
  assert.strictEqual(r.outcome, 'win');
  assert.strictEqual(r.allySurvivors, 15);
  assert.strictEqual(r.events.length, 15);
  assert.ok(r.events.every((e) => e.ally === 0));
  assert.strictEqual(r.events[14].allyStreak, 15);
});
test('패배 / 최대 29회 충돌', () => {
  const r = ENGINE.simulate(fill(S), fill(R));
  assert.strictEqual(r.outcome, 'lose');
  assert.strictEqual(r.enemySurvivors, 15);
  // 아군이 적을 14마리 이기고 마지막 1마리에게 15마리가 지는 최장 전투
  const r2 = ENGINE.simulate(fill(R, 14).concat([S]).slice(0, 15).map((_, i) => i === 0 ? R : S), fill(S, 14).concat([R]));
  assert.ok(r2.events.length <= 29);
  const allyAffs = fill(S); const enemyAffs = fill(P, 14).concat([R]);
  const r3 = ENGINE.simulate(allyAffs, enemyAffs);
  assert.strictEqual(r3.events.length, 29);
  assert.strictEqual(r3.outcome, 'lose');
});
test('충돌 수는 항상 15~29', () => {
  const rnd = () => [S, R, P][Math.floor(Math.random() * 3)];
  for (let k = 0; k < 3000; k++) {
    const r = ENGINE.simulate(Array.from({ length: 15 }, rnd), Array.from({ length: 15 }, rnd));
    assert.ok(r.events.length >= 15 && r.events.length <= 29, r.events.length);
  }
});

console.log('게임 로직');
test('초기 재화 1500, 새 상태에서만 지급', () => {
  const st = LOGIC.createNewState();
  assert.strictEqual(st.currency, 1500);
  const again = LOGIC.normalize(JSON.parse(JSON.stringify(Object.assign(st, { currency: 30 }))));
  assert.strictEqual(again.currency, 30);
});
test('뽑기: 비용 차감 1회, 미확정 상태에서 재뽑기 불가', () => {
  const st = LOGIC.createNewState();
  assert.ok(LOGIC.gachaRoll(st, Math.random).ok);
  assert.strictEqual(st.currency, 1400);
  assert.ok(!LOGIC.gachaRoll(st, Math.random).ok);
  assert.strictEqual(st.currency, 1400);
  const reloaded = LOGIC.normalize(JSON.parse(JSON.stringify(st)));
  assert.ok(reloaded.pendingGacha);
  const c = LOGIC.gachaConfirm(reloaded, P);
  assert.ok(c.ok);
  assert.strictEqual(c.unit.affinity, P);
  assert.strictEqual(c.unit.durability, c.unit.maxDurability);
});
test('1500으로 정확히 15번 뽑기 가능', () => {
  const st = LOGIC.createNewState();
  for (let i = 0; i < 15; i++) { assert.ok(LOGIC.gachaRoll(st, Math.random).ok); LOGIC.gachaConfirm(st, R); }
  assert.strictEqual(st.currency, 0);
  assert.ok(!LOGIC.gachaRoll(st, Math.random).ok);
  assert.strictEqual(st.units.length, 15);
});
test('탈락한 아군만 내구도 감소 (동시 탈락 포함)', () => {
  // 아군0 바위 vs 보 → 아군0 패배 / 아군1 가위가 보 처치 후 가위와 동시 탈락 / 아군2 바위가 나머지 처치
  const st = stateWithTeam([R, S].concat(fill(R, 13)));
  const enemies = [P, S].concat(fill(S, 13));
  const res = LOGIC.startBattle(st, 1, enemyRng(enemies, 1));
  assert.ok(res.ok, res.error);
  const b = res.battle;
  assert.strictEqual(b.outcome, 'win');
  assert.strictEqual(st.units[0].durability, 9); // 패배 탈락
  assert.strictEqual(st.units[1].durability, 9); // 동시 탈락
  for (let i = 2; i < 15; i++) assert.strictEqual(st.units[i].durability, 10);
  assert.strictEqual(b.allySurvivors, 13);
  assert.strictEqual(b.reward, 100 + 13 * 10);
});
test('보상 중복 방지: 결과 확인 전 재시작 불가', () => {
  const st = stateWithTeam(fill(R));
  const before = st.currency;
  assert.ok(LOGIC.startBattle(st, 1, enemyRng(fill(S), 1)).ok);
  const after = st.currency;
  assert.strictEqual(after - before, 100 + 15 * 10);
  assert.ok(!LOGIC.startBattle(st, 1, enemyRng(fill(S), 1)).ok);
  assert.strictEqual(st.currency, after);
  LOGIC.markBattleViewed(st);
  assert.ok(LOGIC.startBattle(st, 1, enemyRng(fill(S), 1)).ok);
});
test('패배/무승부 보상 = 탈락시킨 적 × 3 (동시 탈락 포함)', () => {
  const st = stateWithTeam(fill(R));
  const before = st.currency;
  const b = LOGIC.startBattle(st, 1, enemyRng(fill(R), 1)).battle;
  assert.strictEqual(b.outcome, 'draw');
  assert.strictEqual(st.currency - before, 15 * 3);
  assert.ok(st.units.every((u) => u.durability === 9));
});
test('내구도 0 출전 차단', () => {
  const st = stateWithTeam(fill(R), 0);
  assert.ok(!LOGIC.startBattle(st, 1, Math.random).ok);
  st.team = [];
  assert.ok(!LOGIC.addToTeam(st, 'u1').ok);
  st.units[0].durability = 1;
  assert.ok(LOGIC.addToTeam(st, 'u1').ok);
});
test('같은 개체 중복 편성 불가 / 15마리 미만 전투 불가', () => {
  const st = stateWithTeam(fill(R, 14));
  assert.ok(!LOGIC.addToTeam(st, 'u1').ok);
  assert.ok(!LOGIC.startBattle(st, 1, Math.random).ok);
});
test('생존 조건 미달 승리: 정상 보상, 해금 없음 / 달성 시 해금', () => {
  const st = stateWithTeam(fill(R));
  st.unlockedStage = 2;
  // 생존 15 → 조건 충족 → 3 해금
  let b = LOGIC.startBattle(st, 2, enemyRng(fill(S), 2)).battle;
  assert.strictEqual(b.newlyUnlocked, 3);
  LOGIC.markBattleViewed(st);
  // 3스테이지: 요구 생존보다 1마리 적게 살아남아 승리하도록 구성 (바위 n마리 + 가위 k마리)
  const k = CONFIG.stages[2].requiredSurvivors - 1;
  st.units.forEach((u, i) => { u.durability = 10; u.affinity = i < 15 - k ? R : S; });
  const before = st.currency;
  const e3 = fill(P);  // 적0 보가 아군 바위를 모두 처치 → 아군 가위 1마리가 15마리 처치, 생존 k
  b = LOGIC.startBattle(st, 3, enemyRng(e3, 3)).battle;
  assert.strictEqual(b.outcome, 'win');
  assert.strictEqual(b.allySurvivors, k);
  assert.strictEqual(b.conditionMet, false);
  assert.strictEqual(b.newlyUnlocked, null);
  assert.strictEqual(st.unlockedStage, 3);
  assert.strictEqual(st.currency - before, Math.round((100 + k * 10) * CONFIG.stages[2].rewardMul));
});
test('잠긴 스테이지 도전 불가', () => {
  const st = stateWithTeam(fill(R));
  assert.ok(!LOGIC.startBattle(st, 2, Math.random).ok);
});
test('회복: 최대치 초과 불가, 음수 재화 불가, 무료 회복 일일 제한', () => {
  const st = stateWithTeam([R], 3);
  st.currency = 5;
  const r = LOGIC.healPaid(st, 'u1', 'max');
  assert.strictEqual(r.healed, 2);
  assert.strictEqual(st.currency, 1);
  assert.ok(!LOGIC.healPaid(st, 'u1', 1).ok);
  assert.strictEqual(st.currency, 1);
  for (let i = 0; i < 3; i++) { st.units[0].durability = 1; assert.ok(LOGIC.healFree(st, 'u1', '2026-12-06').ok); assert.strictEqual(st.units[0].durability, 10); }
  st.units[0].durability = 1;
  assert.ok(!LOGIC.healFree(st, 'u1', '2026-12-06').ok);
  assert.ok(LOGIC.healFree(st, 'u1', '2026-12-07').ok); // 날짜 변경 시 초기화
  assert.ok(!LOGIC.healPaid(st, 'u1', 1).ok);           // 이미 가득
});
test('상성 변경 비용 50, 재화 부족 시 불가', () => {
  const st = stateWithTeam([R]);
  st.currency = 60;
  assert.ok(LOGIC.changeAffinity(st, 'u1', P).ok);
  assert.strictEqual(st.currency, 10);
  assert.ok(!LOGIC.changeAffinity(st, 'u1', S).ok);
  assert.strictEqual(st.units[0].affinity, P);
});
test('랜덤 배치는 순서만 섞음', () => {
  const st = stateWithTeam(fill(R));
  const before = st.team.slice().sort();
  LOGIC.shuffleTeam(st, Math.random);
  assert.deepStrictEqual(st.team.slice().sort(), before);
});
test('저장 보정: 최대 내구도 초과/음수 재화', () => {
  const st = stateWithTeam([R]);
  st.units[0].durability = 999; st.currency = -50;
  LOGIC.normalize(st);
  assert.strictEqual(st.units[0].durability, 10);
  assert.strictEqual(st.currency, 0);
});

console.log('난이도');
test('스테이지 성향: 비중대로 상성이 나옴', () => {
  const st = CONFIG.stages[0]; // 슬라임: 바위 비중 그대로
  let rock = 0, total = 0;
  for (let i = 0; i < 1500; i++) LOGIC.makeEnemyLineup(st, Math.random, fill(R)).forEach((e) => { total++; if (e.affinity === R) rock++; });
  const share = rock / total;
  const w = st.ai.weights, expect = w.rock / (w.scissors + w.rock + w.paper);
  assert.ok(Math.abs(share - expect) < 0.04, share + " vs " + expect);
});
test('카운터 AI: 한 상성 몰빵 팀을 응징', () => {
  const stage = { enemies: fill('e_slime'), ai: { weights: { scissors: 1, rock: 1, paper: 1 }, counter: 1 } };
  const e = LOGIC.makeEnemyLineup(stage, Math.random, fill(S));
  assert.ok(e.every((x) => x.affinity === R)); // 가위만 있으면 전부 바위
});
test('뒤 스테이지일수록 요구 생존 수·카운터·보상이 줄지 않음', () => {
  for (let i = 1; i < CONFIG.stages.length; i++) {
    const a = CONFIG.stages[i - 1], b = CONFIG.stages[i];
    assert.ok(b.requiredSurvivors >= a.requiredSurvivors, b.name);
    assert.ok((b.ai.counter || 0) >= (a.ai.counter || 0), b.name);
    assert.ok(b.rewardMul >= a.rewardMul, b.name);
  }
});

console.log(`\n${passed}개 통과${process.exitCode ? ' (실패 있음)' : ''}`);
