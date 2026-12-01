/* =============================================================================
 * core.js — Yardımcılar, Nesne Havuzu (Object Pool), Depolama, Haptik,
 * yumuşak sprite önbelleği ve illüstrasyon çizim yardımcıları.
 * ========================================================================== */
'use strict';
(function () {
  const TD = (window.TD = window.TD || {});
  const C = window.GameConfig;
  const TAU = Math.PI * 2;
  const rgbaCache = new Map();

  const U = {
    TAU,
    INK: '#1d1a17',
    clamp(v, a, b) { return v < a ? a : v > b ? b : v; },
    lerp(a, b, t) { return a + (b - a) * t; },
    dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; },
    rand(a, b) { return a + Math.random() * (b - a); },
    angleDiff(a, b) {
      let d = (b - a) % TAU;
      if (d > Math.PI) d -= TAU; else if (d < -Math.PI) d += TAU;
      return d;
    },
    rotateTowards(cur, target, maxStep) {
      const d = U.angleDiff(cur, target);
      if (Math.abs(d) <= maxStep) return target;
      return cur + (d > 0 ? maxStep : -maxStep);
    },
    /** Deterministik rastgele (mulberry32) — aynı tohum aynı haritayı üretir. */
    seeded(seed) {
      let s = seed >>> 0;
      return function () {
        s = (s + 0x6d2b79f5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    hashStr(s) {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
      return h >>> 0;
    },
    /** '#rrggbb' -> 'rgba(r,g,b,a)' (önbellekli) */
    rgba(hex, a) {
      const key = hex + a;
      let v = rgbaCache.get(key);
      if (!v) {
        const n = parseInt(hex.slice(1), 16);
        v = 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
        rgbaCache.set(key, v);
      }
      return v;
    },
    /** Rengi koyulaştır (k<1) / aç (k>1). */
    shade(hex, k) {
      const key = hex + '|' + k;
      let v = rgbaCache.get(key);
      if (!v) {
        const n = parseInt(hex.slice(1), 16);
        const f = function (c) { return Math.max(0, Math.min(255, Math.round(k > 1 ? c + (255 - c) * (k - 1) : c * k))); };
        v = '#' + ((1 << 24) | (f((n >> 16) & 255) << 16) | (f((n >> 8) & 255) << 8) | f(n & 255)).toString(16).slice(1);
        rgbaCache.set(key, v);
      }
      return v;
    },
    roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    },
    poly(ctx, n, r, rot, cx, cy) {
      cx = cx || 0; cy = cy || 0; rot = rot || 0;
      ctx.beginPath();
      for (let i = 0; i < n; i++) {
        const a = rot + (i * TAU) / n;
        const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
        if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
      }
      ctx.closePath();
    },
    circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.0001, r), 0, TAU); },
    ellipse(ctx, x, y, rx, ry, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.0001, rx), Math.max(0.0001, ry), rot || 0, 0, TAU); },
    /** Zemin düşme gölgesi (ışık sol üstten). */
    shadow(ctx, x, y, rx, ry, alpha, ox, oy) {
      ctx.fillStyle = 'rgba(20,16,10,' + (alpha == null ? 0.28 : alpha) + ')';
      ctx.beginPath();
      ctx.ellipse(x + (ox == null ? 0.06 : ox), y + (oy == null ? 0.09 : oy), Math.max(0.001, rx), Math.max(0.001, ry), 0, 0, TAU);
      ctx.fill();
    },
    /** Dolgu + mürekkep kontur. */
    fillInk(ctx, fill, lw) {
      ctx.fillStyle = fill; ctx.fill();
      ctx.lineWidth = lw || 0.03; ctx.strokeStyle = U.INK; ctx.stroke();
    },
  };
  TD.U = U;

  /* ---------------------------------------------------------------------------
   * Nesne Havuzu: mermi, düşman, parçacık vb. için tekrar tekrar bellek
   * ayırmayı (GC baskısını) önler. get() ile al, put() ile iade et.
   * ------------------------------------------------------------------------ */
  class Pool {
    constructor(factory, prealloc) {
      this.factory = factory;
      this.free = [];
      this.total = 0;
      for (let i = 0; i < (prealloc | 0); i++) { this.free.push(factory()); this.total++; }
    }
    get() {
      if (this.free.length) return this.free.pop();
      this.total++;
      return this.factory();
    }
    put(o) { o.active = false; this.free.push(o); }
  }
  TD.Pool = Pool;

  /** Aktif olmayanları diziden yerinde çıkarır ve havuza iade eder (allocation yok). */
  TD.compact = function (arr, pool) {
    let w = 0;
    for (let i = 0; i < arr.length; i++) {
      const o = arr[i];
      if (o.active) arr[w++] = o;
      else if (pool) pool.put(o);
    }
    arr.length = w;
  };

  /** Yumuşak kenarlı daire sprite'ı (duman, ateş topu, ışık lekesi). Renk başına bir kez üretilir. */
  const spriteCache = new Map();
  TD.softSprite = function (color) {
    let c = spriteCache.get(color);
    if (c) return c;
    c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    grd.addColorStop(0, U.rgba(color, 1));
    grd.addColorStop(0.45, U.rgba(color, 0.75));
    grd.addColorStop(1, U.rgba(color, 0));
    g.fillStyle = grd;
    g.fillRect(0, 0, 64, 64);
    spriteCache.set(color, c);
    return c;
  };

  /** Güvenli localStorage (gizli mod / WebView kısıtlarında sessizce düşer). */
  TD.Store = {
    prefix: 'chrono.',
    get(k, def) {
      try {
        const v = localStorage.getItem(this.prefix + k);
        return v == null ? def : JSON.parse(v);
      } catch (e) { return def; }
    },
    set(k, v) {
      try { localStorage.setItem(this.prefix + k, JSON.stringify(v)); } catch (e) { /* yok say */ }
    },
    remove(k) { try { localStorage.removeItem(this.prefix + k); } catch (e) { /* yok say */ } },
  };

  /** Capacitor Haptics varsa onu, yoksa navigator.vibrate kullanır. */
  TD.Haptics = {
    enabled: TD.Store.get('haptics', true),
    _last: { light: 0, medium: 0 },
    impact(style) {
      if (!this.enabled) return;
      const now = performance.now();
      const H = C.fx.haptics;
      if (style === 'light') { if (now - this._last.light < H.lightGapMs) return; this._last.light = now; }
      else if (style === 'medium') { if (now - this._last.medium < H.mediumGapMs) return; this._last.medium = now; }
      try {
        const cap = window.Capacitor;
        const plug = cap && cap.Plugins && cap.Plugins.Haptics;
        if (plug && cap.isNativePlatform && cap.isNativePlatform()) {
          const p = plug.impact({ style: style === 'heavy' ? 'HEAVY' : style === 'medium' ? 'MEDIUM' : 'LIGHT' });
          if (p && p.catch) p.catch(function () {});
          return;
        }
        if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) {
          navigator.vibrate(style === 'heavy' ? [40, 30, 70] : style === 'medium' ? 28 : 10);
        }
      } catch (e) { /* yok say */ }
    },
    setEnabled(b) { this.enabled = !!b; TD.Store.set('haptics', this.enabled); },
  };
})();
