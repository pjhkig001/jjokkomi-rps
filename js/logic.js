/* =====================================================================
 * logic.js — 게임 규칙/상태 변경 (DOM 없음, Node 테스트 가능)
 * 모든 함수는 state를 직접 바꾸고 { ok, error?, ... } 를 반환합니다.
 * 저장은 호출한 쪽(ui.js)이 성공 시 즉시 수행합니다.
 * ===================================================================== */
(function (root) {
  function createLogic(CONFIG, CATALOG, ENGINE) {
    const rarityById = {};
    CONFIG.rarities.forEach((r) => { rarityById[r.id] = r; });

    const fail = (error) => ({ ok: false, error });

    function localDateString(d) {
      d = d || new Date();
      const p = (n) => String(n).padStart(2, '0');
      return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
    }

    function createNewState(today) {
      return {
        version: CONFIG.saveVersion,
        initialized: true,              // 초기 재화는 새 저장 생성 시 한 번만 지급
        currency: CONFIG.initialCurrency,
        units: [],
        nextUnitSeq: 1,
        team: [],
        unlockedStage: CONFIG.stages[0].id,
        clearedStages: [],
        freeHeal: { date: today || localDateString(), used: 0 },
        pendingGacha: null,
        lastBattle: null,
        battleSeq: 0,
        settings: { muted: false },
        stats: { battles: 0, wins: 0, gachaPulls: 0 },
      };
    }

    /** 불러온 저장 데이터 보정 (음수 재화, 최대 내구도 초과, 잘못된 팀 등) */
    function normalize(state) {
      state.currency = Math.max(0, Math.floor(Number(state.currency) || 0));
      state.units = (state.units || []).filter((u) => u && u.id && CATALOG.byId[u.appearanceId]);
      state.units.forEach((u) => {
        const r = rarityById[u.rarity] || rarityById.N;
        u.rarity = r.id;
        u.maxDurability = r.maxDurability;            // 설정 변경 시 최대치도 따라감
        u.durability = Math.min(u.maxDurability, Math.max(0, Math.floor(Number(u.durability) || 0)));
        if (ENGINE.AFFINITIES.indexOf(u.affinity) < 0) u.affinity = 'rock';
      });
      const ids = new Set(state.units.map((u) => u.id));
      const seen = new Set();
      state.team = (state.team || []).filter((id) => ids.has(id) && !seen.has(id) && seen.add(id)).slice(0, CONFIG.teamSize);
      if (!CONFIG.stages.some((s) => s.id === state.unlockedStage)) state.unlockedStage = CONFIG.stages[0].id;
      state.clearedStages = state.clearedStages || [];
      state.freeHeal = state.freeHeal || { date: localDateString(), used: 0 };
      state.settings = state.settings || { muted: false };
      state.stats = state.stats || { battles: 0, wins: 0, gachaPulls: 0 };
      return state;
    }

    function getUnit(state, id) { return state.units.find((u) => u.id === id) || null; }
    function getStage(id) { return CONFIG.stages.find((s) => s.id === id) || null; }
    function isStageUnlocked(state, id) {
      const idx = CONFIG.stages.findIndex((s) => s.id === id);
      const unlockedIdx = CONFIG.stages.findIndex((s) => s.id === state.unlockedStage);
      return idx >= 0 && idx <= unlockedIdx;
    }

    // ------------------------------------------------------------ 무료 회복
    function ensureDaily(state, today) {
      today = today || localDateString();
      if (state.freeHeal.date !== today) state.freeHeal = { date: today, used: 0 };
    }
    function freeHealsLeft(state, today) {
      ensureDaily(state, today);
      return Math.max(0, CONFIG.dailyFreeHeals - state.freeHeal.used);
    }

    // ------------------------------------------------------------ 뽑기
    function rollRarity(rng) {
      const total = CONFIG.rarities.reduce((s, r) => s + r.weight, 0);
      let x = rng() * total;
      for (const r of CONFIG.rarities) { if ((x -= r.weight) < 0) return r.id; }
      return CONFIG.rarities[CONFIG.rarities.length - 1].id;
    }

    function gachaRoll(state, rng) {
      if (state.pendingGacha) return fail('상성을 아직 정하지 않은 캐릭터가 있어요.');
      if (state.currency < CONFIG.gachaCost) return fail('재화가 부족해요.');
      const rarity = rollRarity(rng);
      let pool = CATALOG.allies.filter((c) => c.rarity === rarity);
      if (!pool.length) pool = CATALOG.allies;
      const pick = pool[Math.floor(rng() * pool.length)];
      // 재화 차감과 미확정 뽑기 기록을 같은 저장에 묶음 → 새로고침해도 중복 차감/재추첨 없음
      state.currency -= CONFIG.gachaCost;
      state.pendingGacha = { appearanceId: pick.id, rarity };
      state.stats.gachaPulls++;
      return { ok: true, pending: state.pendingGacha };
    }

    function gachaConfirm(state, affinity) {
      if (!state.pendingGacha) return fail('확정할 뽑기가 없어요.');
      if (ENGINE.AFFINITIES.indexOf(affinity) < 0) return fail('상성을 선택해 주세요.');
      const r = rarityById[state.pendingGacha.rarity];
      const unit = {
        id: 'u' + state.nextUnitSeq++,
        appearanceId: state.pendingGacha.appearanceId,
        rarity: r.id,
        affinity,
        durability: r.maxDurability,     // 획득 시 최대 내구도
        maxDurability: r.maxDurability,
        obtainedAt: Date.now(),
      };
      state.units.push(unit);
      state.pendingGacha = null;
      return { ok: true, unit };
    }

    // ------------------------------------------------------------ 회복 / 상성 변경
    function healFree(state, unitId, today) {
      const u = getUnit(state, unitId);
      if (!u) return fail('캐릭터를 찾을 수 없어요.');
      if (u.durability >= u.maxDurability) return fail('이미 내구도가 가득 찼어요.');
      if (freeHealsLeft(state, today) <= 0) return fail('오늘 무료 회복을 모두 사용했어요.');
      const amount = CONFIG.freeHealMode === 'full' ? u.maxDurability : Number(CONFIG.freeHealMode) || 0;
      const before = u.durability;
      u.durability = Math.min(u.maxDurability, u.durability + amount);
      state.freeHeal.used++;
      return { ok: true, healed: u.durability - before };
    }

    /** points: 숫자 또는 'max'(보유 재화로 가능한 만큼, 최대치까지) */
    function healPaid(state, unitId, points) {
      const u = getUnit(state, unitId);
      if (!u) return fail('캐릭터를 찾을 수 없어요.');
      const missing = u.maxDurability - u.durability;
      if (missing <= 0) return fail('이미 내구도가 가득 찼어요.');
      const affordable = Math.floor(state.currency / CONFIG.healCostPerPoint);
      let n = points === 'max' ? Math.min(missing, affordable) : Math.min(missing, Math.floor(points));
      if (n <= 0) return fail('재화가 부족해요.');
      const cost = n * CONFIG.healCostPerPoint;
      if (cost > state.currency) return fail('재화가 부족해요.');
      state.currency -= cost;
      u.durability += n;
      return { ok: true, healed: n, cost };
    }

    function healCostToFull(unit) { return (unit.maxDurability - unit.durability) * CONFIG.healCostPerPoint; }

    function changeAffinity(state, unitId, affinity) {
      const u = getUnit(state, unitId);
      if (!u) return fail('캐릭터를 찾을 수 없어요.');
      if (ENGINE.AFFINITIES.indexOf(affinity) < 0) return fail('잘못된 상성이에요.');
      if (u.affinity === affinity) return fail('이미 같은 상성이에요.');
      if (state.currency < CONFIG.affinityChangeCost) return fail('재화가 부족해요.');
      state.currency -= CONFIG.affinityChangeCost;
      u.affinity = affinity;
      return { ok: true };
    }

    // ------------------------------------------------------------ 팀 편성
    function addToTeam(state, unitId, slot) {
      const u = getUnit(state, unitId);
      if (!u) return fail('캐릭터를 찾을 수 없어요.');
      if (u.durability <= 0) return fail('내구도가 0이라 출전할 수 없어요.');
      if (state.team.indexOf(unitId) >= 0) return fail('이미 편성된 캐릭터예요.');
      if (typeof slot === 'number' && slot >= 0 && slot < state.team.length) {
        state.team[slot] = unitId; // 해당 칸 교체
        return { ok: true };
      }
      if (state.team.length >= CONFIG.teamSize) return fail(`팀은 최대 ${CONFIG.teamSize}마리예요.`);
      state.team.push(unitId);
      return { ok: true };
    }
    function removeFromTeam(state, unitId) {
      const i = state.team.indexOf(unitId);
      if (i < 0) return fail('편성되지 않은 캐릭터예요.');
      state.team.splice(i, 1);
      return { ok: true };
    }
    function moveTeamSlot(state, from, to) {
      if (from < 0 || from >= state.team.length) return fail('잘못된 위치');
      to = Math.max(0, Math.min(state.team.length - 1, to));
      const [id] = state.team.splice(from, 1);
      state.team.splice(to, 0, id);
      return { ok: true };
    }
    function swapTeamSlots(state, a, b) {
      if (a < 0 || b < 0 || a >= state.team.length || b >= state.team.length) return fail('잘못된 위치');
      const t = state.team[a]; state.team[a] = state.team[b]; state.team[b] = t;
      return { ok: true };
    }
    /** 랜덤 배치: MVP에서는 선택된 15마리의 순서만 섞음 */
    function shuffleTeam(state, rng) {
      const t = state.team;
      for (let i = t.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const x = t[i]; t[i] = t[j]; t[j] = x;
      }
      return { ok: true };
    }
    /** [임시 편의 기능] 출전 가능한 캐릭터로 빈칸 채우기 (내구도 높은 순) */
    function autoFillTeam(state) {
      const avail = state.units
        .filter((u) => u.durability > 0 && state.team.indexOf(u.id) < 0)
        .sort((a, b) => b.durability - a.durability);
      while (state.team.length < CONFIG.teamSize && avail.length) state.team.push(avail.shift().id);
      return { ok: true };
    }
    function clearTeam(state) { state.team = []; return { ok: true }; }

    function teamProblems(state) {
      const problems = [];
      if (state.team.length < CONFIG.teamSize) problems.push(`팀이 ${state.team.length}/${CONFIG.teamSize}마리예요.`);
      const seen = new Set();
      state.team.forEach((id, i) => {
        const u = getUnit(state, id);
        if (!u) problems.push(`${i + 1}번 칸 캐릭터가 없어요.`);
        else if (u.durability <= 0) problems.push(`${i + 1}번 칸 ${CATALOG.byId[u.appearanceId].name}의 내구도가 0이에요.`);
        if (seen.has(id)) problems.push(`${i + 1}번 칸 중복 편성`);
        seen.add(id);
      });
      return problems;
    }
    function readyUnitCount(state) { return state.units.filter((u) => u.durability > 0).length; }

    // ------------------------------------------------------------ 전투
    // 상성 X를 이기는 상성
    const COUNTER_OF = { scissors: 'rock', rock: 'paper', paper: 'scissors' };
    function pickWeighted(weights, rng) {
      const keys = ENGINE.AFFINITIES;
      const total = keys.reduce((t, k) => t + (weights[k] || 0), 0);
      if (total <= 0) return ENGINE.randomAffinity(rng);
      let x = rng() * total;
      for (const k of keys) { if ((x -= weights[k] || 0) < 0) return k; }
      return keys[keys.length - 1];
    }
    /**
     * 적 편성 생성. 외형은 스테이지에 고정, 상성은 칸마다 독립 추첨:
     *  - ai.counter 확률로 내 팀에서 무작위로 고른 1마리를 이기는 상성
     *  - 아니면 ai.weights 성향대로 (없으면 균등)
     */
    function makeEnemyLineup(stage, rng, allyAffs) {
      const ids = stage.enemies.slice(0, CONFIG.teamSize);
      while (ids.length < CONFIG.teamSize) ids.push(ids[ids.length - 1]);
      const ai = stage.ai || {};
      const weights = ai.weights || { scissors: 1, rock: 1, paper: 1 };
      return ids.map((appearanceId) => {
        let affinity;
        if (ai.counter && allyAffs && allyAffs.length && rng() < ai.counter) {
          affinity = COUNTER_OF[allyAffs[Math.floor(rng() * allyAffs.length)]];
        } else {
          affinity = pickWeighted(weights, rng);
        }
        return { appearanceId, affinity };
      });
    }
    function stageRewardMul(stage) { return stage.rewardMul || 1; }

    /**
     * 전투 시작: 판정 → 보상/내구도/해금을 한 번에 반영 → lastBattle에 기록.
     * 이후 화면은 lastBattle.events를 재생만 하므로 새로고침/중복 클릭으로 보상이 두 번 들어가지 않음.
     */
    function startBattle(state, stageId, rng) {
      if (state.lastBattle && !state.lastBattle.viewed) return fail('이미 진행 중인 전투가 있어요.');
      const stage = getStage(stageId);
      if (!stage) return fail('스테이지를 찾을 수 없어요.');
      if (!isStageUnlocked(state, stageId)) return fail('아직 잠긴 스테이지예요.');
      const problems = teamProblems(state);
      if (problems.length) return fail(problems[0]);

      const allies = state.team.map((id) => {
        const u = getUnit(state, id);
        return { unitId: u.id, appearanceId: u.appearanceId, rarity: u.rarity, affinity: u.affinity };
      });
      const enemies = makeEnemyLineup(stage, rng, allies.map((a) => a.affinity));
      const sim = ENGINE.simulate(allies.map((a) => a.affinity), enemies.map((e) => e.affinity));

      // 내구도: 탈락한 아군만 감소 (동일 상성 동시 탈락 포함)
      const durabilityChanges = sim.allyKOIndices.map((idx) => {
        const u = getUnit(state, allies[idx].unitId);
        const before = u.durability;
        u.durability = Math.max(0, u.durability - CONFIG.durabilityLossOnKO);
        return { unitId: u.id, appearanceId: u.appearanceId, before, after: u.durability };
      });

      // 보상
      let reward;
      if (sim.outcome === 'win') reward = CONFIG.reward.winBase + sim.allySurvivors * CONFIG.reward.perSurvivor;
      else reward = sim.enemyEliminated * CONFIG.reward.perEnemyKOOnLoss;
      reward = Math.round(reward * stageRewardMul(stage));
      state.currency += reward;

      // 해금
      const conditionMet = sim.outcome === 'win' && sim.allySurvivors >= stage.requiredSurvivors;
      let newlyUnlocked = null;
      if (conditionMet) {
        if (state.clearedStages.indexOf(stage.id) < 0) state.clearedStages.push(stage.id);
        const idx = CONFIG.stages.findIndex((s) => s.id === stage.id);
        const next = CONFIG.stages[idx + 1];
        if (next && stage.id === state.unlockedStage) { state.unlockedStage = next.id; newlyUnlocked = next.id; }
      }

      state.battleSeq++;
      state.stats.battles++;
      if (sim.outcome === 'win') state.stats.wins++;

      state.lastBattle = {
        id: state.battleSeq,
        stageId: stage.id,
        allies,
        enemies,
        events: sim.events,
        outcome: sim.outcome,
        allySurvivors: sim.allySurvivors,
        enemyEliminated: sim.enemyEliminated,
        requiredSurvivors: stage.requiredSurvivors,
        conditionMet,
        newlyUnlocked,
        reward,
        durabilityChanges,
        viewed: false,
      };
      return { ok: true, battle: state.lastBattle };
    }

    function markBattleViewed(state) {
      if (state.lastBattle) state.lastBattle.viewed = true;
      return { ok: true };
    }

    return {
      localDateString, createNewState, normalize,
      getUnit, getStage, isStageUnlocked,
      ensureDaily, freeHealsLeft,
      rollRarity, gachaRoll, gachaConfirm,
      healFree, healPaid, healCostToFull, changeAffinity,
      addToTeam, removeFromTeam, moveTeamSlot, swapTeamSlots, shuffleTeam, autoFillTeam, clearTeam,
      teamProblems, readyUnitCount,
      makeEnemyLineup, pickWeighted, stageRewardMul, startBattle, markBattleViewed,
    };
  }

  if (typeof module !== 'undefined' && module.exports) module.exports = createLogic;
  else root.LOGIC = createLogic(root.CONFIG, root.CATALOG, root.ENGINE);
})(this);
