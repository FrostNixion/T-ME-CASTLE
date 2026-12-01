/* =============================================================================
 * map.js — Organik, serbest şekilli prosedürel harita üreticisi.
 *  • Yol: Catmull-Rom spline ile soldan sağdaki kaleye kıvrılarak akar;
 *    kendiyle kesişmez, koridorlar arası mesafe ve uzunluk doğrulanır.
 *  • Kule platformları: yol kıvrımlarının etrafına (iç kıvrıma öncelikli)
 *    çarpışma kontrollü serbest konumlara yerleşir — ızgara yok.
 *  • Çevre: seçilen çağa göre organik dekor (köy, nehir/köprü, otoyol/kavşak,
 *    türbin, gökdelen, kubbe, uzay araçları...). Tohum aynıysa harita aynıdır.
 *  • Statik katman offscreen canvas'a bir kez çizilir; dinamik parçalar
 *    (yel değirmeni, türbin, gemi, bayrak) her karede.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig, TAU = U.TAU, INK = U.INK;
  const G = C.mapGen;
  const SP = { x: 0, y: 0, seg: 0, angle: 0, px: 0, py: 0 };

  const THEMES = {
    medieval: {
      outside: '#2a2b1c', ground: '#7d9a4a', groundDark: '#67853b', groundLight: '#97b05f',
      specks: ['#5f7c36', '#8db357', '#a7b96c', '#6f6b3e', '#89a04f'],
      roadEdge: '#6e4f2c', road: '#b48f5c', roadLight: '#cfae7b', roadMark: 'rgba(92,64,34,0.5)',
      slotBase: '#8e877c', slotTop: '#b7afa2', slotEdge: '#4d473f',
      water: '#4c86ad', waterLight: '#8cc0dc', waterEdge: '#2f5e7d',
      wall: '#a49c8f', wallDark: '#7a7266', roof: '#9a3f2b', flag: '#c8463d', accent: '#d9a441',
      tree: ['#3f6b2a', '#4f8034', '#6e9c45'], pine: ['#2f5a2a', '#3c6e33', '#5a8c48'],
    },
    modern: {
      outside: '#26292b', ground: '#7f9466', groundDark: '#6c8156', groundLight: '#97aa7c',
      specks: ['#6a7d55', '#8fa274', '#a3b28c', '#757a66'],
      roadEdge: '#cfcbc0', road: '#41454b', roadLight: '#4d5258', roadMark: '#f4f1e6', roadMark2: '#e8b923',
      slotBase: '#8d9196', slotTop: '#b5b9bd', slotEdge: '#4a4e53',
      water: '#4a7fa3', waterLight: '#85b4d1', waterEdge: '#2e5672',
      wall: '#8a9078', wallDark: '#5f6553', roof: '#565c4c', flag: '#c8463d', accent: '#e0b000',
      tree: ['#3e6631', '#4d7a3b', '#6a9450'], pine: ['#2f5530', '#3b6a3a', '#57864e'],
    },
    future: {
      outside: '#1b1626', ground: '#6e5c86', groundDark: '#5c4b73', groundLight: '#86739f',
      specks: ['#5a4a74', '#8a77a8', '#6e7fa0', '#9a86b5', '#4f6d7d'],
      roadEdge: '#a9b8c9', road: '#2d3447', roadLight: '#3a4360', roadMark: '#5ff2e6', roadMark2: '#ff8a5c',
      slotBase: '#3c445a', slotTop: '#59627c', slotEdge: '#1f2433',
      water: '#3fa9b8', waterLight: '#9fe8ee', waterEdge: '#1f5f6a',
      wall: '#c9d3dd', wallDark: '#8592a3', roof: '#3a4560', flag: '#2fd3c8', accent: '#29c7c7',
      tree: ['#3a7d78', '#4b9a8f', '#7cc7b5'], pine: ['#5b3f8c', '#7350a8', '#9b7ad0'],
    },
  };

  /* ---------------------------------------------------------------- Geometri */
  function catmullRom(P, seg) {
    const out = [];
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let k = 0; k < seg; k++) {
        const t = k / seg, t2 = t * t, t3 = t2 * t;
        out.push({
          x: 0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
          y: 0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        });
      }
    }
    const L = P[P.length - 1];
    out.push({ x: L.x, y: L.y });
    return out;
  }

  /** Eşit aralıklı yeniden örnekleme (yay uzunluğuna göre). */
  function resample(pts, step) {
    const out = [{ x: pts[0].x, y: pts[0].y }];
    let carry = 0;
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i];
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len <= 1e-9) continue;
      let d = step - carry;
      while (d <= len) { const t = d / len; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); d += step; }
      carry = len - (d - step);
    }
    const L = pts[pts.length - 1], o = out[out.length - 1];
    if (Math.hypot(L.x - o.x, L.y - o.y) > step * 0.3) out.push({ x: L.x, y: L.y });
    return out;
  }

  function polyLen(P) { let l = 0; for (let i = 1; i < P.length; i++) l += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y); return l; }

  function segDist2(px, py, ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((px - ax) * dx + (py - ay) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = ax + dx * t - px, qy = ay + dy * t - py;
    return qx * qx + qy * qy;
  }
  function polyDist(P, x, y) {
    let m = Infinity;
    for (let i = 1; i < P.length; i++) { const d = segDist2(x, y, P[i - 1].x, P[i - 1].y, P[i].x, P[i].y); if (d < m) m = d; }
    return Math.sqrt(m);
  }
  function segIntersect(a, b, c, d) {
    const r1 = b.x - a.x, r2 = b.y - a.y, s1 = d.x - c.x, s2 = d.y - c.y;
    const den = r1 * s2 - r2 * s1;
    if (Math.abs(den) < 1e-9) return null;
    const t = ((c.x - a.x) * s2 - (c.y - a.y) * s1) / den;
    const u = ((c.x - a.x) * r2 - (c.y - a.y) * r1) / den;
    if (t < 0 || t > 1 || u < 0 || u > 1) return null;
    return { x: a.x + r1 * t, y: a.y + r2 * t, angle: Math.atan2(r2, r1) };
  }

  /** Normaller boyunca ofsetlenmiş çoklu çizgi. */
  function offsetPoly(P, off) {
    const out = new Array(P.length);
    for (let i = 0; i < P.length; i++) {
      const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
      const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
      out[i] = { x: P[i].x - (dy / l) * off, y: P[i].y + (dx / l) * off };
    }
    return out;
  }

  function strokePoly(ctx, P, color, width, dash) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (dash) ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(P[0].x, P[0].y);
    for (let i = 1; i < P.length; i++) ctx.lineTo(P[i].x, P[i].y);
    ctx.stroke();
    if (dash) ctx.setLineDash([]);
  }

  /* ================================================================== GameMap */
  class GameMap {
    constructor(era, seed) {
      this.era = era; this.key = era.key; this.theme = THEMES[era.key];
      this.seed = (seed >>> 0) || 1;
      this.rnd = U.seeded(this.seed);
      this.w = C.world.w; this.h = C.world.h;
      this.features = [];  // {kind, pts, w} nehir / ikincil yol / enerji köprüsü
      this.crossings = []; // yol ile özellik kesişimleri (köprü/üst geçit)
      this.occ = [];       // dolu daireler (çarpışma)
      this.decor = [];     // statik dekor nesneleri
      this.terrain = [];   // tepeler, kraterler (zemin katmanı)
      this.dyn = [];       // dinamik nesneler
      this._genPath();
      this._buildSegs();
      this._buildField();
      this._genFeatures();
      this._genSlots();
      this._genDecor();
      this.cache = null; this.cachePx = 0;
    }

    /* ------------------------------------------------------------ Yol */
    _genPath() {
      const W = this.w, H = this.h, rnd = this.rnd;
      for (let attempt = 0; attempt < 80; attempt++) {
        const n = G.minCtrl + Math.floor(rnd() * (G.maxCtrl - G.minCtrl + 1));
        const y0 = 1.5 + rnd() * (H - 3.0);
        const ctrl = [{ x: -1.4, y: y0 }, { x: 0.5, y: y0 + (rnd() - 0.5) * 0.6 }];
        let top = y0 > H / 2;
        for (let i = 0; i < n; i++) {
          const t = (i + 1) / (n + 1);
          const x = 1.3 + t * (W - 3.7) + (rnd() - 0.5) * 0.7;
          const r = rnd();
          let y;
          if (r < 0.16) y = H / 2 + (rnd() - 0.5) * 2.2;
          else if (top) y = 1.15 + rnd() * 1.9;
          else y = H - 1.15 - rnd() * 1.9;
          ctrl.push({ x: x, y: y });
          top = !top;
        }
        const ye = 2.0 + rnd() * (H - 4.0);
        ctrl.push({ x: W - 2.4, y: ye + (rnd() - 0.5) * 0.8 }, { x: W - 1.5, y: ye });
        const pts = resample(catmullRom(ctrl, 16), 0.2);
        if (this._validPath(pts)) { this.pts = pts; return; }
      }
      // Güvenli yedek yol
      const fb = [{ x: -1.4, y: 4.5 }, { x: 0.5, y: 4.5 }, { x: 2.4, y: 1.6 }, { x: 4.8, y: 7.3 }, { x: 7.2, y: 1.7 }, { x: 9.6, y: 7.2 }, { x: 12.0, y: 2.0 }, { x: 13.6, y: 4.8 }, { x: 14.5, y: 4.6 }];
      this.pts = resample(catmullRom(fb, 16), 0.2);
    }

    _validPath(P) {
      const W = this.w, H = this.h;
      const len = polyLen(P);
      if (len < G.minLen || len > G.maxLen) return false;
      for (let i = 0; i < P.length; i++) {
        const p = P[i];
        if (p.x > 0.1 && (p.y < 0.85 || p.y > H - 0.85)) return false;
        if (p.x > W - 0.75) return false;
        if (i > 0 && p.x < P[i - 1].x - 0.12 && p.x < 0.5) return false;
      }
      const skip = Math.ceil(3.4 / 0.2), md2 = G.minCorridor * G.minCorridor;
      for (let i = 0; i < P.length; i += 2) {
        for (let j = i + skip; j < P.length; j += 2) {
          if (U.dist2(P[i].x, P[i].y, P[j].x, P[j].y) < md2) return false;
        }
      }
      return true;
    }

    _buildSegs() {
      const P = this.pts;
      this.segs = [];
      let acc = 0;
      for (let i = 0; i < P.length - 1; i++) {
        const a = P[i], b = P[i + 1];
        const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy) || 1e-6;
        this.segs.push({ ax: a.x, ay: a.y, dx: dx / len, dy: dy / len, len: len, start: acc, end: acc + len, angle: Math.atan2(dy, dx) });
        acc += len;
      }
      this.length = acc;
      this.end = P[P.length - 1];
      this.castle = { x: this.end.x + 0.62, y: this.end.y };
      let d = 0;
      while (d < acc) { this.sample(d, 0, SP); if (SP.x >= 0.25) break; d += 0.1; }
      this.entry = { x: SP.x, y: SP.y, angle: SP.angle, dist: d };
    }

    /** Yola uzaklık alanı (0.25 çözünürlük) — dekor/çarpışma için hızlı sorgu. */
    _buildField() {
      const r = 0.25, fw = Math.ceil(this.w / r), fh = Math.ceil(this.h / r);
      const f = new Float32Array(fw * fh), P = this.pts;
      for (let j = 0; j < fh; j++) {
        for (let i = 0; i < fw; i++) {
          const cx = (i + 0.5) * r, cy = (j + 0.5) * r;
          let m = Infinity;
          for (let k = 0; k < P.length; k++) { const d = U.dist2(cx, cy, P[k].x, P[k].y); if (d < m) m = d; }
          f[j * fw + i] = Math.sqrt(m);
        }
      }
      this.field = f; this.fr = r; this.fw = fw; this.fh = fh;
    }

    pathDist(x, y) {
      const i = U.clamp(Math.floor(x / this.fr), 0, this.fw - 1), j = U.clamp(Math.floor(y / this.fr), 0, this.fh - 1);
      return this.field[j * this.fw + i];
    }
    exactPathDist(x, y) { return polyDist(this.pts, x, y); }

    /** Yol üzerinde d mesafesindeki nokta. segHint ile O(1) ilerleme. */
    sample(d, segHint, out) {
      const segs = this.segs;
      let i = segHint | 0;
      if (i >= segs.length) i = segs.length - 1;
      while (i > 0 && d < segs[i].start) i--;
      while (i < segs.length - 1 && d > segs[i].end) i++;
      const s = segs[i];
      const t = U.clamp(d - s.start, 0, s.len);
      out.x = s.ax + s.dx * t; out.y = s.ay + s.dy * t;
      out.seg = i; out.angle = s.angle;
      out.px = -s.dy; out.py = s.dx;
      return out;
    }

    /* ------------------------------------------------------------ Özellikler (nehir, yollar, köprüler) */
    _genFeatures() {
      const W = this.w, H = this.h, rnd = this.rnd, P = this.pts;
      // Yolun dönüm noktaları (tepe/çukur): dik geçen özellikler buradan kesişir, yola paralel gitmez
      const peaks = [];
      for (let i = 8; i < P.length - 8; i++) {
        const y0 = P[i - 6].y, y1 = P[i].y, y2 = P[i + 6].y;
        if (((y1 < y0 && y1 < y2) || (y1 > y0 && y1 > y2)) && P[i].x > 2.2 && P[i].x < W - 4) {
          if (!peaks.length || Math.abs(peaks[peaks.length - 1].x - P[i].x) > 1.0) peaks.push({ x: P[i].x, y: P[i].y });
        }
      }
      const tries = this.key === 'medieval' ? 1 : this.key === 'modern' ? 1 + (rnd() < 0.6 ? 1 : 0) : 1 + (rnd() < 0.5 ? 1 : 0);
      for (let k = 0; k < tries; k++) {
        for (let t = 0; t < 20; t++) {
          const pk = peaks.length ? peaks[Math.floor(rnd() * peaks.length)] : null;
          const x0 = pk ? pk.x + (rnd() - 0.5) * 0.5 : 2.5 + rnd() * (W - 7);
          const tilt = (rnd() - 0.5) * 1.4;
          const wig = this.key === 'medieval' ? 0.7 : this.key === 'modern' ? 0.35 : 0.0;
          const ctrl = [{ x: x0 - tilt * 0.5, y: -0.8 }];
          for (let i = 1; i <= 3; i++) ctrl.push({ x: x0 + tilt * (i / 4 - 0.5) + (rnd() - 0.5) * wig * 2, y: (H * i) / 4 });
          ctrl.push({ x: x0 + tilt * 0.5, y: H + 0.8 });
          const pts = resample(catmullRom(ctrl, 12), 0.2);
          // yolla uzun paralel gitmesin, kaleye yaklaşmasın
          let near = 0, bad = false;
          for (let i = 0; i < pts.length; i++) {
            if (this.pathDist(U.clamp(pts[i].x, 0, W - 0.01), U.clamp(pts[i].y, 0, H - 0.01)) < 0.9) near++;
            if (U.dist2(pts[i].x, pts[i].y, this.castle.x, this.castle.y) < 2.6 * 2.6) bad = true;
            if (pts[i].x < 1.2) bad = true;
          }
          for (let f = 0; f < this.features.length && !bad; f++) if (polyDist(this.features[f].pts, x0, H / 2) < 2.5) bad = true;
          if (bad || near / pts.length > 0.22) continue;
          const kind = this.key === 'medieval' ? 'river' : this.key === 'modern' ? 'road' : 'energy';
          const width = kind === 'river' ? 0.62 : kind === 'road' ? 0.6 : 0.34;
          const feat = { kind: kind, pts: pts, w: width };
          this.features.push(feat);
          // kesişimler
          const P = this.pts;
          for (let i = 1; i < P.length; i++) {
            for (let j = 1; j < pts.length; j++) {
              const hit = segIntersect(P[i - 1], P[i], pts[j - 1], pts[j]);
              if (hit) this.crossings.push({ x: hit.x, y: hit.y, angle: hit.angle, kind: kind, fa: Math.atan2(pts[j].y - pts[j - 1].y, pts[j].x - pts[j - 1].x) });
            }
          }
          break;
        }
      }
    }

    featureDist(x, y) {
      let m = Infinity;
      for (let i = 0; i < this.features.length; i++) {
        const f = this.features[i];
        const d = polyDist(f.pts, x, y) - f.w * 0.5;
        if (d < m) m = d;
      }
      return m;
    }

    /* ------------------------------------------------------------ Kule platformları */
    _genSlots() {
      const W = this.w, H = this.h, rnd = this.rnd, cand = [];
      const A = { x: 0, y: 0, seg: 0, angle: 0, px: 0, py: 0 }, B = { x: 0, y: 0, seg: 0, angle: 0, px: 0, py: 0 };
      for (let d = 0.6; d < this.length - 0.6; d += G.slotStep) {
        this.sample(d, 0, SP);
        if (SP.x < 0.45) continue;
        this.sample(Math.max(0, d - 0.7), 0, A); this.sample(Math.min(this.length, d + 0.7), 0, B);
        const curv = U.angleDiff(A.angle, B.angle);
        for (let side = -1; side <= 1; side += 2) {
          const inside = side * curv > 0 ? Math.abs(curv) : 0;
          const deep = inside > 0.6 && rnd() < 0.5 ? 0.45 : 0;
          const off = G.slotOffset + deep + rnd() * G.slotJitter;
          cand.push({ x: SP.x + SP.px * off * side, y: SP.y + SP.py * off * side, score: 1 + inside * 2.5 + rnd() * 0.6 });
          // ikinci halka: yoldan uzak "cep" platformları (uzun menzilli kuleler için)
          const off2 = G.slotOffset2 + rnd() * G.slotJitter;
          cand.push({ x: SP.x + SP.px * off2 * side, y: SP.y + SP.py * off2 * side, score: 0.35 + inside * 1.2 + rnd() * 0.5 });
        }
      }
      cand.sort(function (a, b) { return b.score - a.score; });
      const slots = [], sep2 = G.slotMinSep * G.slotMinSep, R = G.slotRadius;
      for (let i = 0; i < cand.length && slots.length < G.maxSlots; i++) {
        const c = cand[i];
        if (c.x < 0.5 || c.x > W - 0.5 || c.y < 0.5 || c.y > H - 0.5) continue;
        if (U.dist2(c.x, c.y, this.castle.x, this.castle.y) < G.castleClear * G.castleClear) continue;
        if (this.exactPathDist(c.x, c.y) < G.slotMinPathDist) continue;
        if (this.featureDist(c.x, c.y) < R + 0.12) continue;
        let ok = true;
        for (let k = 0; k < slots.length; k++) if (U.dist2(c.x, c.y, slots[k].x, slots[k].y) < sep2) { ok = false; break; }
        if (!ok) continue;
        slots.push({ x: c.x, y: c.y, r: R, tower: null, idx: slots.length, rot: rnd() * TAU });
      }
      this.slots = slots;
      for (let i = 0; i < slots.length; i++) this.occ.push({ x: slots[i].x, y: slots[i].y, r: R + 0.08 });
      this.occ.push({ x: this.castle.x, y: this.castle.y, r: 1.15 });
      this.occ.push({ x: this.entry.x, y: this.entry.y, r: 0.6 });
    }

    getSlot(x, y) {
      let best = null, bd = Infinity;
      for (let i = 0; i < this.slots.length; i++) {
        const s = this.slots[i], d = U.dist2(x, y, s.x, s.y), r = s.r + G.tapTolerance;
        if (d < r * r && d < bd) { bd = d; best = s; }
      }
      return best;
    }

    /* ------------------------------------------------------------ Dekor yerleşimi */
    _free(x, y, r, pathGap) {
      if (x < r * 0.6 || y < r * 0.6 || x > this.w - r * 0.6 || y > this.h - r * 0.6) return false;
      if (this.pathDist(x, y) < r + (pathGap == null ? 0.58 : pathGap)) return false;
      if (this.features.length && this.featureDist(x, y) < r + 0.08) return false;
      const O = this.occ;
      for (let i = 0; i < O.length; i++) { const o = O[i], rr = r + o.r; if (U.dist2(x, y, o.x, o.y) < rr * rr) return false; }
      return true;
    }
    _put(item, r) { this.decor.push(item); this.occ.push({ x: item.x, y: item.y, r: r }); }
    _spot(r, tries, pathGap) {
      for (let t = 0; t < (tries || 40); t++) {
        const x = 0.4 + this.rnd() * (this.w - 0.8), y = 0.4 + this.rnd() * (this.h - 0.8);
        if (this._free(x, y, r, pathGap)) return { x: x, y: y };
      }
      return null;
    }
    _cluster(cx, cy, spread, count, rMin, rMax, make) {
      const rnd = this.rnd;
      let placed = 0;
      for (let t = 0; t < count * 4 && placed < count; t++) {
        const a = rnd() * TAU, d = Math.sqrt(rnd()) * spread;
        const r = rMin + rnd() * (rMax - rMin);
        const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
        if (!this._free(x, y, r)) continue;
        const it = make(x, y, r);
        if (it) { this._put(it, r * 0.85); placed++; }
      }
      return placed;
    }

    _genDecor() {
      const rnd = this.rnd, W = this.w, H = this.h;
      // Zemin lekeleri (çarpışmasız)
      this.patches = [];
      for (let i = 0; i < 26; i++) this.patches.push({ x: rnd() * W, y: rnd() * H, r: 0.6 + rnd() * 1.8, light: rnd() < 0.5 });

      if (this.key === 'medieval') {
        for (let i = 0; i < 5; i++) this.terrain.push({ t: 'hill', x: rnd() * W, y: rnd() * H, rx: 1.1 + rnd() * 1.4, ry: 0.8 + rnd() * 1.0 });
        // Köyler
        const villages = 1 + (rnd() < 0.6 ? 1 : 0);
        for (let v = 0; v < villages; v++) {
          const c = this._spot(0.5, 60); if (!c) break;
          this._cluster(c.x, c.y, 1.3, 3 + Math.floor(rnd() * 4), 0.2, 0.26, function (x, y, r) { return { t: 'house', x: x, y: y, w: r * 1.9, h: r * 1.35, rot: (rnd() - 0.5) * 1.2, roof: rnd() < 0.7 }; });
          const m = this._spot(0.32, 30);
          if (m && U.dist2(m.x, m.y, c.x, c.y) < 9) { this._put({ t: 'mill', x: m.x, y: m.y }, 0.34); this.dyn.push({ t: 'mill', x: m.x, y: m.y, ph: rnd() * TAU }); }
          this._cluster(c.x + 0.8, c.y + 0.4, 1.4, 2, 0.42, 0.55, function (x, y, r) { return { t: 'field', x: x, y: y, w: r * 2.1, h: r * 1.4, rot: (rnd() - 0.5) * 0.8, crop: rnd() < 0.5 }; });
          this._cluster(c.x, c.y, 1.5, 3, 0.1, 0.14, function (x, y, r) { return { t: 'haystack', x: x, y: y, r: r }; });
        }
        // Ormanlar
        for (let f = 0; f < 6; f++) {
          const c = this._spot(0.3, 40); if (!c) continue;
          this._cluster(c.x, c.y, 1.1, 6 + Math.floor(rnd() * 9), 0.17, 0.3, function (x, y, r) { return { t: rnd() < 0.35 ? 'pine' : 'tree', x: x, y: y, r: r }; });
        }
        this._scatter(14, 0.07, 0.13, 'rock');
        this._scatter(18, 0.06, 0.1, 'bush');
        this._edgeForest();
      } else if (this.key === 'modern') {
        // Kavşak göbekleri (ikincil yollar üzerinde)
        for (let i = 0; i < this.features.length; i++) {
          const f = this.features[i];
          for (let t = 0; t < 20; t++) {
            const p = f.pts[Math.floor(f.pts.length * (0.2 + rnd() * 0.6))];
            if (this.pathDist(p.x, p.y) > 1.9 && p.x > 1 && p.x < W - 1 && p.y > 1 && p.y < H - 1) {
              this.terrain.push({ t: 'roundabout', x: p.x, y: p.y, r: 0.55 }); this.occ.push({ x: p.x, y: p.y, r: 0.75 }); break;
            }
          }
        }
        // Şehir blokları
        for (let b = 0; b < 3; b++) {
          const c = this._spot(0.45, 50); if (!c) continue;
          const rot = (rnd() - 0.5) * 0.6;
          this._cluster(c.x, c.y, 1.2, 3 + Math.floor(rnd() * 5), 0.24, 0.36, function (x, y, r) { return { t: 'building', x: x, y: y, w: r * 1.8, h: r * (1.3 + rnd() * 0.5), rot: rot, tall: 0.2 + rnd() * 0.5, hue: Math.floor(rnd() * 3) }; });
        }
        // Parklar
        for (let p = 0; p < 2; p++) {
          const c = this._spot(0.7, 40); if (!c) continue;
          this._put({ t: 'park', x: c.x, y: c.y, w: 1.3 + rnd() * 0.4, h: 0.9 + rnd() * 0.3, rot: (rnd() - 0.5) * 0.5 }, 0.75);
        }
        // Rüzgar türbinleri
        for (let i = 0; i < 4; i++) {
          const c = this._spot(0.32, 40); if (!c) continue;
          this._put({ t: 'turbine', x: c.x, y: c.y }, 0.38); this.dyn.push({ t: 'turbine', x: c.x, y: c.y, ph: rnd() * TAU });
        }
        // Helikopter pistleri
        for (let i = 0; i < 2; i++) { const c = this._spot(0.42, 40); if (c) this._put({ t: 'helipad', x: c.x, y: c.y }, 0.44); }
        // Askeri kontrol noktası (giriş yakınında)
        for (let t = 0; t < 40; t++) {
          const d = this.entry.dist + 0.8 + rnd() * 1.5; this.sample(d, 0, SP);
          const side = rnd() < 0.5 ? -1 : 1, x = SP.x + SP.px * 0.95 * side, y = SP.y + SP.py * 0.95 * side;
          if (this._free(x, y, 0.3, 0.3)) { this._put({ t: 'checkpoint', x: x, y: y, rot: SP.angle }, 0.32); break; }
        }
        for (let f = 0; f < 4; f++) { const c = this._spot(0.25, 30); if (c) this._cluster(c.x, c.y, 0.8, 4 + Math.floor(rnd() * 4), 0.13, 0.22, function (x, y, r) { return { t: 'tree', x: x, y: y, r: r }; }); }
        this._scatter(10, 0.08, 0.12, 'bush');
      } else {
        for (let i = 0; i < 9; i++) this.terrain.push({ t: 'crater', x: rnd() * W, y: rnd() * H, r: 0.35 + rnd() * 0.75 });
        // Gökdelenler
        for (let b = 0; b < 7; b++) {
          const c = this._spot(0.46, 50); if (!c) continue;
          this._put({ t: 'tower', x: c.x, y: c.y, r: 0.34 + rnd() * 0.12, sides: rnd() < 0.5 ? 6 : 4, tall: 0.9 + rnd() * 1.0, rot: rnd() * TAU, pad: rnd() < 0.4 }, 0.46);
        }
        // Kubbe üsler
        for (let i = 0; i < 3; i++) { const c = this._spot(0.5, 40); if (c) this._put({ t: 'dome', x: c.x, y: c.y, r: 0.38 + rnd() * 0.22 }, 0.58); }
        // Uzay limanı: park halinde gemiler + iniş/kalkış yapan gemi
        for (let i = 0; i < 3; i++) {
          const c = this._spot(0.42, 40); if (!c) continue;
          const landing = i === 0;
          this._put({ t: 'shippad', x: c.x, y: c.y, parked: !landing, rot: rnd() * TAU }, 0.44);
          if (landing) this.dyn.push({ t: 'ship', x: c.x, y: c.y, ph: rnd() * 10, rot: rnd() * TAU });
        }
        for (let i = 0; i < 7; i++) {
          const c = this._spot(0.2, 30); if (!c) continue;
          this._cluster(c.x, c.y, 0.6, 3 + Math.floor(rnd() * 4), 0.07, 0.13, function (x, y, r) { return { t: 'crystal', x: x, y: y, r: r, hue: rnd() < 0.6 ? 0 : 1, rot: rnd() * TAU }; });
        }
        this._scatter(10, 0.06, 0.12, 'rock');
      }
      // Mikro animasyonlu varlıklar (dinamik katmanda çizilir)
      if (this.key === 'medieval') {
        const cx = this.castle.x, cy = this.castle.y;
        for (let s = -1; s <= 1; s += 2) {
          const tx = cx - 0.72, ty = cy + s * 0.55;
          this.decor.push({ t: 'torch', x: tx, y: ty }); this.dyn.push({ t: 'torch', x: tx, y: ty, ph: rnd() * 10 });
        }
        for (let i = 0; i < this.decor.length && this.dyn.length < 12; i++) {
          const d = this.decor[i];
          if (d.t === 'house' && rnd() < 0.5) { const tx = d.x + d.w * 0.7, ty = d.y + 0.05; this.dyn.push({ t: 'torch', x: tx, y: ty, ph: rnd() * 10, small: true }); }
        }
      } else if (this.key === 'modern') {
        for (let i = 0; i < this.decor.length; i++) { const d = this.decor[i]; if (d.t === 'helipad') this.dyn.push({ t: 'blink', x: d.x, y: d.y, r: 0.38, col: '#ff3b3b', ph: rnd() * 3 }); }
      } else {
        for (let i = 0; i < this.decor.length; i++) { const d = this.decor[i]; if (d.t === 'tower') this.dyn.push({ t: 'beacon', x: d.x - 0.04, y: d.y - 0.06, ph: rnd() * 3 }); }
      }
      let sway = 0;
      for (let i = 0; i < this.decor.length && sway < 16; i++) {
        const d = this.decor[i];
        if ((d.t === 'tree' || d.t === 'pine') && rnd() < 0.3) { d.sway = true; this.dyn.push({ t: 'sway', ref: d, ph: rnd() * TAU }); sway++; }
      }
      // Derinlik sırası (yukarıdan aşağı)
      this.decor.sort(function (a, b) { return a.y - b.y; });
      this.dyn.sort(function (a, b) { return (a.ref ? a.ref.y : a.y) - (b.ref ? b.ref.y : b.y); });
    }

    _scatter(n, rMin, rMax, t) {
      const rnd = this.rnd;
      for (let i = 0; i < n; i++) {
        const r = rMin + rnd() * (rMax - rMin), c = this._spot(r, 12, 0.5);
        if (c) this._put({ t: t, x: c.x, y: c.y, r: r, rot: rnd() * TAU }, r);
      }
    }

    _edgeForest() {
      const rnd = this.rnd;
      for (let i = 0; i < 26; i++) {
        const x = rnd() * 0.9, y = rnd() * this.h, r = 0.18 + rnd() * 0.16;
        if (Math.abs(y - this.entry.y) < 0.95) continue;
        if (!this._free(Math.max(x, r * 0.6), y, r, 0.45)) continue;
        this._put({ t: 'pine', x: Math.max(x, r * 0.6), y: y, r: r }, r * 0.8);
      }
    }

    /* ============================================================ Statik çizim */
    renderStatic(pxPerUnit) {
      const Wp = Math.max(1, Math.round(this.w * pxPerUnit)), Hp = Math.max(1, Math.round(this.h * pxPerUnit));
      if (!this.cache) this.cache = document.createElement('canvas');
      this.cache.width = Wp; this.cache.height = Hp;
      const ctx = this.cache.getContext('2d');
      ctx.setTransform(Wp / this.w, 0, 0, Hp / this.h, 0, 0);
      this.paint(ctx);
      this.cachePx = pxPerUnit;
    }

    drawStatic(ctx) { if (this.cache) ctx.drawImage(this.cache, 0, 0, this.w, this.h); }

    /** Haritanın tamamını dünya biriminde çizer (önizlemelerde de kullanılır). */
    paint(ctx) {
      const T = this.theme, W = this.w, H = this.h;
      const rnd = U.seeded(this.seed ^ 0x9e3779b9);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';

      // --- Zemin
      ctx.fillStyle = T.ground; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < this.patches.length; i++) {
        const p = this.patches[i];
        const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
        const c = p.light ? T.groundLight : T.groundDark;
        g.addColorStop(0, U.rgba(c, 0.55)); g.addColorStop(1, U.rgba(c, 0));
        ctx.fillStyle = g; ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
      }
      for (let i = 0; i < 1300; i++) {
        ctx.globalAlpha = 0.25 + rnd() * 0.45;
        ctx.fillStyle = T.specks[(rnd() * T.specks.length) | 0];
        const s = 0.02 + rnd() * 0.045;
        ctx.fillRect(rnd() * W, rnd() * H, s, s * (0.5 + rnd()));
      }
      ctx.globalAlpha = 1;
      if (this.key === 'medieval' || this.key === 'modern') {
        ctx.strokeStyle = U.rgba(T.specks[0], 0.6); ctx.lineWidth = 0.018;
        ctx.beginPath();
        for (let i = 0; i < 260; i++) {
          const x = rnd() * W, y = rnd() * H;
          ctx.moveTo(x - 0.03, y); ctx.lineTo(x, y - 0.06); ctx.lineTo(x + 0.03, y);
        }
        ctx.stroke();
      }

      // --- Arazi (tepe, krater, göbek)
      for (let i = 0; i < this.terrain.length; i++) this._paintTerrain(ctx, this.terrain[i], T);

      // --- Özellikler (nehir / ikincil yol / enerji köprüsü)
      for (let i = 0; i < this.features.length; i++) this._paintFeature(ctx, this.features[i], T);

      // --- Ana yol
      this._paintPath(ctx, T, rnd);
      for (let i = 0; i < this.crossings.length; i++) this._paintCrossing(ctx, this.crossings[i], T);

      // --- Giriş işareti
      this._paintEntry(ctx, T);

      // --- Platformlar
      for (let i = 0; i < this.slots.length; i++) this._paintSlot(ctx, this.slots[i], T);

      // --- Dekor nesneleri
      for (let i = 0; i < this.decor.length; i++) this._paintDecor(ctx, this.decor[i], T);

      // --- Kale
      this._paintCastle(ctx, T);

      // Kenar vinyeti (masa üstü harita hissi)
      const vg = ctx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.62);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(20,14,6,0.32)');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
      ctx.restore();
    }

    _paintTerrain(ctx, t, T) {
      if (t.t === 'hill') {
        const g = ctx.createRadialGradient(t.x - t.rx * 0.3, t.y - t.ry * 0.35, 0, t.x, t.y, Math.max(t.rx, t.ry));
        g.addColorStop(0, U.rgba(T.groundLight, 0.75)); g.addColorStop(0.6, U.rgba(T.ground, 0.35)); g.addColorStop(1, U.rgba(T.groundDark, 0));
        ctx.fillStyle = g; U.ellipse(ctx, t.x, t.y, t.rx, t.ry); ctx.fill();
        ctx.strokeStyle = U.rgba(T.groundDark, 0.35); ctx.lineWidth = 0.025;
        U.ellipse(ctx, t.x + 0.05, t.y + 0.08, t.rx * 0.8, t.ry * 0.75); ctx.stroke();
      } else if (t.t === 'crater') {
        ctx.fillStyle = 'rgba(30,20,45,0.35)'; U.ellipse(ctx, t.x + 0.04, t.y + 0.05, t.r, t.r * 0.8); ctx.fill();
        ctx.fillStyle = U.shade(T.ground, 0.78); U.ellipse(ctx, t.x, t.y, t.r * 0.9, t.r * 0.72); ctx.fill();
        ctx.strokeStyle = U.rgba(T.groundLight, 0.9); ctx.lineWidth = 0.04;
        ctx.beginPath(); ctx.ellipse(t.x, t.y, t.r * 0.92, t.r * 0.74, 0, Math.PI * 0.95, Math.PI * 1.85); ctx.stroke();
        ctx.fillStyle = 'rgba(25,15,40,0.25)'; U.ellipse(ctx, t.x + t.r * 0.15, t.y + t.r * 0.12, t.r * 0.6, t.r * 0.45); ctx.fill();
      } else if (t.t === 'roundabout') {
        ctx.fillStyle = T.roadEdge; U.circle(ctx, t.x, t.y, t.r + 0.36); ctx.fill();
        ctx.fillStyle = T.road; U.circle(ctx, t.x, t.y, t.r + 0.3); ctx.fill();
        ctx.fillStyle = T.groundLight; U.circle(ctx, t.x, t.y, t.r - 0.05); ctx.fill();
        ctx.lineWidth = 0.03; ctx.strokeStyle = INK; ctx.stroke();
        ctx.setLineDash([0.12, 0.12]); ctx.strokeStyle = T.roadMark; ctx.lineWidth = 0.025;
        U.circle(ctx, t.x, t.y, t.r + 0.13); ctx.stroke(); ctx.setLineDash([]);
        treeAt(ctx, t.x, t.y, 0.22, T.tree);
      }
    }

    _paintFeature(ctx, f, T) {
      if (f.kind === 'river') {
        strokePoly(ctx, offsetPoly(f.pts, 0.06), 'rgba(20,30,40,0.25)', f.w + 0.2);
        strokePoly(ctx, f.pts, T.waterEdge, f.w + 0.12);
        strokePoly(ctx, f.pts, T.water, f.w);
        strokePoly(ctx, offsetPoly(f.pts, -f.w * 0.18), U.rgba(T.waterLight, 0.6), 0.05, [0.3, 0.25]);
        strokePoly(ctx, offsetPoly(f.pts, f.w * 0.22), U.rgba(T.waterLight, 0.35), 0.035, [0.15, 0.35]);
      } else if (f.kind === 'road') {
        strokePoly(ctx, f.pts, T.roadEdge, f.w + 0.12);
        strokePoly(ctx, f.pts, T.road, f.w);
        strokePoly(ctx, f.pts, U.rgba(T.roadMark, 0.85), 0.03, [0.2, 0.18]);
      } else {
        // Yükseltilmiş enerji köprüsü: pilon + gövde + ışık hattı
        const P = f.pts;
        for (let i = 4; i < P.length; i += 9) {
          U.shadow(ctx, P[i].x, P[i].y, 0.16, 0.12, 0.3, 0.12, 0.16);
          ctx.fillStyle = T.wallDark; U.circle(ctx, P[i].x, P[i].y, 0.12); ctx.fill();
          ctx.lineWidth = 0.025; ctx.strokeStyle = INK; ctx.stroke();
        }
        strokePoly(ctx, offsetPoly(P, 0.18), 'rgba(15,10,25,0.3)', f.w + 0.06);
        strokePoly(ctx, P, INK, f.w + 0.06);
        strokePoly(ctx, P, T.wallDark, f.w);
        strokePoly(ctx, P, T.wall, f.w * 0.55);
        strokePoly(ctx, P, U.rgba(T.roadMark, 0.9), 0.04, [0.12, 0.16]);
      }
    }

    _paintPath(ctx, T, rnd) {
      const P = this.pts, rw = G.roadWidth;
      strokePoly(ctx, offsetPoly(P, 0.07), 'rgba(25,18,10,0.22)', rw + 0.22);
      if (this.key === 'medieval') {
        strokePoly(ctx, P, T.roadEdge, rw + 0.12);
        strokePoly(ctx, P, T.road, rw);
        strokePoly(ctx, offsetPoly(P, -0.08), U.rgba(T.roadLight, 0.55), rw * 0.45);
        strokePoly(ctx, offsetPoly(P, 0.17), T.roadMark, 0.045, [0.5, 0.12]);
        strokePoly(ctx, offsetPoly(P, -0.17), T.roadMark, 0.045, [0.42, 0.14]);
        // toprak yol: el çizimi paralel tarama çizgileri
        for (let k = 0; k < 7; k++) {
          const off = -0.33 + k * 0.11 + (rnd() - 0.5) * 0.03;
          strokePoly(ctx, offsetPoly(P, off), 'rgba(92,64,34,' + (0.12 + rnd() * 0.12) + ')', 0.012, [0.08 + rnd() * 0.25, 0.05 + rnd() * 0.15]);
        }
        // kale önü taş döşeme: düzensiz taş ağı
        let dist = 0;
        for (let i = P.length - 1; i > 0 && dist < 3.2; i--) {
          dist += Math.hypot(P[i].x - P[i - 1].x, P[i].y - P[i - 1].y);
          for (let s = -2; s <= 2; s++) {
            const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
            const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1;
            const cx = P[i].x - (dy / l) * s * 0.16 + (rnd() - 0.5) * 0.04, cy = P[i].y + (dx / l) * s * 0.16 + (rnd() - 0.5) * 0.04;
            ctx.beginPath();
            const rr = 0.065 + rnd() * 0.02, rot = rnd() * TAU;
            for (let q = 0; q < 6; q++) { const aa = rot + (q * TAU) / 6, rq = rr * (0.8 + rnd() * 0.35); if (q) ctx.lineTo(cx + Math.cos(aa) * rq, cy + Math.sin(aa) * rq); else ctx.moveTo(cx + Math.cos(aa) * rq, cy + Math.sin(aa) * rq); }
            ctx.closePath(); ctx.fillStyle = rnd() < 0.5 ? '#a8a092' : '#968e80'; ctx.fill();
            ctx.strokeStyle = 'rgba(60,50,40,0.7)'; ctx.lineWidth = 0.012; ctx.stroke();
          }
        }
        // kenar çakılları
        for (let i = 0; i < P.length; i += 2) {
          const side = rnd() < 0.5 ? -1 : 1, o = offsetPoly([P[Math.max(0, i - 1)], P[i], P[Math.min(P.length - 1, i + 1)]], side * (rw / 2 + 0.02))[1];
          ctx.fillStyle = rnd() < 0.5 ? '#8a8278' : '#a39a8c';
          U.ellipse(ctx, o.x, o.y, 0.035 + rnd() * 0.03, 0.025 + rnd() * 0.02, rnd() * 3); ctx.fill();
        }
      } else if (this.key === 'modern') {
        strokePoly(ctx, P, T.roadEdge, rw + 0.16);
        strokePoly(ctx, P, '#2a2d31', rw + 0.04);
        strokePoly(ctx, P, T.road, rw - 0.02);
        strokePoly(ctx, offsetPoly(P, rw / 2 - 0.08), T.roadMark, 0.03);
        strokePoly(ctx, offsetPoly(P, -(rw / 2 - 0.08)), T.roadMark, 0.03);
        strokePoly(ctx, P, T.roadMark2, 0.035, [0.26, 0.2]);
        for (let i = 0; i < 40; i++) {
          const k = (rnd() * (P.length - 2)) | 0, a = P[k], b = P[k + 1];
          ctx.strokeStyle = 'rgba(20,20,22,0.35)'; ctx.lineWidth = 0.05;
          const o = (rnd() - 0.5) * 0.4;
          ctx.beginPath(); ctx.moveTo(a.x + o * 0.3, a.y + o); ctx.lineTo(b.x + o * 0.3, b.y + o); ctx.stroke();
        }
        // asfalt çatlakları ve yama izleri
        for (let i = 0; i < 26; i++) {
          const p = P[(rnd() * P.length) | 0];
          let x = p.x + (rnd() - 0.5) * 0.5, y = p.y + (rnd() - 0.5) * 0.5;
          if (this.exactPathDist(x, y) > rw / 2 - 0.08) continue;
          if (rnd() < 0.3) { ctx.fillStyle = 'rgba(30,32,36,0.5)'; ctx.fillRect(x - 0.08, y - 0.05, 0.16 + rnd() * 0.1, 0.1 + rnd() * 0.06); continue; }
          ctx.strokeStyle = 'rgba(18,18,20,0.75)'; ctx.lineWidth = 0.012; ctx.beginPath(); ctx.moveTo(x, y);
          for (let s = 0; s < 4; s++) { x += (rnd() - 0.5) * 0.12; y += (rnd() - 0.5) * 0.12; ctx.lineTo(x, y); if (s === 1) { ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 0.08, y + (rnd() - 0.5) * 0.08); ctx.moveTo(x, y); } }
          ctx.stroke();
        }
      } else {
        strokePoly(ctx, P, INK, rw + 0.2);
        strokePoly(ctx, P, T.roadEdge, rw + 0.14);
        strokePoly(ctx, P, T.road, rw);
        // panel derzleri
        ctx.strokeStyle = 'rgba(10,12,20,0.55)'; ctx.lineWidth = 0.02;
        ctx.beginPath();
        for (let i = 0; i < P.length; i += 3) {
          const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)];
          const dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, h = rw / 2;
          ctx.moveTo(P[i].x + nx * h, P[i].y + ny * h); ctx.lineTo(P[i].x - nx * h, P[i].y - ny * h);
        }
        ctx.stroke();
        strokePoly(ctx, P, U.rgba(T.roadMark, 0.8), 0.06, [0.18, 0.22]);
        strokePoly(ctx, offsetPoly(P, rw / 2 - 0.05), U.rgba(T.roadMark2, 0.9), 0.03, [0.04, 0.5]);
        strokePoly(ctx, offsetPoly(P, -(rw / 2 - 0.05)), U.rgba(T.roadMark2, 0.9), 0.03, [0.04, 0.5]);
      }
    }

    _paintCrossing(ctx, c, T) {
      const rw = G.roadWidth;
      ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.angle);
      if (c.kind === 'river') {
        // Ahşap köprü
        ctx.fillStyle = 'rgba(20,25,30,0.35)'; ctx.fillRect(-0.62 + 0.05, -rw / 2 - 0.12 + 0.08, 1.24, rw + 0.24);
        ctx.fillStyle = '#8a6239'; ctx.fillRect(-0.62, -rw / 2 - 0.1, 1.24, rw + 0.2);
        ctx.strokeStyle = '#5c3f22'; ctx.lineWidth = 0.025; ctx.beginPath();
        for (let x = -0.56; x < 0.6; x += 0.12) { ctx.moveTo(x, -rw / 2 - 0.1); ctx.lineTo(x, rw / 2 + 0.1); }
        ctx.stroke();
        ctx.fillStyle = '#5c3f22';
        ctx.fillRect(-0.66, -rw / 2 - 0.16, 1.32, 0.07); ctx.fillRect(-0.66, rw / 2 + 0.09, 1.32, 0.07);
        ctx.lineWidth = 0.025; ctx.strokeStyle = INK; ctx.strokeRect(-0.62, -rw / 2 - 0.1, 1.24, rw + 0.2);
      } else if (c.kind === 'road') {
        // Üst geçit: korkuluk + gölge
        ctx.fillStyle = 'rgba(15,15,15,0.35)'; ctx.fillRect(-0.7 + 0.06, -rw / 2 - 0.12 + 0.1, 1.4, rw + 0.24);
        ctx.fillStyle = T.road; ctx.fillRect(-0.7, -rw / 2 - 0.02, 1.4, rw + 0.04);
        ctx.fillStyle = '#b9b5aa';
        ctx.fillRect(-0.72, -rw / 2 - 0.12, 1.44, 0.1); ctx.fillRect(-0.72, rw / 2 + 0.02, 1.44, 0.1);
        ctx.strokeStyle = INK; ctx.lineWidth = 0.02; ctx.strokeRect(-0.72, -rw / 2 - 0.12, 1.44, rw + 0.24);
        ctx.setLineDash([0.26, 0.2]); ctx.strokeStyle = T.roadMark2; ctx.lineWidth = 0.035;
        ctx.beginPath(); ctx.moveTo(-0.7, 0); ctx.lineTo(0.7, 0); ctx.stroke(); ctx.setLineDash([]);
      } else {
        ctx.fillStyle = 'rgba(10,5,20,0.35)'; ctx.fillRect(-0.4, -rw / 2 - 0.1, 0.8, rw + 0.2);
      }
      ctx.restore();
    }

    _paintEntry(ctx, T) {
      const e = this.entry;
      if (this.key === 'medieval') {
        // kırık ahşap çit kapısı
        ctx.save(); ctx.translate(e.x + 0.15, e.y); ctx.rotate(e.angle);
        for (let s = -1; s <= 1; s += 2) {
          for (let i = 0; i < 4; i++) {
            const y = s * (0.55 + i * 0.16);
            U.shadow(ctx, 0, y, 0.06, 0.05, 0.3, 0.04, 0.06);
            ctx.fillStyle = '#7a5531'; U.circle(ctx, 0, y, 0.055); ctx.fill(); ctx.lineWidth = 0.02; ctx.strokeStyle = INK; ctx.stroke();
          }
        }
        ctx.restore();
      } else if (this.key === 'modern') {
        ctx.save(); ctx.translate(e.x + 0.25, e.y); ctx.rotate(e.angle);
        for (let s = -1; s <= 1; s += 2) {
          ctx.fillStyle = '#c8463d'; ctx.fillRect(-0.05, s * 0.46 - 0.05, 0.1, 0.1);
          ctx.fillStyle = '#e8e3d6'; ctx.fillRect(-0.02, s * 0.46, 0.04, -s * 0.3);
          ctx.fillStyle = '#c8463d'; ctx.fillRect(-0.02, s * 0.46 - s * 0.12, 0.04, -s * 0.06);
        }
        ctx.restore();
      }
    }

    _paintSlot(ctx, s, T) {
      const r = s.r;
      U.shadow(ctx, s.x, s.y, r * 1.02, r * 0.9, 0.3);
      if (this.key === 'medieval') {
        ctx.fillStyle = T.slotBase; U.circle(ctx, s.x, s.y, r); ctx.fill();
        ctx.lineWidth = 0.03; ctx.strokeStyle = INK; ctx.stroke();
        ctx.strokeStyle = U.rgba(T.slotEdge, 0.7); ctx.lineWidth = 0.018; ctx.beginPath();
        for (let i = 0; i < 9; i++) { const a = s.rot + (i * TAU) / 9; ctx.moveTo(s.x + Math.cos(a) * r * 0.72, s.y + Math.sin(a) * r * 0.72); ctx.lineTo(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r); }
        ctx.stroke();
        ctx.fillStyle = T.slotTop; U.circle(ctx, s.x, s.y, r * 0.72); ctx.fill(); ctx.strokeStyle = U.rgba(T.slotEdge, 0.8); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.18)'; U.ellipse(ctx, s.x - r * 0.2, s.y - r * 0.25, r * 0.38, r * 0.2, -0.5); ctx.fill();
      } else if (this.key === 'modern') {
        ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.rot * 0.15);
        ctx.fillStyle = T.slotBase; U.roundRect(ctx, -r, -r, r * 2, r * 2, 0.1); ctx.fill();
        ctx.lineWidth = 0.03; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = T.slotTop; U.roundRect(ctx, -r * 0.78, -r * 0.78, r * 1.56, r * 1.56, 0.06); ctx.fill();
        // tehlike şeritleri (köşeler)
        for (let k = 0; k < 4; k++) {
          ctx.rotate(Math.PI / 2);
          ctx.fillStyle = '#e8b923'; ctx.beginPath(); ctx.moveTo(r * 0.78, r * 0.78); ctx.lineTo(r * 0.38, r * 0.78); ctx.lineTo(r * 0.78, r * 0.38); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.moveTo(r * 0.78, r * 0.62); ctx.lineTo(r * 0.62, r * 0.78); ctx.lineTo(r * 0.52, r * 0.78); ctx.lineTo(r * 0.78, r * 0.52); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      } else {
        ctx.fillStyle = T.slotBase; U.poly(ctx, 6, r, Math.PI / 6, s.x, s.y); ctx.fill();
        ctx.lineWidth = 0.03; ctx.strokeStyle = INK; ctx.stroke();
        ctx.fillStyle = T.slotTop; U.poly(ctx, 6, r * 0.74, Math.PI / 6, s.x, s.y); ctx.fill();
        for (let k = 0; k < 3; k++) {
          const a = Math.PI / 6 + (k * TAU) / 3;
          ctx.fillStyle = T.accent; U.circle(ctx, s.x + Math.cos(a) * r * 0.86, s.y + Math.sin(a) * r * 0.86, 0.035); ctx.fill();
        }
      }
    }

    _paintDecor(ctx, d, T) {
      switch (d.t) {
        case 'tree': if (!d.sway) treeAt(ctx, d.x, d.y, d.r, T.tree); break;
        case 'pine': if (!d.sway) pineAt(ctx, d.x, d.y, d.r, T.pine); break;
        case 'torch':
          U.shadow(ctx, d.x, d.y, 0.06, 0.04, 0.3, 0.03, 0.04);
          U.circle(ctx, d.x, d.y, 0.045); U.fillInk(ctx, '#5c3f22', 0.015);
          break;
        case 'bush':
          U.shadow(ctx, d.x, d.y, d.r, d.r * 0.7, 0.25, 0.03, 0.05);
          ctx.fillStyle = T.tree[1]; U.circle(ctx, d.x, d.y, d.r); ctx.fill(); ctx.lineWidth = 0.015; ctx.strokeStyle = INK; ctx.stroke();
          ctx.fillStyle = T.tree[2]; U.circle(ctx, d.x - d.r * 0.3, d.y - d.r * 0.3, d.r * 0.45); ctx.fill();
          break;
        case 'rock':
          U.shadow(ctx, d.x, d.y, d.r, d.r * 0.7, 0.28, 0.03, 0.05);
        {
          // pürüzlü çokgen kaya + yüzey faseti + parlak köşe
          const rr = jr(d.x, d.y), base = this.key === 'future' ? '#7b6b93' : '#8f8a80', n = 7 + ((rr() * 3) | 0);
          ctx.beginPath();
          for (let i = 0; i < n; i++) { const a = d.rot + (i * TAU) / n + (rr() - 0.5) * 0.4, q = d.r * (0.7 + rr() * 0.4); if (i) ctx.lineTo(d.x + Math.cos(a) * q, d.y + Math.sin(a) * q); else ctx.moveTo(d.x + Math.cos(a) * q, d.y + Math.sin(a) * q); }
          ctx.closePath(); ctx.fillStyle = base; ctx.fill(); ctx.lineWidth = 0.015; ctx.strokeStyle = INK; ctx.stroke();
          ctx.fillStyle = U.shade(base, 1.25); ctx.beginPath(); ctx.moveTo(d.x - d.r * 0.6, d.y - d.r * 0.1); ctx.lineTo(d.x - d.r * 0.1, d.y - d.r * 0.65); ctx.lineTo(d.x + d.r * 0.1, d.y - d.r * 0.1); ctx.closePath(); ctx.fill();
          ctx.fillStyle = U.shade(base, 0.75); ctx.beginPath(); ctx.moveTo(d.x + d.r * 0.1, d.y - d.r * 0.1); ctx.lineTo(d.x + d.r * 0.6, d.y + d.r * 0.2); ctx.lineTo(d.x + d.r * 0.05, d.y + d.r * 0.55); ctx.closePath(); ctx.fill();
          ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.beginPath(); ctx.moveTo(d.x - d.r * 0.4, d.y - d.r * 0.3); ctx.lineTo(d.x - d.r * 0.2, d.y - d.r * 0.48); ctx.lineTo(d.x - d.r * 0.22, d.y - d.r * 0.3); ctx.closePath(); ctx.fill();
          break;
        }
        case 'house': houseAt(ctx, d, T); break;
        case 'mill':
          U.shadow(ctx, d.x, d.y, 0.26, 0.22, 0.3, 0.08, 0.12);
          ctx.fillStyle = '#d8cdb5'; U.circle(ctx, d.x, d.y, 0.22); U.fillInk(ctx, '#d8cdb5', 0.025);
          ctx.fillStyle = '#8c3b2a'; U.circle(ctx, d.x, d.y, 0.14); U.fillInk(ctx, '#8c3b2a', 0.02);
          break;
        case 'field': fieldAt(ctx, d); break;
        case 'haystack':
          U.shadow(ctx, d.x, d.y, d.r, d.r * 0.75, 0.28, 0.04, 0.06);
          U.circle(ctx, d.x, d.y, d.r); U.fillInk(ctx, '#d9b45a', 0.015);
          ctx.strokeStyle = '#b08a3a'; ctx.lineWidth = 0.012; U.circle(ctx, d.x, d.y, d.r * 0.55); ctx.stroke();
          break;
        case 'building': buildingAt(ctx, d); break;
        case 'park': parkAt(ctx, d, T); break;
        case 'turbine':
          U.shadow(ctx, d.x, d.y, 0.1, 0.08, 0.3, 0.05, 0.07);
          U.circle(ctx, d.x, d.y, 0.08); U.fillInk(ctx, '#eef0ec', 0.02);
          break;
        case 'helipad':
          U.shadow(ctx, d.x, d.y, 0.42, 0.38, 0.25);
          U.circle(ctx, d.x, d.y, 0.4); U.fillInk(ctx, '#5a5f66', 0.03);
          ctx.strokeStyle = '#e8e3d6'; ctx.lineWidth = 0.035; U.circle(ctx, d.x, d.y, 0.32); ctx.stroke();
          ctx.lineWidth = 0.05; ctx.beginPath();
          ctx.moveTo(d.x - 0.12, d.y - 0.15); ctx.lineTo(d.x - 0.12, d.y + 0.15);
          ctx.moveTo(d.x + 0.12, d.y - 0.15); ctx.lineTo(d.x + 0.12, d.y + 0.15);
          ctx.moveTo(d.x - 0.12, d.y); ctx.lineTo(d.x + 0.12, d.y); ctx.stroke();
          break;
        case 'checkpoint':
          ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
          U.shadow(ctx, 0, 0, 0.3, 0.2, 0.3);
          for (let i = -2; i <= 2; i++) { U.ellipse(ctx, i * 0.11, 0.12, 0.07, 0.05); U.fillInk(ctx, '#c9b27c', 0.015); }
          U.roundRect(ctx, -0.12, -0.2, 0.24, 0.22, 0.03); U.fillInk(ctx, '#6b7350', 0.02);
          ctx.fillStyle = '#e8e3d6'; ctx.fillRect(-0.08, -0.16, 0.16, 0.05);
          ctx.restore();
          break;
        case 'tower': skyscraperAt(ctx, d, T); break;
        case 'dome':
          U.shadow(ctx, d.x, d.y, d.r * 1.05, d.r * 0.9, 0.28, 0.1, 0.14);
          U.circle(ctx, d.x, d.y, d.r * 1.04); U.fillInk(ctx, '#8592a3', 0.025);
          ctx.fillStyle = 'rgba(170,225,245,0.55)'; U.circle(ctx, d.x, d.y, d.r * 0.9); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.65)'; ctx.lineWidth = 0.03;
          ctx.beginPath(); ctx.arc(d.x, d.y, d.r * 0.68, Math.PI * 1.05, Math.PI * 1.55); ctx.stroke();
          ctx.strokeStyle = 'rgba(60,90,110,0.35)'; ctx.lineWidth = 0.015;
          ctx.beginPath(); ctx.moveTo(d.x - d.r * 0.9, d.y); ctx.lineTo(d.x + d.r * 0.9, d.y); ctx.moveTo(d.x, d.y - d.r * 0.9); ctx.lineTo(d.x, d.y + d.r * 0.9); ctx.stroke();
          ctx.fillStyle = '#3f6b2a'; U.circle(ctx, d.x + d.r * 0.25, d.y + d.r * 0.2, d.r * 0.2); ctx.fill();
          break;
        case 'shippad':
          U.shadow(ctx, d.x, d.y, 0.44, 0.4, 0.25);
          U.poly(ctx, 8, 0.42, Math.PI / 8, d.x, d.y); U.fillInk(ctx, '#3c445a', 0.03);
          ctx.strokeStyle = U.rgba(T.accent, 0.85); ctx.lineWidth = 0.025; U.circle(ctx, d.x, d.y, 0.3); ctx.stroke();
          if (d.parked) shipAt(ctx, d.x, d.y, d.rot, 1, 0);
          break;
        case 'crystal':
          U.shadow(ctx, d.x, d.y, d.r, d.r * 0.6, 0.25, 0.03, 0.05);
          ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
          ctx.beginPath(); ctx.moveTo(0, -d.r * 1.3); ctx.lineTo(d.r * 0.6, 0); ctx.lineTo(0, d.r * 1.1); ctx.lineTo(-d.r * 0.6, 0); ctx.closePath();
          U.fillInk(ctx, d.hue ? '#ff7fb6' : '#5ff2e6', 0.015);
          ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.beginPath(); ctx.moveTo(0, -d.r * 1.3); ctx.lineTo(d.r * 0.2, 0); ctx.lineTo(-d.r * 0.6, 0); ctx.closePath(); ctx.fill();
          ctx.restore();
          break;
      }
    }

    _paintCastle(ctx, T) {
      const cx = this.castle.x, cy = this.castle.y;
      if (this.key === 'medieval') {
        U.shadow(ctx, cx, cy, 1.0, 0.95, 0.3, 0.1, 0.15);
        U.roundRect(ctx, cx - 0.62, cy - 0.78, 1.3, 1.56, 0.12); U.fillInk(ctx, T.wallDark, 0.035);
        U.roundRect(ctx, cx - 0.52, cy - 0.68, 1.1, 1.36, 0.08); U.fillInk(ctx, '#b9ad94', 0.02);
        // mazgallar
        ctx.fillStyle = T.wall;
        for (let i = 0; i < 6; i++) { ctx.fillRect(cx - 0.6 + i * 0.22, cy - 0.83, 0.12, 0.1); ctx.fillRect(cx - 0.6 + i * 0.22, cy + 0.73, 0.12, 0.1); }
        // iç kale (keep)
        U.roundRect(ctx, cx - 0.22, cy - 0.3, 0.6, 0.6, 0.05); U.fillInk(ctx, T.wall, 0.03);
        ctx.fillStyle = T.roof; ctx.fillRect(cx - 0.17, cy - 0.25, 0.5, 0.25); ctx.fillStyle = U.shade(T.roof, 0.75); ctx.fillRect(cx - 0.17, cy, 0.5, 0.25);
        // köşe kuleleri
        const corners = [[-0.6, -0.76], [0.66, -0.76], [-0.6, 0.76], [0.66, 0.76]];
        for (let i = 0; i < 4; i++) {
          const x = cx + corners[i][0], y = cy + corners[i][1];
          U.circle(ctx, x, y, 0.22); U.fillInk(ctx, T.wall, 0.03);
          ctx.fillStyle = T.roof; U.circle(ctx, x, y, 0.16); ctx.fill();
          ctx.strokeStyle = U.shade(T.roof, 0.6); ctx.lineWidth = 0.015; ctx.beginPath();
          for (let k = 0; k < 6; k++) { const a = (k * TAU) / 6; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 0.16, y + Math.sin(a) * 0.16); }
          ctx.stroke();
        }
        // kapı
        ctx.fillStyle = '#5c3f22'; ctx.fillRect(cx - 0.66, cy - 0.18, 0.16, 0.36);
        ctx.strokeStyle = INK; ctx.lineWidth = 0.02; ctx.strokeRect(cx - 0.66, cy - 0.18, 0.16, 0.36);
      } else if (this.key === 'modern') {
        U.shadow(ctx, cx, cy, 1.0, 0.95, 0.3, 0.12, 0.16);
        ctx.setLineDash([0.06, 0.05]); ctx.strokeStyle = '#4a4e53'; ctx.lineWidth = 0.03;
        U.roundRect(ctx, cx - 0.7, cy - 0.85, 1.42, 1.7, 0.1); ctx.stroke(); ctx.setLineDash([]);
        U.roundRect(ctx, cx - 0.5, cy - 0.62, 1.05, 1.24, 0.08); U.fillInk(ctx, T.wall, 0.035);
        U.roundRect(ctx, cx - 0.42, cy - 0.54, 0.89, 1.08, 0.05); U.fillInk(ctx, '#a3a98f', 0.015);
        for (let i = 0; i < 3; i++) { ctx.fillStyle = '#6b7058'; ctx.fillRect(cx - 0.3 + i * 0.25, cy + 0.2, 0.16, 0.16); }
        ctx.fillStyle = '#e8e3d6'; ctx.fillRect(cx - 0.62, cy - 0.16, 0.12, 0.32);
        ctx.fillStyle = '#c8463d'; ctx.fillRect(cx - 0.62, cy - 0.16, 0.12, 0.08); ctx.fillRect(cx - 0.62, cy + 0.08, 0.12, 0.08);
      } else {
        U.shadow(ctx, cx, cy, 1.05, 1.0, 0.32, 0.14, 0.18);
        U.poly(ctx, 6, 0.95, 0, cx, cy); U.fillInk(ctx, T.wallDark, 0.035);
        U.poly(ctx, 6, 0.78, 0, cx, cy); U.fillInk(ctx, T.wall, 0.02);
        U.poly(ctx, 6, 0.5, Math.PI / 6, cx, cy); U.fillInk(ctx, T.roof, 0.025);
        for (let k = 0; k < 6; k++) {
          const a = (k * TAU) / 6;
          U.circle(ctx, cx + Math.cos(a) * 0.86, cy + Math.sin(a) * 0.86, 0.11); U.fillInk(ctx, T.wallDark, 0.02);
        }
      }
    }

    /* ============================================================ Dinamik çizim */
    drawDynamic(ctx, time, livesRatio) {
      const T = this.theme;
      for (let i = 0; i < this.dyn.length; i++) {
        const d = this.dyn[i];
        if (d.t === 'sway') {
          // rüzgarda sallanan ağaç (rüzgar dalgası haritada soldan sağa ilerler)
          const o = d.ref, sw = Math.sin(time * 1.6 + o.x * 0.7 + d.ph * 0.3) * o.r * 0.12;
          if (o.t === 'pine') pineAt(ctx, o.x, o.y, o.r, T.pine, sw); else treeAt(ctx, o.x, o.y, o.r, T.tree, sw);
          continue;
        }
        if (d.t === 'torch') {
          const f = (d.small ? 0.08 : 0.11) * (0.85 + 0.15 * Math.sin(time * 17 + d.ph) + 0.08 * Math.sin(time * 31 + d.ph * 2));
          ctx.globalAlpha = 0.45; ctx.drawImage(TD.softSprite('#ffb347'), d.x - f * 3, d.y - f * 3 - 0.04, f * 6, f * 6);
          ctx.globalAlpha = 1;
          ctx.fillStyle = '#ff7a1a'; ctx.beginPath(); ctx.moveTo(d.x - f * 0.5, d.y - 0.02); ctx.quadraticCurveTo(d.x + Math.sin(time * 9 + d.ph) * f * 0.4, d.y - f * 2.2, d.x + f * 0.5, d.y - 0.02); ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#ffe08a'; ctx.beginPath(); ctx.moveTo(d.x - f * 0.25, d.y - 0.02); ctx.quadraticCurveTo(d.x, d.y - f * 1.3, d.x + f * 0.25, d.y - 0.02); ctx.closePath(); ctx.fill();
          continue;
        }
        if (d.t === 'blink' || d.t === 'beacon') {
          const on = ((time * 1.2 + d.ph) % 1) < 0.35;
          if (d.t === 'blink') {
            for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + Math.PI / 4; ctx.fillStyle = on ? d.col : '#5a1f1f'; U.circle(ctx, d.x + Math.cos(a) * d.r, d.y + Math.sin(a) * d.r, 0.03); ctx.fill(); }
          } else {
            ctx.fillStyle = on ? '#ff5a5a' : '#6a2a2a'; U.circle(ctx, d.x, d.y, 0.035); ctx.fill();
            if (on) { ctx.globalAlpha = 0.6; ctx.drawImage(TD.softSprite('#ff5a5a'), d.x - 0.12, d.y - 0.12, 0.24, 0.24); ctx.globalAlpha = 1; }
          }
          continue;
        }
        if (d.t === 'mill') {
          const a = time * 0.9 + d.ph;
          ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(a);
          ctx.fillStyle = 'rgba(20,16,10,0.22)';
          for (let k = 0; k < 4; k++) { ctx.rotate(Math.PI / 2); ctx.fillRect(0.06, -0.035 + 0.08, 0.4, 0.07); }
          for (let k = 0; k < 4; k++) {
            ctx.rotate(Math.PI / 2);
            ctx.fillStyle = '#e9dfc8'; ctx.fillRect(0.05, -0.045, 0.42, 0.09);
            ctx.strokeStyle = INK; ctx.lineWidth = 0.018; ctx.strokeRect(0.05, -0.045, 0.42, 0.09);
            ctx.strokeStyle = '#7a5531'; ctx.beginPath(); ctx.moveTo(0.05, 0); ctx.lineTo(0.47, 0); ctx.stroke();
          }
          ctx.restore();
          U.circle(ctx, d.x, d.y, 0.05); U.fillInk(ctx, '#5c3f22', 0.015);
        } else if (d.t === 'turbine') {
          const a = time * 2.2 + d.ph;
          for (let pass = 0; pass < 2; pass++) {
            ctx.save(); ctx.translate(d.x + (pass ? 0 : 0.14), d.y + (pass ? 0 : 0.2)); ctx.rotate(a);
            for (let k = 0; k < 3; k++) {
              ctx.rotate(TAU / 3);
              ctx.beginPath(); ctx.moveTo(0, -0.03); ctx.lineTo(0.5, -0.012); ctx.lineTo(0.5, 0.012); ctx.lineTo(0, 0.03); ctx.closePath();
              if (pass) U.fillInk(ctx, '#f4f5f2', 0.012); else { ctx.fillStyle = 'rgba(20,16,10,0.2)'; ctx.fill(); }
            }
            ctx.restore();
          }
          U.circle(ctx, d.x, d.y, 0.045); U.fillInk(ctx, '#c9ccc6', 0.012);
        } else if (d.t === 'ship') {
          // iniş / kalkış döngüsü (12 sn)
          const ph = (time * 0.083 + d.ph) % 1;
          let alt;
          if (ph < 0.3) alt = 1 - ph / 0.3; else if (ph < 0.6) alt = 0; else if (ph < 0.9) alt = (ph - 0.6) / 0.3; else alt = 1;
          alt = alt * alt;
          if (alt < 0.98) {
            U.shadow(ctx, d.x, d.y, 0.32 * (1 - alt * 0.5), 0.2 * (1 - alt * 0.5), 0.3 * (1 - alt), 0.1 + alt * 0.9, 0.12 + alt * 1.2);
            shipAt(ctx, d.x - alt * 0.3, d.y - alt * 1.6, d.rot, 1 + alt * 0.5, alt > 0.02 ? 1 : 0);
          }
        }
      }
      // Kale: bayrak / çekirdek / hasar dumanı
      const cx = this.castle.x, cy = this.castle.y;
      if (this.key === 'medieval' || this.key === 'modern') {
        const fx = this.key === 'medieval' ? cx + 0.08 : cx + 0.25, fy = this.key === 'medieval' ? cy - 0.05 : cy - 0.35;
        const w = Math.sin(time * 5) * 0.05;
        ctx.strokeStyle = INK; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(fx, fy - 0.38); ctx.stroke();
        ctx.fillStyle = T.flag; ctx.beginPath(); ctx.moveTo(fx, fy - 0.38); ctx.quadraticCurveTo(fx + 0.15, fy - 0.36 + w, fx + 0.3, fy - 0.3 + w); ctx.lineTo(fx, fy - 0.22); ctx.closePath(); ctx.fill();
        ctx.lineWidth = 0.015; ctx.stroke();
        if (this.key === 'modern') {
          const a = time * 1.6;
          ctx.save(); ctx.translate(cx - 0.18, cy - 0.28); ctx.rotate(a);
          U.ellipse(ctx, 0, 0, 0.16, 0.08); U.fillInk(ctx, '#d9dcd6', 0.015);
          ctx.restore();
        }
      } else {
        const p = 0.85 + Math.sin(time * 3) * 0.15;
        ctx.drawImage(TD.softSprite('#7ff3ff'), cx - 0.4 * p, cy - 0.4 * p, 0.8 * p, 0.8 * p);
        U.circle(ctx, cx, cy, 0.12); U.fillInk(ctx, '#e6fbff', 0.02);
      }
      if (livesRatio < 0.5) {
        const n = livesRatio < 0.25 ? 4 : 2;
        for (let k = 0; k < n; k++) {
          const t = (time * 0.6 + k / n) % 1;
          const x = cx - 0.3 + k * 0.25 + Math.sin(time + k) * 0.1, y = cy - 0.2 - t * 1.0;
          ctx.globalAlpha = (1 - t) * 0.6;
          const r = 0.15 + t * 0.35;
          ctx.drawImage(TD.softSprite('#4a4440'), x - r, y - r, r * 2, r * 2);
        }
        if (livesRatio < 0.25) {
          ctx.globalAlpha = 0.85;
          const f = 0.16 + Math.sin(time * 18) * 0.03;
          ctx.drawImage(TD.softSprite('#ff7a1a'), cx - 0.3 - f, cy - 0.3 - f, f * 2, f * 2);
        }
        ctx.globalAlpha = 1;
      }
      // Giriş: uzay çağında açılan yarık
      if (this.key === 'future') {
        const e = this.entry;
        ctx.save(); ctx.translate(Math.max(0.12, e.x - 0.1), e.y); ctx.rotate(e.angle);
        for (let k = 0; k < 3; k++) {
          ctx.strokeStyle = k === 1 ? '#c59cff' : '#5a3f8c'; ctx.lineWidth = 0.05;
          ctx.beginPath(); ctx.ellipse(0, 0, 0.08 + k * 0.04, 0.42 + k * 0.05, 0, time * (1 + k) * 0.6, time * (1 + k) * 0.6 + 4.2); ctx.stroke();
        }
        ctx.fillStyle = 'rgba(30,10,50,0.6)'; U.ellipse(ctx, 0, 0, 0.07, 0.38); ctx.fill();
        ctx.restore();
      }
    }
  }

  /* ---------------------------------------------------------------- Dekor çizicileri */
  /** Konum tabanlı deterministik rastgele: aynı tür iki dekor birebir aynı görünmez. */
  function jr(x, y) { return U.seeded(((x * 1000) | 0) * 73856093 ^ ((y * 1000) | 0) * 19349663); }

  /** Organik ağaç: düzensiz loblu taç, gradyan gölgelendirme, tarama dokusu, parlak lob. */
  function treeAt(ctx, x, y, r, c, sway) {
    const rnd = jr(x, y), sx = sway || 0;
    U.shadow(ctx, x, y, r * 1.08, r * 0.82, 0.3, r * 0.38, r * 0.48);
    // gövde görünümü (taç altında hafif)
    ctx.fillStyle = '#5c3f22'; U.circle(ctx, x + r * 0.12, y + r * 0.2, r * 0.18); ctx.fill();
    x += sx; y += sx * 0.4;
    const n = 6 + ((rnd() * 3) | 0), rot = rnd() * TAU;
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const a0 = rot + (i * TAU) / n, rr = r * (0.82 + rnd() * 0.22);
      const px = x + Math.cos(a0) * rr, py = y + Math.sin(a0) * rr;
      const am = a0 - Math.PI / n, rm = r * (1.08 + rnd() * 0.12);
      if (i === 0) ctx.moveTo(px, py); else ctx.quadraticCurveTo(x + Math.cos(am) * rm, y + Math.sin(am) * rm, px, py);
    }
    ctx.closePath();
    const g = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.05, x, y, r * 1.15);
    g.addColorStop(0, c[2]); g.addColorStop(0.45, c[1]); g.addColorStop(1, c[0]);
    ctx.fillStyle = g; ctx.fill();
    ctx.lineWidth = 0.022; ctx.strokeStyle = INK; ctx.stroke();
    ctx.save(); ctx.clip();
    ctx.strokeStyle = 'rgba(20,30,10,0.18)'; ctx.lineWidth = 0.012; ctx.beginPath();
    for (let k = -r * 2; k < r * 2; k += 0.05) { ctx.moveTo(x + k, y - r * 1.2); ctx.lineTo(x + k + r * 1.1, y + r * 1.2); }
    ctx.stroke(); ctx.restore();
    ctx.beginPath();
    ctx.fillStyle = U.rgba(c[2], 0.85);
    for (let i = 0; i < 2; i++) { U.circle(ctx, x - r * (0.25 + rnd() * 0.2), y - r * (0.25 + rnd() * 0.25), r * (0.16 + rnd() * 0.1)); ctx.fill(); }
  }
  /** Konik çam: katmanlı yıldız dalları (üstten bakış koni hissi), her katman biraz döndürülmüş. */
  function pineAt(ctx, x, y, r, c, sway) {
    const rnd = jr(x, y), sx = sway || 0;
    U.shadow(ctx, x, y, r, r * 0.8, 0.3, r * 0.45, r * 0.6);
    for (let layer = 0; layer < 3; layer++) {
      const lr = r * (1 - layer * 0.3), rot = rnd() * TAU, ox = sx * (layer + 1) * 0.5 - layer * r * 0.06, oy = -layer * r * 0.08;
      ctx.beginPath();
      const n = 14 - layer * 3;
      for (let i = 0; i < n * 2; i++) {
        const a = rot + (i * Math.PI) / n, rr = i % 2 ? lr * (0.55 + rnd() * 0.1) : lr * (0.92 + rnd() * 0.12);
        const px = x + ox + Math.cos(a) * rr, py = y + oy + Math.sin(a) * rr;
        if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py);
      }
      ctx.closePath(); U.fillInk(ctx, c[Math.min(2, layer)], 0.018);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.25)'; U.circle(ctx, x - r * 0.18 + sx * 1.5, y - r * 0.3, r * 0.1); ctx.fill();
  }
  /** Ev: taşan saçaklı çatı + perspektifte görünen ön duvar (pencere, kapı). */
  function houseAt(ctx, d, T) {
    const fh = d.h * 0.32; // ön duvar yüksekliği
    ctx.save(); ctx.translate(d.x + 0.08, d.y + 0.12); ctx.rotate(d.rot);
    ctx.fillStyle = 'rgba(20,16,10,0.3)'; ctx.fillRect(-d.w / 2 - 0.02, -d.h / 2, d.w + 0.04, d.h + fh);
    ctx.restore();
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    // ön duvar (perspektif)
    ctx.fillStyle = '#d9c9a6'; ctx.fillRect(-d.w / 2 + 0.03, d.h / 2 - 0.02, d.w - 0.06, fh);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.018; ctx.strokeRect(-d.w / 2 + 0.03, d.h / 2 - 0.02, d.w - 0.06, fh);
    ctx.fillStyle = '#5c3f22'; ctx.fillRect(-0.03, d.h / 2 + fh * 0.2, 0.06, fh * 0.75);
    ctx.fillStyle = '#ffd77a'; ctx.fillRect(d.w * 0.18, d.h / 2 + fh * 0.25, 0.05, 0.04); ctx.fillRect(-d.w * 0.3, d.h / 2 + fh * 0.25, 0.05, 0.04);
    // taşan çatı
    const roof = d.roof ? T.roof : '#c9a25a', ow = d.w + 0.08, oh = d.h + 0.06;
    ctx.fillStyle = U.shade(roof, 1.15); ctx.beginPath(); ctx.moveTo(-ow / 2, 0); ctx.lineTo(-ow / 2 + 0.04, -oh / 2); ctx.lineTo(ow / 2 - 0.04, -oh / 2); ctx.lineTo(ow / 2, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = U.shade(roof, 0.75); ctx.beginPath(); ctx.moveTo(-ow / 2, 0); ctx.lineTo(ow / 2, 0); ctx.lineTo(ow / 2 - 0.04, oh / 2); ctx.lineTo(-ow / 2 + 0.04, oh / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = U.shade(roof, 0.55); ctx.lineWidth = 0.012; ctx.beginPath();
    for (let x = -ow / 2 + 0.06; x < ow / 2; x += 0.06) { ctx.moveTo(x, -oh / 2 + 0.01); ctx.lineTo(x + 0.01, oh / 2 - 0.01); }
    ctx.stroke();
    ctx.strokeStyle = INK; ctx.lineWidth = 0.022; ctx.beginPath();
    ctx.moveTo(-ow / 2, 0); ctx.lineTo(-ow / 2 + 0.04, -oh / 2); ctx.lineTo(ow / 2 - 0.04, -oh / 2); ctx.lineTo(ow / 2, 0); ctx.lineTo(ow / 2 - 0.04, oh / 2); ctx.lineTo(-ow / 2 + 0.04, oh / 2); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-ow / 2, 0); ctx.lineTo(ow / 2, 0); ctx.stroke();
    ctx.fillStyle = '#6b625a'; ctx.fillRect(d.w * 0.22, -d.h * 0.38, 0.06, 0.07); ctx.strokeRect(d.w * 0.22, -d.h * 0.38, 0.06, 0.07);
    ctx.restore();
  }
  function fieldAt(ctx, d) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    ctx.fillStyle = d.crop ? '#d8bf5e' : '#8e7a45'; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
    ctx.strokeStyle = d.crop ? '#b99b3c' : '#6f5d33'; ctx.lineWidth = 0.03; ctx.beginPath();
    for (let y = -d.h / 2 + 0.06; y < d.h / 2; y += 0.1) { ctx.moveTo(-d.w / 2, y); ctx.lineTo(d.w / 2, y); }
    ctx.stroke();
    ctx.setLineDash([0.05, 0.05]); ctx.strokeStyle = '#6b4a2a'; ctx.lineWidth = 0.025;
    ctx.strokeRect(-d.w / 2 - 0.04, -d.h / 2 - 0.04, d.w + 0.08, d.h + 0.08); ctx.setLineDash([]);
    ctx.restore();
  }
  function buildingAt(ctx, d) {
    const hues = [['#9aa0a6', '#b7bcc1'], ['#a88d72', '#c4ab90'], ['#7f8e9c', '#a2b0bc']];
    const c = hues[d.hue];
    ctx.save(); ctx.translate(d.x + d.tall * 0.35, d.y + d.tall * 0.5); ctx.rotate(d.rot);
    ctx.fillStyle = 'rgba(15,15,15,0.28)'; ctx.fillRect(-d.w / 2, -d.h / 2, d.w, d.h);
    ctx.restore();
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    // perspektifte görünen ön cephe (pencere sıraları)
    const fh = d.tall * 0.35;
    ctx.fillStyle = U.shade(c[0], 0.78); ctx.fillRect(-d.w / 2, d.h / 2, d.w, fh);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.018; ctx.strokeRect(-d.w / 2, d.h / 2, d.w, fh);
    ctx.fillStyle = 'rgba(200,225,240,0.85)';
    for (let wy = d.h / 2 + 0.03; wy < d.h / 2 + fh - 0.04; wy += 0.06) for (let wx = -d.w / 2 + 0.04; wx < d.w / 2 - 0.05; wx += 0.08) ctx.fillRect(wx, wy, 0.045, 0.03);
    ctx.fillStyle = c[0]; ctx.fillRect(-d.w / 2 - 0.02, -d.h / 2 - 0.02, d.w + 0.04, d.h + 0.04);
    ctx.strokeStyle = INK; ctx.lineWidth = 0.022; ctx.strokeRect(-d.w / 2 - 0.02, -d.h / 2 - 0.02, d.w + 0.04, d.h + 0.04);
    ctx.fillStyle = c[1]; ctx.fillRect(-d.w / 2 + 0.05, -d.h / 2 + 0.05, d.w - 0.1, d.h - 0.1);
    ctx.strokeStyle = 'rgba(29,26,23,0.14)'; ctx.lineWidth = 0.01; ctx.beginPath();
    for (let k = -d.w; k < d.w; k += 0.06) { ctx.moveTo(k, -d.h / 2 + 0.05); ctx.lineTo(k + d.h * 0.5, d.h / 2 - 0.05); }
    ctx.save(); ctx.rect(-d.w / 2 + 0.05, -d.h / 2 + 0.05, d.w - 0.1, d.h - 0.1); ctx.clip(); ctx.stroke(); ctx.restore();
    ctx.fillStyle = 'rgba(255,255,255,0.35)'; ctx.fillRect(-d.w / 2 + 0.05, -d.h / 2 + 0.05, d.w - 0.1, 0.025);
    ctx.fillStyle = '#6e7276'; ctx.fillRect(-d.w * 0.3, -d.h * 0.25, 0.1, 0.08); ctx.fillRect(d.w * 0.05, d.h * 0.05, 0.12, 0.09);
    ctx.fillStyle = '#d8dcdf'; ctx.fillRect(d.w * 0.15, -d.h * 0.32, 0.07, 0.07);
    ctx.restore();
  }
  function parkAt(ctx, d, T) {
    ctx.save(); ctx.translate(d.x, d.y); ctx.rotate(d.rot);
    U.roundRect(ctx, -d.w / 2, -d.h / 2, d.w, d.h, 0.18); U.fillInk(ctx, '#86ad5e', 0.025);
    ctx.strokeStyle = '#d6c9a6'; ctx.lineWidth = 0.06; ctx.beginPath(); ctx.moveTo(-d.w / 2 + 0.1, 0); ctx.quadraticCurveTo(0, -d.h * 0.4, d.w / 2 - 0.1, 0); ctx.stroke();
    U.circle(ctx, 0, d.h * 0.12, 0.1); U.fillInk(ctx, '#7fb2d6', 0.015);
    ctx.restore();
    treeAt(ctx, d.x - d.w * 0.3, d.y + d.h * 0.18, 0.15, T.tree);
    treeAt(ctx, d.x + d.w * 0.3, d.y - d.h * 0.15, 0.17, T.tree);
  }
  function skyscraperAt(ctx, d, T) {
    // Uzun düşme gölgesi (yükseklik hissi)
    const ox = d.tall * 0.5, oy = d.tall * 0.7;
    for (let k = 1; k <= 8; k++) {
      ctx.fillStyle = 'rgba(15,8,30,0.085)';
      U.poly(ctx, d.sides, d.r * (1 - k * 0.015), d.rot, d.x + (ox * k) / 8, d.y + (oy * k) / 8); ctx.fill();
    }
    // Kademeli kuleler (tabandan çatıya)
    U.poly(ctx, d.sides, d.r, d.rot, d.x, d.y); U.fillInk(ctx, '#8f9cb0', 0.03);
    U.poly(ctx, d.sides, d.r * 0.82, d.rot, d.x - 0.02, d.y - 0.03); U.fillInk(ctx, '#b4c0d0', 0.02);
    // pencere şeritleri
    ctx.strokeStyle = U.rgba(T.accent, 0.85); ctx.lineWidth = 0.022;
    for (let k = 0; k < d.sides; k++) {
      const a0 = d.rot + (k * TAU) / d.sides, a1 = d.rot + ((k + 1) * TAU) / d.sides;
      const r = d.r * 0.68;
      ctx.beginPath(); ctx.moveTo(d.x - 0.02 + Math.cos(a0) * r, d.y - 0.03 + Math.sin(a0) * r); ctx.lineTo(d.x - 0.02 + Math.cos(a1) * r, d.y - 0.03 + Math.sin(a1) * r); ctx.stroke();
    }
    U.poly(ctx, d.sides, d.r * 0.52, d.rot, d.x - 0.04, d.y - 0.06); U.fillInk(ctx, '#d6dee8', 0.02);
    if (d.pad) {
      ctx.strokeStyle = U.rgba(T.roadMark2, 0.95); ctx.lineWidth = 0.025; U.circle(ctx, d.x - 0.04, d.y - 0.06, d.r * 0.32); ctx.stroke();
    } else {
      ctx.strokeStyle = U.INK; ctx.lineWidth = 0.025; ctx.beginPath(); ctx.moveTo(d.x - 0.04, d.y - 0.06); ctx.lineTo(d.x - 0.16, d.y - 0.3); ctx.stroke();
      ctx.fillStyle = '#ff5a5a'; U.circle(ctx, d.x - 0.16, d.y - 0.3, 0.03); ctx.fill();
    }
  }
  function shipAt(ctx, x, y, rot, s, thrust) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
    if (thrust) { ctx.drawImage(TD.softSprite('#7ff3ff'), -0.42, -0.12, 0.2, 0.24); }
    ctx.beginPath(); ctx.moveTo(0.3, 0); ctx.lineTo(-0.2, 0.22); ctx.lineTo(-0.12, 0); ctx.lineTo(-0.2, -0.22); ctx.closePath();
    U.fillInk(ctx, '#d6dde6', 0.02);
    ctx.fillStyle = '#6e7fa0'; ctx.beginPath(); ctx.moveTo(0.18, 0); ctx.lineTo(-0.1, 0.12); ctx.lineTo(-0.1, -0.12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2fd3c8'; U.ellipse(ctx, 0.1, 0, 0.06, 0.035); ctx.fill();
    ctx.restore();
  }

  GameMap.THEMES = THEMES;
  TD.GameMap = GameMap;
})();
