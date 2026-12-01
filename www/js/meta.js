/* =============================================================================
 * meta.js — Kalıcı ilerleme (localStorage): Elmas, Market açılımları,
 * destek geliştirmeleri, çağ/stage kilitleri ve Rebirth seviyesi.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, C = window.GameConfig;
  const KEY = 'save';
  const ERAS = C.eras.length, STAGES = C.stageRules.length;

  function fresh() {
    const cleared = [], best = [];
    for (let e = 0; e < ERAS; e++) {
      cleared.push(new Array(STAGES).fill(false));
      best.push(new Array(STAGES).fill(0));
    }
    const upgrades = {};
    C.market.upgradeOrder.forEach(function (k) { upgrades[k] = 0; });
    return {
      v: 2, diamonds: C.diamonds.starting, rebirth: 0, eraUnlocked: 0,
      cleared: cleared, best: best, everCleared: cleared.map(function (r) { return r.slice(); }),
      roles: { gun: true, fire: false, beam: false, slow: false, blast: false },
      upgrades: upgrades, lifetimeDiamonds: 0, lastEra: 0, lastStage: 0, lastArsenal: 0,
      // Mağaza
      bundles: {}, supportCharges: 0, goldBoostWaves: 0, rebirthBonus: 0, title: '', purchasedDiamonds: 0,
      bestScore: new Array(ERAS).fill(0), bestRun: new Array(ERAS).fill(null),
    };
  }

  /** Bozuk/eski kayıtları güvenle onar. */
  function sanitize(d) {
    const f = fresh();
    if (!d || typeof d !== 'object' || d.v !== 2) return f;
    const n = function (v, def) { return typeof v === 'number' && isFinite(v) ? v : def; };
    f.diamonds = Math.max(0, Math.floor(n(d.diamonds, f.diamonds)));
    f.rebirth = Math.max(0, Math.min(C.rebirth.maxLevel, Math.floor(n(d.rebirth, 0))));
    f.eraUnlocked = Math.max(0, Math.min(ERAS - 1, Math.floor(n(d.eraUnlocked, 0))));
    f.lifetimeDiamonds = Math.max(0, n(d.lifetimeDiamonds, 0));
    for (let e = 0; e < ERAS; e++) {
      for (let s = 0; s < STAGES; s++) {
        f.cleared[e][s] = !!(d.cleared && d.cleared[e] && d.cleared[e][s]);
        f.everCleared[e][s] = !!(d.everCleared && d.everCleared[e] && d.everCleared[e][s]);
        f.best[e][s] = Math.max(0, n(d.best && d.best[e] && d.best[e][s], 0));
      }
    }
    for (const r in f.roles) if (d.roles && d.roles[r]) f.roles[r] = true;
    f.roles.gun = true;
    for (const k in f.upgrades) {
      const max = C.market.upgrades[k].costs.length;
      f.upgrades[k] = Math.max(0, Math.min(max, Math.floor(n(d.upgrades && d.upgrades[k], 0))));
    }
    f.lastEra = Math.max(0, Math.min(ERAS - 1, n(d.lastEra, 0)));
    f.lastStage = Math.max(0, Math.min(STAGES - 1, n(d.lastStage, 0)));
    f.lastArsenal = Math.max(0, Math.min(ERAS - 1, n(d.lastArsenal, 0)));
    if (d.bundles && typeof d.bundles === 'object') for (const k in d.bundles) if (d.bundles[k]) f.bundles[k] = true;
    f.supportCharges = Math.max(0, Math.floor(n(d.supportCharges, 0)));
    f.goldBoostWaves = Math.max(0, Math.floor(n(d.goldBoostWaves, 0)));
    f.rebirthBonus = Math.max(0, n(d.rebirthBonus, 0));
    f.title = typeof d.title === 'string' ? d.title.slice(0, 20) : '';
    f.purchasedDiamonds = Math.max(0, n(d.purchasedDiamonds, 0));
    for (let e = 0; e < ERAS; e++) {
      f.bestScore[e] = Math.max(0, n(d.bestScore && d.bestScore[e], 0));
      f.bestRun[e] = d.bestRun && d.bestRun[e] && typeof d.bestRun[e] === 'object' ? d.bestRun[e] : null;
    }
    return f;
  }

  const Meta = {
    data: null,
    load() { this.data = sanitize(TD.Store.get(KEY, null)); this.save(); return this.data; },
    save() { TD.Store.set(KEY, this.data); },

    get diamonds() { return this.data.diamonds; },
    get rebirth() { return this.data.rebirth; },

    roleUnlocked(role) { return role === 'gun' || !!this.data.roles[role]; },
    eraUnlocked(e) { return e <= this.data.eraUnlocked; },
    stageUnlocked(e, s) { return this.eraUnlocked(e) && (s === 0 || this.data.cleared[e][s - 1]); },
    stageCleared(e, s) { return !!this.data.cleared[e][s]; },
    eraCompleted(e) { return !!this.data.cleared[e][STAGES - 1]; },
    eraStars(e) { let n = 0; for (let s = 0; s < STAGES; s++) if (this.data.cleared[e][s]) n++; return n; },
    allErasCompleted() { for (let e = 0; e < ERAS; e++) if (!this.eraCompleted(e)) return false; return true; },
    canRebirth() { return this.allErasCompleted() && this.data.rebirth < C.rebirth.maxLevel; },
    /** Bu çağda kullanılabilecek en ileri cephanelik (Rebirth 1: 1000→2000, Rebirth 2: 1000/2000→3000). */
    maxArsenal(e) { return Math.max(e, Math.min(ERAS - 1, this.data.rebirth)); },
    upgradeLevel(id) { return this.data.upgrades[id] | 0; },
    diamondMul() { return 1 + this.data.rebirth * C.rebirth.diamondBonusPerLevel + this.data.rebirthBonus; },

    /* ------------------------------------------------------------ Mağaza */
    ownsBundle(id) { return !!this.data.bundles[id]; },
    /** IAP doğrulandıktan sonra çağrılır (iap.js). Ürünün içeriğini hesaba işler. */
    grantProduct(id) {
      const S = C.store, d = this.data;
      const pack = S.diamondPacks.find(function (p) { return p.id === id; });
      if (pack) {
        const n = pack.diamonds + pack.bonus;
        d.diamonds += n; d.purchasedDiamonds += n;
        this.save();
        return { diamonds: n };
      }
      const b = S.bundles.find(function (x) { return x.id === id; });
      if (!b || d.bundles[id]) return null;
      const g = b.grants;
      d.bundles[id] = true;
      if (g.diamonds) { d.diamonds += g.diamonds; d.purchasedDiamonds += g.diamonds; }
      if (g.roles === 'all') { for (const r in d.roles) d.roles[r] = true; }
      else if (g.roles) g.roles.forEach(function (r) { d.roles[r] = true; });
      if (g.supportCharges) d.supportCharges += g.supportCharges;
      if (g.goldBoostWaves) d.goldBoostWaves += g.goldBoostWaves;
      if (g.rebirthBonus) d.rebirthBonus += g.rebirthBonus;
      if (g.title) d.title = g.title;
      this.save();
      return { bundle: b };
    },
    useSupportCharge() { if (this.data.supportCharges <= 0) return false; this.data.supportCharges--; this.save(); return true; },
    consumeGoldBoostWave() { if (this.data.goldBoostWaves > 0) { this.data.goldBoostWaves--; this.save(); } },

    /** Sıralama skoru: dalga → öldürme → kalan can → altın (tek sayıda, öncelik sırasıyla). */
    scoreOf(r) {
      return r.waves * 1e12 + Math.min(r.kills, 99999) * 1e7 + Math.min(r.lives, 99) * 1e5 + Math.min(r.gold, 99999);
    },
    /** Çağ için kişisel rekoru günceller; yeni rekorsa true. */
    recordRun(e, r) {
      const s = this.scoreOf(r);
      if (s > this.data.bestScore[e]) { this.data.bestScore[e] = s; this.data.bestRun[e] = r; this.save(); return true; }
      return false;
    },
    titleTag() {
      const t = [];
      if (this.data.rebirth > 0) t.push('R' + this.data.rebirth);
      if (this.data.title) t.push(this.data.title);
      return t;
    },

    addDiamonds(n) {
      n = Math.max(0, Math.round(n));
      this.data.diamonds += n; this.data.lifetimeDiamonds += n;
      this.save();
      return n;
    },
    spend(n) {
      if (this.data.diamonds < n) return false;
      this.data.diamonds -= n; this.save();
      return true;
    },

    roleCost(role) { return C.market.roles[role] || 0; },
    buyRole(role) {
      if (this.roleUnlocked(role)) return false;
      if (!this.spend(this.roleCost(role))) return false;
      this.data.roles[role] = true; this.save();
      return true;
    },
    upgradeCost(id) {
      const u = C.market.upgrades[id], lv = this.upgradeLevel(id);
      return lv < u.costs.length ? u.costs[lv] : null;
    },
    buyUpgrade(id) {
      const cost = this.upgradeCost(id);
      if (cost == null || !this.spend(cost)) return false;
      this.data.upgrades[id]++; this.save();
      return true;
    },

    recordBest(e, s, waves) { if (waves > this.data.best[e][s]) { this.data.best[e][s] = waves; this.save(); } },

    /** Stage tamamlandı. { first, eraUnlockedNow } döner. */
    completeStage(e, s) {
      const first = !this.data.cleared[e][s];
      const firstEver = !this.data.everCleared[e][s];
      this.data.cleared[e][s] = true;
      this.data.everCleared[e][s] = true;
      let eraUnlockedNow = null;
      if (s === STAGES - 1 && e === this.data.eraUnlocked && e < ERAS - 1) {
        this.data.eraUnlocked = e + 1;
        eraUnlockedNow = e + 1;
      }
      this.save();
      return { first: first, firstEver: firstEver, eraUnlockedNow: eraUnlockedNow };
    },

    /** Rebirth: seviye artar; çağ ilerlemesi sıfırlanır, elmas/market/geliştirmeler korunur. */
    doRebirth() {
      if (!this.canRebirth()) return null;
      const lv = this.data.rebirth;
      const bonus = C.rebirth.bonusDiamonds[lv] || 0;
      this.data.rebirth = lv + 1;
      if (C.rebirth.resetProgress) {
        this.data.eraUnlocked = 0;
        for (let e = 0; e < ERAS; e++) this.data.cleared[e].fill(false);
      }
      this.data.diamonds += bonus; this.data.lifetimeDiamonds += bonus;
      this.save();
      return { level: this.data.rebirth, bonus: bonus };
    },

    rememberSelection(e, s, a) { this.data.lastEra = e; this.data.lastStage = s; this.data.lastArsenal = a; this.save(); },

    /** İlerlemeyi sıfırlar; gerçek parayla alınanlar (paketler, ünvan, elmas bakiyesi, paket kuleleri) korunur. */
    resetAll() {
      const old = this.data, f = fresh();
      f.bundles = old.bundles; f.title = old.title; f.rebirthBonus = old.rebirthBonus;
      f.diamonds = Math.max(f.diamonds, old.diamonds); f.purchasedDiamonds = old.purchasedDiamonds;
      f.supportCharges = old.supportCharges; f.goldBoostWaves = old.goldBoostWaves;
      for (const id in old.bundles) {
        const b = C.store.bundles.find(function (x) { return x.id === id; });
        if (!b) continue;
        if (b.grants.roles === 'all') for (const r in f.roles) f.roles[r] = true;
        else if (b.grants.roles) b.grants.roles.forEach(function (r) { f.roles[r] = true; });
      }
      this.data = f; this.save();
    },

    /** Konsoldan test kolaylığı: TD.Meta.debug({ diamonds: 500, eraUnlocked: 2 }) */
    debug(o) {
      o = o || {};
      if (o.diamonds != null) this.data.diamonds = o.diamonds;
      if (o.eraUnlocked != null) this.data.eraUnlocked = o.eraUnlocked;
      if (o.rebirth != null) this.data.rebirth = o.rebirth;
      if (o.allRoles) for (const r in this.data.roles) this.data.roles[r] = true;
      if (o.clearAll) for (let e = 0; e < ERAS; e++) this.data.cleared[e].fill(true);
      this.save();
      return this.data;
    },
  };

  TD.Meta = Meta;
})();
