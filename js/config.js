/* =====================================================================
 * config.js — 밸런스/설정값 모음
 * 이 파일만 고쳐도 대부분의 밸런스를 조정할 수 있습니다.
 *  [확정] = 기획서에서 확정된 규칙/값 (값은 바꿀 수 있지만 기획상 고정)
 *  [임시] = 플레이 테스트용 임시값
 * ===================================================================== */
(function (root) {
  const CONFIG = {
    saveKey: 'rps-mvp-save-v1',
    saveVersion: 1,

    // ---- 전투 ----
    teamSize: 15,            // [확정] 팀 인원
    clashIntervalMs: 125,    // [확정] 충돌 간격 (초당 8회)
    battleIntroMs: 1100,     // [임시] 전투 시작 → 상성 공개 → 첫 충돌까지 연출 시간
    battleOutroMs: 650,      // [임시] 마지막 충돌 후 결과 화면까지 대기

    // ---- 등급 (등장 확률 %, 최대 내구도) ---- [임시]
    rarities: [
      { id: 'N',   name: '일반', weight: 50, maxDurability: 10,  color: '#a99a8a' },
      { id: 'R',   name: '고급', weight: 30, maxDurability: 20,  color: '#5aa9f0' },
      { id: 'SR',  name: '희귀', weight: 15, maxDurability: 30,  color: '#a873f0' },
      { id: 'SSR', name: '영웅', weight: 4,  maxDurability: 50,  color: '#f2a21f' },
      { id: 'UR',  name: '전설', weight: 1,  maxDurability: 100, color: '#ff5f8f' },
    ],

    // ---- 재화/비용 ---- [임시]
    initialCurrency: 1500,       // 일반 뽑기 15회 분량
    gachaCost: 100,
    healCostPerPoint: 2,         // 내구도 1당 비용
    affinityChangeCost: 50,

    // ---- 내구도 ---- [임시]
    durabilityLossOnKO: 1,       // 탈락 시 감소량 (동시 탈락 포함)

    // ---- 무료 회복 ---- [임시]
    dailyFreeHeals: 3,           // 하루 무료 회복 횟수 (로컬 날짜 변경 시 초기화)
    freeHealMode: 'full',        // 'full' = 선택한 개체를 최대치까지, 숫자 = 그만큼 회복

    // ---- 보상 ---- [임시]
    reward: {
      winBase: 100,              // 승리 기본 보상
      perSurvivor: 10,           // 승리 시 아군 생존 1마리당
      perEnemyKOOnLoss: 3,       // 패배/무승부 시 탈락시킨 적 1마리당 (동시 탈락 포함)
    },

    // ---- 스테이지 ---- [임시] 난이도 곡선: tools/balance_sim.js 로 시뮬레이션해서 정함
    // bg: 전투 배경 이미지 ID (assets/bg/<id>.jpg)
    // enemies: 적 외형 ID 배열(앞=선두). 개수가 teamSize보다 적으면 마지막 외형으로 채웁니다.
    // ai.weights: 적 상성 성향(가위/바위/보 비중). 외형은 고정, 상성은 매 도전마다 이 비중으로 칸마다 독립 추첨.
    // ai.counter: 칸마다 이 확률로 "내 팀에서 무작위로 고른 1마리"를 이기는 상성을 냄 (한 상성 몰빵을 응징)
    // requiredSurvivors: 이 수 이상 살아남아 이기면 다음 스테이지 해금
    // rewardMul: 이 스테이지 보상 배율 (어려운 곳일수록 많이)
    // hint: 스테이지 선택 화면에 보이는 성향 힌트 (구체적인 상성·인원·순서는 숨김)
    stages: [
      { id: 1, name: '슬라임 군단', bg: 'bg_forest', requiredSurvivors: 2, rewardMul: 1.0,
        ai: { weights: { scissors: 1, rock: 8, paper: 1 }, counter: 0 },
        hint: '말랑해 보여도 속은 단단해요. 주먹을 꽉 쥐고 있는 것 같은데…',
        enemies: rep('e_slime', 14).concat(['e_slime_king']) },
      { id: 2, name: '토끼 군단', bg: 'bg_meadow', requiredSurvivors: 2, rewardMul: 1.15,
        ai: { weights: { scissors: 7, rock: 1, paper: 2 }, counter: 0 },
        hint: '당근을 싹둑싹둑 자르는 걸 좋아해요.',
        enemies: rep('e_bunny', 14).concat(['e_bunny_boss']) },
      { id: 3, name: '해골 군단', bg: 'bg_ruins', requiredSurvivors: 2, rewardMul: 1.3,
        ai: { weights: { scissors: 1, rock: 2, paper: 7 }, counter: 0.1 },
        hint: '뼈만 남은 손바닥을 활짝 펴고 흔들어요.',
        enemies: rep('e_skull', 14).concat(['e_skull_king']) },
      { id: 4, name: '독버섯 군단', bg: 'bg_mushroom', requiredSurvivors: 2, rewardMul: 1.5,
        ai: { weights: { scissors: 4.5, rock: 1, paper: 4.5 }, counter: 0.15 },
        hint: '갓을 쫙 펴거나, 포자를 싹둑 자르거나. 둘 중 하나예요.',
        enemies: rep('e_shroom', 15) },
      { id: 5, name: '유령 군단', bg: 'bg_graveyard', requiredSurvivors: 2, rewardMul: 1.7,
        ai: { weights: { scissors: 2.5, rock: 5, paper: 2.5 }, counter: 0.25 },
        hint: '주먹을 즐겨 쥐지만, 네 마음도 읽으려 해요. 한 상성으로 몰면 위험!',
        enemies: rep('e_ghost', 15) },
      { id: 6, name: '도깨비 군단', bg: 'bg_mountain', requiredSurvivors: 2, rewardMul: 2.0,
        ai: { weights: { scissors: 1, rock: 1, paper: 1 }, counter: 0.35 },
        hint: '방망이를 휘두르며 네 팀 구성을 꿰뚫어 봐요.',
        enemies: rep('e_goblin', 14).concat(['e_goblin_boss']) },
      { id: 7, name: '왕들의 행진', bg: 'bg_ruins', requiredSurvivors: 3, rewardMul: 2.4,
        ai: { weights: { scissors: 1, rock: 1, paper: 1 }, counter: 0.5 },
        hint: '각 군단의 대장들이 모였어요. 버릇이 모두 달라요.',
        enemies: ['e_slime_king', 'e_bunny_boss', 'e_skull_king', 'e_goblin_boss', 'e_slime_king', 'e_bunny_boss', 'e_skull_king', 'e_goblin_boss', 'e_slime_king', 'e_bunny_boss', 'e_skull_king', 'e_goblin_boss', 'e_skull_king', 'e_bunny_boss', 'e_goblin_boss'] },
      { id: 8, name: '도깨비 대왕', bg: 'bg_mountain', requiredSurvivors: 4, rewardMul: 3.0,
        ai: { weights: { scissors: 1, rock: 1, paper: 1 }, counter: 0.6 },
        hint: '최종 시련. 거의 모든 수를 읽혀요. 운과 균형만이 살 길!',
        enemies: rep('e_goblin', 7).concat(rep('e_goblin_boss', 1), rep('e_goblin', 6), ['e_goblin_boss']) },
    ],
  };

  function rep(id, n) { return Array.from({ length: n }, () => id); }

  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
  else root.CONFIG = CONFIG;
})(this);
