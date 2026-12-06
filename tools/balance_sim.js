/* 난이도 시뮬레이터 — 실행: node tools/balance_sim.js [판수=3000]
 * 스테이지마다 플레이어 유형별 승률과 "해금 조건 달성률"을 계산합니다.
 *  고수   : 가위/바위/보 마릿수 조합(136가지) 중 해금 달성률이 가장 높은 조합 (순서는 매번 섞음)
 *  균형형 : 5/5/5
 *  무작위 : 15마리 상성을 아무렇게나
 * 아래 표의 "req별 달성률"을 보고 config.js의 requiredSurvivors를 정합니다. */
const CONFIG = require('../js/config.js');
const CATALOG = require('../js/catalog.js');
const ENGINE = require('../js/engine.js');
const LOGIC = require('../js/logic.js')(CONFIG, CATALOG, ENGINE);

const N = +process.argv[2] || 3000;
const [S, R, P] = ENGINE.AFFINITIES;
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const teamOf = (s, r, p) => Array(s).fill(S).concat(Array(r).fill(R), Array(p).fill(P));

function run(stage, makeTeam, n) {
  let win = 0;
  const surv = new Array(16).fill(0); // 승리 시 생존 수 분포
  for (let i = 0; i < n; i++) {
    const allies = makeTeam();
    const enemies = LOGIC.makeEnemyLineup(stage, Math.random, allies).map((e) => e.affinity);
    const r = ENGINE.simulate(allies, enemies);
    if (r.outcome === 'win') { win++; surv[r.allySurvivors]++; }
  }
  const clearAt = (req) => surv.slice(req).reduce((a, b) => a + b, 0) / n;
  return { win: win / n, clearAt };
}

const pct = (x) => (x * 100).toFixed(0).padStart(3) + '%';
console.log(`판수 ${N} (고수 탐색은 조합당 ${Math.round(N / 6)}판 후 상위 조합 재측정)\n`);
for (const stage of CONFIG.stages) {
  const req = stage.requiredSurvivors;
  // 고수: 조합 탐색
  let best = null;
  for (let s = 0; s <= 15; s++) for (let r = 0; s + r <= 15; r++) {
    const p = 15 - s - r;
    const res = run(stage, () => shuffle(teamOf(s, r, p)), Math.round(N / 6));
    const score = res.clearAt(req);
    if (!best || score > best.score) best = { s, r, p, score };
  }
  const expert = run(stage, () => shuffle(teamOf(best.s, best.r, best.p)), N);
  const balanced = run(stage, () => shuffle(teamOf(5, 5, 5)), N);
  const naive = run(stage, () => Array.from({ length: 15 }, () => ENGINE.AFFINITIES[Math.floor(Math.random() * 3)]), N);
  console.log(`[${stage.id}] ${stage.name}  요구 생존 ${req}  보상×${stage.rewardMul}  카운터 ${stage.ai.counter}`);
  console.log(`  고수(✌${best.s} ✊${best.r} ✋${best.p})  승률 ${pct(expert.win)}  해금 ${pct(expert.clearAt(req))}`);
  console.log(`  균형형(5/5/5)        승률 ${pct(balanced.win)}  해금 ${pct(balanced.clearAt(req))}`);
  console.log(`  무작위               승률 ${pct(naive.win)}  해금 ${pct(naive.clearAt(req))}`);
  console.log('  고수 req별 해금률: ' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => `${k}:${pct(expert.clearAt(k)).trim()}`).join(' '));
  console.log('  균형 req별 해금률: ' + [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => `${k}:${pct(balanced.clearAt(k)).trim()}`).join(' '));
  console.log('');
}
