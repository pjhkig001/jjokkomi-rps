/* =====================================================================
 * ui.js — 화면 / 입력 / 전투 애니메이션
 * 규칙 판정은 ENGINE, 상태 변경은 LOGIC, 저장은 STORAGE가 담당합니다.
 * ===================================================================== */
(function () {
  const $ = (s, r) => (r || document).querySelector(s);
  const AFF = ENGINE.AFF_INFO;
  const rarityIndex = {};
  CONFIG.rarities.forEach((r, i) => { rarityIndex[r.id] = i; });

  let state = STORAGE.load();
  AUDIO.setMuted(state.settings.muted);

  const ui = {
    screen: 'home',
    params: {},
    gachaSelected: null,
    gachaJustGot: null,
    gachaAnim: false,
    sort: 'rarity',
    teamSel: null,          // 선택된 슬롯 index
    battleRunning: false,
    hiddenReward: 0,        // 전투 연출 중에는 상단 재화에 보상을 아직 표시하지 않음
  };

  // ------------------------------------------------------------ helpers
  const nameOf = (appearanceId) => (CATALOG.byId[appearanceId] || {}).name || '???';
  const art = (appearanceId, cls) => `<div class="art ${cls || ''}">${ART.renderArt(appearanceId)}</div>`;
  const affIcon = (aff) => ART.icon('icon_' + aff, AFF[aff].icon);
  const affBadge = (aff) => ART.hasIcon('icon_' + aff)
    ? `<span class="aff aff-img" title="${AFF[aff].name}">${affIcon(aff)}</span>`
    : `<span class="aff aff-${aff}" title="${AFF[aff].name}">${AFF[aff].icon}</span>`;
  const rarityTag = (r) => `<span class="rarity ${r}">${r}</span>`;
  function durBar(u) {
    const pct = u.maxDurability ? (u.durability / u.maxDurability) * 100 : 0;
    const cls = u.durability <= 0 ? 'zero' : pct <= 30 ? 'low' : '';
    return `<div class="dur"><div class="dur-bar ${cls}"><i style="width:${pct}%"></i></div><span>${u.durability}/${u.maxDurability}</span></div>`;
  }
  function unitCard(u, act, extra) {
    const dead = u.durability <= 0;
    const teamIdx = state.team.indexOf(u.id);
    return `<div class="ucard r-${u.rarity} ${dead ? 'dead' : ''} ${extra || ''}" data-act="${act}" data-arg="${u.id}">
      ${rarityTag(u.rarity)}${affBadge(u.affinity)}
      ${art(u.appearanceId)}
      <div class="name">${nameOf(u.appearanceId)}</div>
      ${durBar(u)}
      ${teamIdx >= 0 ? `<span class="team-no">#${teamIdx + 1}</span>` : ''}
    </div>`;
  }

  function save() { STORAGE.save(state); }
  function commit(res, okMsg) {
    if (!res.ok) { toast(res.error); return false; }
    save();
    if (okMsg) toast(okMsg);
    return true;
  }

  let toastTimer = null;
  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1800);
  }

  function restartClass(el, cls) {
    el.classList.remove(cls);
    void el.offsetWidth;
    el.classList.add(cls);
  }

  // ------------------------------------------------------------ header
  function updateHeader(bump) {
    LOGIC.ensureDaily(state);
    const coin = $('#coin');
    coin.textContent = (state.currency - ui.hiddenReward).toLocaleString();
    if (bump) restartClass(coin.parentElement, 'bump');
    $('#freeHeals').textContent = `${LOGIC.freeHealsLeft(state)}/${CONFIG.dailyFreeHeals}`;
    $('#muteBtn').textContent = state.settings.muted ? '🔇' : '🔊';
    $('#logoBtn').disabled = ui.battleRunning;
  }

  // ------------------------------------------------------------ navigation
  function go(screen, params) {
    if (ui.battleRunning) return;
    ui.screen = screen;
    ui.params = params || {};
    ui.teamSel = null;
    if (screen !== 'gacha') ui.gachaJustGot = null;
    closeModal();
    render();
    window.scrollTo(0, 0);
  }

  function render() {
    updateHeader();
    const fn = SCREENS[ui.screen] || SCREENS.home;
    $('#screen').innerHTML = fn();
    if (AFTER[ui.screen]) AFTER[ui.screen]();
  }

  function titleBar(title, sub) {
    return `<div class="screen-title"><button class="back-btn" data-act="nav" data-arg="home">◀ 홈</button><h2>${title}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;
  }

  // ============================================================ SCREENS
  const SCREENS = {};
  const AFTER = {};

  // ------------------------------------------------------------ home
  SCREENS.home = function () {
    const ready = LOGIC.readyUnitCount(state);
    const heroIds = state.team.length
      ? state.team.slice(0, 5).map((id) => LOGIC.getUnit(state, id).appearanceId)
      : ['kongtteok', 'gaeguri', 'ppojjakpeng', 'yeoubi', 'kkomayong'];
    const problems = LOGIC.teamProblems(state);
    const unlockedIdx = CONFIG.stages.findIndex((s) => s.id === state.unlockedStage);
    let tip = '';
    if (state.pendingGacha) tip = '🎁 상성을 아직 정하지 않은 캐릭터가 기다리고 있어요! 뽑기 화면에서 이어서 골라주세요.';
    else if (state.units.length < CONFIG.teamSize) tip = `🐣 먼저 뽑기로 캐릭터를 ${CONFIG.teamSize}마리 모아보세요. (지금 ${state.units.length}마리)`;
    else if (problems.length) tip = `🧩 팀 편성: ${problems[0]}`;
    else tip = '⚔️ 준비 완료! 스테이지에서 전투를 시작해 보세요.';
    return `
      <section class="card hero ${ART.bgUrl('bg_lobby') ? 'has-bg' : ''}" ${ART.bgUrl('bg_lobby') ? `style="background-image:url('${ART.bgUrl('bg_lobby')}')"` : ''}>
        <h1>쪼꼬미 가위바위보</h1>
        <p>15 대 15, 0.125초마다 쾅! 운과 배치로 승부하는 가위바위보 배틀</p>
        <div class="hero-row">${heroIds.map((id) => art(id)).join('')}</div>
      </section>
      <div class="status-row">
        <div class="card"><div class="num">${state.units.length}</div><div class="lbl">보유 캐릭터</div></div>
        <div class="card"><div class="num">${ready}</div><div class="lbl">출전 가능</div></div>
        <div class="card"><div class="num">${state.team.length}/${CONFIG.teamSize}</div><div class="lbl">팀 편성</div></div>
        <div class="card"><div class="num">${unlockedIdx + 1}/${CONFIG.stages.length}</div><div class="lbl">해금 스테이지</div></div>
      </div>
      <div class="menu-grid">
        <button class="btn pink menu-btn" data-act="nav" data-arg="gacha"><span class="ico">${ART.icon('icon_gacha', '🎁')}</span><span>뽑기<small>${CONFIG.gachaCost}🪙 · 상성은 직접 선택</small></span>${state.pendingGacha ? '<span class="dot-badge">대기</span>' : ''}</button>
        <button class="btn blue menu-btn" data-act="nav" data-arg="collection"><span class="ico">📒</span><span>캐릭터 관리<small>회복 · 상성 변경</small></span></button>
        <button class="btn yellow menu-btn" data-act="nav" data-arg="team"><span class="ico">🧩</span><span>팀 편성<small>${CONFIG.teamSize}마리 순서 배치</small></span></button>
        <button class="btn green menu-btn" data-act="nav" data-arg="stages"><span class="ico">${ART.icon('icon_rock', '⚔️')}</span><span>스테이지<small>전투 시작</small></span></button>
      </div>
      <div class="tip">${tip}</div>
      <div class="dev-zone">
        <button class="btn small" data-act="resetAsk">🧪 저장 초기화 (개발용)</button>
        <div class="muted" style="font-size:12px;margin-top:8px">전투 ${state.stats.battles}회 · 승리 ${state.stats.wins}회 · 뽑기 ${state.stats.gachaPulls}회</div>
      </div>`;
  };

  // ------------------------------------------------------------ gacha
  SCREENS.gacha = function () {
    const p = state.pendingGacha;
    let stage;
    if (p) {
      const r = CONFIG.rarities.find((x) => x.id === p.rarity);
      const sel = ui.gachaSelected;
      stage = `
        <div class="rays" style="background:repeating-conic-gradient(${r.color}55 0 10deg, transparent 10deg 20deg)"></div>
        <div class="reveal-art ${ui.gachaAnim ? 'pop' : ''}">${ART.renderArt(p.appearanceId)}</div>
        <div style="position:relative">${rarityTag(p.rarity)} <span class="muted">${r.name} · 최대 내구도 ${r.maxDurability}</span></div>
        <div class="reveal-name" style="position:relative">${nameOf(p.appearanceId)}</div>
        <div class="muted" style="position:relative;font-size:14px">${CATALOG.byId[p.appearanceId].desc || ''}</div>
        <div style="position:relative;margin-top:10px;font-family:var(--round)">이 친구의 상성을 골라주세요!</div>
        <div class="aff-pick" style="position:relative">
          ${ENGINE.AFFINITIES.map((a, i) => `<button class="btn aff-btn ${a} ${sel === a ? 'selected' : ''}" data-act="gachaPick" data-arg="${a}"><span class="aff-ico">${affIcon(a)}</span><small>${AFF[a].name} <span class="kbd">${i + 1}</span></small></button>`).join('')}
        </div>
        <button class="btn big pink" style="position:relative" data-act="gachaConfirm" ${sel ? '' : 'disabled'}>확정하기 <span class="kbd" style="color:inherit;border-color:currentColor">Enter</span></button>`;
    } else {
      const got = ui.gachaJustGot && LOGIC.getUnit(state, ui.gachaJustGot);
      stage = got ? `
        <div class="reveal-art">${ART.renderArt(got.appearanceId)}</div>
        <div class="reveal-name">${nameOf(got.appearanceId)} 획득!</div>
        <div class="row" style="justify-content:center;margin:6px 0 14px">${rarityTag(got.rarity)} ${affBadge(got.affinity)} <span class="muted">${AFF[got.affinity].name} · 내구도 ${got.durability}/${got.maxDurability}</span></div>
        <button class="btn big pink" data-act="gachaPull" ${state.currency < CONFIG.gachaCost ? 'disabled' : ''}>한 번 더! <span class="cost">${CONFIG.gachaCost}🪙</span></button>`
        : `
        <div class="capsule ${ui.gachaAnim ? 'shake' : ''}"></div>
        <div class="reveal-name" style="margin:14px 0 4px">어떤 친구가 나올까?</div>
        <div class="muted" style="margin-bottom:14px">외형은 랜덤, 상성은 내가 고른다!</div>
        <button class="btn big pink" data-act="gachaPull" ${state.currency < CONFIG.gachaCost ? 'disabled' : ''}>뽑기 <span class="cost">${CONFIG.gachaCost}🪙</span></button>`;
      if (state.currency < CONFIG.gachaCost) stage += `<div class="muted" style="margin-top:10px">재화가 부족해요.</div>`;
    }
    const total = CONFIG.rarities.reduce((s, r) => s + r.weight, 0);
    return `${titleBar('뽑기', `보유 ${state.units.length}마리`)}
      <div class="gacha-wrap">
        <div class="card gacha-stage">${stage}</div>
        <div class="card">
          <h3 style="font-size:19px;margin-bottom:6px">등급 확률 <span class="temp-tag">임시값</span></h3>
          <table class="rate-table">
            <tr><th>등급</th><th>확률</th><th>최대 내구도</th></tr>
            ${CONFIG.rarities.map((r) => `<tr><td>${rarityTag(r.id)} ${r.name}</td><td>${((r.weight / total) * 100).toFixed(0)}%</td><td>${r.maxDurability}</td></tr>`).join('')}
          </table>
          <p class="muted" style="font-size:13px;line-height:1.5">등급은 확률과 최대 내구도에만 영향을 줘요. 승패는 오직 상성으로만 결정됩니다.<br>같은 외형도 여러 마리 가질 수 있어요.</p>
          <h3 style="font-size:17px;margin:12px 0 6px">등장 캐릭터</h3>
          <div class="row" style="gap:2px">${CATALOG.allies.map((c) => `<div title="${c.name} (${c.rarity})" style="width:40px;height:40px">${ART.renderArt(c.id)}</div>`).join('')}</div>
        </div>
      </div>`;
  };
  AFTER.gacha = function () { ui.gachaAnim = false; };

  function gachaPull() {
    if (ui.gachaAnim) return;
    const res = LOGIC.gachaRoll(state, Math.random);
    if (!commit(res)) return;
    ui.gachaSelected = null;
    ui.gachaJustGot = null;
    // 캡슐 흔들기 → 공개
    const cap = $('.capsule');
    updateHeader();
    if (cap) {
      ui.gachaAnim = true;
      cap.classList.add('shake');
      AUDIO.play('click');
      setTimeout(() => { ui.gachaAnim = true; AUDIO.play('gacha'); render(); }, 420);
    } else {
      ui.gachaAnim = true; AUDIO.play('gacha'); render();
    }
  }
  function gachaConfirm() {
    if (!ui.gachaSelected) return toast('상성을 선택해 주세요.');
    const res = LOGIC.gachaConfirm(state, ui.gachaSelected);
    if (!commit(res)) return;
    ui.gachaJustGot = res.unit.id;
    ui.gachaSelected = null;
    AUDIO.play('reveal');
    render();
  }

  // ------------------------------------------------------------ collection
  const SORTS = {
    rarity: { name: '등급순', fn: (a, b) => rarityIndex[b.rarity] - rarityIndex[a.rarity] || a.appearanceId.localeCompare(b.appearanceId) },
    durability: { name: '내구도 낮은순', fn: (a, b) => a.durability / a.maxDurability - b.durability / b.maxDurability },
    affinity: { name: '상성순', fn: (a, b) => ENGINE.AFFINITIES.indexOf(a.affinity) - ENGINE.AFFINITIES.indexOf(b.affinity) },
    recent: { name: '최신순', fn: (a, b) => (b.obtainedAt || 0) - (a.obtainedAt || 0) },
  };
  SCREENS.collection = function () {
    const units = state.units.slice().sort(SORTS[ui.sort].fn);
    const cnt = { scissors: 0, rock: 0, paper: 0 };
    state.units.forEach((u) => cnt[u.affinity]++);
    return `${titleBar('캐릭터 관리', `${state.units.length}마리 · ✌️${cnt.scissors} ✊${cnt.rock} ✋${cnt.paper}`)}
      <div class="row" style="margin-bottom:12px">
        ${Object.keys(SORTS).map((k) => `<button class="btn small ${ui.sort === k ? 'yellow' : ''}" data-act="sort" data-arg="${k}">${SORTS[k].name}</button>`).join('')}
      </div>
      ${units.length ? `<div class="unit-grid">${units.map((u) => unitCard(u, 'openUnit')).join('')}</div>`
        : `<div class="card" style="text-align:center">아직 캐릭터가 없어요.<br><br><button class="btn pink" data-act="nav" data-arg="gacha">뽑으러 가기</button></div>`}`;
  };

  function unitModalHTML(u) {
    const left = LOGIC.freeHealsLeft(state);
    const missing = u.maxDurability - u.durability;
    const fullCost = LOGIC.healCostToFull(u);
    const affordable = Math.min(missing, Math.floor(state.currency / CONFIG.healCostPerPoint));
    const teamIdx = state.team.indexOf(u.id);
    const r = CONFIG.rarities.find((x) => x.id === u.rarity);
    return `
      <div class="unit-head">
        <div class="big-art">${ART.renderArt(u.appearanceId)}</div>
        <h3>${nameOf(u.appearanceId)}</h3>
        <div class="meta">${rarityTag(u.rarity)} <span class="muted">${r.name}</span> ${affBadge(u.affinity)} <span>${AFF[u.affinity].name}</span></div>
        <div style="max-width:260px;margin:6px auto 0">${durBar(u)}</div>
        <div class="muted" style="font-size:13px;margin-top:6px">${CATALOG.byId[u.appearanceId].desc || ''}</div>
      </div>
      <div class="sec">
        <h4>💊 내구도 회복</h4>
        <div class="row">
          <button class="btn small green" data-act="healFree" data-arg="${u.id}" ${missing <= 0 || left <= 0 ? 'disabled' : ''}>무료 회복 (오늘 ${left}회 남음)</button>
          <button class="btn small" data-act="healOne" data-arg="${u.id}" ${missing <= 0 || state.currency < CONFIG.healCostPerPoint ? 'disabled' : ''}>+1 <span class="cost">${CONFIG.healCostPerPoint}🪙</span></button>
          <button class="btn small" data-act="healMax" data-arg="${u.id}" ${affordable <= 0 ? 'disabled' : ''}>${affordable >= missing ? '가득' : `+${affordable}`} 회복 <span class="cost">${(affordable * CONFIG.healCostPerPoint)}🪙</span></button>
        </div>
        <div class="muted" style="font-size:12px;margin-top:6px">${missing > 0 ? `가득 채우려면 ${fullCost}🪙 (1당 ${CONFIG.healCostPerPoint}🪙)` : '내구도가 가득 찼어요.'} · 무료 회복은 최대치까지 회복</div>
      </div>
      <div class="sec">
        <h4>🔁 상성 변경 <span class="muted" style="font-size:13px">${CONFIG.affinityChangeCost}🪙</span></h4>
        <div class="row">
          ${ENGINE.AFFINITIES.map((a) => `<button class="btn small aff-btn ${a}" style="width:auto;font-size:15px;padding:6px 12px" data-act="changeAff" data-arg="${u.id}:${a}" ${u.affinity === a || state.currency < CONFIG.affinityChangeCost ? 'disabled' : ''}><span class="aff-ico sm">${affIcon(a)}</span> ${AFF[a].name}</button>`).join('')}
        </div>
      </div>
      <div class="sec">
        <h4>🧩 팀</h4>
        ${teamIdx >= 0
          ? `<div class="row"><span>현재 ${teamIdx + 1}번 칸에 편성됨</span><button class="btn small" data-act="modalTeam" data-arg="${u.id}">팀에서 빼기</button></div>`
          : `<button class="btn small yellow" data-act="modalTeam" data-arg="${u.id}" ${u.durability <= 0 || state.team.length >= CONFIG.teamSize ? 'disabled' : ''}>팀에 넣기</button>
             ${u.durability <= 0 ? '<span class="muted" style="font-size:13px"> 내구도 0은 출전 불가</span>' : ''}`}
      </div>`;
  }
  function openUnit(id) {
    const u = LOGIC.getUnit(state, id);
    if (!u) return;
    ui.modalUnit = id;
    openModal(unitModalHTML(u));
  }
  function refreshUnitModal() {
    const u = ui.modalUnit && LOGIC.getUnit(state, ui.modalUnit);
    if (u && $('.modal')) $('.modal .modal-body').innerHTML = unitModalHTML(u);
    if (ui.screen === 'collection' || ui.screen === 'team') {
      const y = window.scrollY;
      $('#screen').innerHTML = SCREENS[ui.screen]();
      window.scrollTo(0, y);
    }
    updateHeader();
  }

  // ------------------------------------------------------------ team
  SCREENS.team = function () {
    const problems = LOGIC.teamProblems(state);
    const slots = [];
    for (let i = 0; i < CONFIG.teamSize; i++) {
      const id = state.team[i];
      const u = id && LOGIC.getUnit(state, id);
      if (u) {
        slots.push(`<div class="slot filled ${i === 0 ? 'first' : ''} ${u.durability <= 0 ? 'bad' : ''} ${ui.teamSel === i ? 'selected' : ''}" data-act="slot" data-arg="${i}" draggable="true" data-slot="${i}">
          <span class="no">${i + 1}${i === 0 ? ' 선두' : ''}</span>${affBadge(u.affinity)}
          ${art(u.appearanceId)}<div class="nm">${nameOf(u.appearanceId)}</div>${durBar(u)}
          <button class="x" data-act="slotRemove" data-arg="${i}" title="빼기">✕</button></div>`);
      } else {
        slots.push(`<div class="slot ${i === 0 ? 'first' : ''}" data-slot="${i}"><span class="no">${i + 1}${i === 0 ? ' 선두' : ''}</span><span class="muted" style="font-size:22px">+</span></div>`);
      }
    }
    const units = state.units.slice().sort((a, b) => (a.durability <= 0) - (b.durability <= 0) || SORTS.rarity.fn(a, b));
    return `${titleBar('팀 편성', '왼쪽 위 1번이 가장 먼저 싸워요')}
      <div class="card" style="margin-bottom:14px">
        <div class="row" style="margin-bottom:10px">
          <span class="team-status ${problems.length ? 'ng' : 'ok'}">${problems.length ? `⚠️ ${state.team.length}/${CONFIG.teamSize}` : `✅ ${CONFIG.teamSize}/${CONFIG.teamSize} 출전 가능`}</span>
          <span class="spacer"></span>
          <button class="btn small blue" data-act="teamShuffle" ${state.team.length < 2 ? 'disabled' : ''}>🎲 랜덤 순서 섞기</button>
          <button class="btn small" data-act="teamAuto">자동 채우기 <span class="temp-tag">임시</span></button>
          <button class="btn small" data-act="teamClear" ${state.team.length ? '' : 'disabled'}>비우기</button>
        </div>
        <div class="slots">${slots.join('')}</div>
        ${problems.length ? `<ul class="problems">${problems.slice(0, 3).map((p) => `<li>${p}</li>`).join('')}</ul>` : ''}
        <div class="muted" style="font-size:12px;margin-top:8px">슬롯을 끌어서 순서 변경 · 슬롯 두 개를 차례로 눌러 자리 바꾸기 · 슬롯을 고른 뒤 아래 캐릭터를 누르면 교체</div>
      </div>
      <h3 style="font-size:19px;margin:0 0 8px">보유 캐릭터 <span class="muted" style="font-size:14px">눌러서 넣기/빼기</span></h3>
      ${units.length ? `<div class="unit-grid">${units.map((u) => unitCard(u, 'teamUnit', state.team.indexOf(u.id) >= 0 ? 'in-team' : '')).join('')}</div>`
        : `<div class="card" style="text-align:center">캐릭터가 없어요. <button class="btn small pink" data-act="nav" data-arg="gacha">뽑기</button></div>`}`;
  };
  AFTER.team = function () {
    const box = $('#screen');
    let dragFrom = null;
    box.querySelectorAll('.slot').forEach((el) => {
      el.addEventListener('dragstart', (e) => { dragFrom = +el.dataset.slot; e.dataTransfer.effectAllowed = 'move'; });
      el.addEventListener('dragover', (e) => { e.preventDefault(); el.classList.add('drag-over'); });
      el.addEventListener('dragleave', () => el.classList.remove('drag-over'));
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        if (dragFrom === null) return;
        const to = Math.min(+el.dataset.slot, state.team.length - 1);
        if (to !== dragFrom && commit(LOGIC.moveTeamSlot(state, dragFrom, to))) { ui.teamSel = null; render(); }
        dragFrom = null;
      });
    });
  };

  function teamUnit(id) {
    const u = LOGIC.getUnit(state, id);
    if (!u) return;
    if (state.team.indexOf(id) >= 0) {
      if (commit(LOGIC.removeFromTeam(state, id))) { ui.teamSel = null; render(); }
      return;
    }
    if (u.durability <= 0) return toast('내구도가 0이라 출전할 수 없어요. 캐릭터 관리에서 회복해 주세요.');
    const slot = ui.teamSel !== null && ui.teamSel < state.team.length ? ui.teamSel : undefined;
    if (commit(LOGIC.addToTeam(state, id, slot))) { ui.teamSel = null; render(); }
  }
  function slotClick(i) {
    i = +i;
    if (ui.teamSel === null) ui.teamSel = i;
    else if (ui.teamSel === i) ui.teamSel = null;
    else { commit(LOGIC.swapTeamSlots(state, ui.teamSel, i)); ui.teamSel = null; }
    render();
  }

  // ------------------------------------------------------------ stages
  SCREENS.stages = function () {
    const ready = !LOGIC.teamProblems(state).length;
    return `${titleBar('스테이지', ready ? '팀 준비 완료 ✅' : '⚠️ 팀 편성이 필요해요')}
      <div class="stage-list">
        ${CONFIG.stages.map((s) => {
          const unlocked = LOGIC.isStageUnlocked(state, s.id);
          const cleared = state.clearedStages.indexOf(s.id) >= 0;
          const groups = [];
          s.enemies.slice(0, CONFIG.teamSize).forEach((id) => {
            const g = groups.find((x) => x.id === id);
            if (g) g.n++; else groups.push({ id, n: 1 });
          });
          const bg = ART.bgUrl(s.bg);
          return `<div class="card stage-card ${unlocked ? '' : 'locked'} ${bg ? 'has-bg' : ''}" ${bg ? `style="--stage-bg:url('${new URL(bg, document.baseURI).href}')"` : ''}>
            <div class="stage-no">${unlocked ? s.id : '🔒'}</div>
            <div style="flex:1;min-width:0">
              <h3>${s.name} ${cleared ? '<span style="font-size:15px">✅</span>' : ''}</h3>
              ${s.hint ? `<div class="stage-hint">💬 ${s.hint}</div>` : ""}
              <div class="muted" style="font-size:13px">요구 생존 ${s.requiredSurvivors}마리 이상 승리 시 다음 스테이지 해금 · 상성은 전투 시작 후 공개${(s.rewardMul || 1) !== 1 ? ` · <b class="mul-chip">보상 ×${s.rewardMul}</b>` : ""}</div>
              <div class="stage-enemies">${groups.map((g) => `${art(g.id)}<span class="cnt">×${g.n}</span>`).join('')}</div>
            </div>
            <button class="btn ${unlocked ? 'pink' : ''}" data-act="toStage" data-arg="${s.id}" ${unlocked ? '' : 'disabled'}>${cleared ? '재도전' : '도전'}</button>
          </div>`;
        }).join('')}
      </div>`;
  };

  // ------------------------------------------------------------ battle
  SCREENS.battle = function () {
    const replay = ui.params.replay;
    const stage = LOGIC.getStage(replay ? state.lastBattle.stageId : ui.params.stageId);
    const problems = replay ? [] : LOGIC.teamProblems(state);
    return `<div class="battle-head">
        <button class="back-btn" data-act="nav" data-arg="stages" id="battleBack">◀ 스테이지</button>
        <h2>${stage.id}. ${stage.name}</h2>
        <span class="req-chip">해금 조건: 생존 ${stage.requiredSurvivors}+</span>
      </div>
      ${arenaHTML(stage)}
      <div id="battleBottom">
        ${replay ? '' : `
        <div class="battle-actions">
          ${problems.length
            ? `<div style="text-align:center"><div class="team-status ng">⚠️ ${problems[0]}</div><br><button class="btn yellow" data-act="nav" data-arg="team">팀 편성하러 가기</button></div>`
            : `<button class="btn big pink" data-act="startBattle" id="startBtn">⚔️ 전투 시작!</button>`}
        </div>
        <p class="muted" style="text-align:center;font-size:13px">적의 상성과 배치 순서는 전투가 시작되면 공개돼요. 전투 중에는 조작할 수 없어요.</p>`}
      </div>`;
  };
  AFTER.battle = function () {
    if (ui.params.replay) { runBattle(state.lastBattle); return; }
    const stage = LOGIC.getStage(ui.params.stageId);
    const allies = state.team.map((id) => LOGIC.getUnit(state, id)).filter(Boolean)
      .map((u) => ({ appearanceId: u.appearanceId, affinity: u.affinity }));
    const enemies = LOGIC.makeEnemyLineup(stage, () => 0).map((e) => ({ appearanceId: e.appearanceId }));
    buildArena(allies, enemies, true);
  };

  function arenaHTML(stage) {
    const bg = stage && ART.bgUrl(stage.bg);
    return `<div class="arena ${bg ? 'has-bg' : ''}" id="arena">
      <div class="arena-bg" ${bg ? `style="background-image:url('${bg}')"` : ''}></div>
      <div class="arena-vignette"></div>
      <div class="team-panel ally"><div class="tp-portrait" id="tpA"></div><div class="tp-body"><div class="tp-name">아군</div><div class="tp-count"><b id="cntA">0</b><span>/${CONFIG.teamSize}</span></div><div class="tp-pips" id="pipsA"></div></div></div>
      <div class="team-panel enemy"><div class="tp-body"><div class="tp-name">${stage ? stage.name : '적군'}</div><div class="tp-count"><b id="cntE">0</b><span>/${CONFIG.teamSize}</span></div><div class="tp-pips" id="pipsE"></div></div><div class="tp-portrait" id="tpE"></div></div>
      <div id="fighters"></div>
      <div class="screen-flash" id="screenFlash"></div>
      <div class="banner" id="banner"></div>
    </div>`;
  }

  const hiddenBadge = '<span class="aff f-badge aff-hidden">?</span>';
  const fighterBadge = (aff) => ART.hasIcon('icon_' + aff)
    ? `<span class="aff f-badge aff-img">${ART.icon('icon_' + aff)}</span>`
    : `<span class="aff f-badge aff-${aff}">${AFF[aff].icon}</span>`;

  let A = null; // 현재 아레나 상태
  function buildArena(allies, enemies, hideEnemy) {
    const box = $('#fighters');
    box.innerHTML = '';
    const make = (side, c, hidden) => {
      const el = document.createElement('div');
      el.className = `fighter ${side}`;
      el.innerHTML = `<div class="f-shadow"></div><div class="f-inner">${hidden ? hiddenBadge : fighterBadge(c.affinity)}<div class="f-art">${ART.renderArt(c.appearanceId)}</div><div class="f-streak"></div></div>`;
      box.appendChild(el);
      return { el, inner: el.querySelector('.f-inner'), badgeHost: el.querySelector('.f-inner'), streak: el.querySelector('.f-streak'), appearanceId: c.appearanceId };
    };
    A = {
      allies: allies.map((c) => make('ally', c, false)),
      enemies: enemies.map((c) => make('enemy', c, hideEnemy)),
      allyQ: allies.map((_, i) => i),
      enemyQ: enemies.map((_, i) => i),
      totalA: allies.length,
      totalE: enemies.length,
    };
    const pips = (n) => Array.from({ length: CONFIG.teamSize }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('');
    $('#pipsA').innerHTML = pips(allies.length);
    $('#pipsE').innerHTML = pips(enemies.length);
    FX.attach($('#arena'));
    layoutArena(true);
    updatePanels();
  }

  function updatePanels() {
    const setPanel = (side, q, list, total) => {
      $(side === 'ally' ? '#cntA' : '#cntE').textContent = q.length;
      const pips = $(side === 'ally' ? '#pipsA' : '#pipsE').children;
      for (let i = 0; i < pips.length; i++) pips[i].className = i < q.length ? 'on' : (i < total ? 'off' : '');
      const portrait = $(side === 'ally' ? '#tpA' : '#tpE');
      const front = q.length ? list[q[0]].appearanceId : null;
      if (portrait.dataset.id !== String(front)) {
        portrait.dataset.id = String(front);
        portrait.innerHTML = front ? ART.renderArt(front) : '<span class="tp-empty">✕</span>';
      }
    };
    setPanel('ally', A.allyQ, A.allies, A.totalA);
    setPanel('enemy', A.enemyQ, A.enemies, A.totalE);
  }

  function layoutArena(instant) {
    if (!A) return;
    const arena = $('#arena');
    if (!arena) return;
    const W = arena.clientWidth, H = arena.clientHeight;
    const fs = Math.max(34, Math.min(96, W / 11, H / 4.2));
    $('#fighters').style.setProperty('--fs', fs + 'px');
    const cx = W / 2;
    const frontScale = 1.55;
    const frontGap = fs * 0.72;
    const avail = cx - frontGap - fs * 1.0 - 8;
    const gap = Math.max(4, Math.min(fs * 0.7, avail / 14));
    const groundY = H * 0.72;   // 발 위치: 화면 중간보다 조금 아래
    A.geo = { cx, groundY, fs, frontScale, frontGap };
    const place = (f, rank, side) => {
      const dir = side === 'ally' ? -1 : 1;
      const xCenter = cx + dir * (frontGap + (rank === 0 ? 0 : fs * 0.6 + rank * gap));
      const s = rank === 0 ? frontScale : 1;
      const y = groundY - fs - (rank % 2) * Math.min(6, fs * 0.08);
      if (instant) f.el.style.transition = 'none';
      f.el.style.transform = `translate(${xCenter - fs / 2}px, ${y}px) scale(${s})`;
      f.el.style.zIndex = String(200 - rank);
      f.el.classList.toggle('front', rank === 0);
      if (instant) { void f.el.offsetWidth; f.el.style.transition = ''; }
    };
    A.allyQ.forEach((idx, r) => place(A.allies[idx], r, 'ally'));
    A.enemyQ.forEach((idx, r) => place(A.enemies[idx], r, 'enemy'));
  }
  window.addEventListener('resize', () => layoutArena(true));

  function banner(text, cls, stay) {
    const b = $('#banner');
    if (!b) return;
    b.textContent = text;
    b.className = 'banner ' + (cls || '');
    void b.offsetWidth;
    b.classList.add(stay ? 'stay' : 'show');
  }

  function applyEvent(ev, withSound) {
    const af = A.allies[ev.ally], ef = A.enemies[ev.enemy];
    const g = A.geo;
    const hitY = g.groundY - g.fs * g.frontScale * 0.5;
    const allyX = g.cx - g.frontGap, enemyX = g.cx + g.frontGap;
    const streak = ev.result === 'ally' ? ev.allyStreak : ev.result === 'enemy' ? ev.enemyStreak : 0;
    const crit = streak >= 3;

    // 공격 모션: 이긴 쪽은 크게 치고, 진 쪽은 맞고 날아감. 무승부는 둘 다 치고 둘 다 날아감.
    const attack = (f) => { f.inner.classList.remove('ko'); restartClass(f.inner, crit ? 'atk-crit' : 'atk'); };
    const ko = (f, q) => {
      f.inner.classList.remove('atk', 'atk-crit');
      f.inner.classList.add('ko');
      f.el.classList.add('dying');
      f.streak.classList.remove('on');
      q.shift();
      setTimeout(() => f.el.remove(), 560);
    };
    if (ev.result === 'ally') { attack(af); ko(ef, A.enemyQ); }
    else if (ev.result === 'enemy') { attack(ef); ko(af, A.allyQ); }
    else { ko(af, A.allyQ); ko(ef, A.enemyQ); }

    // 타격 이펙트 (맞는 쪽에 가깝게)
    const fxX = ev.result === 'ally' ? g.cx + g.fs * 0.25 : ev.result === 'enemy' ? g.cx - g.fs * 0.25 : g.cx;
    FX.clash(fxX, hitY, g.fs * 0.95, ev.result, streak);
    const top = g.groundY - g.fs * g.frontScale - 6;
    if (ev.result === 'ally') {
      FX.popup(enemyX, top, 'K.O!', crit ? 'ko-ally big' : 'ko-ally', 18);
      if (crit) FX.popup(g.cx, top - g.fs * 0.55, 'CRITICAL!', 'crit', 0, 'crit');
    } else if (ev.result === 'enemy') {
      FX.popup(allyX, top, 'K.O', crit ? 'ko-enemy big' : 'ko-enemy', -18);
      if (crit) FX.popup(g.cx, top - g.fs * 0.55, 'CRITICAL!', 'crit enemy', 0, 'crit');
    } else {
      FX.popup(g.cx, top - 4, 'DOUBLE K.O!', 'double', 0);
    }
    const showStreak = (f, n) => {
      if (n >= 2) { f.streak.textContent = `${n} COMBO`; restartClass(f.streak, 'on'); }
    };
    if (ev.result === 'ally') showStreak(af, ev.allyStreak);
    if (ev.result === 'enemy') showStreak(ef, ev.enemyStreak);

    restartClass($('#arena'), crit ? 'shake-big' : 'shake');
    if (crit) restartClass($('#screenFlash'), 'go');
    updatePanels();
    layoutArena(false);
    if (withSound) AUDIO.play(ev.result === 'tie' ? 'tie' : crit ? 'crit' : 'hit');
  }

  function revealEnemies(enemies) {
    A.enemies.forEach((f, i) => {
      const old = f.inner.querySelector('.f-badge');
      const tmp = document.createElement('div');
      tmp.innerHTML = fighterBadge(enemies[i].affinity);
      const nb = tmp.firstChild;
      old.replaceWith(nb);
      restartClass(nb, 'flip');
    });
  }

  /** 전투 재생: 결과는 이미 확정(state 반영 완료). 시간 기반이라 프레임률과 무관. */
  function runBattle(b) {
    ui.battleRunning = true;
    ui.hiddenReward = b.reward;
    updateHeader();
    const back = $('#battleBack'); if (back) back.disabled = true;
    $('#battleBottom').innerHTML = '';
    buildArena(b.allies, b.enemies, true);
    banner('READY', '', false);

    const events = b.events;
    const interval = CONFIG.clashIntervalMs;
    const intro = CONFIG.battleIntroMs;
    const t0 = performance.now();
    let revealed = false, fight = false, processed = -1;

    function frame(now) {
      const t = now - t0;
      if (!revealed && t >= intro * 0.4) { revealed = true; revealEnemies(b.enemies); AUDIO.play('reveal'); }
      if (!fight && t >= intro * 0.72) { fight = true; banner('FIGHT!', '', false); }
      const bt = t - intro;
      if (bt >= 0 && processed < events.length - 1) {
        const target = Math.min(events.length - 1, Math.floor(bt / interval));
        while (processed < target) { processed++; applyEvent(events[processed], processed === target); }
      }
      if (processed === events.length - 1 && bt >= (events.length - 1) * interval + CONFIG.battleOutroMs) {
        finishBattle(b);
        return;
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }

  function finishBattle(b) {
    ui.battleRunning = false;
    ui.hiddenReward = 0;
    LOGIC.markBattleViewed(state);
    save();
    updateHeader(true);
    const back = $('#battleBack'); if (back) back.disabled = false;
    const label = { win: '승리!', lose: '패배…', draw: '무승부' }[b.outcome];
    banner(label, b.outcome, true);
    AUDIO.play(b.outcome);
    $('#battleBottom').innerHTML = resultHTML(b);
  }

  function resultHTML(b) {
    const stage = LOGIC.getStage(b.stageId);
    const label = { win: '승리!', lose: '패배…', draw: '무승부' }[b.outcome];
    const formula = b.outcome === 'win'
      ? `기본 ${CONFIG.reward.winBase} + 생존 ${b.allySurvivors} × ${CONFIG.reward.perSurvivor}`
      : `탈락시킨 적 ${b.enemyEliminated} × ${CONFIG.reward.perEnemyKOOnLoss}`;
    const mul = (stage && stage.rewardMul) || 1;
    const formulaFull = mul !== 1 ? `(${formula}) × 스테이지 보상 ${mul}` : formula;
    let unlock = '';
    if (b.newlyUnlocked) unlock = `<div class="unlock-line new">🎉 ${LOGIC.getStage(b.newlyUnlocked).name} 해금!</div>`;
    else if (b.conditionMet) unlock = `<div class="unlock-line">✅ 해금 조건 달성 (생존 ${b.allySurvivors} ≥ ${b.requiredSurvivors})</div>`;
    else if (b.outcome === 'win') unlock = `<div class="unlock-line">생존 ${b.requiredSurvivors}마리 이상이면 다음 스테이지 해금 (이번 ${b.allySurvivors}마리) · 보상은 정상 지급</div>`;
    const next = CONFIG.stages[CONFIG.stages.findIndex((s) => s.id === b.stageId) + 1];
    const zeroCount = b.durabilityChanges.filter((d) => d.after <= 0).length;
    return `<div class="card result ${b.outcome}">
      <h2>${label}</h2>
      <div class="result-stats">
        <div class="card"><div class="num">${b.allySurvivors}/${b.allies.length}</div><div class="lbl">아군 생존</div></div>
        <div class="card"><div class="num">${b.enemyEliminated}/${b.enemies.length}</div><div class="lbl">적 탈락 (동시 탈락 포함)</div></div>
        <div class="card"><div class="num">${b.events.length}</div><div class="lbl">충돌 횟수</div></div>
      </div>
      <div class="reward-line">+${b.reward} 🪙<small>${formulaFull}</small></div>
      ${unlock}
      <div style="margin-top:10px;font-family:var(--round)">내구도 감소 ${b.durabilityChanges.length ? `(${b.durabilityChanges.length}마리, -${CONFIG.durabilityLossOnKO})` : '없음'}</div>
      <div class="dur-list">${b.durabilityChanges.map((d) => `<span class="dur-item ${d.after <= 0 ? 'zero' : ''}">${art(d.appearanceId)}${nameOf(d.appearanceId)} ${d.before}→${d.after}</span>`).join('')}</div>
      ${zeroCount ? `<div class="muted" style="font-size:13px;margin-top:6px">⚠️ 내구도 0이 된 ${zeroCount}마리는 회복 전까지 출전할 수 없어요.</div>` : ''}
      <div class="battle-actions">
        <button class="btn pink" data-act="toStage" data-arg="${b.stageId}">🔁 재도전</button>
        ${b.newlyUnlocked && next ? `<button class="btn green" data-act="toStage" data-arg="${next.id}">▶ ${next.name}</button>` : ''}
        <button class="btn yellow" data-act="nav" data-arg="team">팀 편성</button>
        <button class="btn" data-act="nav" data-arg="collection">회복하기</button>
        <button class="btn" data-act="nav" data-arg="stages">스테이지 선택</button>
      </div>
    </div>`;
  }

  function startBattle() {
    if (ui.battleRunning) return;
    const btn = $('#startBtn');
    if (btn) btn.disabled = true;
    const res = LOGIC.startBattle(state, ui.params.stageId, Math.random);
    if (!res.ok) { toast(res.error); if (btn) btn.disabled = false; return; }
    save(); // 판정·보상·내구도 반영을 먼저 저장 → 새로고침해도 중복 지급/회피 불가
    ui.params = { replay: true };
    runBattle(res.battle);
  }

  // ------------------------------------------------------------ modal
  function openModal(html) {
    $('#modal-root').innerHTML = `<div class="backdrop" data-act="backdrop"><div class="card modal"><button class="close" data-act="closeModal">✕</button><div class="modal-body">${html}</div></div></div>`;
  }
  function closeModal() { $('#modal-root').innerHTML = ''; ui.modalUnit = null; }

  // ------------------------------------------------------------ actions
  const ACTIONS = {
    nav: (arg) => go(arg),
    toggleMute: () => {
      state.settings.muted = !state.settings.muted;
      AUDIO.setMuted(state.settings.muted);
      save();
      updateHeader();
    },
    gachaPull,
    gachaPick: (a) => { ui.gachaSelected = a; AUDIO.play('click'); render(); },
    gachaConfirm,
    sort: (k) => { ui.sort = k; render(); },
    openUnit,
    healFree: (id) => { if (commit(LOGIC.healFree(state, id), '무료 회복 완료!')) { AUDIO.play('reveal'); refreshUnitModal(); } },
    healOne: (id) => { if (commit(LOGIC.healPaid(state, id, 1))) { AUDIO.play('click'); refreshUnitModal(); } },
    healMax: (id) => { if (commit(LOGIC.healPaid(state, id, 'max'), '회복 완료!')) { AUDIO.play('reveal'); refreshUnitModal(); } },
    changeAff: (arg) => {
      const [id, aff] = arg.split(':');
      if (commit(LOGIC.changeAffinity(state, id, aff), `상성을 ${AFF[aff].name}(으)로 바꿨어요.`)) refreshUnitModal();
    },
    modalTeam: (id) => {
      const res = state.team.indexOf(id) >= 0 ? LOGIC.removeFromTeam(state, id) : LOGIC.addToTeam(state, id);
      if (commit(res)) refreshUnitModal();
    },
    teamUnit,
    slot: slotClick,
    slotRemove: (i) => { const id = state.team[+i]; if (id && commit(LOGIC.removeFromTeam(state, id))) { ui.teamSel = null; render(); } },
    teamShuffle: () => { if (commit(LOGIC.shuffleTeam(state, Math.random), '순서를 섞었어요!')) { ui.teamSel = null; render(); } },
    teamAuto: () => { if (commit(LOGIC.autoFillTeam(state))) render(); },
    teamClear: () => { if (commit(LOGIC.clearTeam(state))) { ui.teamSel = null; render(); } },
    toStage: (id) => go('battle', { stageId: +id }),
    startBattle,
    backdrop: (_, el, e) => { if (e.target === el) closeModal(); },
    closeModal,
    resetAsk: () => openModal(`
      <h3>저장 초기화</h3>
      <p>재화, 캐릭터, 팀, 스테이지 진행이 <b>모두 삭제</b>되고 처음 상태(${CONFIG.initialCurrency}🪙)로 돌아갑니다.<br>되돌릴 수 없어요. 계속하려면 아래 칸에 <b>초기화</b>라고 입력하세요.</p>
      <input id="resetInput" style="width:100%;padding:10px;border-radius:12px;border:2.5px solid var(--line);font-size:16px" placeholder="초기화">
      <div class="row" style="margin-top:12px;justify-content:flex-end">
        <button class="btn small" data-act="closeModal">취소</button>
        <button class="btn small pink" data-act="resetConfirm">초기화</button>
      </div>`),
    resetConfirm: () => {
      if (($('#resetInput').value || '').trim() !== '초기화') return toast('"초기화"를 정확히 입력해 주세요.');
      state = STORAGE.reset();
      AUDIO.setMuted(state.settings.muted);
      ui.gachaJustGot = null; ui.gachaSelected = null;
      toast('저장을 초기화했어요.');
      go('home');
    },
  };

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || el.disabled) return;
    AUDIO.unlock();
    const fn = ACTIONS[el.dataset.act];
    if (fn) fn(el.dataset.arg, el, e);
  });

  // 뽑기 키보드: 1/2/3 상성 선택, Enter 확정/다시 뽑기
  document.addEventListener('keydown', (e) => {
    if (ui.screen !== 'gacha' || $('.modal') || e.target.tagName === 'INPUT') return;
    if (state.pendingGacha) {
      const idx = ['1', '2', '3'].indexOf(e.key);
      if (idx >= 0) { AUDIO.unlock(); ACTIONS.gachaPick(ENGINE.AFFINITIES[idx]); }
      else if (e.key === 'Enter' && ui.gachaSelected) { e.preventDefault(); gachaConfirm(); }
    } else if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault(); AUDIO.unlock(); gachaPull();
    }
  });

  // 날짜가 바뀌면 무료 회복 횟수 표시 갱신
  setInterval(() => updateHeader(), 60 * 1000);

  // ------------------------------------------------------------ boot
  $('#coinIco').innerHTML = ART.icon('icon_coin', '🪙');
  $('#healIco').innerHTML = ART.icon('icon_heal', '💊');
  if (state.lastBattle && !state.lastBattle.viewed) {
    // 전투 도중 새로고침: 이미 반영된 결과를 다시 재생만 함 (재정산 없음)
    ui.screen = 'battle';
    ui.params = { replay: true };
  } else if (state.pendingGacha) {
    ui.screen = 'gacha';
  }
  render();

  // 디버그/테스트용 핸들
  window.__GAME__ = { get state() { return state; }, ui, LOGIC, ENGINE, save, render, go };
})();
