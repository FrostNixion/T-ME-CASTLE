/* =============================================================================
 * camera.js — Responsive kamera (otomatik dikey/yatay döndürme, pinch-zoom,
 * kaydırma, ekran sarsıntısı) ve dokunmatik giriş yönetimi (Pointer Events).
 *
 * Dünya her zaman 16x9 yatay tanımlıdır. Dikey ekranda dünya 90° döndürülerek
 * çizilir; böylece telefon dikey tutulduğunda da harita ekranı doldurur.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig;
  const TMP = { x: 0, y: 0 };

  class Camera {
    constructor(worldW, worldH) {
      this.ww = worldW; this.wh = worldH;
      this.rot = 0;           // 0 = yatay, 1 = 90° saat yönünde döndürülmüş
      this.base = 40;         // sığdırma ölçeği (CSS px / karo)
      this.zoom = 1;
      this.ox = 0; this.oy = 0;   // dünya kutusunun ekrandaki sol-üst köşesi
      this.vx = 0; this.vy = 0; this.vw = 100; this.vh = 100;  // kullanılabilir görünüm
      this.shx = 0; this.shy = 0; // sarsıntı ofseti
    }
    get s() { return this.base * this.zoom; }
    boxW() { return (this.rot ? this.wh : this.ww) * this.s; }
    boxH() { return (this.rot ? this.ww : this.wh) * this.s; }

    /** Görünüm alanına sığdırır; daha büyük ölçek veren yönü otomatik seçer. */
    fit(vx, vy, vw, vh) {
      this.vx = vx; this.vy = vy; this.vw = vw; this.vh = vh;
      const pad = C.camera.padPx;
      const s0 = Math.min((vw - pad * 2) / this.ww, (vh - pad * 2) / this.wh);
      const s1 = Math.min((vw - pad * 2) / this.wh, (vh - pad * 2) / this.ww);
      this.rot = s1 > s0 * 1.04 ? 1 : 0;
      this.base = Math.max(4, this.rot ? s1 : s0);
      this.zoom = 1;
      this.ox = vx + (vw - this.boxW()) / 2;
      this.oy = vy + (vh - this.boxH()) / 2;
      this.clamp();
    }

    clamp() {
      const bw = this.boxW(), bh = this.boxH();
      if (bw <= this.vw) this.ox = this.vx + (this.vw - bw) / 2;
      else this.ox = U.clamp(this.ox, this.vx + this.vw - bw, this.vx);
      if (bh <= this.vh) this.oy = this.vy + (this.vh - bh) / 2;
      else this.oy = U.clamp(this.oy, this.vy + this.vh - bh, this.vy);
    }

    w2s(x, y, out) {
      const s = this.s;
      if (this.rot) { out.x = this.ox + (this.wh - y) * s; out.y = this.oy + x * s; }
      else { out.x = this.ox + x * s; out.y = this.oy + y * s; }
      out.x += this.shx; out.y += this.shy;
      return out;
    }

    s2w(sx, sy, out) {
      const s = this.s;
      sx -= this.shx; sy -= this.shy;
      if (this.rot) { out.x = (sy - this.oy) / s; out.y = this.wh - (sx - this.ox) / s; }
      else { out.x = (sx - this.ox) / s; out.y = (sy - this.oy) / s; }
      return out;
    }

    /** Canvas'a dünya dönüşümünü uygular (dpr dahil). */
    apply(ctx, dpr) {
      const s = this.s * dpr;
      const ox = (this.ox + this.shx) * dpr, oy = (this.oy + this.shy) * dpr;
      if (this.rot) ctx.setTransform(0, s, -s, 0, ox + this.wh * s, oy);
      else ctx.setTransform(s, 0, 0, s, ox, oy);
    }

    zoomAt(sx, sy, z) {
      z = U.clamp(z, C.camera.minZoom, C.camera.maxZoom);
      const p = this.s2w(sx, sy, TMP);
      const px = p.x, py = p.y;
      this.zoom = z;
      const s = this.s;
      if (this.rot) { this.ox = sx - this.shx - (this.wh - py) * s; this.oy = sy - this.shy - px * s; }
      else { this.ox = sx - this.shx - px * s; this.oy = sy - this.shy - py * s; }
      this.clamp();
    }

    pan(dx, dy) { this.ox += dx; this.oy += dy; this.clamp(); }
  }

  /* ---------------------------------------------------------------------------
   * Input: tek parmak dokunma = seçim, tek parmak sürükleme = kaydırma,
   * iki parmak = pinch-to-zoom. Fare tekerleği masaüstü testleri içindir.
   * ------------------------------------------------------------------------ */
  class Input {
    constructor(game, el) {
      this.g = game; this.el = el;
      this.ptrs = new Map();
      this.mode = 'none';
      this.pinch = { d0: 1, z0: 1, mx: 0, my: 0 };
      this.zoomChanged = false;
      el.addEventListener('pointerdown', this.onDown.bind(this));
      el.addEventListener('pointermove', this.onMove.bind(this));
      el.addEventListener('pointerup', this.onUp.bind(this));
      el.addEventListener('pointercancel', this.onCancel.bind(this));
      el.addEventListener('wheel', this.onWheel.bind(this), { passive: false });
    }

    onDown(ev) {
      ev.preventDefault();
      TD.Audio.unlock();
      try { this.el.setPointerCapture(ev.pointerId); } catch (e) { /* yok say */ }
      this.ptrs.set(ev.pointerId, { x: ev.clientX, y: ev.clientY, sx: ev.clientX, sy: ev.clientY });
      if (this.ptrs.size === 1) this.mode = 'tap';
      else if (this.ptrs.size === 2) this.startPinch();
    }

    startPinch() {
      const it = this.ptrs.values();
      const a = it.next().value, b = it.next().value;
      this.mode = 'pinch';
      this.pinch.d0 = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
      this.pinch.z0 = this.g.cam.zoom;
      this.pinch.mx = (a.x + b.x) / 2;
      this.pinch.my = (a.y + b.y) / 2;
    }

    onMove(ev) {
      const p = this.ptrs.get(ev.pointerId);
      if (!p) return;
      ev.preventDefault();
      const px = p.x, py = p.y;
      p.x = ev.clientX; p.y = ev.clientY;
      const cam = this.g.cam;
      if (this.mode === 'tap') {
        if (Math.hypot(p.x - p.sx, p.y - p.sy) > C.camera.tapMovePx) this.mode = 'pan';
      }
      if (this.mode === 'pan') {
        cam.pan(p.x - px, p.y - py);
      } else if (this.mode === 'pinch' && this.ptrs.size >= 2) {
        const it = this.ptrs.values();
        const a = it.next().value, b = it.next().value;
        const d = Math.max(10, Math.hypot(a.x - b.x, a.y - b.y));
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        cam.zoomAt(mx, my, this.pinch.z0 * (d / this.pinch.d0));
        cam.pan(mx - this.pinch.mx, my - this.pinch.my);
        this.pinch.mx = mx; this.pinch.my = my;
        this.zoomChanged = true;
      }
    }

    onUp(ev) {
      const p = this.ptrs.get(ev.pointerId);
      if (!p) return;
      ev.preventDefault();
      this.ptrs.delete(ev.pointerId);
      if (this.mode === 'tap' && this.ptrs.size === 0) {
        this.g.onTap(p.x, p.y);
      }
      if (this.ptrs.size === 0) {
        this.mode = 'none';
        if (this.zoomChanged) { this.zoomChanged = false; this.g.refreshStatic(false); }
      } else if (this.ptrs.size === 1) {
        this.mode = 'pan'; // pinch'ten kalan parmak: kaydırmaya devam, dokunma sayılmaz
      }
    }

    onCancel(ev) {
      this.ptrs.delete(ev.pointerId);
      if (this.ptrs.size === 0) {
        this.mode = 'none';
        if (this.zoomChanged) { this.zoomChanged = false; this.g.refreshStatic(false); }
      }
    }

    onWheel(ev) {
      ev.preventDefault();
      const cam = this.g.cam;
      const k = ev.deltaY < 0 ? C.camera.wheelStep : 1 / C.camera.wheelStep;
      cam.zoomAt(ev.clientX, ev.clientY, cam.zoom * k);
      clearTimeout(this._wheelT);
      this._wheelT = setTimeout(() => this.g.refreshStatic(false), 160);
    }
  }

  TD.Camera = Camera;
  TD.Input = Input;
})();
