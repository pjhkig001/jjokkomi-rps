/* =====================================================================
 * art.js — 캐릭터 외형(에셋) 매핑 + 임시 SVG 생성기
 *
 * ASSETS[외형ID] 에는 두 가지 중 하나를 넣습니다.
 *   1) { image: 'assets/chars/kongtteok.png' }  ← 실제 이미지로 교체할 때
 *   2) { body: ..., ears: ..., ... }             ← 아래 SVG 생성기 파라미터(임시 그림)
 * 그림체: 동글동글 찹쌀떡 몸 + 얇은 외곽선 + 점 눈 + 빗금 볼터치 (오리지널 캐릭터)
 * ===================================================================== */
(function (root) {
  const OUT = '#3a2e2b';
  const SW = 2.6;
  const ST = `stroke="${OUT}" stroke-width="${SW}" stroke-linejoin="round" stroke-linecap="round"`;
  const ST_THIN = `stroke="${OUT}" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"`;

  // ---------------------------------------------------------------- ASSETS
  const ASSETS = {
    // ---- 아군 ----
    kongtteok:   { body: '#f6ead2', acc: ['sprout'] },
    gyultteok:   { hood: { kind: 'mandarin', color: '#ffad45' } },
    jjokogom:    { body: '#c08f69', ears: { type: 'round', inner: '#ecc9a8' }, muzzle: '#f4dcc4' },
    gaeguri:     { hood: { kind: 'frog', color: '#a6dc8c' }, mouth: 'smile' },
    ppojjakpeng: { hood: { kind: 'penguin', color: '#56689a' }, mouth: 'beak' },
    somyang:     { body: '#fffaf0', ears: { type: 'side', color: '#9b8574', inner: '#c9b3a0' }, acc: ['wool'], eyes: 'happy' },
    kkulbeol:    { hood: { kind: 'bee', color: '#ffd84a' }, acc: ['antennae'] },
    oridungjeol: { body: '#fff3b0', mouth: 'beak', acc: ['tuft', 'question'] },
    yeoubi:      { body: '#f6a25e', ears: { type: 'fox', inner: '#fff4e6' }, muzzle: '#fff4e6', tail: 'fox', eyes: 'happy' },
    kulkulpanda: { ears: { type: 'round', color: OUT, inner: OUT }, mask: true, eyes: 'sleepy', eyeColor: '#fff', acc: ['zzz'] },
    dotoridaram: { body: '#cf9a6b', ears: { type: 'tiny', inner: '#f0cfae' }, belly: '#f6e3cc', tail: 'squirrel', acc: ['acorn'] },
    sangeo:      { hood: { kind: 'shark', color: '#86aecd' }, eyes: 'sparkle', mouth: 'smile' },
    kkotsasum:   { body: '#e9bd90', ears: { type: 'side', inner: '#f7dcc0' }, spots: '#fff3e2', acc: ['antlers'], eyes: 'sparkle' },
    gureumuni:   { body: '#fffdfb', ears: { type: 'side', inner: '#ffd6e4' }, acc: ['mane', 'horn', 'sparkles'], aura: '#fff1a8', eyes: 'sparkle' },
    kkomayong:   { body: '#a9dfa3', ears: { type: 'horns', color: '#fff2c2' }, belly: '#fff6dc', wings: '#d7f2cf', acc: ['crown', 'sparkles'], aura: '#ffe08a', mouth: 'fang' },

    // ---- 적 ----
    e_slime:       { shape: 'blob', body: '#9fe0a6', brows: true, mouth: 'w', noLimbs: true },
    e_slime_king:  { shape: 'blob', body: '#7fd08c', brows: true, mouth: 'fang', noLimbs: true, acc: ['crown'] },
    e_bunny:       { body: '#d4d0dc', ears: { type: 'bunny', inner: '#f6c6d2' }, brows: true, mouth: 'frown' },
    e_bunny_boss:  { body: '#aaa3b8', ears: { type: 'bunny', inner: '#f2b3c4' }, brows: true, mouth: 'fang', acc: ['bandage', 'crown'] },
    e_skull:       { shape: 'skull', body: '#f3efe6', eyes: 'sockets', mouth: 'teeth', cheeks: false },
    e_skull_king:  { shape: 'skull', body: '#f3efe6', eyes: 'sockets', mouth: 'teeth', cheeks: false, acc: ['crown'] },
    e_shroom:      { body: '#f4e7d3', hood: { kind: 'mushroom', color: '#b46ad1' }, brows: true, mouth: 'frown' },
    e_ghost:       { shape: 'ghost', body: '#eef0ff', mouth: 'o', cheekColor: '#c9d3ff', opacity: 0.93 },
    e_goblin:      { body: '#ff9e8c', acc: ['goblinHorn', 'club'], brows: true, mouth: 'fang' },
    e_goblin_boss: { body: '#ff7f73', acc: ['goblinHorn', 'club', 'bandage'], brows: true, mouth: 'fang', aura: '#ffb0a0' },
  };

  // ---------------------------------------------------------------- shapes
  const SHAPES = {
    mochi: 'M50 30 C75 30 88 48 88 66 C88 84 72 93 50 93 C28 93 12 84 12 66 C12 48 25 30 50 30Z',
    blob:  'M50 33 C61 33 66 45 76 55 C91 68 88 93 50 93 C12 93 9 68 24 55 C34 45 39 33 50 33Z',
    ghost: 'M50 28 C74 28 86 46 86 64 L86 90 Q80 83 74 90 Q68 96 62 90 Q56 83 50 90 Q44 96 38 90 Q32 83 26 90 Q20 96 14 90 L14 64 C14 46 26 28 50 28Z',
    skull: 'M50 27 C75 27 87 43 87 61 C87 72 81 79 74 81 L73 90 Q62 94 50 94 Q38 94 27 90 L26 81 C19 79 13 72 13 61 C13 43 25 27 50 27Z',
  };

  const mirror = (s) => s + `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;

  function star(cx, cy, r, fill) {
    const k = r * 0.28;
    return `<path d="M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r}Z" fill="${fill}"/>`;
  }

  function ears(e, body) {
    if (!e) return '';
    const c = e.color || body;
    const inner = e.inner || c;
    switch (e.type) {
      case 'round':
        return mirror(`<circle cx="27" cy="36" r="9.5" fill="${c}" ${ST}/><circle cx="27" cy="36" r="4.6" fill="${inner}"/>`);
      case 'cat':
        return mirror(`<path d="M18 54 L21 22 L45 35Z" fill="${c}" ${ST}/><path d="M23.5 44 L25 29 L36 35Z" fill="${inner}"/>`);
      case 'fox':
        return mirror(`<path d="M14 58 L17 15 L46 33Z" fill="${c}" ${ST}/><path d="M20.5 46 L22 25 L37 33Z" fill="${inner}"/>`);
      case 'bunny':
        return mirror(`<g transform="rotate(-10 38 18)"><ellipse cx="38" cy="14" rx="7" ry="19" fill="${c}" ${ST}/><ellipse cx="38" cy="16" rx="3.2" ry="12" fill="${inner}"/></g>`);
      case 'side':
        return mirror(`<g transform="rotate(-28 16 47)"><ellipse cx="16" cy="47" rx="10" ry="5.2" fill="${c}" ${ST}/><ellipse cx="17" cy="47" rx="5.5" ry="2.4" fill="${inner}"/></g>`);
      case 'tiny':
        return mirror(`<path d="M24 43 L27 22 L42 33Z" fill="${c}" ${ST}/><path d="M28 37 L29 28 L36 33Z" fill="${inner}"/>`);
      case 'horns':
        return mirror(`<path d="M33 35 L30 17 L43 31Z" fill="${c}" ${ST}/>`);
      default: return '';
    }
  }

  function eyes(a) {
    const type = a.eyes || 'dot';
    const y = a.eyeY || 64;
    const col = a.eyeColor || OUT;
    const xs = [37, 63];
    let s = '';
    xs.forEach((x, i) => {
      switch (type) {
        case 'happy':
          s += `<path d="M${x - 4} ${y + 1.5} Q${x} ${y - 4} ${x + 4} ${y + 1.5}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`; break;
        case 'sleepy':
          s += `<path d="M${x - 4} ${y} Q${x} ${y + 3.5} ${x + 4} ${y}" fill="none" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>`; break;
        case 'sockets':
          s += `<ellipse cx="${x}" cy="${y - 2}" rx="7" ry="8" fill="${OUT}"/><circle cx="${x + (i ? -1 : 1)}" cy="${y - 1}" r="2" fill="#ff7a7a"/>`; break;
        case 'sparkle':
          s += `<ellipse cx="${x}" cy="${y}" rx="3.9" ry="4.6" fill="${col}"/><circle cx="${x + 1.3}" cy="${y - 1.7}" r="1.5" fill="#fff"/><circle cx="${x - 1.4}" cy="${y + 1.8}" r=".8" fill="#fff"/>`; break;
        default:
          s += `<ellipse cx="${x}" cy="${y}" rx="3.3" ry="3.9" fill="${col}"/><circle cx="${x + 1.1}" cy="${y - 1.4}" r="1.15" fill="#fff"/>`;
      }
    });
    if (a.brows) {
      s += `<path d="M${30} ${y - 10} L${41} ${y - 6.5}" ${ST_THIN} fill="none"/><path d="M${70} ${y - 10} L${59} ${y - 6.5}" ${ST_THIN} fill="none"/>`;
    }
    return s;
  }

  function cheeks(a) {
    if (a.cheeks === false) return '';
    const c = a.cheekColor || '#ffb3c1';
    return mirror(`<ellipse cx="27" cy="72" rx="6.6" ry="3.6" fill="${c}" opacity=".9"/><path d="M23.6 74 l2 -4 M27 74 l2 -4 M30.4 74 l2 -4" stroke="#e98aa0" stroke-width="1.1" stroke-linecap="round" opacity=".8"/>`);
  }

  function mouth(a) {
    const m = a.mouth || 'w';
    switch (m) {
      case 'smile': return `<path d="M45.5 70 Q50 75 54.5 70" fill="none" ${ST_THIN}/>`;
      case 'frown': return `<path d="M46 73 Q50 69.5 54 73" fill="none" ${ST_THIN}/>`;
      case 'o': return `<ellipse cx="50" cy="72" rx="2.6" ry="3.2" fill="${OUT}"/>`;
      case 'beak': return `<ellipse cx="50" cy="71" rx="5.5" ry="3.2" fill="#ffae4a" ${ST_THIN}/>`;
      case 'fang': return `<path d="M45.5 70 q2.25 2.6 4.5 0 q2.25 2.6 4.5 0" fill="none" ${ST_THIN}/><path d="M51.2 71.3 l1.4 3 l1.3 -2.6" fill="#fff" ${ST_THIN} stroke-width="1.2"/>`;
      case 'teeth': return `<path d="M37 82 L63 82 M43 79 L43 85 M50 79 L50 85 M57 79 L57 85" fill="none" ${ST_THIN}/>`;
      default: return `<path d="M45.5 70 q2.25 2.6 4.5 0 q2.25 2.6 4.5 0" fill="none" ${ST_THIN}/>`;
    }
  }

  function hood(h) {
    if (!h) return '';
    const cap = `<path d="M12 66 C12 48 25 30 50 30 C75 30 88 48 88 66 C80 56 66 50 50 50 C34 50 20 56 12 66Z" fill="${h.color}" ${ST}/>`;
    switch (h.kind) {
      case 'frog':
        return cap + mirror(`<circle cx="33" cy="31" r="9" fill="${h.color}" ${ST}/><circle cx="33" cy="31" r="5" fill="#fff"/><circle cx="34" cy="31" r="2.3" fill="${OUT}"/>`);
      case 'penguin':
        return cap + `<path d="M40 36 Q50 31 60 36" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".5"/>`;
      case 'bee':
        return cap + `<path d="M17 51 Q50 30 83 51" fill="none" stroke="${OUT}" stroke-width="4"/><path d="M28 39 Q50 28 72 39" fill="none" stroke="${OUT}" stroke-width="3.2" opacity=".9"/>`;
      case 'shark': {
        const fin = `<path d="M44 31 L60 10 L62 33Z" fill="${h.color}" ${ST}/>`;
        const teeth = [[22, 58.5], [31, 54], [40, 51.2], [50, 50.2], [60, 51.2], [69, 54], [78, 58.5]]
          .map(([x, y]) => `<path d="M${x - 3} ${y} L${x} ${y + 4} L${x + 3} ${y}Z" fill="#fff" stroke="${OUT}" stroke-width="1.1" stroke-linejoin="round"/>`).join('');
        return fin + cap + teeth;
      }
      case 'mandarin':
        return cap + `<path d="M50 30 Q51 24 49 21" fill="none" ${ST_THIN}/><ellipse cx="56" cy="22" rx="7" ry="3.6" transform="rotate(-20 56 22)" fill="#7cc46e" ${ST_THIN}/>`
          + `<circle cx="35" cy="42" r="1.2" fill="#e08a2a"/><circle cx="62" cy="40" r="1.2" fill="#e08a2a"/><circle cx="48" cy="38" r="1.2" fill="#e08a2a"/><circle cx="72" cy="48" r="1.2" fill="#e08a2a"/>`;
      case 'mushroom':
        return `<path d="M4 60 C4 34 26 18 50 18 C74 18 96 34 96 60 Q50 50 4 60Z" fill="${h.color}" ${ST}/>`
          + `<circle cx="30" cy="36" r="5" fill="#fff" opacity=".9"/><circle cx="56" cy="28" r="4" fill="#fff" opacity=".9"/><circle cx="74" cy="42" r="5.5" fill="#fff" opacity=".9"/><circle cx="16" cy="51" r="3" fill="#fff" opacity=".9"/>`;
      default: return cap;
    }
  }

  function back(a) {
    let s = '';
    if (a.wings) {
      s += mirror(`<path d="M22 60 C6 52 2 36 7 24 C11 33 16 34 19 31 C20 39 24 42 27 44Z" fill="${a.wings}" ${ST}/>`);
    }
    if (a.tail === 'fox') {
      s += `<path d="M76 84 C96 84 102 62 94 50 C91 63 84 70 74 72Z" fill="${a.body}" ${ST}/><path d="M94 50 C96 56 97 61 95 66 C92 64 90 58 94 50Z" fill="#fff4e6"/>`;
    }
    if (a.tail === 'squirrel') {
      s += `<path d="M72 88 C100 88 104 52 88 40 C77 32 68 44 77 50 C87 57 86 72 70 76Z" fill="#a9734a" ${ST}/>`;
    }
    return s;
  }

  function accessories(a) {
    const list = a.acc || [];
    let s = '';
    list.forEach((k) => {
      switch (k) {
        case 'sprout':
          s += `<path d="M50 31 Q49 24 50 18" fill="none" stroke="#5aa055" stroke-width="2.2" stroke-linecap="round"/><ellipse cx="44" cy="17" rx="6.5" ry="3.3" transform="rotate(-25 44 17)" fill="#8fd17f" ${ST_THIN}/><ellipse cx="56.5" cy="15" rx="6.5" ry="3.3" transform="rotate(25 56.5 15)" fill="#8fd17f" ${ST_THIN}/>`; break;
        case 'crown':
          s += `<path d="M36 28 L37 11 L44 20 L50 7 L56 20 L63 11 L64 28Z" fill="#ffd34d" ${ST}/><circle cx="50" cy="22" r="2.6" fill="#ff6b8a"/>`; break;
        case 'wool': {
          const pts = [[18, 52], [22, 41], [31, 33], [42, 29], [54, 28], [66, 31], [76, 38], [82, 49]];
          s += pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="8.5" fill="#fffaf0" ${ST}/>`).join('');
          s += `<path d="M20 56 C26 44 38 38 50 38 C62 38 74 44 80 56" fill="#fffaf0"/>`; break;
        }
        case 'antennae':
          s += mirror(`<path d="M42 33 Q38 22 33 16" fill="none" ${ST}/><circle cx="33" cy="15" r="3.4" fill="${OUT}"/>`); break;
        case 'tuft':
          s += `<path d="M48 31 Q44 22 49 19 M51 31 Q53 21 59 21" fill="none" ${ST}/>`; break;
        case 'question':
          s += `<text x="74" y="30" font-size="17" font-weight="900" fill="#e0a030" font-family="sans-serif">?</text>`; break;
        case 'zzz':
          s += `<text x="70" y="30" font-size="11" font-weight="900" fill="#7d8fc4" font-family="sans-serif">z</text><text x="78" y="21" font-size="14" font-weight="900" fill="#7d8fc4" font-family="sans-serif">Z</text>`; break;
        case 'acorn':
          s += `<g transform="translate(84 70)"><ellipse cx="0" cy="3" rx="5" ry="6" fill="#c98a4b" ${ST_THIN}/><path d="M-6 0 Q0 -7 6 0Z" fill="#7a5233" ${ST_THIN}/></g>`; break;
        case 'antlers':
          s += mirror(`<path d="M38 32 L31 15 M33.5 21 L25 17 M32 17 L34 9" fill="none" stroke="#8a6340" stroke-width="3" stroke-linecap="round"/><circle cx="25" cy="17" r="2.8" fill="#ff9fbd"/><circle cx="25" cy="17" r="1" fill="#fff3a0"/>`); break;
        case 'horn':
          s += `<path d="M44 33 L50 7 L56 33Z" fill="#ffe08a" ${ST}/><path d="M46 26 L54 24 M47.5 19 L52.5 17.5" stroke="${OUT}" stroke-width="1.2"/>`; break;
        case 'mane':
          s += [['#ffb3cf', 30, 33], ['#c9b3ff', 22, 42], ['#a8e6d6', 17, 53], ['#ffe08a', 39, 30]]
            .map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="7.5" fill="${c}" ${ST}/>`).join(''); break;
        case 'sparkles':
          s += star(10, 22, 6, '#ffd34d') + star(91, 30, 5, '#ff9fc6') + star(88, 82, 4, '#9fd8ff'); break;
        case 'bandage':
          s += `<g transform="rotate(-30 70 56)"><rect x="63" y="53" width="15" height="6" rx="2" fill="#fbe1c2" ${ST_THIN}/><path d="M69 55 v2 M72 55 v2" stroke="${OUT}" stroke-width="1"/></g>`; break;
        case 'goblinHorn':
          s += `<path d="M44 33 L50 12 L56 33Z" fill="#ffe08a" ${ST}/><path d="M30 36 l4 -6 l3 5 l4 -7 l3 7" fill="none" ${ST}/>`; break;
        case 'club':
          s += `<g transform="rotate(25 88 70)"><rect x="85" y="48" width="8" height="30" rx="4" fill="#b8865a" ${ST}/><circle cx="87" cy="54" r="1.2" fill="${OUT}"/><circle cx="91" cy="60" r="1.2" fill="${OUT}"/></g>`; break;
      }
    });
    return s;
  }

  let uidSeq = 0;
  function critterSVG(a) {
    const uid = ++uidSeq;
    const shape = a.shape || 'mochi';
    const body = a.body || '#fffdf8';
    const p = [];
    if (a.aura) {
      p.push(`<defs><radialGradient id="au${uid}"><stop offset="0" stop-color="${a.aura}" stop-opacity=".95"/><stop offset=".6" stop-color="${a.aura}" stop-opacity=".45"/><stop offset="1" stop-color="${a.aura}" stop-opacity="0"/></radialGradient></defs><circle cx="50" cy="56" r="52" fill="url(#au${uid})"/>`);
    }
    p.push(back(a));
    if (!a.noLimbs && shape !== 'ghost') {
      p.push(mirror(`<ellipse cx="37" cy="92" rx="7" ry="4" fill="${body}" ${ST}/>`));
    }
    p.push(ears(a.ears, body));
    p.push(`<path d="${SHAPES[shape]}" fill="${body}" ${ST}${a.opacity ? ` fill-opacity="${a.opacity}"` : ''}/>`);
    if (shape === 'blob') p.push(`<ellipse cx="36" cy="50" rx="5" ry="3" transform="rotate(-35 36 50)" fill="#fff" opacity=".7"/>`);
    if (a.belly) p.push(`<ellipse cx="50" cy="82" rx="20" ry="9.5" fill="${a.belly}"/>`);
    if (a.spots) p.push(`<circle cx="22" cy="58" r="2.4" fill="${a.spots}"/><circle cx="78" cy="56" r="2.4" fill="${a.spots}"/><circle cx="74" cy="82" r="2.6" fill="${a.spots}"/><circle cx="26" cy="83" r="2" fill="${a.spots}"/>`);
    if (a.muzzle) p.push(`<ellipse cx="50" cy="71.5" rx="9" ry="6" fill="${a.muzzle}"/>`);
    if (a.mask) p.push(mirror(`<ellipse cx="36" cy="64" rx="7" ry="8.5" transform="rotate(25 36 64)" fill="${OUT}"/>`));
    p.push(hood(a.hood));
    p.push(cheeks(a));
    p.push(eyes(a));
    p.push(mouth(a));
    if (!a.noLimbs) p.push(mirror(`<ellipse cx="15" cy="75" rx="5" ry="6.5" transform="rotate(30 15 75)" fill="${body}" ${ST}/>`));
    p.push(accessories(a));
    return `<svg class="critter-svg" viewBox="-4 -8 108 108" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${p.join('')}</svg>`;
  }

  // Codex로 생성·가공된 이미지 목록 (tools/process_art.py → js/asset-manifest.js)
  const MANIFEST = (root.ASSET_MANIFEST) || { chars: [], icons: [], bg: [] };
  const has = (kind, id) => (MANIFEST[kind] || []).indexOf(id) >= 0;

  const cache = {};
  /** 외형 ID → HTML 문자열. 우선순위: ASSETS.image > 생성 이미지(assets/chars) > 임시 SVG */
  function renderArt(appearanceId) {
    if (cache[appearanceId]) return cache[appearanceId];
    const a = ASSETS[appearanceId];
    let html;
    if (a && a.image) html = `<img class="critter-img" src="${a.image}" alt="" draggable="false">`;
    else if (has('chars', appearanceId)) html = `<img class="critter-img" src="assets/chars/${appearanceId}.png" alt="" draggable="false">`;
    else if (!a) html = `<svg class="critter-svg" viewBox="0 0 100 100"><text x="50" y="60" text-anchor="middle" font-size="40">?</text></svg>`;
    else html = critterSVG(a);
    cache[appearanceId] = html;
    return html;
  }

  /** UI 아이콘: 생성 이미지가 있으면 <img>, 없으면 대체 글자(이모지) */
  function icon(id, fallback) {
    return has('icons', id) ? `<img class="icon-img" src="assets/icons/${id}.png" alt="" draggable="false">` : (fallback || '');
  }
  const hasIcon = (id) => has('icons', id);
  /** 배경 이미지 URL (없으면 null) */
  const bgUrl = (id) => (has('bg', id) ? `assets/bg/${id}.jpg` : null);

  const ART = { ASSETS, renderArt, icon, hasIcon, bgUrl };
  if (typeof module !== 'undefined' && module.exports) module.exports = ART;
  else root.ART = ART;
})(this);
