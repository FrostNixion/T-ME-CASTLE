/* =============================================================================
 * effects.js — "Juice": havuzlanmış parçacık sistemi (illüstrasyon stili:
 * normal karışım, duman/toz/enkaz; toplamalı karışım yalnızca kısa parlamalar),
 * zemin izleri (yanık, yağ, buz), uçan altınlar, yüzen yazılar, ekran sarsıntısı.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig, TAU = U.TAU;
  const PUFF = 0, SPARK = 1, SMOKE = 2, RING = 3, DEBRIS = 4, DECAL = 5, STREAK = 6;

  function makeParticle() {
    return { active: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, size: 0, size1: 0, color: '#fff', drag: 0, width: 0.04, alpha: 1, rot: 0, vr: 0, add: false, grav: 0 };
  }
  function makeText() { return { active: false, x: 0, y: 0, text: '', color: '#fff', life: 0, max: 1, size: 13 }; }
  function makeCoin() { return { active: false, sx: 0, sy: 0, cx: 0, cy: 0, t: 0, dur: 0.7 }; }

  const EXPLO = {
    cannon:  { core: '#ffd27a', fire: '#e2622b', smoke: '#7a7066', debris: '#6e5a42' },
    missile: { core: '#fff1b0', fire: '#ff8a1e', smoke: '#7d7f86', debris: '#4a4e53' },
    photon:  { core: '#ffffff', fire: '#ffd86b', smoke: '#7d7a9a', debris: '#7ff3ff' },
    support: { core: '#fff6d0', fire: '#ff6a2b', smoke: '#6e655a', debris: '#5a4a3a' },
    orbital: { core: '#ffffff', fire: '#7ff3ff', smoke: '#6a6f88', debris: '#c59cff' },
    boss:    { core: '#ffffff', fire: '#ff9a3c', smoke: '#5d5a5a', debris: '#5a4a3a' },
  };

  class Effects {
    constructor() {
      const P = C.perf.poolSizes;
      this.parts = []; this.partPool = new TD.Pool(makeParticle, P.particles);
      this.decals = []; this.decalPool = new TD.Pool(makeParticle, 60);
      this.texts = []; this.textPool = new TD.Pool(makeText, P.texts);
      this.coins = []; this.coinPool = new TD.Pool(makeCoin, P.coins);
      this.trauma = 0; this.shakeX = 0; this.shakeY = 0;
      this.quality = 1;
      this.coinTarget = { x: 60, y: 20 };
      this.onCoinArrive = null;
      this._p = { x: 0, y: 0 };
    }

    clear() {
      clearList(this.parts, this.partPool);
      clearList(this.decals, this.decalPool);
      clearList(this.texts, this.textPool);
      clearList(this.coins, this.coinPool);
      this.trauma = 0; this.shakeX = this.shakeY = 0;
    }

    n(count) { return Math.max(1, Math.round(count * this.quality)); }

    spawn(kind, x, y, vx, vy, life, size, color) {
      if (this.parts.length >= C.fx.maxParticles) return null;
      const o = this.partPool.get();
      o.active = true; o.kind = kind; o.x = x; o.y = y; o.vx = vx; o.vy = vy;
      o.life = o.max = life; o.size = size; o.size1 = size; o.color = color;
      o.drag = 0; o.width = 0.04; o.alpha = 1; o.rot = 0; o.vr = 0; o.add = false; o.grav = 0;
      this.parts.push(o);
      return o;
    }

    /** Yumuşak leke (ateş, ışık, sis). add=true ise kısa toplamalı parlama. */
    puff(x, y, size, color, life, endSize, add) {
      const o = this.spawn(PUFF, x, y, 0, 0, life, size, color);
      if (o) { o.size1 = endSize != null ? endSize : size * 0.3; o.add = !!add; }
      return o;
    }
    glow(x, y, size, color, life, endSize) { return this.puff(x, y, size, color, life, endSize, false); }
    flash(x, y, size, color, life) { return this.puff(x, y, size, color, life || 0.08, size * 0.5, true); }

    burst(x, y, color, count, speed, life, size) {
      const n = this.n(count);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = speed * (0.3 + Math.random() * 0.7);
        const o = this.spawn(i & 1 ? SPARK : DEBRIS, x, y, Math.cos(a) * s, Math.sin(a) * s,
          life * (0.6 + Math.random() * 0.4), size * (0.5 + Math.random() * 0.6), color);
        if (o) { o.drag = 3.2; o.width = Math.max(0.02, size * 0.3); o.vr = (Math.random() - 0.5) * 16; }
      }
    }

    sparks(x, y, angle, spread, color, count, speed, life) {
      const n = this.n(count);
      for (let i = 0; i < n; i++) {
        const a = angle + (Math.random() - 0.5) * spread, s = speed * (0.5 + Math.random() * 0.5);
        const o = this.spawn(SPARK, x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.5 + Math.random() * 0.5), 0, color);
        if (o) { o.drag = 4; o.width = 0.028; }
      }
    }

    smoke(x, y, size, life, color) {
      const o = this.spawn(SMOKE, x, y, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3 - 0.15, life, size * 0.4, color || '#56524c');
      if (o) { o.size1 = size; o.alpha = 0.38; o.drag = 1; }
      return o;
    }

    ring(x, y, r0, r1, life, color, width) {
      const o = this.spawn(RING, x, y, 0, 0, life, r0, color);
      if (o) { o.size1 = r1; o.width = width || 0.05; }
      return o;
    }

    debris(x, y, color, count, speed) {
      const n = this.n(count);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, s = speed * (0.4 + Math.random() * 0.6);
        const o = this.spawn(DEBRIS, x, y, Math.cos(a) * s, Math.sin(a) * s, 0.5 + Math.random() * 0.4, 0.04 + Math.random() * 0.05, color);
        if (o) { o.drag = 2.6; o.vr = (Math.random() - 0.5) * 20; }
      }
    }

    /** Yukarıdan düşen çizgi (ok yağmuru, kıvılcım). */
    streak(x, y, vx, vy, life, color, width) {
      const o = this.spawn(STREAK, x, y, vx, vy, life, 0, color);
      if (o) o.width = width || 0.03;
      return o;
    }

    /** Zemin izi (yanık, yağ birikintisi, buz) — birimlerin altında çizilir. */
    decal(x, y, r, color, life, alpha) {
      if (this.decals.length >= 60) { const old = this.decals.shift(); this.decalPool.put(old); }
      const o = this.decalPool.get();
      o.active = true; o.kind = DECAL; o.x = x; o.y = y; o.size = r; o.color = color; o.life = o.max = life; o.alpha = alpha || 0.5;
      o.rot = Math.random() * TAU;
      this.decals.push(o);
    }

    muzzle(x, y, angle, color, size) {
      this.flash(x, y, size, color, 0.06);
      this.sparks(x, y, angle, 0.5, color, 2, 5, 0.08);
    }

    explosion(x, y, radius, style, big) {
      const S = EXPLO[style] || EXPLO.missile;
      this.flash(x, y, radius * 0.9, S.core, 0.1);
      this.puff(x, y, radius * 1.1, S.fire, 0.32, radius * 0.25);
      this.puff(x, y, radius * 0.7, S.core, 0.18, radius * 0.1);
      this.ring(x, y, radius * 0.15, radius, 0.3, S.core, 0.05);
      this.burst(x, y, S.fire, big ? 30 : 10, radius * 5.5, 0.45, 0.1);
      this.debris(x, y, S.debris, big ? 16 : 6, radius * 5);
      const sm = this.n(big ? 10 : 4);
      for (let i = 0; i < sm; i++) {
        this.smoke(x + (Math.random() - 0.5) * radius, y + (Math.random() - 0.5) * radius, radius * (0.6 + Math.random() * 0.5), 0.9 + Math.random() * 0.7, S.smoke);
      }
      this.decal(x, y, radius * (big ? 0.9 : 0.6), style === 'photon' || style === 'orbital' ? '#2a2440' : '#2a2018', big ? 9 : 5, 0.45);
    }

    text(x, y, str, color, size) {
      if (this.texts.length >= C.perf.poolSizes.texts) return;
      const o = this.textPool.get();
      o.active = true; o.x = x; o.y = y; o.text = str; o.color = color; o.size = size || 13;
      o.life = o.max = C.fx.floatingTextSec;
      this.texts.push(o);
    }

    coin(sx, sy) {
      if (this.coins.length >= C.fx.coin.max) { if (this.onCoinArrive) this.onCoinArrive(); return; }
      const o = this.coinPool.get();
      o.active = true; o.sx = sx; o.sy = sy; o.t = 0;
      o.dur = C.fx.coin.flightSec * (0.85 + Math.random() * 0.3);
      o.cx = sx + (Math.random() - 0.5) * 140;
      o.cy = Math.min(sy, this.coinTarget.y) - 30 - Math.random() * 70;
      this.coins.push(o);
    }

    shake(a) { this.trauma = Math.min(1, this.trauma + a); }

    update(dt) {
      const arr = this.parts;
      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        o.life -= dt;
        if (o.life <= 0) { o.active = false; continue; }
        if (o.drag) { const d = Math.max(0, 1 - o.drag * dt); o.vx *= d; o.vy *= d; }
        o.vy += o.grav * dt;
        o.x += o.vx * dt; o.y += o.vy * dt;
        if (o.vr) o.rot += o.vr * dt;
      }
      TD.compact(arr, this.partPool);
      const D = this.decals;
      for (let i = 0; i < D.length; i++) { D[i].life -= dt; if (D[i].life <= 0) D[i].active = false; }
      TD.compact(D, this.decalPool);
    }

    updateReal(dt) {
      const T = this.texts;
      for (let i = 0; i < T.length; i++) { const o = T[i]; o.life -= dt; if (o.life <= 0) o.active = false; }
      TD.compact(T, this.textPool);
      const K = this.coins;
      for (let i = 0; i < K.length; i++) {
        const o = K[i];
        o.t += dt / o.dur;
        if (o.t >= 1) { o.active = false; if (this.onCoinArrive) this.onCoinArrive(); }
      }
      TD.compact(K, this.coinPool);
      const S = C.fx.shake;
      if (this.trauma > 0) {
        this.trauma = Math.max(0, this.trauma - S.decayPerSec * dt);
        const m = S.maxOffsetPx * this.trauma * this.trauma;
        this.shakeX = (Math.random() * 2 - 1) * m;
        this.shakeY = (Math.random() * 2 - 1) * m;
      } else { this.shakeX = 0; this.shakeY = 0; }
    }

    /** Zemin izleri: kuleler ve birimlerden ÖNCE çizilir. */
    drawGround(ctx) {
      const D = this.decals;
      for (let i = 0; i < D.length; i++) {
        const o = D[i], t = Math.min(1, (o.life / o.max) * 2);
        ctx.globalAlpha = o.alpha * t;
        ctx.fillStyle = o.color;
        U.ellipse(ctx, o.x, o.y, o.size, o.size * 0.75, o.rot); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    drawWorld(ctx) {
      const arr = this.parts;
      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        if (o.add) continue;
        const t = o.life / o.max;
        switch (o.kind) {
          case SMOKE: {
            const r = o.size1 + (o.size - o.size1) * t;
            ctx.globalAlpha = o.alpha * t;
            ctx.drawImage(TD.softSprite(o.color), o.x - r, o.y - r, r * 2, r * 2);
            break;
          }
          case PUFF: {
            const r = o.size1 + (o.size - o.size1) * t;
            if (r <= 0) break;
            ctx.globalAlpha = o.alpha * Math.min(1, t * 1.6);
            ctx.drawImage(TD.softSprite(o.color), o.x - r, o.y - r, r * 2, r * 2);
            break;
          }
          case DEBRIS: {
            const s = o.size, c = Math.cos(o.rot) * s, sn = Math.sin(o.rot) * s;
            ctx.globalAlpha = Math.min(1, t * 1.5);
            ctx.fillStyle = o.color;
            ctx.beginPath(); ctx.moveTo(o.x + c, o.y + sn); ctx.lineTo(o.x - sn, o.y + c); ctx.lineTo(o.x - c, o.y - sn); ctx.closePath(); ctx.fill();
            break;
          }
          case SPARK: case STREAK: {
            ctx.globalAlpha = Math.min(1, t * 1.5);
            ctx.strokeStyle = o.color; ctx.lineWidth = o.width; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(o.x, o.y);
            const k = o.kind === STREAK ? 0.08 : 0.045;
            ctx.lineTo(o.x - o.vx * k, o.y - o.vy * k); ctx.stroke();
            break;
          }
          case RING: {
            const r = o.size1 + (o.size - o.size1) * t;
            ctx.globalAlpha = t * 0.9;
            ctx.strokeStyle = o.color; ctx.lineWidth = o.width * (0.4 + t);
            U.circle(ctx, o.x, o.y, r); ctx.stroke();
            break;
          }
        }
      }
      // Kısa parlamalar (toplamalı, ölçülü)
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < arr.length; i++) {
        const o = arr[i];
        if (!o.add) continue;
        const t = o.life / o.max, r = o.size1 + (o.size - o.size1) * t;
        if (r <= 0) continue;
        ctx.globalAlpha = 0.8 * t;
        ctx.drawImage(TD.softSprite(o.color), o.x - r, o.y - r, r * 2, r * 2);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
    }

    drawScreen(ctx, cam) {
      const T = this.texts, p = this._p;
      if (T.length) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        for (let i = 0; i < T.length; i++) {
          const o = T[i], t = o.life / o.max;
          cam.w2s(o.x, o.y, p);
          const y = p.y - 12 - (1 - t) * 26;
          ctx.globalAlpha = Math.min(1, t * 2.5);
          ctx.font = '900 ' + o.size + 'px system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
          ctx.lineWidth = 3.5; ctx.strokeStyle = '#1d1a17';
          ctx.strokeText(o.text, p.x, y);
          ctx.fillStyle = o.color;
          ctx.fillText(o.text, p.x, y);
        }
        ctx.globalAlpha = 1;
      }
      const K = this.coins;
      if (K.length) {
        const tx = this.coinTarget.x, ty = this.coinTarget.y;
        for (let i = 0; i < K.length; i++) {
          const o = K[i];
          const u = o.t * o.t * (3 - 2 * o.t), v = 1 - u;
          const x = v * v * o.sx + 2 * v * u * o.cx + u * u * tx;
          const y = v * v * o.sy + 2 * v * u * o.cy + u * u * ty;
          const r = 5.5 + Math.sin(o.t * Math.PI) * 2;
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; U.circle(ctx, x + 2, y + 3, r); ctx.fill();
          ctx.fillStyle = '#f2c14e'; U.circle(ctx, x, y, r); ctx.fill();
          ctx.lineWidth = 1.6; ctx.strokeStyle = '#7a5200'; ctx.stroke();
          ctx.fillStyle = '#ffe9a6'; U.circle(ctx, x - r * 0.3, y - r * 0.3, r * 0.35); ctx.fill();
        }
      }
    }
  }

  function clearList(arr, pool) { for (let i = 0; i < arr.length; i++) pool.put(arr[i]); arr.length = 0; }

  Effects.EXPLO = EXPLO;
  TD.Effects = Effects;
})();
