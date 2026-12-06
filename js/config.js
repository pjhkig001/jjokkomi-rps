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

    // ---- 스테이지 ---- [임시]
    // bg: 전투 배경 이미지 ID (assets/bg/<id>.jpg)
    // enemies: 적 외형 ID 배열(앞=선두). 개수가 teamSize보다 적으면 마지막 외형으로 채웁니다.
    // 외형은 고정, 상성은 매 도전마다 각 칸이 가위/바위/보 동일 확률로 독립 추첨됩니다.
    stages: [
      { id: 1, name: '슬라임 군단', bg: 'bg_forest',    requiredSurvivors: 1, enemies: rep('e_slime', 14).concat(['e_slime_king']) },
      { id: 2, name: '토끼 군단',   bg: 'bg_meadow',    requiredSurvivors: 2, enemies: rep('e_bunny', 14).concat(['e_bunny_boss']) },
      { id: 3, name: '해골 군단',   bg: 'bg_ruins',     requiredSurvivors: 3, enemies: rep('e_skull', 14).concat(['e_skull_king']) },
      { id: 4, name: '독버섯 군단', bg: 'bg_mushroom',  requiredSurvivors: 4, enemies: rep('e_shroom', 15) },
      { id: 5, name: '유령 군단',   bg: 'bg_graveyard', requiredSurvivors: 5, enemies: rep('e_ghost', 15) },
      { id: 6, name: '도깨비 군단', bg: 'bg_mountain',  requiredSurvivors: 6, enemies: rep('e_goblin', 14).concat(['e_goblin_boss']) },
    ],
  };

  function rep(id, n) { return Array.from({ length: n }, () => id); }

  if (typeof module !== 'undefined' && module.exports) module.exports = CONFIG;
  else root.CONFIG = CONFIG;
})(this);
