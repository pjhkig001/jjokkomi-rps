/* =====================================================================
 * audio.js — 임시 합성 효과음 (WebAudio)
 * 실제 음원으로 교체하려면 SOUND_FILES에 경로를 넣으세요. (예: 'assets/sfx/hit.ogg')
 * 경로가 있으면 파일을 재생하고, 없으면 합성음을 재생합니다.
 * ===================================================================== */
(function (root) {
  const SOUND_FILES = {
    hit: null,      // 충돌(승패 결정)
    tie: null,      // 동일 상성 동시 탈락
    reveal: null,   // 상성 공개
    win: null,
    lose: null,
    draw: null,
    gacha: null,    // 뽑기 등장
    click: null,
  };

  let ctx = null;
  let master = null;
  let muted = false;
  const buffers = {};

  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    const AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.55;
    master.connect(ctx.destination);
    Object.keys(SOUND_FILES).forEach((k) => {
      const url = SOUND_FILES[k];
      if (!url) return;
      fetch(url).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b)).then((buf) => { buffers[k] = buf; }).catch(() => {});
    });
    return ctx;
  }

  function playBuffer(name) {
    const buf = buffers[name];
    if (!buf) return false;
    const s = ctx.createBufferSource();
    s.buffer = buf;
    s.connect(master);
    s.start();
    return true;
  }

  let noiseBuf = null;
  function noise() {
    if (noiseBuf) return noiseBuf;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 0.25, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return noiseBuf;
  }

  function tone(type, f0, f1, t, dur, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  function burst(t, dur, freq, q, vol) {
    const s = ctx.createBufferSource();
    s.buffer = noise();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t); s.stop(t + dur + 0.02);
  }

  // 짧고 날카로운 "챙!" 계열 크리티컬 타격음 (합성)
  const SYNTH = {
    hit() {
      const t = ctx.currentTime;
      const p = 1 + (Math.random() - 0.5) * 0.12;
      burst(t, 0.035, 4200 * p, 1.2, 0.9);                 // 날카로운 어택
      tone('square', 2400 * p, 1100 * p, t, 0.06, 0.18);   // 금속성 핑
      tone('triangle', 3600 * p, 2200 * p, t + 0.005, 0.08, 0.12);
      tone('sine', 180, 55, t, 0.07, 0.6);                 // 묵직한 바닥
    },
    tie() {
      const t = ctx.currentTime;
      burst(t, 0.05, 3000, 0.9, 0.9);
      tone('square', 1500, 700, t, 0.07, 0.16);
      tone('square', 1900, 900, t + 0.03, 0.07, 0.14);
      tone('sine', 140, 45, t, 0.09, 0.7);
    },
    crit() {
      // 크리티컬: 더 높고 날카로운 금속음 + 반짝이는 꼬리
      const t = ctx.currentTime;
      const p = 1 + (Math.random() - 0.5) * 0.08;
      burst(t, 0.03, 5200 * p, 1.4, 1.0);
      tone('square', 3200 * p, 1500 * p, t, 0.07, 0.2);
      tone('triangle', 4800 * p, 3000 * p, t + 0.004, 0.1, 0.14);
      tone('sine', 2600, 2600, t + 0.03, 0.12, 0.08);
      tone('sine', 220, 50, t, 0.09, 0.75);
    },
    reveal() {
      const t = ctx.currentTime;
      [880, 1175, 1568].forEach((f, i) => tone('triangle', f, f, t + i * 0.05, 0.12, 0.15));
    },
    win() {
      const t = ctx.currentTime;
      [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, t + i * 0.09, 0.22, 0.22));
    },
    lose() {
      const t = ctx.currentTime;
      [392, 330, 262].forEach((f, i) => tone('triangle', f, f * 0.97, t + i * 0.13, 0.28, 0.2));
    },
    draw() {
      const t = ctx.currentTime;
      [440, 440].forEach((f, i) => tone('triangle', f, f, t + i * 0.15, 0.18, 0.18));
    },
    gacha() {
      const t = ctx.currentTime;
      burst(t, 0.12, 2500, 0.6, 0.5);
      [784, 988, 1319, 1568].forEach((f, i) => tone('sine', f, f, t + 0.05 + i * 0.06, 0.25, 0.18));
    },
    click() {
      const t = ctx.currentTime;
      tone('sine', 900, 600, t, 0.04, 0.12);
    },
  };

  const AUDIO = {
    SOUND_FILES,
    unlock() { ensure(); },
    setMuted(m) { muted = !!m; },
    isMuted() { return muted; },
    play(name) {
      if (muted) return;
      if (!ensure()) return;
      if (playBuffer(name)) return;
      const fn = SYNTH[name];
      if (fn) fn();
    },
  };

  root.AUDIO = AUDIO;
})(this);
