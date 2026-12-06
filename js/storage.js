/* =====================================================================
 * storage.js — localStorage 저장/불러오기
 * 저장 데이터: 재화, 보유 개체, 팀 순서, 스테이지 해금, 무료 회복 사용 횟수/날짜,
 *             미확정 뽑기, 마지막 전투(결과 확인 여부), 설정
 * ===================================================================== */
(function (root) {
  // 주소에 ?save=이름 을 붙이면 별도 저장 슬롯 사용 (개발·테스트용, 기본 저장에 영향 없음)
  try {
    const slot = new URLSearchParams(root.location.search).get('save');
    if (slot && /^[\w-]{1,20}$/.test(slot)) CONFIG.saveKey = CONFIG.saveKey + '-' + slot;
  } catch (e) {}

  const STORAGE = {
    load() {
      let raw = null;
      try { raw = root.localStorage.getItem(CONFIG.saveKey); } catch (e) { /* 저장소 차단 */ }
      if (raw) {
        try {
          const state = JSON.parse(raw);
          if (state && state.initialized) return LOGIC.normalize(state);
        } catch (e) {
          try { root.localStorage.setItem(CONFIG.saveKey + '-corrupt-' + Date.now(), raw); } catch (e2) {}
        }
      }
      // 저장이 없을 때만 새 상태 생성 (초기 재화 지급은 여기서 단 한 번)
      const fresh = LOGIC.createNewState();
      STORAGE.save(fresh);
      return fresh;
    },
    save(state) {
      try { root.localStorage.setItem(CONFIG.saveKey, JSON.stringify(state)); return true; }
      catch (e) { console.warn('저장 실패', e); return false; }
    },
    reset() {
      try { root.localStorage.removeItem(CONFIG.saveKey); } catch (e) {}
      return STORAGE.load();
    },
  };
  root.STORAGE = STORAGE;
})(this);
