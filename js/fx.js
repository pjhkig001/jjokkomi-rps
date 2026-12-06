/* =====================================================================
 * fx.js — 타격 이펙트 (캔버스 파티클 + 튀어오르는 텍스트)
 * 라그나로크 온라인 크리티컬의 "짧고 날카로운" 느낌을 참고한 오리지널 연출:
 *  날카로운 별 모양 스파이크, 흰 코어 섬광, 충격파 링, 사선 베기 궤적,
 *  방사형 스파크, 튀어오르는 K.O!/CRITICAL!/COMBO 텍스트.
 * 모든 연출은 실제 시간(ms) 기준이라 프레임률과 무관합니다.
 * ===================================================================== */
(function (root) {
  const PALETTE = {
    ally:  { core: '#ffffff', mid: '#ffe14d', outer: '#ff9a1f' },
    enemy: { core: '#ffffff', mid: '#ff7a5c', outer: '#d6243c' },
    tie:   { core: '#ffffff', mid: '#cdb2ff', outer: '#7a4fe0' },
  };
  const rand = (a, b) => a + Math.random() * (b - a);
  const easeOut = (k) => 1 - Math.pow(1 - k, 3);

  let host = null, cv = null, ctx = null, W = 0, H = 0, parts = [], running = false;

  function attach(el) {
    host = el;
    el.querySelectorAll('.fx-canvas, .fx-pop').forEach((n) => n.remove());
    cv = document.createElement('canvas');
    cv.className = 'fx-canvas';
    el.appendChild(cv);
    parts = [];
    resize();
  }
  function resize() {
    if (!cv || !host) return;
    const dpr = Math.min(2, root.devicePixelRatio || 1);
    W = host.clientWidth; H = host.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + 'px'; cv.style.height = H + 'px';
    ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  root.addEventListener('resize', resize);

  function add(p, delay) {
    p.t0 = performance.now() + (delay || 0);
    parts.push(p);
    if (!running) { running = true; requestAnimationFrame(loop); }
  }
  function loop(now) {
    if (!cv || !cv.isConnected) { running = false; parts = []; return; }
    ctx.clearRect(0, 0, W, H);
    parts = parts.filter((p) => {
      const age = now - p.t0;
      if (age < 0) return true;
      if (age > p.life) return false;
      ctx.save();
      p.draw(ctx, age / p.life, age);
      ctx.restore();
      return true;
    });
    if (parts.length) requestAnimationFrame(loop);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  // ---------------------------------------------------------------- 파츠
  function core(x, y, R, c) {
    return { life: 150, draw(g, k) {
      const r = R * 0.62 * easeOut(Math.min(1, k * 2.6));
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = 1 - k;
      const gr = g.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
      gr.addColorStop(0, c.core); gr.addColorStop(0.35, c.mid); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr;
      g.beginPath(); g.arc(x, y, Math.max(1, r), 0, Math.PI * 2); g.fill();
    } };
  }
  function spikes(x, y, R, c, n) {
    const rays = Array.from({ length: n }, (_, i) => ({
      a: (i / n) * Math.PI * 2 + rand(-0.18, 0.18),
      len: R * rand(1.0, 1.9) * (i % 2 ? 0.62 : 1),
      w: R * rand(0.07, 0.12),
    }));
    return { life: 140, draw(g, k) {
      const grow = easeOut(Math.min(1, k * 3.2));
      g.globalAlpha = 1 - k * k;
      rays.forEach((r) => {
        const ca = Math.cos(r.a), sa = Math.sin(r.a);
        const tip = r.len * grow, base = R * 0.12;
        const px = -sa * r.w, py = ca * r.w;
        g.beginPath();
        g.moveTo(x + ca * base + px, y + sa * base + py);
        g.lineTo(x + ca * tip, y + sa * tip);
        g.lineTo(x + ca * base - px, y + sa * base - py);
        g.closePath();
        g.fillStyle = c.outer; g.fill();
        g.beginPath();
        g.moveTo(x + ca * base + px * 0.4, y + sa * base + py * 0.4);
        g.lineTo(x + ca * tip * 0.82, y + sa * tip * 0.82);
        g.lineTo(x + ca * base - px * 0.4, y + sa * base - py * 0.4);
        g.closePath();
        g.fillStyle = c.core; g.fill();
      });
      // 중앙 별
      g.beginPath();
      const sr = R * 0.34 * (1 - k * 0.5);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2, rr = i % 2 ? sr * 0.42 : sr;
        g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath(); g.fillStyle = c.core; g.fill();
    } };
  }
  function ring(x, y, R, c, life, width) {
    return { life: life || 230, draw(g, k) {
      const r = R * 0.25 + R * 1.55 * easeOut(k);
      g.globalAlpha = 1 - k;
      g.lineWidth = (width || 6) * (1 - k) + 1;
      g.strokeStyle = c.mid;
      g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke();
      g.lineWidth = Math.max(1, (width || 6) * 0.35 * (1 - k));
      g.strokeStyle = c.core;
      g.beginPath(); g.arc(x, y, r * 0.96, 0, Math.PI * 2); g.stroke();
    } };
  }
  function slash(x, y, R, c, dir) {
    const tilt = rand(-0.25, 0.25);
    return { life: 150, draw(g, k) {
      const head = easeOut(Math.min(1, k * 2.2));
      const tail = Math.max(0, (k - 0.25) / 0.75);
      g.translate(x, y); g.scale(dir, 1); g.rotate(tilt);
      g.globalAlpha = 1 - k * 0.6;
      const a0 = -1.35, sweep = 2.5, r = R * 1.05, th = R * 0.26;
      const s = a0 + sweep * tail, e = a0 + sweep * head;
      if (e <= s) return;
      const N = 18;
      g.beginPath();
      for (let i = 0; i <= N; i++) { const a = s + (e - s) * (i / N); g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      for (let i = N; i >= 0; i--) {
        const t = i / N, a = s + (e - s) * t, rr = r - th * Math.sin(Math.PI * t);
        g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      g.closePath();
      g.fillStyle = c.core; g.shadowColor = c.mid; g.shadowBlur = 14; g.fill();
    } };
  }
  function sparks(x, y, R, c, n, dir) {
    const list = Array.from({ length: n }, () => {
      const base = dir === 0 ? (Math.random() < 0.5 ? 0 : Math.PI) : (dir > 0 ? 0 : Math.PI);
      const a = base + rand(-1.35, 1.35) - 0.35;
      const sp = rand(0.35, 0.95) * (R / 60);
      return { vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: rand(240, 420), col: Math.random() < 0.4 ? c.core : c.mid, w: rand(1.6, 3.2) };
    });
    return { life: 430, draw(g, k, age) {
      g.globalCompositeOperation = 'lighter';
      g.lineCap = 'round';
      list.forEach((p) => {
        if (age > p.life) return;
        const kk = age / p.life;
        const px = x + p.vx * age, py = y + p.vy * age + 0.0009 * age * age * (R / 60);
        const tx = px - p.vx * 22, ty = py - (p.vy + 0.0018 * age * (R / 60)) * 22;
        g.globalAlpha = 1 - kk;
        g.strokeStyle = p.col; g.lineWidth = p.w * (1 - kk) + 0.5;
        g.beginPath(); g.moveTo(tx, ty); g.lineTo(px, py); g.stroke();
      });
    } };
  }
  function debris(x, y, R, c, n, dir) {
    const list = Array.from({ length: n }, () => ({
      vx: (dir || (Math.random() < 0.5 ? 1 : -1)) * rand(0.08, 0.3) * (R / 60),
      vy: -rand(0.25, 0.5) * (R / 60),
      rot: rand(0, 6), vr: rand(-0.02, 0.02), s: rand(R * 0.08, R * 0.15),
    }));
    return { life: 520, draw(g, k, age) {
      g.globalAlpha = 1 - k * k;
      list.forEach((p) => {
        const px = x + p.vx * age, py = y + p.vy * age + 0.0011 * age * age * (R / 60);
        g.save(); g.translate(px, py); g.rotate(p.rot + p.vr * age);
        g.beginPath();
        for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, rr = i % 2 ? p.s * 0.4 : p.s; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
        g.closePath(); g.fillStyle = c.mid; g.strokeStyle = '#2b2118'; g.lineWidth = 1.5; g.fill(); g.stroke();
        g.restore();
      });
    } };
  }

  // ---------------------------------------------------------------- 공개 API
  /**
   * 충돌 이펙트
   * @param x,y   충돌 지점
   * @param size  기준 크기(px)
   * @param kind  'ally' | 'enemy' | 'tie'  (누가 이겼나)
   * @param power 연승 수 (클수록 화려, 3 이상은 크리티컬 연출)
   */
  function clash(x, y, size, kind, power) {
    if (!cv) return;
    const c = PALETTE[kind];
    const crit = power >= 3;
    const R = size * (1 + Math.min(power, 10) * 0.06) * (crit ? 1.2 : 1);
    const dir = kind === 'ally' ? 1 : kind === 'enemy' ? -1 : 0;
    add(core(x, y, R, c));
    add(spikes(x, y, R, c, crit ? 14 : 10));
    add(ring(x, y, R, c));
    if (dir) add(slash(x + dir * R * 0.15, y, R, c, dir));
    else { add(slash(x, y, R, c, 1)); add(slash(x, y, R, c, -1)); }
    add(sparks(x, y, R, c, crit ? 26 : 16, dir));
    add(debris(x, y, R, c, crit ? 6 : 3, dir));
    if (crit) {
      add(spikes(x, y, R * 1.35, PALETTE.ally, 8), 45);
      add(ring(x, y, R * 1.25, c, 320, 9), 30);
    }
  }

  /** 튀어오르는 텍스트 (라그나로크 데미지 숫자처럼 위로 튀었다 떨어지며 사라짐) */
  const singles = {};
  /**
   * @param single  같은 키의 텍스트는 하나만 유지 (연속 크리티컬이 겹치지 않게 재시작)
   */
  function popup(x, y, text, cls, dx, single) {
    if (!host) return;
    let el = single && singles[single];
    if (el && el.isConnected) {
      el.className = 'fx-pop';
      void el.offsetWidth;
    } else {
      el = document.createElement('div');
      host.appendChild(el);
      if (single) singles[single] = el;
    }
    el.className = 'fx-pop ' + (cls || '');
    el.textContent = text;
    const jx = single ? 0 : rand(-10, 10), jy = single ? 0 : rand(-10, 6);
    el.style.left = (x + jx) + 'px';
    el.style.top = (y + jy) + 'px';
    el.style.setProperty('--dx', (dx || 0) + 'px');
    clearTimeout(el._t);
    el._t = setTimeout(() => el.remove(), 900);
  }

  root.FX = { attach, resize, clash, popup };
})(this);
