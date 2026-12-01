/* =============================================================================
 * render.js — 2D stilize illüstrasyon: zemin gölgeli, mürekkep konturlu,
 * çok parçalı ve animasyonlu kuleler (çağ başına 5), düşmanlar (çağ başına 6),
 * mermiler, ışınlar, boss uyarı halkaları ve ekran-uzayı can barları.
 * shadowBlur kullanılmaz; gölgeler ofsetli elipslerdir.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig, TAU = U.TAU, INK = U.INK;
  const DASH_RANGE = [0.14, 0.1], DASH_SLOW = [0.06, 0.05], NO_DASH = [];
  const P = { x: 0, y: 0 };

  /* ---------------------------------------------------------------- Gölgelendirme yardımcıları
   * GR > 0 iken tüm '#rrggbb' dolgular, sol üstten aydınlatılmış radyal gradyana dönüşür
   * (varlık merkezli yerel koordinatta önbelleklenir). Düz renk bloklar yerine hacim hissi verir. */
  let GR = 0;
  const gradCache = new WeakMap();
  function grad(ctx, col) {
    let m = gradCache.get(ctx);
    if (!m) { m = new Map(); gradCache.set(ctx, m); }
    const key = col + '|' + GR;
    let g = m.get(key);
    if (!g) {
      g = ctx.createRadialGradient(-GR * 0.45, -GR * 0.5, GR * 0.05, 0, 0, GR * 1.3);
      g.addColorStop(0, U.shade(col, 1.32));
      g.addColorStop(0.5, col);
      g.addColorStop(1, U.shade(col, 0.6));
      m.set(key, g);
    }
    return g;
  }
  function fi(ctx, fill, lw) {
    ctx.fillStyle = GR > 0 && fill.length === 7 && fill.charCodeAt(0) === 35 ? grad(ctx, fill) : fill;
    ctx.fill(); ctx.lineWidth = lw || 0.025; ctx.strokeStyle = INK; ctx.stroke();
  }
  /** Mevcut yolu doldur + çapraz tarama (cross-hatch) dokusu + kontur. */
  function fh(ctx, fill, r, lw, dense) {
    ctx.fillStyle = GR > 0 ? grad(ctx, fill) : fill; ctx.fill();
    ctx.lineWidth = lw || 0.025; ctx.strokeStyle = INK; ctx.stroke();   // kontur önce (yol hâlâ geçerli)
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(29,26,23,0.16)'; ctx.lineWidth = r * 0.035;
    ctx.beginPath();
    const step = r * (dense ? 0.16 : 0.24);
    for (let x = -r * 2; x < r * 2; x += step) { ctx.moveTo(x, -r * 1.2); ctx.lineTo(x + r * 1.2, r * 1.2); }
    if (dense) for (let x = -r * 2; x < r * 2; x += step * 1.6) { ctx.moveTo(x + r * 1.2, -r * 1.2); ctx.lineTo(x, r * 1.2); }
    ctx.stroke(); ctx.restore();
    ctx.beginPath();
  }
  /** Parlaklık noktası (specular): metal/taş/cam yüzey köşesinde açık yay + üçgen. */
  function spec(ctx, x, y, r, a) {
    ctx.strokeStyle = 'rgba(255,255,255,' + (a || 0.7) + ')'; ctx.lineWidth = r * 0.22; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(x, y, r * 0.68, Math.PI * 1.08, Math.PI * 1.42); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,' + (a || 0.7) * 0.9 + ')';
    ctx.beginPath(); ctx.moveTo(x - r * 0.18, y - r * 0.62); ctx.lineTo(x - r * 0.02, y - r * 0.66); ctx.lineTo(x - r * 0.14, y - r * 0.5); ctx.closePath(); ctx.fill();
    ctx.lineCap = 'butt';
  }

  /* ================================================================ KULELER */
  // Kademeler: Kd.1 sade kaide · Kd.2 ek plaka/zırh/kristal · Kd.3 görkemli dış siluet
  // mode 0: statik katman (sprite önbelleğine çizilir) · mode 1: animasyonlu katman (her kare)
  function baseFor(ctx, era, lv, c, time, id, mode) {
    if (lv >= 2) {
      if (era === 0) {
        if (!mode) {
        U.circle(ctx, 0, 0, 0.46); fh(ctx, '#857e72', 0.46, 0.03);
        for (let i = 0; i < 10; i++) {
          const a = (i * TAU) / 10 + 0.15;
          ctx.save(); ctx.translate(Math.cos(a) * 0.45, Math.sin(a) * 0.45); ctx.rotate(a);
          U.roundRect(ctx, -0.05, -0.06, 0.1, 0.12, 0.02); fi(ctx, '#a79f92', 0.016);
          ctx.restore();
        }
        }
        if (mode) for (let s = -1; s <= 1; s += 2) {
          const fx = s * 0.36, fy = -0.36, w = Math.sin(time * 6 + s + id) * 0.04;
          ctx.strokeStyle = INK; ctx.lineWidth = 0.02; ctx.beginPath(); ctx.moveTo(fx, fy + 0.1); ctx.lineTo(fx, fy - 0.14); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(fx, fy - 0.14); ctx.quadraticCurveTo(fx + s * 0.08, fy - 0.12 + w, fx + s * 0.16, fy - 0.08 + w); ctx.lineTo(fx, fy - 0.04); ctx.closePath();
          fi(ctx, c.accent === '#e8c170' ? '#b03a2e' : U.shade(c.accent, 0.8), 0.012);
        }
      } else if (era === 1) {
        if (!mode) {
        U.poly(ctx, 8, 0.48, Math.PI / 8); fh(ctx, '#5a5e63', 0.48, 0.03);
        ctx.fillStyle = '#e8b923';
        for (let i = 0; i < 8; i++) {
          const a = Math.PI / 8 + (i * TAU) / 8 + Math.PI / 8;
          ctx.save(); ctx.translate(Math.cos(a) * 0.43, Math.sin(a) * 0.43); ctx.rotate(a);
          ctx.fillRect(-0.015, -0.06, 0.03, 0.12); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-0.015, -0.02, 0.03, 0.04); ctx.fillStyle = '#e8b923';
          ctx.restore();
        }
        U.circle(ctx, -0.33, -0.33, 0.05); fi(ctx, '#4b5240', 0.012);
        } else {
          ctx.save(); ctx.translate(-0.33, -0.33); ctx.rotate(time * 2 + id);
          ctx.beginPath(); ctx.ellipse(0.04, 0, 0.09, 0.04, 0, 0, TAU); fi(ctx, '#d9dcd6', 0.012);
          ctx.restore();
        }
      } else if (mode) {
        const rot = time * 0.8 + id;
        ctx.strokeStyle = INK; ctx.lineWidth = 0.07;
        for (let i = 0; i < 4; i++) { const a = rot + (i * TAU) / 4; ctx.beginPath(); ctx.arc(0, 0, 0.47, a, a + 0.9); ctx.stroke(); }
        ctx.strokeStyle = c.accent; ctx.lineWidth = 0.035;
        for (let i = 0; i < 4; i++) { const a = rot + (i * TAU) / 4; ctx.beginPath(); ctx.arc(0, 0, 0.47, a, a + 0.9); ctx.stroke(); }
        for (let i = 0; i < 2; i++) {
          const a = -rot * 1.6 + i * Math.PI;
          U.circle(ctx, Math.cos(a) * 0.52, Math.sin(a) * 0.52, 0.04); fi(ctx, '#e6fbff', 0.012);
        }
      }
    }
    if (mode) {
      if (era === 2) {
        const br = 0.55 + 0.45 * Math.sin(time * 2.2 + id);  // nefes alan ışık
        ctx.strokeStyle = U.rgba(c.accent, 0.45 + 0.55 * br); ctx.lineWidth = 0.025;
        for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3; ctx.beginPath(); ctx.arc(0, 0, 0.355, a + 0.2, a + 0.8); ctx.stroke(); }
      }
      return;
    }
    if (era === 0) {
      U.circle(ctx, 0, 0, 0.38); fh(ctx, '#9b958a', 0.38, 0.03);
      ctx.strokeStyle = 'rgba(60,54,46,0.6)'; ctx.lineWidth = 0.016; ctx.beginPath();
      for (let i = 0; i < 10; i++) { const a = (i * TAU) / 10 + (i % 3) * 0.04; ctx.moveTo(Math.cos(a) * 0.29, Math.sin(a) * 0.29); ctx.lineTo(Math.cos(a) * 0.38, Math.sin(a) * 0.38); }
      ctx.stroke();
      U.circle(ctx, 0, 0, 0.29); fi(ctx, '#bdb5a6', 0.018);
      spec(ctx, 0, 0, 0.36, 0.35);
    } else if (era === 1) {
      U.poly(ctx, 8, 0.4, Math.PI / 8); fh(ctx, '#8d9196', 0.4, 0.03);
      U.poly(ctx, 8, 0.31, Math.PI / 8); fi(ctx, '#aeb2b6', 0.016);
      ctx.fillStyle = '#5a5e63';
      for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + (i * TAU) / 4; U.circle(ctx, Math.cos(a) * 0.34, Math.sin(a) * 0.34, 0.022); ctx.fill(); }
      spec(ctx, 0, 0, 0.36, 0.3);
    } else {
      U.poly(ctx, 6, 0.4, Math.PI / 6); fh(ctx, '#3a4256', 0.4, 0.03);
      U.poly(ctx, 6, 0.31, Math.PI / 6); fi(ctx, '#566079', 0.016);
      spec(ctx, 0, 0, 0.36, 0.25);
    }
    if (lv >= 1) {
      for (let i = 0; i < 4; i++) {
        const a = Math.PI / 4 + (i * TAU) / 4;
        ctx.save(); ctx.translate(Math.cos(a) * 0.37, Math.sin(a) * 0.37); ctx.rotate(a);
        if (era === 0) { U.roundRect(ctx, -0.04, -0.09, 0.08, 0.18, 0.02); fi(ctx, '#7a5531', 0.014); ctx.strokeStyle = '#4a321c'; ctx.lineWidth = 0.01; ctx.beginPath(); ctx.moveTo(0, -0.08); ctx.lineTo(0, 0.08); ctx.stroke(); }
        else if (era === 1) { ctx.beginPath(); ctx.moveTo(-0.05, -0.1); ctx.lineTo(0.05, -0.07); ctx.lineTo(0.05, 0.07); ctx.lineTo(-0.05, 0.1); ctx.closePath(); fi(ctx, '#5d6b4a', 0.014); ctx.fillStyle = '#3a4230'; U.circle(ctx, 0, 0, 0.015); ctx.fill(); }
        else { ctx.beginPath(); ctx.moveTo(0.07, 0); ctx.lineTo(0, 0.045); ctx.lineTo(-0.07, 0); ctx.lineTo(0, -0.045); ctx.closePath(); fi(ctx, c.accent, 0.012); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(0.06, 0); ctx.lineTo(0, -0.04); ctx.lineTo(0, 0); ctx.closePath(); ctx.fill(); }
        ctx.restore();
      }
    }
  }
  const TIP = { cannon: 0.36, mg: 0.42, plasma: 0.4, missile: 0.22, torpedo: 0.22, laser: 0.38, flamer: 0.36 };

  /* ---------------------------------------------------------------- Kule statik sprite önbelleği
   * Gradyan + tarama + kademe detayları pahalıdır; değişmeyen kısım (gölge, kaide, plakalar, sabit
   * parçalar) kule tipi × kademe × ekran ölçeği başına bir kez offscreen canvas'a çizilir. */
  const SPR = 0.66;
  const sprCache = new Map();
  function staticSprite(type, lv, px) {
    const b = Math.max(16, Math.round(px / 12) * 12);
    const key = type + '|' + lv + '|' + b;
    let cv = sprCache.get(key);
    if (cv) return cv;
    if (sprCache.size > 240) sprCache.clear();
    const c = C.towers[type], st = c.style;
    cv = document.createElement('canvas');
    cv.width = cv.height = Math.ceil(SPR * 2 * b);
    const ctx = cv.getContext('2d');
    ctx.setTransform(b, 0, 0, b, SPR * b, SPR * b);
    U.shadow(ctx, 0, 0, lv >= 2 ? 0.52 : 0.43, lv >= 2 ? 0.45 : 0.37, 0.32, 0.07, 0.1);
    const prev = GR; GR = 0.42;
    baseFor(ctx, c.era, lv, c, 0, 0, 0);
    if (st === 'archer') {
      U.roundRect(ctx, -0.23, -0.23, 0.46, 0.46, 0.04); fi(ctx, '#8a5a2b', 0.022);
      ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 0.012; ctx.beginPath();
      for (let y = -0.15; y < 0.23; y += 0.09) { ctx.moveTo(-0.22, y); ctx.lineTo(0.22, y); }
      ctx.stroke();
    } else if (st === 'oil') {
      ctx.strokeStyle = '#5c3f22'; ctx.lineWidth = 0.04; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = (i * TAU) / 3 + 0.5; ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * 0.3, Math.sin(a) * 0.3); }
      ctx.stroke();
    } else if (st === 'mg') {
      for (let i = 0; i < 9; i++) { const a = (i * TAU) / 9; U.ellipse(ctx, Math.cos(a) * 0.29, Math.sin(a) * 0.29, 0.085, 0.055, a + Math.PI / 2); fi(ctx, '#c9b27c', 0.014); }
    }
    GR = prev;
    sprCache.set(key, cv);
    return cv;
  }

  function pips(ctx, lv, c) {
    for (let i = 0; i <= lv; i++) {
      U.circle(ctx, (i - lv / 2) * 0.11, 0.33, 0.035); fi(ctx, c.accent, 0.015);
    }
  }

  function drawTower(ctx, t, time) {
    const c = t.cfg, lv = t.level, st = c.style;
    const ready = t.cooldown <= 0.15;
    ctx.save();
    ctx.translate(t.x, t.y);
    // Statik katman (gölge + kaide + kademe plakaları + sabit parçalar) ölçeğe göre önbellekli sprite
    const m = ctx.getTransform(), px = Math.hypot(m.a, m.b);
    ctx.drawImage(staticSprite(t.type, lv, px), -SPR, -SPR, SPR * 2, SPR * 2);
    GR = 0.42;
    baseFor(ctx, c.era, lv, c, time, t.id || 0, 1);
    // Kd. arttıkça taret büyür; ateşleme anında squash & stretch
    const sc = 1 + lv * 0.07;
    const sq = (t.recoil || 0) * 0.07;

    ctx.scale(sc * (1 + sq * 0.5), sc * (1 + sq * 0.5));
    GR = 0.3;
    // Dönen / animasyonlu parçalar
    switch (st) {
      case 'archer': {
        ctx.rotate(t.angle);
        U.ellipse(ctx, -0.05, 0, 0.12, 0.15); fi(ctx, '#4f6b3a', 0.02);
        ctx.fillStyle = '#6b4423'; ctx.fillRect(-0.17, -0.13, 0.08, 0.06);
        ctx.strokeStyle = '#e8e3d6'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(-0.17, -0.12); ctx.lineTo(-0.21, -0.16); ctx.moveTo(-0.15, -0.12); ctx.lineTo(-0.18, -0.17); ctx.stroke();
        U.circle(ctx, 0, 0, 0.075); fi(ctx, '#e2b98f', 0.018);
        ctx.fillStyle = '#3f5a2e'; ctx.beginPath(); ctx.arc(0, 0, 0.078, Math.PI * 0.55, Math.PI * 1.45); ctx.fill();
        const pull = t.recoil < 0.35 ? 0.06 : 0;
        const bx = 0.04, br = 0.22, ba = 1.1;
        ctx.strokeStyle = '#5c3a1c'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.arc(bx, 0, br, -ba, ba); ctx.stroke();
        ctx.strokeStyle = '#f0e6d0'; ctx.lineWidth = 0.01; ctx.beginPath();
        ctx.moveTo(bx + Math.cos(ba) * br, Math.sin(ba) * br); ctx.lineTo(bx + 0.06 - pull, 0); ctx.lineTo(bx + Math.cos(ba) * br, -Math.sin(ba) * br); ctx.stroke();
        if (pull) {
          ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 0.018; ctx.beginPath(); ctx.moveTo(bx + 0.06 - pull, 0); ctx.lineTo(0.32, 0); ctx.stroke();
          ctx.fillStyle = '#8a8a8a'; ctx.beginPath(); ctx.moveTo(0.36, 0); ctx.lineTo(0.31, 0.025); ctx.lineTo(0.31, -0.025); ctx.closePath(); ctx.fill();
        }
        break;
      }
      case 'oil': {
        ctx.rotate(t.angle);
        ctx.fillStyle = '#2b2622'; ctx.fillRect(0.14, -0.045, 0.16, 0.09); ctx.strokeStyle = INK; ctx.lineWidth = 0.018; ctx.strokeRect(0.14, -0.045, 0.16, 0.09);
        U.circle(ctx, 0, 0, 0.2); fi(ctx, '#3b3631', 0.028);
        U.circle(ctx, 0, 0, 0.15); ctx.fillStyle = t.firing ? '#e2622b' : '#a8461c'; ctx.fill();
        ctx.fillStyle = '#ffb347';
        for (let i = 0; i < 3; i++) {
          const ph = (time * 1.6 + i * 0.37 + t.id * 0.1) % 1;
          U.circle(ctx, Math.cos(i * 2.1 + t.id) * 0.07, Math.sin(i * 2.1 + t.id) * 0.07, 0.012 + ph * 0.025); ctx.globalAlpha = 1 - ph; ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      }
      case 'mirror': {
        U.circle(ctx, 0, 0, 0.07); fi(ctx, '#6b4423', 0.018);
        ctx.rotate(t.angle);
        ctx.fillStyle = '#7a5531'; ctx.fillRect(-0.06, -0.025, 0.2, 0.05);
        U.ellipse(ctx, 0.16, 0, 0.065, 0.25); fi(ctx, '#d9b24a', 0.025);
        U.ellipse(ctx, 0.17, 0, 0.04, 0.2); ctx.fillStyle = t.beamOn ? '#fffbe6' : '#f3e3a0'; ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.8)'; U.ellipse(ctx, 0.175, -0.08, 0.012, 0.06); ctx.fill();
        if (t.beamOn) { ctx.globalAlpha = 0.6; const g = 0.1 + 0.02 * t.ramp; ctx.drawImage(TD.softSprite('#fff2a8'), 0.18 - g, -g, g * 2, g * 2); ctx.globalAlpha = 1; }
        break;
      }
      case 'rune': {
        ctx.beginPath(); ctx.moveTo(-0.11, -0.2); ctx.lineTo(0.1, -0.23); ctx.lineTo(0.14, 0.17); ctx.lineTo(-0.13, 0.2); ctx.closePath(); fi(ctx, '#7d8894', 0.028);
        ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.beginPath(); ctx.moveTo(-0.11, -0.2); ctx.lineTo(0.1, -0.23); ctx.lineTo(0.02, -0.1); ctx.closePath(); ctx.fill();
        const glow = 0.55 + 0.45 * Math.sin(time * 3 + t.id) * (t.firing ? 1 : 0.5);
        ctx.strokeStyle = U.rgba('#9fe3ff', Math.max(0.3, glow)); ctx.lineWidth = 0.025; ctx.beginPath();
        ctx.moveTo(-0.04, -0.13); ctx.lineTo(0.04, -0.04); ctx.lineTo(-0.04, 0.04); ctx.lineTo(0.05, 0.12);
        ctx.moveTo(-0.06, 0.0); ctx.lineTo(0.06, 0.0); ctx.stroke();
        for (let i = 0; i < 3; i++) {
          const a = t.spin * 1.5 + (i * TAU) / 3, x = Math.cos(a) * 0.3, y = Math.sin(a) * 0.3;
          ctx.beginPath(); ctx.moveTo(x, y - 0.05); ctx.lineTo(x + 0.03, y); ctx.lineTo(x, y + 0.05); ctx.lineTo(x - 0.03, y); ctx.closePath(); fi(ctx, '#d7f4ff', 0.012);
        }
        break;
      }
      case 'cannon': {
        ctx.rotate(t.angle);
        const rec = t.recoil * 0.07;
        for (let s = -1; s <= 1; s += 2) {
          U.roundRect(ctx, -0.16, s * 0.2 - 0.04, 0.26, 0.08, 0.03); fi(ctx, '#4a321c', 0.018);
          ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(-0.03, s * 0.2 - 0.04); ctx.lineTo(-0.03, s * 0.2 + 0.04); ctx.stroke();
        }
        U.roundRect(ctx, -0.2, -0.13, 0.3, 0.26, 0.03); fi(ctx, '#7a5531', 0.022);
        U.roundRect(ctx, -0.12 - rec, -0.065, 0.46, 0.13, 0.05); fi(ctx, '#a07a44', 0.025);
        U.roundRect(ctx, 0.3 - rec, -0.08, 0.06, 0.16, 0.02); fi(ctx, '#8c6a3c', 0.02);
        ctx.fillStyle = 'rgba(255,240,200,0.35)'; ctx.fillRect(-0.1 - rec, -0.05, 0.4, 0.025);
        break;
      }
      case 'mg': {
        ctx.rotate(t.angle);
        const rec = t.recoil * 0.05;
        U.roundRect(ctx, -0.2, -0.08, 0.1, 0.16, 0.02); fi(ctx, '#6b7a4a', 0.018);
        U.circle(ctx, 0, 0, 0.13); fi(ctx, '#4b5240', 0.022);
        for (let s = -1; s <= 1; s += 2) { U.roundRect(ctx, 0.08 - rec, s * 0.045 - 0.018, 0.34, 0.036, 0.012); fi(ctx, '#2b2e30', 0.014); }
        ctx.beginPath(); ctx.moveTo(0.06, -0.19); ctx.lineTo(0.13, -0.16); ctx.lineTo(0.13, 0.16); ctx.lineTo(0.06, 0.19); ctx.closePath(); fi(ctx, '#5d6b4a', 0.02);
        U.circle(ctx, -0.03, 0, 0.055); fi(ctx, '#55603f', 0.015);
        break;
      }
      case 'flamer': {
        ctx.rotate(t.angle);
        for (let s = -1; s <= 1; s += 2) {
          U.roundRect(ctx, -0.24, s * 0.1 - 0.05, 0.22, 0.1, 0.05); fi(ctx, '#a8382c', 0.02);
          ctx.fillStyle = 'rgba(255,255,255,0.3)'; ctx.fillRect(-0.21, s * 0.1 - 0.035, 0.16, 0.02);
        }
        U.circle(ctx, 0, 0, 0.12); fi(ctx, '#4b5560', 0.02);
        U.roundRect(ctx, 0.06, -0.04, 0.28, 0.08, 0.02); fi(ctx, '#3a3f45', 0.018);
        U.roundRect(ctx, 0.3, -0.055, 0.06, 0.11, 0.02); fi(ctx, '#2b2f35', 0.015);
        const g = 0.05 + Math.sin(time * 30 + t.id) * 0.01 + (t.firing ? 0.05 : 0);
        ctx.drawImage(TD.softSprite('#ffb02e'), 0.39 - g, -g, g * 2, g * 2);
        break;
      }
      case 'laser': {
        ctx.rotate(t.angle);
        ctx.beginPath(); ctx.moveTo(0.22, 0); ctx.lineTo(0.06, 0.18); ctx.lineTo(-0.18, 0.14); ctx.lineTo(-0.18, -0.14); ctx.lineTo(0.06, -0.18); ctx.closePath(); fi(ctx, '#4b5560', 0.025);
        ctx.beginPath(); ctx.moveTo(0.14, 0); ctx.lineTo(0.03, 0.1); ctx.lineTo(-0.12, 0.08); ctx.lineTo(-0.12, -0.08); ctx.lineTo(0.03, -0.1); ctx.closePath(); ctx.fillStyle = '#68737e'; ctx.fill();
        U.roundRect(ctx, 0.1, -0.035, 0.26, 0.07, 0.02); fi(ctx, '#2b2f35', 0.016);
        U.circle(ctx, 0.37, 0, 0.045); fi(ctx, t.beamOn ? '#ff7a7a' : '#c22f2f', 0.014);
        break;
      }
      case 'cryo': {
        U.circle(ctx, 0, 0, 0.2); fi(ctx, '#dfe9f0', 0.025);
        ctx.strokeStyle = '#5c87a8'; ctx.lineWidth = 0.05; U.circle(ctx, 0, 0, 0.14); ctx.stroke();
        ctx.save(); ctx.rotate(t.spin);
        for (let i = 0; i < 4; i++) { ctx.rotate(Math.PI / 2); U.roundRect(ctx, 0.16, -0.03, 0.12, 0.06, 0.02); fi(ctx, '#9fb9cc', 0.014); }
        ctx.restore();
        U.circle(ctx, 0, 0, 0.065); fi(ctx, t.firing ? '#ffffff' : '#bfefff', 0.014);
        break;
      }
      case 'missile': {
        ctx.rotate(t.angle);
        const rec = t.recoil * 0.04;
        U.roundRect(ctx, -0.2 - rec, -0.2, 0.42, 0.4, 0.04); fi(ctx, '#56603f', 0.025);
        ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fillRect(-0.18 - rec, -0.18, 0.38, 0.06);
        const cols = 2 + Math.min(1, lv), rows = 2;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
          const y = (i - (cols - 1) / 2) * 0.12, x = 0.05 + j * 0.1 - rec;
          U.circle(ctx, x, y, 0.042); fi(ctx, t.cooldown <= 0.4 ? '#e04a3a' : '#22251e', 0.012);
        }
        break;
      }
      case 'plasma': {
        ctx.rotate(t.angle);
        const rec = t.recoil * 0.05;
        for (let s = -1; s <= 1; s += 2) { U.ellipse(ctx, -0.05, s * 0.15, 0.1, 0.05); fi(ctx, '#aebfcc', 0.016); }
        U.ellipse(ctx, 0, 0, 0.2, 0.15); fi(ctx, '#d7e3ea', 0.025);
        U.roundRect(ctx, 0.08 - rec, -0.05, 0.32, 0.1, 0.04); fi(ctx, '#9fb0bd', 0.018);
        ctx.strokeStyle = c.accent; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(0.36 - rec, -0.05); ctx.lineTo(0.36 - rec, 0.05); ctx.stroke();
        U.circle(ctx, -0.02, 0, 0.06); fi(ctx, c.accent, 0.014);
        ctx.globalAlpha = 0.5; ctx.drawImage(TD.softSprite(c.accent), -0.12, -0.1, 0.2, 0.2); ctx.globalAlpha = 1;
        break;
      }
      case 'arc': {
        U.circle(ctx, 0, 0, 0.2); fi(ctx, '#8a5a3c', 0.025);
        U.circle(ctx, 0, 0, 0.145); fi(ctx, '#c07a4a', 0.015);
        ctx.strokeStyle = '#6b3f26'; ctx.lineWidth = 0.012; for (let r = 0.16; r < 0.2; r += 0.02) { U.circle(ctx, 0, 0, r); ctx.stroke(); }
        U.circle(ctx, 0, 0, 0.075); fi(ctx, t.firing ? '#fff2c8' : '#ffd27a', 0.014);
        ctx.globalAlpha = t.firing ? 0.8 : 0.4; ctx.drawImage(TD.softSprite('#ff9a3c'), -0.18, -0.18, 0.36, 0.36); ctx.globalAlpha = 1;
        ctx.save(); ctx.rotate(t.spin * 2);
        for (let i = 0; i < 3; i++) {
          ctx.rotate(TAU / 3);
          ctx.strokeStyle = INK; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(0.18, 0); ctx.lineTo(0.31, 0); ctx.stroke();
          U.circle(ctx, 0.32, 0, 0.04); fi(ctx, '#ffb347', 0.012);
        }
        ctx.restore();
        break;
      }
      case 'prism': {
        U.ellipse(ctx, 0.04, 0.06, 0.16, 0.1); ctx.fillStyle = 'rgba(20,10,40,0.3)'; ctx.fill();
        ctx.translate(0, -0.06 + Math.sin(time * 2 + t.id) * 0.02);
        ctx.rotate(t.angle);
        ctx.beginPath(); ctx.moveTo(0.25, 0); ctx.lineTo(-0.15, 0.17); ctx.lineTo(-0.15, -0.17); ctx.closePath(); fi(ctx, '#7a5cd6', 0.022);
        ctx.fillStyle = '#a58cf0'; ctx.beginPath(); ctx.moveTo(0.25, 0); ctx.lineTo(-0.15, -0.17); ctx.lineTo(-0.02, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = c.accent; ctx.beginPath(); ctx.moveTo(0.25, 0); ctx.lineTo(0.02, 0.05); ctx.lineTo(-0.02, 0); ctx.closePath(); ctx.fill();
        if (t.beamOn) { ctx.globalAlpha = 0.7; ctx.drawImage(TD.softSprite(c.accent), 0.12, -0.12, 0.24, 0.24); ctx.globalAlpha = 1; }
        break;
      }
      case 'graviton': {
        ctx.lineWidth = 0.1; ctx.strokeStyle = INK; U.circle(ctx, 0, 0, 0.22); ctx.stroke();
        ctx.lineWidth = 0.07; ctx.strokeStyle = '#4b3d7a'; U.circle(ctx, 0, 0, 0.22); ctx.stroke();
        ctx.lineWidth = 0.02; ctx.strokeStyle = '#7a66b8'; ctx.beginPath(); ctx.arc(0, 0, 0.22, Math.PI * 1.1, Math.PI * 1.6); ctx.stroke();
        U.circle(ctx, 0, 0, 0.11); fi(ctx, '#140f24', 0.016);
        ctx.globalAlpha = 0.5 + (t.firing ? 0.3 : 0); ctx.drawImage(TD.softSprite('#c59cff'), -0.13, -0.13, 0.26, 0.26); ctx.globalAlpha = 1;
        for (let i = 0; i < 3; i++) {
          const a = t.spin * 2.5 + (i * TAU) / 3;
          U.circle(ctx, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.04); fi(ctx, c.accent, 0.012);
        }
        break;
      }
      case 'torpedo': {
        ctx.rotate(t.angle);
        const rec = t.recoil * 0.05;
        U.roundRect(ctx, -0.21 - rec, -0.18, 0.44, 0.36, 0.1); fi(ctx, '#39465e', 0.025);
        ctx.fillStyle = '#4d5d7a'; U.roundRect(ctx, -0.17 - rec, -0.14, 0.3, 0.08, 0.04); ctx.fill();
        const n = 2 + Math.min(1, lv), rdy = t.cooldown <= 0.4;
        for (let i = 0; i < n; i++) {
          const y = (i - (n - 1) / 2) * 0.11;
          U.circle(ctx, 0.12 - rec, y, 0.04); fi(ctx, rdy ? c.accent : '#1c2230', 0.012);
        }
        break;
      }
    }
    // Namlu ısısı: ateşledikçe namlu ucu turuncu parlar, sonra soğur
    if (TIP[st] && t.heat > 0.03) {
      const hr = 0.07 + t.heat * 0.09;
      ctx.globalAlpha = Math.min(1, t.heat * 1.2);
      ctx.drawImage(TD.softSprite(st === 'plasma' || st === 'torpedo' ? c.accent : '#ff8a2a'), TIP[st] - hr, -hr, hr * 2, hr * 2);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    GR = 0;

    ctx.save(); ctx.translate(t.x, t.y); pips(ctx, lv, c); ctx.restore();

    if (t.disabled > 0) {
      ctx.fillStyle = 'rgba(30,30,40,0.45)'; U.circle(ctx, t.x, t.y, 0.4); ctx.fill();
      const a = time * 6;
      for (let i = 0; i < 3; i++) {
        const x = t.x + Math.cos(a + i * 2.1) * 0.22, y = t.y - 0.32 + Math.sin(a + i * 2.1) * 0.06;
        star(ctx, x, y, 0.05, '#ffe066');
      }
    }
  }

  function star(ctx, x, y, r, col) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) { const a = (i * TAU) / 8, rr = i % 2 ? r * 0.4 : r; if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + rr, y); }
    ctx.closePath(); fi(ctx, col, 0.012);
  }

  /* ================================================================ DÜŞMANLAR */
  function legs(ctx, r, a, col, spread, len) {
    const s = Math.sin(a) * r * (len || 0.35);
    U.ellipse(ctx, s, -r * spread, r * 0.24, r * 0.13); fi(ctx, col, 0.016);
    U.ellipse(ctx, -s, r * spread, r * 0.24, r * 0.13); fi(ctx, col, 0.016);
  }
  function eyes(ctx, x, y, d, r, col) { ctx.fillStyle = col; U.circle(ctx, x, y - d, r); ctx.fill(); U.circle(ctx, x, y + d, r); ctx.fill(); }

  const SHAPES = {
    // ---------------- YIL 1000
    goblin(ctx, e, r, a) {
      legs(ctx, r, a, '#3f5a24', 0.38);
      U.ellipse(ctx, -r * 0.08, 0, r * 0.5, r * 0.46); fi(ctx, '#5d7d34');
      U.circle(ctx, r * 0.3, 0, r * 0.4); fi(ctx, e.col);
      ctx.fillStyle = e.col;
      for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(r * 0.25, s * r * 0.3); ctx.lineTo(r * 0.05, s * r * 0.85); ctx.lineTo(r * 0.45, s * r * 0.35); ctx.closePath(); fi(ctx, e.col, 0.016); }
      eyes(ctx, r * 0.55, 0, r * 0.14, r * 0.07, '#ffe066');
      ctx.strokeStyle = '#c9ccd0'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(r * 0.2, r * 0.45); ctx.lineTo(r * 0.85, r * 0.55); ctx.stroke();
    },
    berserker(ctx, e, r, a) {
      legs(ctx, r, a, '#5c3f22', 0.36);
      U.circle(ctx, 0, 0, r * 0.62); fi(ctx, e.col);
      U.ellipse(ctx, -r * 0.05, 0, r * 0.3, r * 0.68); fi(ctx, '#8a6a4a', 0.018);
      U.circle(ctx, r * 0.22, 0, r * 0.32); fi(ctx, '#e2b98f');
      U.circle(ctx, r * 0.18, 0, r * 0.3); fi(ctx, '#9aa4b1', 0.018);
      ctx.strokeStyle = '#f0e6d0'; ctx.lineWidth = 0.03;
      for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(r * 0.2, s * r * 0.25); ctx.quadraticCurveTo(r * 0.3, s * r * 0.6, r * 0.6, s * r * 0.55); ctx.stroke(); }
      const sw = Math.sin(a * 1.3) * 0.6;
      for (let s = -1; s <= 1; s += 2) {
        const hx = r * 0.3, hy = s * r * 0.62;
        const ex = hx + Math.cos(sw * s) * r * 0.6, ey = hy + Math.sin(sw * s) * r * 0.3;
        ctx.strokeStyle = '#6b4423'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.beginPath(); ctx.arc(ex, ey, r * 0.18, -1.2 + sw, 1.2 + sw); ctx.closePath(); fi(ctx, '#c9ccd0', 0.014);
      }
    },
    rockTroll(ctx, e, r, a) {
      legs(ctx, r, a, '#5f6a62', 0.42, 0.25);
      const sw = Math.sin(a) * r * 0.2;
      U.circle(ctx, r * 0.15 + sw, -r * 0.78, r * 0.26); fi(ctx, '#6f7a72');
      U.circle(ctx, r * 0.15 - sw, r * 0.78, r * 0.26); fi(ctx, '#6f7a72');
      ctx.beginPath();
      const k = [1, 0.88, 1.05, 0.92, 1, 0.86, 1.04, 0.9];
      for (let i = 0; i < 8; i++) { const ang = (i * TAU) / 8 + 0.3, rr = r * 0.82 * k[i]; if (i) ctx.lineTo(Math.cos(ang) * rr, Math.sin(ang) * rr); else ctx.moveTo(Math.cos(ang) * rr, Math.sin(ang) * rr); }
      ctx.closePath(); fh(ctx, e.col, r, 0.03, true);
      ctx.fillStyle = '#5d7a3a'; U.ellipse(ctx, -r * 0.25, -r * 0.2, r * 0.25, r * 0.16, 0.5); ctx.fill(); U.ellipse(ctx, -r * 0.1, r * 0.35, r * 0.18, r * 0.1); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; U.ellipse(ctx, -r * 0.2, -r * 0.4, r * 0.3, r * 0.14, -0.4); ctx.fill();
      U.circle(ctx, r * 0.6, 0, r * 0.25); fi(ctx, '#8a968d', 0.02);
      eyes(ctx, r * 0.72, 0, r * 0.1, r * 0.06, '#ff9a3c');
    },
    vampire(ctx, e, r, a) {
      const flap = 0.5 + 0.5 * Math.abs(Math.sin(e.t * 14));
      ctx.beginPath();
      ctx.moveTo(r * 0.3, 0); ctx.lineTo(r * 0.05, r * 0.3); ctx.lineTo(-r * 0.4, r * 1.35 * flap); ctx.lineTo(-r * 0.35, r * 0.6 * flap); ctx.lineTo(-r * 0.75, r * 0.9 * flap);
      ctx.lineTo(-r * 0.6, 0); ctx.lineTo(-r * 0.75, -r * 0.9 * flap); ctx.lineTo(-r * 0.35, -r * 0.6 * flap); ctx.lineTo(-r * 0.4, -r * 1.35 * flap); ctx.lineTo(r * 0.05, -r * 0.3);
      ctx.closePath(); fi(ctx, '#2d1f45', 0.022);
      U.ellipse(ctx, -r * 0.1, 0, r * 0.45, r * 0.3); fi(ctx, e.col, 0.018);
      U.circle(ctx, r * 0.35, 0, r * 0.26); fi(ctx, '#e8dcd6', 0.018);
      eyes(ctx, r * 0.48, 0, r * 0.1, r * 0.06, '#e0202a');
    },
    knight(ctx, e, r, a) {
      legs(ctx, r, a, '#6e7682', 0.36, 0.28);
      ctx.strokeStyle = '#b03a2e'; ctx.lineWidth = 0.05; ctx.beginPath(); ctx.moveTo(r * 0.1, 0); ctx.quadraticCurveTo(-r * 0.5, Math.sin(e.t * 6) * r * 0.2, -r * 0.95, 0); ctx.stroke();
      U.roundRect(ctx, -r * 0.55, -r * 0.6, r * 1.0, r * 1.2, r * 0.25); fh(ctx, e.col, r, 0.028); spec(ctx, -r * 0.05, 0, r * 0.7, 0.75);
      ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-r * 0.45, -r * 0.5, r * 0.8, r * 0.18);
      U.circle(ctx, r * 0.05, 0, r * 0.3); fi(ctx, '#c3cad3', 0.02);
      ctx.fillStyle = INK; ctx.fillRect(r * 0.18, -r * 0.14, r * 0.06, r * 0.28);
      ctx.beginPath(); ctx.moveTo(r * 0.55, -r * 0.55); ctx.lineTo(r * 0.75, -r * 0.45); ctx.lineTo(r * 0.85, 0); ctx.lineTo(r * 0.75, r * 0.45); ctx.lineTo(r * 0.55, r * 0.55); ctx.closePath(); fi(ctx, '#3b5ba8', 0.022);
      ctx.strokeStyle = '#e8c170'; ctx.lineWidth = 0.03; ctx.beginPath(); ctx.moveTo(r * 0.7, -r * 0.4); ctx.lineTo(r * 0.7, r * 0.4); ctx.moveTo(r * 0.6, 0); ctx.lineTo(r * 0.82, 0); ctx.stroke();
    },
    dragon(ctx, e, r, a) {
      const flap = Math.sin(e.t * 3.2);
      for (let i = 3; i >= 1; i--) {
        const tx = -r * (0.7 + i * 0.35), ty = Math.sin(e.t * 2 - i * 0.8) * r * 0.18 * i;
        U.circle(ctx, tx, ty, r * (0.3 - i * 0.06)); fi(ctx, U.shade(e.col, 0.9));
      }
      ctx.beginPath(); ctx.moveTo(-r * 1.95, Math.sin(e.t * 2 - 3) * r * 0.5); ctx.lineTo(-r * 1.55, Math.sin(e.t * 2 - 3) * r * 0.5 - r * 0.15); ctx.lineTo(-r * 1.6, Math.sin(e.t * 2 - 3) * r * 0.5 + r * 0.15); ctx.closePath(); fi(ctx, '#8a2f3a', 0.015);
      for (let s = -1; s <= 1; s += 2) {
        const span = r * (1.5 + flap * 0.35), back = r * (0.6 - flap * 0.2);
        ctx.beginPath(); ctx.moveTo(r * 0.3, s * r * 0.2); ctx.lineTo(-r * 0.1, s * span); ctx.lineTo(-r * 0.45, s * span * 0.8); ctx.lineTo(-back, s * span * 0.95); ctx.lineTo(-r * 0.6, s * r * 0.25); ctx.closePath();
        fi(ctx, '#5a3f73', 0.025);
        ctx.strokeStyle = U.rgba('#1d1a17', 0.5); ctx.lineWidth = 0.02; ctx.beginPath();
        ctx.moveTo(r * 0.05, s * r * 0.3); ctx.lineTo(-r * 0.45, s * span * 0.8); ctx.moveTo(-r * 0.2, s * r * 0.3); ctx.lineTo(-back, s * span * 0.95); ctx.stroke();
      }
      U.ellipse(ctx, 0, 0, r * 0.85, r * 0.42); fi(ctx, e.col, 0.03);
      U.ellipse(ctx, 0, 0, r * 0.6, r * 0.18); ctx.fillStyle = '#8a6a9a'; ctx.fill();
      // sırt pulları
      ctx.fillStyle = '#2b1f3a';
      for (let i = 0; i < 4; i++) { const x = r * (0.45 - i * 0.28); ctx.beginPath(); ctx.moveTo(x + r * 0.1, 0); ctx.lineTo(x, -r * 0.08); ctx.lineTo(x - r * 0.1, 0); ctx.lineTo(x, r * 0.08); ctx.closePath(); ctx.fill(); }
      // dalgalanan boyun
      const nw = function (k) { return Math.sin(e.t * 3.4 - k * 1.1) * r * 0.16 * k; };
      U.circle(ctx, r * 0.72, nw(1), r * 0.22); fi(ctx, e.col, 0.02);
      U.circle(ctx, r * 0.92, nw(2), r * 0.2); fi(ctx, e.col, 0.02);
      const hy = nw(3);
      U.ellipse(ctx, r * 1.16, hy, r * 0.32, r * 0.24); fi(ctx, e.col, 0.025);
      ctx.fillStyle = '#d9c9a6';
      for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(r * 1.05, hy + s * r * 0.15); ctx.lineTo(r * 0.8, hy + s * r * 0.45); ctx.lineTo(r * 1.12, hy + s * r * 0.2); ctx.closePath(); ctx.fill(); }
      eyes(ctx, r * 1.3, hy, r * 0.11, r * 0.06, '#ffb02e');
    },
    // ---------------- YIL 2000
    infantry(ctx, e, r, a) {
      legs(ctx, r, a, '#4f5a36', 0.36);
      U.ellipse(ctx, 0, 0, r * 0.45, r * 0.55); fi(ctx, e.col);
      U.roundRect(ctx, -r * 0.6, -r * 0.3, r * 0.35, r * 0.6, r * 0.08); fi(ctx, '#4f5a36', 0.016);
      U.circle(ctx, r * 0.12, 0, r * 0.32); fi(ctx, '#5d6b40', 0.02);
      ctx.strokeStyle = '#2b2b2b'; ctx.lineWidth = 0.035; ctx.beginPath(); ctx.moveTo(r * 0.1, r * 0.35); ctx.lineTo(r * 0.95, r * 0.25); ctx.stroke();
    },
    commando(ctx, e, r, a) {
      legs(ctx, r, a, '#2b3440', 0.36);
      U.ellipse(ctx, 0, 0, r * 0.5, r * 0.6); fi(ctx, e.col);
      U.roundRect(ctx, -r * 0.65, -r * 0.28, r * 0.38, r * 0.56, r * 0.08); fi(ctx, '#e8e3d6', 0.016);
      ctx.fillStyle = '#c8463d'; ctx.fillRect(-r * 0.5, -r * 0.05, r * 0.08, r * 0.1 * 1); ctx.fillRect(-r * 0.55, -r * 0.02, r * 0.18, r * 0.04);
      ctx.fillRect(-r * 0.48, -r * 0.13, r * 0.04, r * 0.26);
      U.circle(ctx, r * 0.15, 0, r * 0.3); fi(ctx, '#d9a57a', 0.018);
      ctx.fillStyle = '#1f2630'; ctx.beginPath(); ctx.arc(r * 0.13, 0, r * 0.31, Math.PI * 0.6, Math.PI * 1.4); ctx.fill();
      ctx.strokeStyle = '#1b1b1b'; ctx.lineWidth = 0.03;
      ctx.beginPath(); ctx.moveTo(r * 0.3, r * 0.45); ctx.lineTo(r * 0.8, r * 0.45); ctx.moveTo(r * 0.3, -r * 0.45); ctx.lineTo(r * 0.8, -r * 0.45); ctx.stroke();
    },
    juggernaut(ctx, e, r, a) {
      legs(ctx, r, a, '#3d4147', 0.4, 0.22);
      U.roundRect(ctx, -r * 0.7, -r * 0.75, r * 1.35, r * 1.5, r * 0.35); fh(ctx, e.col, r, 0.03); spec(ctx, -r * 0.1, 0, r * 0.75, 0.5);
      ctx.strokeStyle = 'rgba(20,20,20,0.5)'; ctx.lineWidth = 0.02; ctx.beginPath();
      ctx.moveTo(-r * 0.6, -r * 0.25); ctx.lineTo(r * 0.55, -r * 0.25); ctx.moveTo(-r * 0.6, r * 0.25); ctx.lineTo(r * 0.55, r * 0.25); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(-r * 0.55, -r * 0.65, r * 1.0, r * 0.2);
      U.circle(ctx, r * 0.25, 0, r * 0.36); fi(ctx, '#4a4e55', 0.022);
      ctx.fillStyle = '#ffd34d'; ctx.fillRect(r * 0.42, -r * 0.2, r * 0.12, r * 0.4);
      U.roundRect(ctx, r * 0.3, r * 0.5, r * 0.7, r * 0.18, r * 0.05); fi(ctx, '#2b2f35', 0.018);
    },
    drone(ctx, e, r, a, time) {
      ctx.strokeStyle = INK; ctx.lineWidth = 0.07; ctx.beginPath(); ctx.moveTo(-r * 0.7, -r * 0.7); ctx.lineTo(r * 0.7, r * 0.7); ctx.moveTo(-r * 0.7, r * 0.7); ctx.lineTo(r * 0.7, -r * 0.7); ctx.stroke();
      ctx.strokeStyle = e.col; ctx.lineWidth = 0.045; ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const ang = Math.PI / 4 + (i * TAU) / 4, x = Math.cos(ang) * r, y = Math.sin(ang) * r;
        ctx.fillStyle = 'rgba(200,210,220,0.35)'; U.circle(ctx, x, y, r * 0.42); ctx.fill();
        ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 0.015; ctx.stroke();
        const rb = time * 40 + i;
        ctx.strokeStyle = '#d6dbe0'; ctx.lineWidth = 0.02; ctx.beginPath();
        ctx.moveTo(x + Math.cos(rb) * r * 0.38, y + Math.sin(rb) * r * 0.38); ctx.lineTo(x - Math.cos(rb) * r * 0.38, y - Math.sin(rb) * r * 0.38); ctx.stroke();
      }
      U.ellipse(ctx, 0, 0, r * 0.42, r * 0.3); fi(ctx, '#3a3f47', 0.022); spec(ctx, 0, 0, r * 0.35, 0.6);
      ctx.fillStyle = (time * 3) % 1 < 0.5 ? '#ff3b3b' : '#5a1f1f'; U.circle(ctx, r * 0.25, 0, r * 0.08); ctx.fill();
    },
    tank(ctx, e, r, a) {
      for (let s = -1; s <= 1; s += 2) {
        U.roundRect(ctx, -r * 1.0, s * r * 0.7 - r * 0.22, r * 2.0, r * 0.44, r * 0.12); fi(ctx, '#2f3328', 0.02);
        ctx.strokeStyle = '#555c48'; ctx.lineWidth = 0.015; ctx.beginPath();
        const off = (a * 0.04) % 0.08;
        for (let x = -r * 0.95 + off; x < r * 0.95; x += 0.08) { ctx.moveTo(x, s * r * 0.7 - r * 0.2); ctx.lineTo(x, s * r * 0.7 + r * 0.2); }
        ctx.stroke();
      }
      U.roundRect(ctx, -r * 0.85, -r * 0.55, r * 1.7, r * 1.1, r * 0.15); fh(ctx, e.col, r, 0.028); spec(ctx, -r * 0.3, 0, r * 0.7, 0.5);
      ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-r * 0.75, -r * 0.45, r * 1.5, r * 0.2);
      ctx.save(); ctx.rotate(Math.sin(e.t * 0.8 + e.uid) * 0.35);
      U.roundRect(ctx, r * 0.2, -r * 0.08, r * 1.0, r * 0.16, r * 0.05); fi(ctx, '#4f5a3c', 0.02);
      U.circle(ctx, 0, 0, r * 0.42); fi(ctx, '#5d6b45', 0.025);
      U.circle(ctx, -r * 0.12, -r * 0.12, r * 0.12); fi(ctx, '#4a5538', 0.015);
      ctx.restore();
    },
    gunship(ctx, e, r, a, time) {
      ctx.fillStyle = '#2f382c'; ctx.fillRect(-r * 1.7, -r * 0.08, r * 1.2, r * 0.16);
      ctx.strokeStyle = INK; ctx.lineWidth = 0.02; ctx.strokeRect(-r * 1.7, -r * 0.08, r * 1.2, r * 0.16);
      U.circle(ctx, -r * 1.7, 0, r * 0.18); ctx.fillStyle = 'rgba(200,210,200,0.35)'; ctx.fill();
      U.roundRect(ctx, -r * 0.2, -r * 0.8, r * 0.4, r * 1.6, r * 0.08); fi(ctx, '#3a4436', 0.02);
      for (let s = -1; s <= 1; s += 2) { U.roundRect(ctx, -r * 0.25, s * r * 0.75 - r * 0.1, r * 0.5, r * 0.2, r * 0.08); fi(ctx, '#2b2f35', 0.015); }
      U.ellipse(ctx, 0, 0, r * 1.05, r * 0.36); fi(ctx, e.col, 0.03);
      U.ellipse(ctx, r * 0.7, 0, r * 0.28, r * 0.22); fi(ctx, '#9fc6d9', 0.02); spec(ctx, r * 0.7, 0, r * 0.26, 0.9);
      ctx.fillStyle = 'rgba(220,225,220,0.18)'; U.circle(ctx, 0, 0, r * 1.45); ctx.fill();
      const rb = time * 22;
      ctx.strokeStyle = '#1d1a17'; ctx.lineWidth = 0.05; ctx.beginPath();
      ctx.moveTo(Math.cos(rb) * r * 1.45, Math.sin(rb) * r * 1.45); ctx.lineTo(-Math.cos(rb) * r * 1.45, -Math.sin(rb) * r * 1.45);
      ctx.moveTo(Math.cos(rb + 1.57) * r * 1.45, Math.sin(rb + 1.57) * r * 1.45); ctx.lineTo(-Math.cos(rb + 1.57) * r * 1.45, -Math.sin(rb + 1.57) * r * 1.45);
      ctx.stroke();
      U.circle(ctx, 0, 0, r * 0.12); fi(ctx, '#2b2f35', 0.015);
    },
    // ---------------- YIL 3000
    nanodrone(ctx, e, r, a, time) {
      ctx.save(); ctx.rotate(time * 6 + e.uid);
      for (let i = 0; i < 3; i++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(r * 0.5, -r * 0.12); ctx.lineTo(r * 1.0, 0); ctx.lineTo(r * 0.5, r * 0.12); ctx.closePath(); fi(ctx, '#2a7f8e', 0.014); }
      ctx.restore();
      U.circle(ctx, 0, 0, r * 0.55); fi(ctx, e.col, 0.022);
      U.circle(ctx, r * 0.15, 0, r * 0.22); fi(ctx, '#e6fbff', 0.012);
    },
    cyborg(ctx, e, r, a) {
      ctx.strokeStyle = '#7a3456'; ctx.lineWidth = 0.05;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(-r * 0.3, i * r * 0.3);
        ctx.quadraticCurveTo(-r * 0.8, i * r * 0.5 + Math.sin(e.t * 6 + i) * r * 0.4, -r * 1.2, i * r * 0.4 + Math.sin(e.t * 5 + i * 2) * r * 0.3); ctx.stroke();
      }
      legs(ctx, r, a, '#5a5f6e', 0.36);
      U.ellipse(ctx, 0, 0, r * 0.6, r * 0.55); fi(ctx, e.col, 0.025);
      ctx.beginPath(); ctx.moveTo(-r * 0.3, -r * 0.5); ctx.lineTo(r * 0.2, -r * 0.55); ctx.lineTo(r * 0.1, -r * 0.15); ctx.lineTo(-r * 0.35, -r * 0.2); ctx.closePath(); fi(ctx, '#8c96a8', 0.015);
      U.circle(ctx, r * 0.35, 0, r * 0.28); fi(ctx, '#d79aa8', 0.018);
      ctx.fillStyle = '#5ff2e6'; ctx.fillRect(r * 0.45, -r * 0.18, r * 0.1, r * 0.36);
    },
    golem(ctx, e, r, a, time) {
      legs(ctx, r, a, '#3f4757', 0.45, 0.22);
      U.roundRect(ctx, -r * 0.2, -r * 1.0, r * 0.55, r * 0.38, r * 0.1); fi(ctx, '#4a5468', 0.02);
      U.roundRect(ctx, -r * 0.2, r * 0.62, r * 0.55, r * 0.38, r * 0.1); fi(ctx, '#4a5468', 0.02);
      U.poly(ctx, 6, r * 0.8, 0); fh(ctx, e.col, r, 0.03, true); spec(ctx, 0, 0, r * 0.75, 0.45);
      const gl = 0.5 + 0.5 * Math.sin(time * 3 + e.uid);
      ctx.strokeStyle = U.rgba('#7ff3ff', 0.4 + gl * 0.5); ctx.lineWidth = 0.03; ctx.beginPath();
      ctx.moveTo(-r * 0.5, 0); ctx.lineTo(r * 0.5, 0); ctx.moveTo(0, -r * 0.6); ctx.lineTo(0, r * 0.6); ctx.stroke();
      U.poly(ctx, 6, r * 0.3, Math.PI / 6, r * 0.35, 0); fi(ctx, '#6c7890', 0.02);
      ctx.fillStyle = '#7ff3ff'; U.circle(ctx, r * 0.5, 0, r * 0.08); ctx.fill();
    },
    wraith(ctx, e, r, a, time) {
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(time * 7 + e.uid);
      ctx.strokeStyle = '#a99cff'; ctx.lineWidth = 0.04;
      for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(-r * 0.3, i * r * 0.25); ctx.quadraticCurveTo(-r * 0.9, i * r * 0.5 + Math.sin(e.t * 8 + i) * r * 0.3, -r * 1.4, i * r * 0.35); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(r * 0.6, 0); ctx.quadraticCurveTo(r * 0.3, r * 0.7, -r * 0.5, r * 0.5); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.5, -r * 0.5); ctx.quadraticCurveTo(r * 0.3, -r * 0.7, r * 0.6, 0); ctx.closePath();
      fi(ctx, e.col, 0.02);
      U.circle(ctx, r * 0.25, 0, r * 0.3); fi(ctx, '#1b1530', 0.015);
      eyes(ctx, r * 0.35, 0, r * 0.1, r * 0.06, '#e6dcff');
      ctx.globalAlpha = 1;
    },
    mech(ctx, e, r, a) {
      const s = Math.sin(a) * r * 0.4;
      for (let k = -1; k <= 1; k += 2) {
        const off = k * s;
        U.roundRect(ctx, -r * 0.2 + off, k * r * 0.5 - r * 0.12, r * 0.55, r * 0.24, r * 0.06); fi(ctx, '#5e6878', 0.02);
        U.roundRect(ctx, r * 0.25 + off, k * r * 0.5 - r * 0.18, r * 0.25, r * 0.36, r * 0.06); fi(ctx, '#4a5262', 0.018);
      }
      U.roundRect(ctx, -r * 0.55, -r * 0.5, r * 1.0, r * 1.0, r * 0.2); fh(ctx, e.col, r, 0.03); spec(ctx, -r * 0.05, 0, r * 0.6, 0.7);
      ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(-r * 0.45, -r * 0.42, r * 0.8, r * 0.15);
      for (let k = -1; k <= 1; k += 2) { U.roundRect(ctx, -r * 0.1, k * r * 0.7 - r * 0.12, r * 0.85, r * 0.24, r * 0.06); fi(ctx, '#3f4757', 0.02); }
      U.roundRect(ctx, r * 0.15, -r * 0.22, r * 0.32, r * 0.44, r * 0.1); fi(ctx, '#5ff2e6', 0.016);
    },
    mothership(ctx, e, r, a, time) {
      U.circle(ctx, 0, 0, r * 1.1); fh(ctx, e.col, r * 1.1, 0.035);
      U.circle(ctx, 0, 0, r * 0.82); fi(ctx, '#6c7594', 0.02);
      ctx.strokeStyle = 'rgba(20,20,30,0.5)'; ctx.lineWidth = 0.02; ctx.beginPath();
      for (let i = 0; i < 6; i++) { const ang = (i * TAU) / 6 + 0.3; ctx.moveTo(Math.cos(ang) * r * 0.4, Math.sin(ang) * r * 0.4); ctx.lineTo(Math.cos(ang) * r * 0.82, Math.sin(ang) * r * 0.82); }
      ctx.stroke();
      for (let i = 0; i < 10; i++) {
        const ang = time * 0.8 + (i * TAU) / 10, on = ((time * 4 + i) | 0) % 3 === 0;
        ctx.fillStyle = on ? '#ffe066' : '#8a7a3a'; U.circle(ctx, Math.cos(ang) * r * 0.96, Math.sin(ang) * r * 0.96, r * 0.06); ctx.fill();
      }
      U.circle(ctx, 0, 0, r * 0.4); fi(ctx, '#9fe8ee', 0.022);
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; U.ellipse(ctx, -r * 0.12, -r * 0.14, r * 0.15, r * 0.08, -0.6); ctx.fill();
    },
  };

  /** Hasar durumu: %75 altı çatlak/yara, %40 altı is lekesi + kıvılcım, %15 altı alev. */
  function damageMarks(ctx, e, r, time) {
    const k = e.hp / e.maxHp;
    if (k >= 0.75) return;
    const rnd = U.seeded(e.uid * 7919);
    ctx.strokeStyle = 'rgba(29,26,23,0.85)'; ctx.lineWidth = r * 0.07; ctx.lineCap = 'round';
    const n = k < 0.4 ? 4 : 2;
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      let x = (rnd() - 0.5) * r, y = (rnd() - 0.5) * r;
      ctx.moveTo(x, y);
      for (let s = 0; s < 3; s++) { x += (rnd() - 0.5) * r * 0.45; y += (rnd() - 0.5) * r * 0.45; ctx.lineTo(x, y); }
    }
    ctx.stroke();
    if (k < 0.4) {
      ctx.fillStyle = 'rgba(30,22,16,0.45)';
      for (let i = 0; i < 2; i++) { U.ellipse(ctx, (rnd() - 0.5) * r, (rnd() - 0.5) * r, r * 0.22, r * 0.14, rnd() * 3); ctx.fill(); }
    }
    if (k < 0.15) {
      for (let i = 0; i < 2; i++) {
        const f = r * (0.35 + 0.15 * Math.sin(time * 18 + i * 2 + e.uid));
        ctx.drawImage(TD.softSprite(i ? '#ffb02e' : '#e2622b'), (rnd() - 0.5) * r - f, (rnd() - 0.5) * r - f, f * 2, f * 2);
      }
    }
    ctx.lineCap = 'butt';
  }

  function drawEnemy(ctx, e, time) {
    const c = e.cfg, fly = !!c.flying;
    const vs = e.vs || 1;                                   // tekil boyut varyasyonu (±%10)
    const r = e.radius * (c.boss ? 1 : 1.15);
    if (!e.col) e.col = c.color;
    const lift = fly ? 0.1 + Math.sin(e.t * 3 + e.uid) * 0.025 : 0;
    if (fly) U.shadow(ctx, e.x, e.y, r * 0.8 * vs, r * 0.55 * vs, 0.22, 0.16, 0.26);
    else U.shadow(ctx, e.x, e.y, r * 0.95 * vs, r * 0.7 * vs, 0.3, 0.05, 0.08);
    ctx.save();
    ctx.translate(e.x, e.y - lift);
    if (e.burnTimer > 0) {
      const g = r * 1.4 * (0.9 + 0.1 * Math.sin(time * 20 + e.uid));
      ctx.globalAlpha = 0.55; ctx.drawImage(TD.softSprite('#ff7a1a'), -g, -g, g * 2, g * 2); ctx.globalAlpha = 1;
    }
    // Boss: yetenek öncesi şarj parıltısı
    const ab = c.ability;
    if (ab && e.abilityTimer < ab.telegraphSec * 2 && e.stunTimer <= 0) {
      const ch = 1 - Math.max(0, e.abilityTimer) / (ab.telegraphSec * 2);
      const g = r * (1.2 + ch * 1.1) * (0.92 + 0.08 * Math.sin(time * 22));
      ctx.globalAlpha = 0.25 + ch * 0.55;
      ctx.drawImage(TD.softSprite(c.shieldColor || '#ff5a5a'), -g, -g, g * 2, g * 2);
      ctx.globalAlpha = 1;
    }
    ctx.save();
    ctx.rotate(e.angle + (e.va || 0));
    // Squash & stretch: dönüşte esneme, yürüyüşte zıplama, boss'ta nefes alma
    const turn = Math.min(1, (e.turn || 0) * 0.35);
    const bob = fly ? 0 : Math.sin(e.anim * 2) * 0.035;
    const breath = c.boss ? Math.sin(e.t * 2.2) * 0.035 : 0;
    ctx.scale(vs * (1 + turn * 0.16 + bob + breath), vs * (1 - turn * 0.12 - bob * 0.6 + breath));
    GR = r;
    const fn = SHAPES[c.shape];
    if (fn) fn(ctx, e, r, e.anim, time);
    else { U.circle(ctx, 0, 0, r); fi(ctx, c.color); }
    GR = 0;
    damageMarks(ctx, e, r, time);
    ctx.restore();
    if (e.hitFlash > 0) {
      ctx.globalAlpha = Math.min(1, e.hitFlash * 10) * 0.55;
      ctx.drawImage(TD.softSprite('#ffffff'), -r, -r, r * 2, r * 2);
      ctx.globalAlpha = 1;
    }
    if (e.maxShield > 0 && e.shield > 0) {
      const k = e.shield / e.maxShield, sc = c.shieldColor || '#7fc8ff';
      ctx.fillStyle = U.rgba(sc, 0.12 + 0.15 * k); U.circle(ctx, 0, 0, r * 1.5); ctx.fill();
      ctx.strokeStyle = U.rgba(sc, 0.5 + 0.4 * k); ctx.lineWidth = 0.035;
      U.poly(ctx, 6, r * 1.5, time * 0.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)'; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.arc(0, 0, r * 1.35, Math.PI * 1.1, Math.PI * 1.5); ctx.stroke();
    }
    if (e.slowTimer > 0) {
      ctx.strokeStyle = 'rgba(190,240,255,0.95)'; ctx.lineWidth = 0.03;
      ctx.setLineDash(DASH_SLOW); U.circle(ctx, 0, 0, r * 1.2); ctx.stroke(); ctx.setLineDash(NO_DASH);
    }
    if (e.stunTimer > 0) {
      for (let i = 0; i < 3; i++) {
        const ang = time * 5 + (i * TAU) / 3;
        star(ctx, Math.cos(ang) * r * 0.7, -r * 0.9 + Math.sin(ang) * r * 0.2, 0.045, '#ffe066');
      }
    }
    ctx.restore();
  }

  /** Boss yetenek uyarı halkası (telegraph). */
  function drawTelegraph(ctx, e, time) {
    const ab = e.cfg.ability;
    if (!ab || e.abilityTimer > ab.telegraphSec || e.stunTimer > 0) return;
    const k = 1 - Math.max(0, e.abilityTimer) / ab.telegraphSec;
    const pulse = 0.5 + 0.5 * Math.sin(time * 14);
    ctx.fillStyle = 'rgba(200,40,40,' + (0.06 + 0.12 * k) + ')';
    U.circle(ctx, e.x, e.y, ab.radius); ctx.fill();
    ctx.setLineDash([0.18, 0.12]);
    ctx.strokeStyle = 'rgba(200,40,40,' + (0.55 + 0.4 * pulse) + ')'; ctx.lineWidth = 0.045;
    U.circle(ctx, e.x, e.y, ab.radius); ctx.stroke();
    ctx.setLineDash(NO_DASH);
    ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 0.07;
    ctx.beginPath(); ctx.arc(e.x, e.y, ab.radius, -Math.PI / 2, -Math.PI / 2 + k * TAU); ctx.stroke();
  }

  /* ================================================================ Render API */
  const Render = {
    drawTower: drawTower,
    drawEnemy: drawEnemy,
    SHAPES: SHAPES,

    towers(ctx, towers, time) { for (let i = 0; i < towers.length; i++) drawTower(ctx, towers[i], time); },

    enemies(ctx, enemies, time) {
      let boss = null;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.active) continue;
        if (e.cfg.boss) { boss = e; continue; }
        if (!e.cfg.flying) drawEnemy(ctx, e, time);
      }
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (e.active && e.cfg.flying && !e.cfg.boss) drawEnemy(ctx, e, time);
      }
      if (boss) { drawTelegraph(ctx, boss, time); drawEnemy(ctx, boss, time); }
    },

    projectiles(ctx, arr) {
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        if (!p.active) continue;
        switch (p.style) {
          case 'arrow': {
            const a = Math.atan2(p.vy, p.vx), ca = Math.cos(a), sa = Math.sin(a);
            ctx.strokeStyle = '#5c3a1c'; ctx.lineWidth = 0.025; ctx.lineCap = 'round';
            ctx.beginPath(); ctx.moveTo(p.x - ca * 0.2, p.y - sa * 0.2); ctx.lineTo(p.x, p.y); ctx.stroke();
            ctx.fillStyle = '#8a8a8a'; ctx.beginPath(); ctx.moveTo(p.x + ca * 0.05, p.y + sa * 0.05); ctx.lineTo(p.x - sa * 0.025, p.y + ca * 0.025); ctx.lineTo(p.x + sa * 0.025, p.y - ca * 0.025); ctx.closePath(); ctx.fill();
            ctx.strokeStyle = '#f0e6d0'; ctx.lineWidth = 0.02; ctx.beginPath();
            ctx.moveTo(p.x - ca * 0.2, p.y - sa * 0.2); ctx.lineTo(p.x - ca * 0.15 - sa * 0.03, p.y - sa * 0.15 + ca * 0.03);
            ctx.moveTo(p.x - ca * 0.2, p.y - sa * 0.2); ctx.lineTo(p.x - ca * 0.15 + sa * 0.03, p.y - sa * 0.15 - ca * 0.03); ctx.stroke();
            break;
          }
          case 'tracer': {
            // kısa kuyruklu iz + parlak baş
            const tx = p.x - p.vx * 0.022, ty = p.y - p.vy * 0.022;
            ctx.lineCap = 'round';
            ctx.strokeStyle = 'rgba(255,170,60,0.45)'; ctx.lineWidth = 0.05;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tx, ty); ctx.stroke();
            ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 0.022;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.012, p.y - p.vy * 0.012); ctx.stroke();
            ctx.fillStyle = '#fffbe6'; U.circle(ctx, p.x, p.y, 0.022); ctx.fill();
            break;
          }
          case 'plasma': {
            const tx = p.x - p.vx * 0.03, ty = p.y - p.vy * 0.03;
            ctx.lineCap = 'round'; ctx.strokeStyle = U.rgba(p.color, 0.5); ctx.lineWidth = 0.07;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(tx, ty); ctx.stroke();
            ctx.drawImage(TD.softSprite(p.color), p.x - 0.1, p.y - 0.1, 0.2, 0.2);
            ctx.fillStyle = '#ffffff'; U.circle(ctx, p.x, p.y, 0.032); ctx.fill();
            break;
          }
          case 'ball': {
            const h = Math.sin(Math.PI * U.clamp(p.travel / Math.max(0.1, p.dist0), 0, 1)) * Math.min(0.9, p.dist0 * 0.22);
            ctx.fillStyle = 'rgba(20,16,10,0.3)'; U.ellipse(ctx, p.x, p.y, 0.06, 0.04); ctx.fill();
            U.circle(ctx, p.x, p.y - h, 0.065 + h * 0.03); fi(ctx, '#2b2b2b', 0.015);
            ctx.fillStyle = 'rgba(255,255,255,0.35)'; U.circle(ctx, p.x - 0.02, p.y - h - 0.02, 0.02); ctx.fill();
            break;
          }
          case 'missile': {
            ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.angle);
            ctx.globalAlpha = 0.9; ctx.drawImage(TD.softSprite('#ffb02e'), -0.24, -0.08, 0.16, 0.16); ctx.globalAlpha = 1;
            U.roundRect(ctx, -0.1, -0.03, 0.18, 0.06, 0.025); fi(ctx, '#dfe3d6', 0.012);
            ctx.fillStyle = p.color; ctx.beginPath(); ctx.moveTo(0.07, -0.03); ctx.lineTo(0.14, 0); ctx.lineTo(0.07, 0.03); ctx.closePath(); ctx.fill();
            ctx.fillStyle = '#56603f'; ctx.fillRect(-0.11, -0.06, 0.05, 0.12);
            ctx.restore();
            break;
          }
          case 'torpedo':
            ctx.lineCap = 'round'; ctx.strokeStyle = U.rgba(p.color, 0.45); ctx.lineWidth = 0.1;
            ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 0.05, p.y - p.vy * 0.05); ctx.stroke();
            ctx.globalAlpha = 0.9; ctx.drawImage(TD.softSprite(p.color), p.x - 0.16, p.y - 0.16, 0.32, 0.32); ctx.globalAlpha = 1;
            ctx.fillStyle = '#ffffff'; U.circle(ctx, p.x, p.y, 0.05); ctx.fill();
            break;
        }
      }
    },

    /** Işınlar (güneş aynası, lazer, prizma) ve termal ark şimşekleri. */
    beams(ctx, towers, time) {
      ctx.lineCap = 'round';
      for (let i = 0; i < towers.length; i++) {
        const t = towers[i];
        if (t.cfg.style === 'arc' && t.firing && t.arcN) {
          for (let k = 0; k < t.arcN; k++) {
            const e = t.arcT[k];
            if (!e || !e.active) continue;
            const pts = 5;
            ctx.beginPath(); ctx.moveTo(t.x, t.y);
            for (let s = 1; s < pts; s++) {
              const u = s / pts;
              ctx.lineTo(t.x + (e.x - t.x) * u + (Math.random() - 0.5) * 0.18, t.y + (e.y - t.y) * u + (Math.random() - 0.5) * 0.18);
            }
            ctx.lineTo(e.x, e.y);
            ctx.strokeStyle = 'rgba(255,140,40,0.55)'; ctx.lineWidth = 0.07; ctx.stroke();
            ctx.strokeStyle = '#fff2c8'; ctx.lineWidth = 0.022; ctx.stroke();
          }
          continue;
        }
        if (t.cfg.behavior !== 'beam' || !t.beamOn) continue;
        const e = t.target;
        if (!e || !e.active || e.uid !== t.targetUid) continue;
        const ca = Math.cos(t.angle), sa = Math.sin(t.angle);
        const lift = t.cfg.style === 'prism' ? 0.06 : 0;
        const sx = t.x + ca * 0.3, sy = t.y + sa * 0.3 - lift;
        const k = U.clamp((t.ramp - 1) / Math.max(0.001, t.stats.rampMax - 1), 0, 1);
        const w = (0.04 + 0.08 * k) * (0.9 + Math.random() * 0.1);
        const ey = e.y - (e.cfg.flying ? 0.1 : 0);
        const line = function (col, lw, ox, oy) { ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(sx + (ox || 0), sy + (oy || 0)); ctx.lineTo(e.x + (ox || 0), ey + (oy || 0)); ctx.stroke(); };
        if (t.cfg.beam === 'sun') {
          line('rgba(255,235,150,0.35)', w * 4); line('#fff2a8', w * 1.5); line('#ffffff', w * 0.5);
        } else if (t.cfg.beam === 'laser') {
          line('rgba(255,60,60,0.35)', w * 2.6); line('#ff4a4a', w); line('#fff0f0', w * 0.35);
        } else {
          const nx = -sa * 0.035, ny = ca * 0.035;
          line('rgba(127,243,255,0.8)', w * 0.8, nx, ny); line('rgba(255,127,209,0.8)', w * 0.8, -nx, -ny); line('rgba(255,224,102,0.7)', w * 0.6);
          line('#ffffff', w * 0.4);
        }
        const g = 0.14 + 0.12 * k;
        ctx.globalAlpha = 0.85;
        ctx.drawImage(TD.softSprite(t.cfg.accent), e.x - g, ey - g, g * 2, g * 2);
        ctx.globalAlpha = 1;
      }
    },

    range(ctx, x, y, r, color, alpha) {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = 'rgba(255,250,235,0.12)'; U.circle(ctx, x, y, r); ctx.fill();
      ctx.setLineDash(DASH_RANGE);
      ctx.lineWidth = 0.05; ctx.strokeStyle = U.rgba('#1d1a17', 0.6); ctx.stroke();
      ctx.lineWidth = 0.028; ctx.strokeStyle = color; ctx.stroke();
      ctx.setLineDash(NO_DASH);
      ctx.globalAlpha = 1;
    },

    slotHighlight(ctx, slot, time) {
      const p = 0.5 + 0.5 * Math.sin(time * 6);
      ctx.strokeStyle = U.rgba('#1d1a17', 0.7); ctx.lineWidth = 0.08;
      U.circle(ctx, slot.x, slot.y, slot.r + 0.06 + p * 0.03); ctx.stroke();
      ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 0.04; ctx.stroke();
    },

    /** Can/kalkan barları ekran koordinatında. */
    bars(ctx, enemies, cam) {
      const s = cam.s;
      for (let i = 0; i < enemies.length; i++) {
        const e = enemies[i];
        if (!e.active) continue;
        const boss = !!e.cfg.boss, showSh = e.maxShield > 0;
        if (!(boss || showSh || e.hp < e.maxHp - 0.5)) continue;
        cam.w2s(e.x, e.y, P);
        const w = Math.max(20, e.radius * s * 1.9), h = boss ? 6 : 4;
        const x = P.x - w / 2;
        const yh = P.y - e.radius * s - 10 - (e.cfg.flying ? 0.1 * s : 0);
        ctx.fillStyle = '#1d1a17'; ctx.fillRect(x - 1.5, yh - 1.5, w + 3, h + 3);
        const k = Math.max(0, e.hp / e.maxHp);
        ctx.fillStyle = k > 0.6 ? '#5fbf4a' : k > 0.3 ? '#e8b923' : '#d6453b';
        ctx.fillRect(x, yh, w * k, h);
        if (showSh) {
          const ys = yh - h - 3;
          ctx.fillStyle = '#1d1a17'; ctx.fillRect(x - 1.5, ys - 1.5, w + 3, h + 3);
          ctx.fillStyle = e.cfg.shieldColor || '#7fc8ff'; ctx.fillRect(x, ys, w * Math.max(0, e.shield / e.maxShield), h);
        }
        if (e.regen > 0 && e.antiRegenTimer > 0) { ctx.fillStyle = '#e2622b'; ctx.fillRect(x + w + 3, yh - 1.5, 4, h + 3); }
      }
    },

    /** UI kartları için kule ikonu (oyun içi çizimle birebir aynı). */
    towerIcon(canvas, id, level) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d'), S = canvas.width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, S, S);
      ctx.setTransform(S, 0, 0, S, 0, 0);
      drawTower(ctx, {
        x: 0.47, y: 0.47, type: id, cfg: C.towers[id], level: level | 0, angle: -Math.PI / 4,
        recoil: 0, disabled: 0, ramp: 1, beamOn: false, spin: 0.3, cooldown: 0, firing: false, id: 1,
      }, 0.4);
    },

    /** Canlı mini önizleme: bekleme animasyonu oynayan kule (bilgi kartları için). */
    towerLive(canvas, id, level, time) {
      if (!canvas) return;
      const ctx = canvas.getContext('2d'), S = canvas.width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, S, S);
      const k = S / (level >= 2 ? 1.25 : 1.05);
      ctx.setTransform(k, 0, 0, k, S / 2, S / 2);
      const cyc = (time * 0.8) % 3, firing = cyc > 2.2;
      drawTower(ctx, {
        x: 0, y: 0, type: id, cfg: C.towers[id], level: level | 0, angle: -Math.PI / 4 + Math.sin(time * 0.9) * 0.6,
        recoil: firing ? (1 - (cyc - 2.2) / 0.8) : 0, heat: firing ? 0.8 : 0.1, disabled: 0, ramp: 1 + Math.max(0, Math.sin(time)) * 4,
        beamOn: firing, spin: time, cooldown: firing ? 0.5 : 0, firing: firing, id: 2,
      }, time);
    },

    /** Rehber/bilgi kartları için düşman portresi. */
    enemyIcon(canvas, cfg, time) {
      time = time || 0.6;
      if (!canvas) return;
      const ctx = canvas.getContext('2d'), S = canvas.width;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, S, S);
      const k = 0.36 / Math.max(0.25, cfg.radius * (cfg.boss ? 1.6 : 1.1));
      ctx.setTransform(S * k, 0, 0, S * k, S / 2, S / 2);
      drawEnemy(ctx, {
        x: 0, y: 0, cfg: cfg, radius: cfg.radius, angle: -Math.PI / 2, t: time, anim: time * 6, uid: 3, hitFlash: 0,
        burnTimer: 0, shield: 0, maxShield: 0, slowTimer: 0, stunTimer: 0, hp: 1, maxHp: 1, abilityTimer: 99, col: cfg.color, vs: 1,
      }, time);
    },
  };

  TD.Render = Render;
})();
