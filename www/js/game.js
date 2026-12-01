/* =============================================================================
 * game.js — Oyun durumu, sabit adımlı döngü (1x/2x/3x), çağ/stage/cephanelik
 * kurulumu, dalga üretimi, ikili ekonomi (Altın içi + Elmas ödülü),
 * hava desteği, seçim ve çizim orkestrasyonu.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig;

  class Game {
    constructor(canvas, ui) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.ui = ui; ui.game = this;
      this.fx = new TD.Effects();
      this.cam = new TD.Camera(C.world.w, C.world.h);
      this.enemyPool = new TD.Pool(TD.makeEnemy, C.perf.poolSizes.enemies);
      this.projPool = new TD.Pool(TD.makeProjectile, C.perf.poolSizes.projectiles);
      this.enemies = []; this.projectiles = []; this.towers = [];
      this.support = new TD.Support(this);
      this.eraIdx = 0; this.stageIdx = 0; this.arsenalIdx = 0;
      this.era = C.eras[0]; this.arsenal = C.eras[0];
      this.enemyDefs = TD.buildEnemyDefs(this.era);
      this.towerList = []; this.lockedRoles = [];
      this.map = null; this.seed = 1;
      this.state = 'menu'; this.paused = false; this.speed = 1;
      this.time = 0; this.acc = 0; this.lastTs = 0; this.realTime = 0;
      this.gold = 0; this.lives = 0; this.maxLives = 1;
      this.waveNum = 0; this.totalWaves = 0; this.countdown = -1; this.waves = [];
      this.queue = []; this.qi = 0; this.waveAlive = []; this.waveLeft = []; this.wavesCleared = 0;
      this.sel = null; this.bossRef = null;
      this.stats = { kills: 0, goldEarned: 0, leaked: 0, built: 0 };
      this.W = 1; this.H = 1; this.dpr = 1;
      this.loopFire = 0; this.loopBeam = 0; this.loopRamp = 0;
      this.frameAvg = 16; this.workAvg = 0; this.qualityTimer = 0;
      this._p = { x: 0, y: 0 };
      this.hints = new TD.Hints(this);
      this.input = new TD.Input(this, canvas);
      this.fx.onCoinArrive = () => { ui.pulseGold(); TD.Audio.play('coin'); };

      this.setMenuMap(0);
      let rt = 0;
      const onResize = () => { clearTimeout(rt); rt = setTimeout(() => this.resize(), 60); };
      window.addEventListener('resize', onResize);
      window.addEventListener('orientationchange', () => setTimeout(() => this.resize(), 200));
      this._loop = this.loop.bind(this);
      requestAnimationFrame(this._loop);
    }

    /* ------------------------------------------------------------ Kurulum */
    /** Menü arka planı: seçilen çağın rastgele haritası. */
    setMenuMap(eraIdx) {
      this.map = new TD.GameMap(C.eras[eraIdx], ((Math.random() * 0x7fffffff) | 0) + 1);
      this.resize();
    }

    resize() {
      const W = Math.max(1, window.innerWidth), H = Math.max(1, window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, C.perf.maxDpr);
      this.W = W; this.H = H; this.dpr = dpr;
      this.canvas.width = Math.round(W * dpr);
      this.canvas.height = Math.round(H * dpr);
      this.canvas.style.width = W + 'px';
      this.canvas.style.height = H + 'px';
      const top = this.state === 'menu' ? 0 : this.ui.layout(W, H);
      this.cam.fit(0, top, W, H - top);
      this.refreshStatic(true);
      this.ui.updateCoinTarget();
      this.ui.reposition();
    }

    refreshStatic(force) {
      if (!this.map) return;
      const P = C.perf;
      let px = this.cam.s * this.dpr;
      px = Math.min(px, P.staticLayerMaxPx / this.map.w, Math.sqrt(P.staticLayerMaxArea / (this.map.w * this.map.h)));
      if (force || !this.map.cache || Math.abs(px - this.map.cachePx) / this.map.cachePx > 0.12) this.map.renderStatic(px);
    }

    buildWaves(stageIdx) {
      const R = C.stageRules[stageIdx], out = [];
      for (let i = 0; i < R.count; i++) {
        const ti = Math.min(C.waveTemplates.length - 1, R.from + i), tpl = C.waveTemplates[ti];
        out.push({
          tpl: ti, boss: !!tpl.boss,
          groups: tpl.groups.map(function (g) {
            return { type: g.type, count: g.type === 'boss' ? g.count : Math.max(1, Math.round(g.count * R.countMul)), gap: g.gap || 0, at: g.at || 0 };
          }),
        });
      }
      return out;
    }

    /** opts: { era, stage, arsenal, seed? } */
    newGame(o) {
      const M = TD.Meta;
      this.eraIdx = o.era; this.stageIdx = o.stage; this.arsenalIdx = Math.min(o.arsenal, M.maxArsenal(o.era));
      this.era = C.eras[this.eraIdx]; this.arsenal = C.eras[this.arsenalIdx];
      this.seed = o.seed || ((Math.random() * 0x7fffffff) | 0) + 1;
      this.map = new TD.GameMap(this.era, this.seed);
      this.enemyDefs = TD.buildEnemyDefs(this.era);
      this.stageRule = C.stageRules[this.stageIdx];
      this.waves = this.buildWaves(this.stageIdx);
      this.towerList = []; this.lockedRoles = [];
      for (let i = 0; i < C.roleOrder.length; i++) {
        const r = C.roleOrder[i];
        if (M.roleUnlocked(r)) this.towerList.push(this.arsenal.towers[r]); else this.lockedRoles.push(r);
      }
      for (let i = 0; i < this.enemies.length; i++) this.enemyPool.put(this.enemies[i]);
      this.enemies.length = 0;
      for (let i = 0; i < this.projectiles.length; i++) this.projPool.put(this.projectiles[i]);
      this.projectiles.length = 0;
      this.towers.length = 0;
      this.fx.clear();
      const E = C.economy, MU = C.market.upgrades;
      this.gold = Math.round(E.startGold * (this.stageRule.goldMul || 1) * (1 + MU.treasury.perLevel * M.upgradeLevel('treasury')));
      this.lives = this.maxLives = E.startLives + MU.walls.perLevel * M.upgradeLevel('walls');
      this.waveNum = 0; this.totalWaves = this.waves.length;
      this.queue = []; this.qi = 0; this.wavesCleared = 0;
      this.countdown = C.waveTiming.firstDelaySec;
      this.waveAlive = new Array(this.totalWaves + 2).fill(0);
      this.waveLeft = new Array(this.totalWaves + 2).fill(0);
      this.time = 0; this.acc = 0; this.speed = 1; this.paused = false;
      this.sel = null; this.bossRef = null;
      this.stats = { kills: 0, goldEarned: 0, leaked: 0, built: 0 };
      this.support.reset(this.arsenal.support);
      TD.Audio.setEra(this.arsenalIdx);
      M.rememberSelection(this.eraIdx, this.stageIdx, this.arsenalIdx);
      this.state = 'playing';
      this.hints.newGame();
      this.ui.onNewGame();
      this.resize();
    }

    restart() { this.newGame({ era: this.eraIdx, stage: this.stageIdx, arsenal: this.arsenalIdx, seed: this.seed }); }

    /* ------------------------------------------------------------ Döngü */
    loop(ts) {
      requestAnimationFrame(this._loop);
      const w0 = performance.now();
      const now = ts * 0.001;
      let dt = this.lastTs ? now - this.lastTs : 1 / 60;
      this.lastTs = now;
      if (dt > 0.1) dt = 0.1; else if (dt < 0) dt = 0;
      this.realTime += dt;

      const running = this.state === 'playing' && !this.paused;
      if (running) {
        this.acc += dt * this.speed;
        const step = C.perf.fixedStepSec;
        let n = 0;
        while (this.acc >= step && n < C.perf.maxSubSteps) {
          this.update(step);
          this.acc -= step; n++;
          if (this.state !== 'playing') break;
        }
        if (n >= C.perf.maxSubSteps) this.acc = 0;
        TD.Audio.setLoops(this.loopFire, this.loopBeam, this.loopRamp);
      } else {
        TD.Audio.setLoops(0, 0, 0);
      }
      if (!this.paused) this.fx.updateReal(dt);
      this.hints.update(running ? dt : 0);
      this.render();
      this.ui.frame(dt);
      this.trackPerf(dt, performance.now() - w0);
    }

    /** Efekt kalitesini karenin gerçek CPU iş süresine göre ayarlar. */
    trackPerf(dt, workMs) {
      this.frameAvg = this.frameAvg * 0.95 + dt * 1000 * 0.05;
      this.workAvg = this.workAvg * 0.95 + workMs * 0.05;
      this.qualityTimer += dt;
      if (this.qualityTimer > 1.5) {
        this.qualityTimer = 0;
        const q = this.fx.quality;
        if (this.workAvg > 11 && q > 0.4) this.fx.quality = Math.max(0.4, q - 0.2);
        else if (this.workAvg < 6 && q < 1) this.fx.quality = Math.min(1, q + 0.1);
      }
    }

    update(dt) {
      this.time += dt;
      while (this.qi < this.queue.length && this.queue[this.qi].time <= this.time) {
        this.spawnEnemy(this.queue[this.qi]);
        this.qi++;
      }
      if (this.qi >= this.queue.length && this.countdown < 0 && this.waveNum < this.totalWaves) {
        this.countdown = C.waveTiming.betweenDelaySec;
        this.hints.onCountdown();
      }
      if (this.countdown > 0) {
        this.countdown -= dt;
        if (this.countdown <= 0) { this.countdown = -1; this.startWave(false); }
      }

      TD.Combat.updateEnemies(this, dt);
      TD.Combat.updateTowers(this, dt);
      TD.Combat.updateProjectiles(this, dt);
      this.support.update(dt);
      TD.compact(this.enemies, this.enemyPool);
      this.fx.update(dt);

      if (this.lives <= 0) this.endGame(false);
      else if (this.waveNum >= this.totalWaves && this.qi >= this.queue.length && this.enemies.length === 0) this.endGame(true);
    }

    /* ------------------------------------------------------------ Dalgalar */
    startWave(early) {
      if (this.state !== 'playing' || this.waveNum >= this.totalWaves) return;
      if (early) {
        if (!(this.countdown > 0)) return;
        const bonus = this.earlyBonus();
        if (bonus > 0) { this.addGold(bonus); this.ui.toast('Erken dalga bonusu +' + bonus, 'gold'); TD.Audio.play('coin'); }
      }
      this.countdown = -1;
      this.waveNum++;
      const w = this.waves[this.waveNum - 1];
      const t0 = this.time, rest = this.queue.slice(this.qi);
      let count = 0;
      for (let gi = 0; gi < w.groups.length; gi++) {
        const g = w.groups[gi];
        for (let i = 0; i < g.count; i++) {
          // hafif zamanlama sapması: robotik satır-sütun yerine doğal kalabalık
          const jit = i > 0 ? (Math.random() - 0.5) * g.gap * 0.4 : 0;
          rest.push({ time: t0 + g.at + i * g.gap + jit, type: g.type, wave: this.waveNum, tpl: w.tpl });
          count++;
        }
      }
      rest.sort(function (a, b) { return a.time - b.time; });
      this.queue = rest; this.qi = 0;
      this.waveLeft[this.waveNum] = count;
      this.waveAlive[this.waveNum] = 0;
      this.ui.waveBanner(this.waveNum, w);
      TD.Audio.play(w.boss ? 'boss' : 'wave', this.eraIdx);
      if (this.waveNum >= 3 && this.support.used === 0) this.hints.trigger('support');
    }

    earlyBonus() {
      const E = C.economy;
      return this.countdown > 0 ? Math.min(E.earlyCallMaxBonus, Math.floor(this.countdown * E.earlyCallGoldPerSec)) : 0;
    }

    spawnEnemy(q) {
      const e = TD.initEnemy(this.enemyPool.get(), this.enemyDefs[q.type], q.tpl, q.wave, this.map, this.stageRule.hpMul);
      this.enemies.push(e);
      this.waveLeft[q.wave]--;
      this.waveAlive[q.wave]++;
      if (e.cfg.boss) {
        this.bossRef = e;
        this.ui.showBoss(e);
        this.fx.shake(C.fx.shake.bossSpawn);
        TD.Haptics.impact('medium');
      }
      this.hints.onSpawn(q.type);
    }

    spawnProjectile() {
      const p = this.projPool.get();
      p.active = true;
      this.projectiles.push(p);
      return p;
    }

    killEnemy(e) {
      if (!e.active) return;
      e.active = false;
      this.addGold(this.goldBoost() ? e.gold * 2 : e.gold);
      this.stats.kills++;
      const big = e.radius >= 0.3;
      this.fx.burst(e.x, e.y, e.cfg.color, e.cfg.boss ? 40 : 6 + e.radius * 20, 3 + e.radius * 6, 0.5, 0.08 + e.radius * 0.2);
      this.fx.smoke(e.x, e.y, e.radius * 1.6, 0.7, '#6b6358');
      this.fx.text(e.x, e.y, '+' + e.gold, '#f2c14e', big ? 14 : 12);
      const p = this.cam.w2s(e.x, e.y, this._p);
      this.fx.coin(p.x, p.y);
      TD.Audio.play('death', this.eraIdx);
      if (e.cfg.boss) {
        this.fx.explosion(e.x, e.y, 2.0, 'boss', true);
        this.fx.explosion(e.x + 0.4, e.y - 0.3, 1.1, 'boss', true);
        this.fx.shake(C.fx.shake.bossDeath);
        TD.Haptics.impact('heavy');
        TD.Audio.play('bigBoom', this.eraIdx);
        this.bossRef = null;
        this.ui.hideBoss();
        this.ui.toast(e.cfg.name.toLocaleUpperCase('tr-TR') + ' YOK EDİLDİ!', 'big');
      } else if (big) {
        this.fx.shake(C.fx.shake.bigKill);
        this.fx.decal(e.x, e.y, e.radius * 0.8, '#3a2e22', 4, 0.35);
      }
      this.onEnemyRemoved(e);
    }

    leakEnemy(e) {
      if (!e.active) return;
      e.active = false;
      this.lives = Math.max(0, this.lives - e.lives);
      this.stats.leaked++;
      this.fx.shake(C.fx.shake.leak);
      this.fx.burst(this.map.end.x, this.map.end.y, '#c8463d', 12, 4, 0.5, 0.12);
      this.fx.ring(this.map.end.x, this.map.end.y, 0.2, 1.0, 0.4, '#c8463d', 0.06);
      TD.Haptics.impact('medium');
      TD.Audio.play('leak');
      this.ui.flashDamage();
      if (e.cfg.boss) { this.bossRef = null; this.ui.hideBoss(); }
      this.hints.onLeak(e.type);
      this.onEnemyRemoved(e);
    }

    onEnemyRemoved(e) {
      const w = e.wave;
      this.waveAlive[w]--;
      if (this.waveAlive[w] <= 0 && this.waveLeft[w] <= 0 && this.lives > 0) {
        const E = C.economy;
        const bonus = Math.round((E.waveClearBonusBase + E.waveClearBonusPerWave * w) * this.era.goldMul);
        this.addGold(bonus);
        this.wavesCleared++;
        if (this.goldBoost()) { TD.Meta.consumeGoldBoostWave(); if (!this.goldBoost()) this.ui.toast('2x altın bonusu sona erdi', 'gold'); }
        this.ui.toast('Dalga ' + w + ' temizlendi  +' + bonus, 'gold');
      }
    }

    onEnemyAbility(e, ab) {
      const r2 = ab.radius * ab.radius;
      let hit = 0;
      for (let i = 0; i < this.towers.length; i++) {
        const t = this.towers[i];
        if (U.dist2(t.x, t.y, e.x, e.y) <= r2) { t.disabled = ab.disableSec; hit++; }
      }
      const col = this.eraIdx === 0 ? '#b07bff' : this.eraIdx === 1 ? '#7fc8ff' : '#7ff3ff';
      this.fx.ring(e.x, e.y, 0.3, ab.radius, 0.6, col, 0.09);
      this.fx.ring(e.x, e.y, 0.1, ab.radius * 0.8, 0.45, '#ffffff', 0.04);
      this.fx.puff(e.x, e.y, ab.radius * 0.7, col, 0.35, 0.2);
      this.fx.shake(C.fx.shake.ability);
      TD.Audio.play('ability', this.eraIdx);
      TD.Haptics.impact('medium');
      if (hit) { this.hints.trigger('ability'); this.ui.toast(e.cfg.abilityName + '! ' + hit + ' kule sustu', 'bad'); }
    }

    onShieldBreak(e) {
      this.fx.ring(e.x, e.y, e.radius, e.radius * 2.4, 0.45, e.cfg.shieldColor || '#7fc8ff', 0.07);
      this.fx.burst(e.x, e.y, e.cfg.shieldColor || '#7fc8ff', 18, 5, 0.5, 0.1);
      this.fx.text(e.x, e.y - e.radius, 'KALKAN KIRILDI', '#bfefff', 13);
      TD.Audio.play('shieldBreak');
      TD.Haptics.impact('medium');
    }

    addGold(n) { this.gold += n; this.stats.goldEarned += n; }
    /** Yeni Kahraman Paketi: kalan dalga sayısı kadar öldürme altını 2x. */
    goldBoost() { return TD.Meta.data.goldBoostWaves > 0; }

    endGame(win) {
      if (this.state !== 'playing') return;
      this.state = win ? 'won' : 'lost';
      this.select(null);
      this.support.cancel();
      this.ui.hideBoss();
      this.hints.queue.length = 0;
      this.hints.hide(true);
      const M = TD.Meta, D = C.diamonds;
      const cleared = win ? this.totalWaves : this.wavesCleared;
      // Elmas dökümü: dalga bonusu + stage ödülü + ilk tamamlama bonusu, sonra Rebirth/paket çarpanı
      const mul = M.diamondMul();
      const waveDia = D.perWaveCleared * cleared;
      let stageDia = 0, firstDia = 0, res = null;
      if (win) {
        res = M.completeStage(this.eraIdx, this.stageIdx);
        stageDia = D.stageClear[this.stageIdx] * this.era.diamondMul;
        if (res.first) firstDia = stageDia * (D.firstClearMul - 1);
      }
      const dia = M.addDiamonds((waveDia + stageDia + firstDia) * mul);
      const breakdown = { wave: Math.round(waveDia * mul), stage: Math.round(stageDia * mul), first: Math.round(firstDia * mul), mul: mul };
      // Kişisel rekor (sıralama skoru: dalga → öldürme → can → altın)
      const run = { waves: cleared, kills: this.stats.kills, lives: this.lives, gold: this.stats.goldEarned, stage: this.stageIdx + 1, win: win, ts: Date.now() };
      const newRecord = M.recordRun(this.eraIdx, run);
      M.recordBest(this.eraIdx, this.stageIdx, cleared);
      TD.Audio.play(win ? 'victory' : 'defeat');
      if (!win) { this.fx.shake(C.fx.shake.defeat); TD.Haptics.impact('heavy'); }
      const s = this.stats;
      const nextStage = this.stageIdx + 1 < C.stageRules.length && M.stageUnlocked(this.eraIdx, this.stageIdx + 1) ? this.stageIdx + 1 : -1;
      const summary = {
        win: win, wave: this.waveNum, total: this.totalWaves, cleared: cleared, kills: s.kills, leaked: s.leaked,
        gold: s.goldEarned, built: s.built, lives: this.lives, minutes: this.time / 60,
        diamonds: dia, breakdown: breakdown, newRecord: newRecord, era: this.eraIdx, first: res ? res.first : false, eraUnlocked: res ? res.eraUnlockedNow : null,
        eraCompleted: win && this.stageIdx === C.stageRules.length - 1,
        nextStage: nextStage, canRebirth: M.canRebirth(),
      };
      setTimeout(() => this.ui.showEnd(summary), 1100);
    }

    /* ------------------------------------------------------------ Oyuncu eylemleri */
    select(sel) { this.sel = sel; this.ui.onSelect(sel); }

    towerCost(id) { return C.towers[id].levels[0].cost; }
    upgradeCost(t) {
      if (t.level >= t.maxLevel) return 0;
      const k = 1 - C.market.upgrades.engineering.perLevel * TD.Meta.upgradeLevel('engineering');
      return Math.round(t.cfg.levels[t.level + 1].cost * k);
    }

    _placeTower(type, slot, cost) {
      const t = new TD.Tower(type, slot);
      t.lastBuyTime = this.time; t.lastCost = cost; t.invested = cost; t.showRange = 1.6;
      slot.tower = t;
      this.towers.push(t);
      this.stats.built++;
      this.fx.ring(t.x, t.y, 0.1, 0.75, 0.4, t.cfg.accent, 0.05);
      this.fx.smoke(t.x, t.y, 0.5, 0.7, '#cfc6b8');
      this.fx.debris(t.x, t.y, '#8a7a62', 6, 2);
      TD.Audio.play('build', t.era);
      TD.Haptics.impact('light');
      return t;
    }

    build(type) {
      const slot = this.sel && this.sel.slot;
      if (!slot || slot.tower || this.state !== 'playing') return false;
      const cost = this.towerCost(type);
      if (this.gold < cost) { TD.Audio.play('error'); this.ui.toast('Yetersiz altın', 'bad'); return false; }
      this.gold -= cost;
      this._placeTower(type, slot, cost);
      this.select(null);
      this.hints.onBuild(this.towers.length);
      return true;
    }

    /** Kuleyi aynı platformda başka bir kuleyle değiştirir (satış değeri düşülür). */
    replaceCost(t, type) { return this.towerCost(type) - this.sellValue(t); }
    replace(t, type) {
      if (!t || t.type === type || this.state !== 'playing') return false;
      const net = this.replaceCost(t, type);
      if (this.gold < net) { TD.Audio.play('error'); this.ui.toast('Yetersiz altın', 'bad'); return false; }
      this.gold -= net;
      const slot = t.slot, mode = t.mode;
      const i = this.towers.indexOf(t);
      if (i !== -1) this.towers.splice(i, 1);
      slot.tower = null;
      const nt = this._placeTower(type, slot, this.towerCost(type));
      nt.mode = mode;
      this.select({ tower: nt, slot: slot });
      return true;
    }

    upgrade(t) {
      if (!t || t.level >= t.maxLevel || this.state !== 'playing') return false;
      const cost = this.upgradeCost(t);
      if (this.gold < cost) { TD.Audio.play('error'); this.ui.toast('Yetersiz altın', 'bad'); return false; }
      this.gold -= cost;
      t.level++;
      t.stats = t.cfg.levels[t.level];
      t.invested += cost; t.lastCost = cost; t.lastBuyTime = this.time;
      this.fx.ring(t.x, t.y, 0.2, t.stats.range, 0.5, t.cfg.accent, 0.045);
      this.fx.burst(t.x, t.y, t.cfg.accent, 12, 3, 0.45, 0.08);
      TD.Audio.play('upgrade');
      TD.Haptics.impact('light');
      this.ui.onSelect(this.sel);
      return true;
    }

    sellValue(t) {
      const E = C.economy;
      if (this.time - t.lastBuyTime <= E.undoRefundWindowSec) return Math.floor((t.invested - t.lastCost) * E.sellRefundRate) + t.lastCost;
      return Math.floor(t.invested * E.sellRefundRate);
    }

    sell(t) {
      if (!t || this.state !== 'playing') return;
      const v = this.sellValue(t);
      this.gold += v;
      t.slot.tower = null;
      const i = this.towers.indexOf(t);
      if (i !== -1) this.towers.splice(i, 1);
      this.fx.smoke(t.x, t.y, 0.5, 0.8, '#cfc6b8');
      this.fx.text(t.x, t.y, '+' + v, '#f2c14e', 14);
      const p = this.cam.w2s(t.x, t.y, this._p);
      this.fx.coin(p.x, p.y);
      TD.Audio.play('sell');
      this.select(null);
    }

    setMode(t, mode) {
      if (!t) return;
      t.mode = mode;
      t.target = null; t.targetUid = 0; t.retarget = 0; t.lockTime = 0;
    }

    setSpeed(s) { this.speed = s; }

    setPaused(p) {
      if (this.state !== 'playing') { this.paused = false; return; }
      this.paused = !!p;
      if (this.paused) { this.select(null); this.support.cancel(); }
    }

    onTap(sx, sy) {
      if (this.state !== 'playing' || this.paused) return;
      const w = this.cam.s2w(sx, sy, this._p);
      const wx = w.x, wy = w.y;
      if (this.support.arming) {
        if (wx >= 0 && wy >= 0 && wx <= this.map.w && wy <= this.map.h) this.support.fire(wx, wy);
        else this.support.cancel();
        return;
      }
      const slot = this.map.getSlot(wx, wy);
      if (slot) {
        TD.Audio.play('click');
        if (this.sel && this.sel.slot === slot) { this.select(null); return; }
        this.select(slot.tower ? { tower: slot.tower, slot: slot } : { slot: slot });
        return;
      }
      let best = null, bd = Infinity;
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.active) continue;
        const d2 = U.dist2(e.x, e.y, wx, wy), rr = e.radius + 0.35;
        if (d2 < rr * rr && d2 < bd) { bd = d2; best = e; }
      }
      if (best) { this.ui.showEnemyInfo(best); return; }
      this.select(null);
    }

    /* ------------------------------------------------------------ Çizim */
    render() {
      const ctx = this.ctx, dpr = this.dpr, cam = this.cam, map = this.map;
      if (!map) return;
      const time = this.realTime;
      cam.shx = this.fx.shakeX; cam.shy = this.fx.shakeY;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = map.theme.outside;
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      cam.apply(ctx, dpr);
      map.drawStatic(ctx);
      map.drawDynamic(ctx, time, this.state === 'menu' ? 1 : this.lives / this.maxLives);
      if (this.state === 'menu') return;

      this.fx.drawGround(ctx);
      const sel = this.sel;
      if (sel && sel.slot && !sel.tower) TD.Render.slotHighlight(ctx, sel.slot, time);
      for (let i = 0; i < this.towers.length; i++) {
        const t = this.towers[i];
        if (t.showRange > 0 && (!sel || sel.tower !== t)) TD.Render.range(ctx, t.x, t.y, t.stats.range, t.cfg.accent, Math.min(1, t.showRange));
      }
      if (sel && sel.tower) TD.Render.range(ctx, sel.tower.x, sel.tower.y, sel.tower.stats.range, sel.tower.cfg.accent, 1);
      this.support.drawGround(ctx, time);

      TD.Render.towers(ctx, this.towers, time);
      TD.Render.enemies(ctx, this.enemies, time);
      TD.Render.projectiles(ctx, this.projectiles);
      TD.Render.beams(ctx, this.towers, time);
      this.fx.drawWorld(ctx);
      this.support.drawAir(ctx, time);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      TD.Render.bars(ctx, this.enemies, cam);
      this.fx.drawScreen(ctx, cam);
    }
  }

  TD.Game = Game;
})();
