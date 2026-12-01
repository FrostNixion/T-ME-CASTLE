/* =============================================================================
 * entities.js — Düşman/mermi fabrikaları (havuz için), Kule sınıfı ve savaş
 * mantığı: hedefleme modları, zayıflık matrisi, zırh, kalkan, DoT, yavaşlatma,
 * sersemletme, can yenileme, boss yeteneği (uyarı halkalı), balistik gülle,
 * güdümlü füze/torpido ve alan hasarı. Çağa özel efekt ve ses seçimi.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig, TAU = U.TAU;
  const BULLET = 0, ROCKET = 1;
  const S = { x: 0, y: 0, seg: 0, angle: 0, px: 0, py: 0 };
  const BLAST_STYLE = { ball: 'cannon', missile: 'missile', torpedo: 'photon' };
  let UID = 1;

  /* --------------------------------------------------------------- Fabrikalar */
  TD.makeEnemy = function () {
    return {
      active: false, uid: 0, type: '', cfg: null,
      hp: 0, maxHp: 0, shield: 0, maxShield: 0, shieldDelay: 0,
      dist: 0, seg: 0, x: 0, y: 0, angle: 0, lateral: 0,
      slowMul: 1, slowTimer: 0, slowApplied: 1, slowDurApplied: 0, stunTimer: 0,
      burnTimer: 0, burnDps: 0, antiRegenTimer: 0, regen: 0, armor: 0,
      gold: 0, lives: 0, radius: 0, t: 0, anim: 0, hitFlash: 0, abilityTimer: 0,
      wave: 0, fxTimer: 0, ricoTimer: 0, regenFx: 0,
      vs: 1, va: 0, col: '', spdMul: 1, turn: 0, dmgFx: 0,
    };
  };

  /** Çağa özel düşman tanımlarını (arketip + görünüm + çağ ölçeği) birleştirir. */
  TD.buildEnemyDefs = function (era) {
    const out = {};
    for (const id in C.archetypes) {
      const a = C.archetypes[id], skin = era.enemies[id];
      const d = {};
      for (const k in a) d[k] = a[k];
      for (const k in skin) d[k] = skin[k];
      d.id = id;
      d.armor = (a.armor || 0) * era.armorMul;
      d.eraHpMul = era.hpMul; d.eraGoldMul = era.goldMul;
      d._fill = null;
      out[id] = d;
    }
    return out;
  };

  TD.initEnemy = function (e, def, tplIndex, wave, map, stageHpMul) {
    const W = C.waveTiming;
    const hpMul = (1 + W.hpGrowthPerWave * tplIndex) * stageHpMul * def.eraHpMul;
    e.active = true; e.uid = UID++; e.type = def.id; e.cfg = def;
    e.maxHp = e.hp = Math.round(def.hp * hpMul);
    e.maxShield = e.shield = Math.round((def.shield || 0) * hpMul);
    e.shieldDelay = 0;
    e.dist = 0; e.seg = 0;
    e.slowMul = 1; e.slowTimer = 0; e.slowApplied = 1; e.slowDurApplied = 0; e.stunTimer = 0;
    e.burnTimer = 0; e.burnDps = 0; e.antiRegenTimer = 0;
    e.regen = (def.regen || 0) * hpMul;
    e.armor = def.armor || 0;
    e.gold = Math.max(1, Math.round(def.gold * def.eraGoldMul * (1 + W.goldGrowthPerWave * tplIndex)));
    e.lives = def.lives; e.radius = def.radius;
    e.t = Math.random() * 10; e.anim = Math.random() * 6; e.hitFlash = 0;
    e.abilityTimer = def.ability ? def.ability.cooldownSec * 0.8 : 0;
    e.wave = wave; e.fxTimer = 0; e.ricoTimer = 0; e.regenFx = 0;
    e.lateral = def.boss ? 0 : (Math.random() * 2 - 1) * C.combat.enemyLateralSpread;
    // Tekil varyasyon: iki aynı tür düşman birebir aynı görünmez/hareket etmez
    e.vs = def.boss ? 1 : 0.9 + Math.random() * 0.2;
    e.va = (Math.random() - 0.5) * 0.17;
    e.col = TD.U.shade(def.color, 0.9 + Math.random() * 0.2);
    e.spdMul = def.boss ? 1 : 0.95 + Math.random() * 0.1;
    e.turn = 0; e.dmgFx = 0;
    map.sample(0, 0, S);
    e.seg = S.seg; e.angle = S.angle;
    e.x = S.x + S.px * e.lateral; e.y = S.y + S.py * e.lateral;
    return e;
  };

  TD.makeProjectile = function () {
    return {
      active: false, kind: 0, style: '', x: 0, y: 0, vx: 0, vy: 0, speed: 0, maxSpeed: 0, angle: 0, turn: 0,
      target: null, targetUid: 0, tx: 0, ty: 0, damage: 0, dtype: '', splash: 0, homing: true,
      life: 0, age: 0, color: '#fff', trail: 0, dist0: 1, travel: 0, era: 0,
    };
  };

  /* --------------------------------------------------------------- Kule */
  class Tower {
    constructor(type, slot) {
      this.id = UID++;
      this.type = type;
      this.cfg = C.towers[type];
      this.role = this.cfg.role; this.era = this.cfg.era;
      this.level = 0;
      this.stats = this.cfg.levels[0];
      this.slot = slot; this.x = slot.x; this.y = slot.y;
      this.angle = -Math.PI / 2;
      this.cooldown = 0; this.retarget = 0;
      this.target = null; this.targetUid = 0;
      this.mode = 'first';
      this.invested = 0; this.lastCost = 0; this.lastBuyTime = 0;
      this.disabled = 0; this.lockTime = 0; this.ramp = 1; this.beamOn = false;
      this.recoil = 0; this.pulse = 0; this.fxTimer = 0; this.spin = 0; this.barrel = 0;
      this.firing = false; this.showRange = 0;
      this.arcT = [null, null, null, null]; this.arcN = 0;
      this.heat = 0;
    }
    get maxLevel() { return this.cfg.levels.length - 1; }
  }
  TD.Tower = Tower;

  function valid(e, uid) { return !!e && e.active && e.uid === uid; }
  function inRange(t, e, range) {
    const r = range + e.radius * 0.6;
    return U.dist2(t.x, t.y, e.x, e.y) <= r * r;
  }

  /* --------------------------------------------------------------- Savaş */
  const Combat = {
    BULLET: BULLET, ROCKET: ROCKET,

    /** Bu kulenin bu düşmana etkinliği (Anti-Zırh hedefleme modu için). */
    effectiveness(t, e) {
      const type = t.cfg.damageType, cfg = e.cfg;
      if (cfg.executeBy && cfg.executeBy.indexOf(type) !== -1) return 100;
      let m = cfg.mult[type] != null ? cfg.mult[type] : 1;
      if (type === 'physical' && e.armor > 0) {
        const d = t.stats.damage || 10;
        m = Math.max(d * m - e.armor, d * m * C.combat.armorMinDamageFraction) / d;
      }
      if (e.shield > 0 && cfg.shieldMult) m *= cfg.shieldMult[type] != null ? cfg.shieldMult[type] : 1;
      return m;
    },

    findTarget(g, t) {
      const arr = g.enemies, range = t.stats.range, mode = t.mode;
      let best = null, bestScore = -Infinity;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e.active || !inRange(t, e, range)) continue;
        let score;
        switch (mode) {
          case 'last': score = -e.dist; break;
          case 'strong': score = e.hp + e.shield; break;
          case 'weak': score = -(e.hp + e.shield); break;
          case 'weakness': score = Math.round(Combat.effectiveness(t, e) * 100) * 1000 + e.dist; break;
          default: score = e.dist;
        }
        if (score > bestScore) { bestScore = score; best = e; }
      }
      return best;
    },

    acquire(g, t, dt, sticky) {
      if (t.target && !(valid(t.target, t.targetUid) && inRange(t, t.target, t.stats.range))) {
        t.target = null; t.targetUid = 0; t.lockTime = 0; t.retarget = 0;
      }
      t.retarget -= dt;
      if (t.retarget <= 0 && (!t.target || !sticky)) {
        const nt = Combat.findTarget(g, t);
        t.retarget = nt ? C.combat.retargetIntervalSec : C.combat.idleSearchIntervalSec;
        if (nt !== t.target) { t.target = nt; t.targetUid = nt ? nt.uid : 0; t.lockTime = 0; }
      }
      return t.target;
    },

    /** Tüm hasar buradan geçer: zayıflık matrisi, infaz, zırh, kalkan. */
    damage(g, e, amount, type) {
      if (!e.active || amount <= 0) return 0;
      const cfg = e.cfg;
      if (cfg.executeBy && cfg.executeBy.indexOf(type) !== -1) {
        g.fx.text(e.x, e.y, 'YOK EDİLDİ!', '#ffe066', 14);
        g.fx.burst(e.x, e.y, cfg.color, 12, 4, 0.45, 0.12);
        g.fx.ring(e.x, e.y, 0.1, 0.7, 0.3, '#ffe066', 0.05);
        TD.Audio.play('execute');
        e.hp = 0; e.shield = 0;
        g.killEnemy(e);
        return amount;
      }
      const m = cfg.mult[type] != null ? cfg.mult[type] : 1;
      let dmg = amount * m;
      if (m <= C.combat.resistFxThreshold && e.ricoTimer <= 0 && amount >= 1) {
        e.ricoTimer = 0.9;
        g.fx.text(e.x, e.y - e.radius, 'DİRENÇLİ', '#d6b3ff', 10);
      }
      if (e.armor > 0 && type === 'physical') {
        const reduced = Math.max(dmg - e.armor, dmg * C.combat.armorMinDamageFraction);
        if (reduced < dmg * C.combat.ricochetFxThreshold && e.ricoTimer <= 0) {
          e.ricoTimer = 0.35;
          g.fx.sparks(e.x, e.y, Math.random() * TAU, 1.4, '#fff2c8', 4, 5, 0.18);
          TD.Audio.play('ricochet', g.arsenal.idx);
          if (Math.random() < 0.3) g.fx.text(e.x, e.y - e.radius, 'SEKTİ', '#d8e4f0', 11);
        }
        dmg = reduced;
      }
      if (e.maxShield > 0) {
        e.shieldDelay = cfg.shieldRegenDelaySec || 0;
        if (e.shield > 0) {
          const sm = Math.max(0.01, cfg.shieldMult && cfg.shieldMult[type] != null ? cfg.shieldMult[type] : 1);
          const sd = dmg * sm;
          if (sd < e.shield) { e.shield -= sd; dmg = 0; }
          else { dmg = (sd - e.shield) / sm; e.shield = 0; g.onShieldBreak(e); }
        }
      }
      if (dmg > 0) { e.hp -= dmg; if (e.hitFlash <= 0) e.hitFlash = 0.06; }
      if (e.hp <= 0) g.killEnemy(e);
      return dmg;
    },

    explode(g, x, y, dmg, radius, style, era) {
      const arr = g.enemies, edge = C.combat.splashEdgeFalloff;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e.active) continue;
        const rr = radius + e.radius;
        const d2 = U.dist2(x, y, e.x, e.y);
        if (d2 > rr * rr) continue;
        const f = 1 - U.clamp(Math.sqrt(d2) / rr, 0, 1) * (1 - edge);
        Combat.damage(g, e, dmg * f, 'explosive');
      }
      g.fx.explosion(x, y, radius, style, false);
      g.fx.shake(C.fx.shake.blast);
      TD.Haptics.impact('light');
      TD.Audio.play('boom', era);
    },

    /* ----------------------------------------------------------- Düşman güncelleme */
    updateEnemies(g, dt) {
      const map = g.map, arr = g.enemies;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e.active) continue;
        e.t += dt;
        if (e.hitFlash > 0) e.hitFlash -= dt;
        if (e.ricoTimer > 0) e.ricoTimer -= dt;

        if (e.slowApplied < 1) {
          e.slowMul = e.slowApplied; e.slowTimer = e.slowDurApplied;
          e.slowApplied = 1; e.slowDurApplied = 0;
        } else if (e.slowTimer > 0) {
          e.slowTimer -= dt;
          if (e.slowTimer <= 0) e.slowMul = 1;
        }
        const stunned = e.stunTimer > 0;
        if (stunned) e.stunTimer -= dt;

        if (e.burnTimer > 0) {
          e.burnTimer -= dt;
          Combat.damage(g, e, e.burnDps * dt, 'fire');
          if (!e.active) continue;
          e.fxTimer -= dt;
          if (e.fxTimer <= 0) {
            e.fxTimer = 0.16 / g.fx.quality;
            const o = g.fx.puff(e.x + (Math.random() - 0.5) * e.radius, e.y + (Math.random() - 0.5) * e.radius, 0.1, '#ff8a1e', 0.35, 0.02);
            if (o) { o.vx = (Math.random() - 0.5) * 0.4; o.vy = -0.6; }
          }
          if (e.burnTimer <= 0) e.burnDps = 0;
        }
        if (e.antiRegenTimer > 0) e.antiRegenTimer -= dt;

        if (e.regen > 0 && e.hp < e.maxHp && e.antiRegenTimer <= 0) {
          e.hp = Math.min(e.maxHp, e.hp + e.regen * dt);
          e.regenFx -= dt;
          if (e.regenFx <= 0) {
            e.regenFx = 0.45;
            const o = g.fx.puff(e.x + (Math.random() - 0.5) * e.radius, e.y + (Math.random() - 0.5) * e.radius, 0.08, '#7ddf5a', 0.5, 0.02);
            if (o) o.vy = -0.5;
          }
        }

        if (e.maxShield > 0 && e.shield < e.maxShield) {
          if (e.shieldDelay > 0) e.shieldDelay -= dt;
          else e.shield = Math.min(e.maxShield, e.shield + e.cfg.shieldRegenPerSec * dt);
        }

        const ab = e.cfg.ability;
        if (ab && !stunned) {
          e.abilityTimer -= dt * e.slowMul;
          if (e.abilityTimer <= 0) { e.abilityTimer = ab.cooldownSec; g.onEnemyAbility(e, ab); }
        }

        if (stunned) continue;
        const v = e.cfg.speed * e.slowMul * e.spdMul;
        e.anim += dt * (5 + v * 3) * e.slowMul;
        e.dist += v * dt;
        if (e.dist >= map.length) { g.leakEnemy(e); continue; }
        map.sample(e.dist, e.seg, S);
        e.seg = S.seg;
        const lat = e.lateral + Math.sin(e.t * 1.3 + e.uid) * 0.045;   // düzensiz sıra: hafif yanal salınım
        e.x = S.x + S.px * lat;
        e.y = S.y + S.py * lat;
        const na = U.rotateTowards(e.angle, S.angle, dt * 8);
        e.turn = e.turn * 0.85 + (Math.abs(U.angleDiff(e.angle, na)) / dt) * 0.15;
        e.angle = na;
        // Hasar durumu partikülleri
        const hk = e.hp / e.maxHp;
        if (hk < 0.4) {
          e.dmgFx -= dt;
          if (e.dmgFx <= 0) {
            e.dmgFx = (hk < 0.15 ? 0.09 : 0.22) / g.fx.quality;
            if (hk < 0.15) { const o = g.fx.puff(e.x + (Math.random() - 0.5) * e.radius, e.y + (Math.random() - 0.5) * e.radius, 0.1, Math.random() < 0.5 ? '#ff7a1a' : '#ffd23f', 0.35, 0.02); if (o) o.vy = -0.7; }
            else if (Math.random() < 0.5) g.fx.smoke(e.x, e.y, e.radius * 0.8, 0.6, '#5d5650');
            else g.fx.sparks(e.x, e.y, Math.random() * TAU, 1.2, '#ffd27a', 1, 2, 0.2);
          }
        }
      }
    },

    /* ----------------------------------------------------------- Kule güncelleme */
    updateTowers(g, dt) {
      const towers = g.towers;
      let fireOn = 0, beamOn = 0, maxRamp = 0;
      for (let i = 0; i < towers.length; i++) {
        const t = towers[i];
        if (t.recoil > 0) t.recoil = Math.max(0, t.recoil - dt * 6);
        if (t.showRange > 0) t.showRange -= dt;
        if (t.heat > 0) t.heat = Math.max(0, t.heat - dt * 0.7);
        // Bekleme animasyonu: hedef yokken namlu yavaşça tarar (salınan namlu)
        if (!t.target && t.cfg.turnSpeed && t.cfg.behavior !== 'area') t.angle += Math.sin(t.spin * 0.6 + t.id) * dt * 0.45;
        t.spin += dt;
        t.firing = false;
        if (t.disabled > 0) {
          t.disabled -= dt;
          t.target = null; t.targetUid = 0; t.lockTime = 0; t.ramp = 1; t.beamOn = false; t.arcN = 0;
          continue;
        }
        switch (t.cfg.behavior) {
          case 'projectile': Combat.towerGun(g, t, dt); break;
          case 'area': if (Combat.towerFire(g, t, dt)) fireOn++; break;
          case 'beam': if (Combat.towerBeam(g, t, dt)) { beamOn++; if (t.ramp > maxRamp) maxRamp = t.ramp; } break;
          case 'aura': Combat.towerSlow(g, t, dt); break;
          case 'missile': Combat.towerBlast(g, t, dt); break;
        }
      }
      g.loopFire = fireOn; g.loopBeam = beamOn; g.loopRamp = maxRamp;
    },

    towerGun(g, t, dt) {
      const st = t.stats;
      const tg = Combat.acquire(g, t, dt, false);
      t.cooldown -= dt;
      if (!tg) { if (t.cooldown < 0) t.cooldown = 0; return; }
      const want = Math.atan2(tg.y - t.y, tg.x - t.x);
      t.angle = U.rotateTowards(t.angle, want, t.cfg.turnSpeed * dt);
      if (Math.abs(U.angleDiff(t.angle, want)) > 0.35) { if (t.cooldown < 0) t.cooldown = 0; return; }
      let shots = 0;
      while (t.cooldown <= 0 && shots < 4) {
        t.cooldown += 1 / st.fireRate;
        shots++;
        const p = g.spawnProjectile();
        if (!p) break;
        t.barrel = (t.barrel + 1) % 2;
        const ca = Math.cos(t.angle), sa = Math.sin(t.angle);
        const off = t.cfg.style === 'mg' ? (t.barrel ? 0.045 : -0.045) : 0;
        const mx = t.x + ca * 0.4 - sa * off, my = t.y + sa * 0.4 + ca * off;
        p.kind = BULLET; p.style = t.cfg.proj; p.x = mx; p.y = my; p.homing = true;
        p.speed = st.projectileSpeed; p.vx = ca * p.speed; p.vy = sa * p.speed;
        p.target = tg; p.targetUid = tg.uid; p.tx = tg.x; p.ty = tg.y;
        p.damage = st.damage; p.dtype = t.cfg.damageType; p.life = 1.4; p.age = 0; p.color = t.cfg.accent; p.era = t.era;
        if (t.cfg.style !== 'archer') g.fx.muzzle(mx, my, t.angle, t.cfg.style === 'plasma' ? t.cfg.accent : '#ffd34d', 0.13);
        t.recoil = 1;
        t.heat = Math.min(1, (t.heat || 0) + 0.1);
      }
      if (shots) TD.Audio.play('shot', t.era);
    },

    /** Alan hasarı (kızgın yağ / alev / termal ark). */
    towerFire(g, t, dt) {
      const st = t.stats, arr = g.enemies, style = t.cfg.style;
      let lead = null, leadD = -1, n = 0;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e.active || !inRange(t, e, st.range)) continue;
        Combat.damage(g, e, st.dps * dt, 'fire');
        if (!e.active) continue;
        e.burnDps = Math.max(e.burnTimer > 0 ? e.burnDps : 0, st.burnDps);
        e.burnTimer = Math.max(e.burnTimer, st.burnDuration);
        e.antiRegenTimer = Math.max(e.antiRegenTimer, st.antiRegenSec);
        if (e.dist > leadD) { leadD = e.dist; lead = e; }
        if (style === 'arc' && n < 4) t.arcT[n++] = e;
      }
      t.arcN = n;
      if (!lead) { t.pulse = 0; return false; }
      t.firing = true;
      const want = Math.atan2(lead.y - t.y, lead.x - t.x);
      if (t.cfg.turnSpeed) t.angle = U.rotateTowards(t.angle, want, t.cfg.turnSpeed * dt);
      const ca = Math.cos(t.angle), sa = Math.sin(t.angle);
      t.fxTimer -= dt;
      let k = 0;
      while (t.fxTimer <= 0 && k < 3) {
        k++;
        if (style === 'oil') {
          t.fxTimer += 0.05 / g.fx.quality;
          const a = t.angle + (Math.random() - 0.5) * 0.8, sp = st.range * (1.6 + Math.random());
          const o = g.fx.puff(t.x + ca * 0.25, t.y + sa * 0.25, 0.07, Math.random() < 0.5 ? '#c4561c' : '#7a3a14', 0.45, 0.09);
          if (o) { o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp; o.drag = 2.4; }
          if (Math.random() < 0.3) g.fx.smoke(t.x + ca * 0.3, t.y + sa * 0.3, 0.18, 0.7, '#d8d2c8');
          if (Math.random() < 0.06) g.fx.decal(lead.x, lead.y, 0.22, '#3a2410', 3, 0.4);
        } else if (style === 'flamer') {
          t.fxTimer += 0.024 / g.fx.quality;
          const a = t.angle + (Math.random() - 0.5) * 0.8, sp = st.range * (2.2 + Math.random() * 1.2), r = Math.random();
          const o = g.fx.puff(t.x + ca * 0.38, t.y + sa * 0.38, 0.11, r < 0.4 ? '#ffd23f' : r < 0.8 ? '#ff7a1a' : '#d8341a', 0.32 + Math.random() * 0.14, 0.26);
          if (o) { o.vx = Math.cos(a) * sp; o.vy = Math.sin(a) * sp; o.drag = 2.2; o.alpha = 0.9; }
        } else {
          t.fxTimer += 0.08 / g.fx.quality;
          g.fx.sparks(t.x, t.y, Math.random() * TAU, TAU, '#ffd27a', 2, 2.5, 0.2);
        }
      }
      if (t.fxTimer < -0.1) t.fxTimer = 0;
      t.pulse -= dt;
      if (t.pulse <= 0) { t.pulse = 0.5; g.fx.ring(t.x, t.y, 0.3, st.range, 0.45, style === 'arc' ? '#ffb347' : '#e2622b', 0.03); }
      return true;
    },

    towerBeam(g, t, dt) {
      const st = t.stats;
      const tg = Combat.acquire(g, t, dt, true);
      if (!tg) { t.lockTime = 0; t.ramp = 1; t.beamOn = false; return false; }
      const want = Math.atan2(tg.y - t.y, tg.x - t.x);
      t.angle = U.rotateTowards(t.angle, want, t.cfg.turnSpeed * dt);
      if (Math.abs(U.angleDiff(t.angle, want)) > 0.25) { t.beamOn = false; t.ramp = 1; t.lockTime = 0; return false; }
      t.beamOn = true;
      t.lockTime += dt;
      t.ramp = Math.min(st.rampMax, Math.pow(st.rampGrowth, t.lockTime));
      Combat.damage(g, tg, st.dps * t.ramp * dt, 'beam');
      t.fxTimer -= dt;
      if (t.fxTimer <= 0) {
        t.fxTimer = 0.07 / g.fx.quality;
        g.fx.sparks(tg.x, tg.y, Math.atan2(t.y - tg.y, t.x - tg.x), 1.8, t.cfg.accent, t.ramp > 3 ? 2 : 1, 3, 0.2);
      }
      return true;
    },

    towerSlow(g, t, dt) {
      const st = t.stats, arr = g.enemies;
      let any = false;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e.active || !inRange(t, e, st.range)) continue;
        any = true;
        const resist = e.cfg.slowResist || 0;
        const m = 1 - (1 - st.slow) * (1 - resist);
        if (m < e.slowApplied) e.slowApplied = m;
        if (st.slowDurationSec > e.slowDurApplied) e.slowDurApplied = st.slowDurationSec;
        Combat.damage(g, e, st.dps * dt, 'cold');
      }
      t.firing = any;
      t.pulse -= dt;
      if (any && t.pulse <= 0) {
        t.pulse = st.pulseSec;
        const s = t.cfg.style;
        if (s === 'graviton') { g.fx.ring(t.x, t.y, st.range, 0.25, 0.6, '#c59cff', 0.045); g.fx.ring(t.x, t.y, st.range * 0.7, 0.2, 0.5, '#7a66b8', 0.03); }
        else if (s === 'cryo') {
          g.fx.ring(t.x, t.y, 0.2, st.range, 0.5, '#e6fbff', 0.04);
          for (let k = 0; k < g.fx.n(5); k++) { const a = Math.random() * TAU, r = Math.random() * st.range * 0.8; g.fx.smoke(t.x + Math.cos(a) * r, t.y + Math.sin(a) * r, 0.25, 0.8, '#e6f4fa'); }
        } else {
          g.fx.ring(t.x, t.y, 0.2, st.range, 0.55, '#9fe3ff', 0.045);
          g.fx.sparks(t.x, t.y, Math.random() * TAU, TAU, '#e6fbff', 4, 3, 0.4);
        }
        TD.Audio.play('slow', t.era);
      }
    },

    towerBlast(g, t, dt) {
      const st = t.stats;
      const tg = Combat.acquire(g, t, dt, false);
      t.cooldown -= dt;
      if (!tg) { if (t.cooldown < 0) t.cooldown = 0; return; }
      const want = Math.atan2(tg.y - t.y, tg.x - t.x);
      t.angle = U.rotateTowards(t.angle, want, t.cfg.turnSpeed * dt);
      if (t.cooldown > 0) return;
      if (Math.abs(U.angleDiff(t.angle, want)) > 0.5) { t.cooldown = 0; return; }
      const p = g.spawnProjectile();
      if (!p) return;
      t.cooldown = 1 / st.fireRate;
      const n = 2 + Math.min(1, t.level);
      t.barrel = (t.barrel + 1) % n;
      const ca = Math.cos(t.angle), sa = Math.sin(t.angle);
      const off = t.cfg.proj === 'ball' ? 0 : (t.barrel - (n - 1) / 2) * 0.11;
      p.kind = ROCKET; p.style = t.cfg.proj; p.era = t.era;
      p.x = t.x + ca * 0.32 - sa * off; p.y = t.y + sa * 0.32 + ca * off;
      p.damage = st.damage; p.splash = st.splash; p.dtype = 'explosive';
      p.life = 4; p.age = 0; p.color = t.cfg.accent; p.trail = 0;
      p.target = tg; p.targetUid = tg.uid; p.tx = tg.x; p.ty = tg.y;
      if (p.style === 'ball') {
        // Balistik: hedefin gelecekteki konumuna nişan al (öngörü)
        p.homing = false;
        p.speed = p.maxSpeed = st.projectileSpeed;
        const d0 = Math.hypot(tg.x - p.x, tg.y - p.y);
        const tFlight = d0 / p.speed;
        g.map.sample(Math.min(g.map.length, tg.dist + tg.cfg.speed * tg.slowMul * (tg.stunTimer > 0 ? 0 : 1) * tFlight), tg.seg, S);
        p.tx = S.x + S.px * tg.lateral; p.ty = S.y + S.py * tg.lateral;
        p.dist0 = Math.hypot(p.tx - p.x, p.ty - p.y); p.travel = 0;
        p.angle = Math.atan2(p.ty - p.y, p.tx - p.x);
        p.vx = Math.cos(p.angle) * p.speed; p.vy = Math.sin(p.angle) * p.speed;
        g.fx.flash(p.x, p.y, 0.22, '#ffd27a', 0.08);
        g.fx.smoke(p.x, p.y, 0.32, 0.9, '#cfc6b8');
      } else {
        p.homing = true;
        p.angle = t.angle + (Math.random() - 0.5) * 0.5;
        p.speed = 1.5; p.maxSpeed = st.projectileSpeed; p.turn = st.turnRate;
        p.vx = Math.cos(p.angle) * p.speed; p.vy = Math.sin(p.angle) * p.speed;
        g.fx.muzzle(p.x, p.y, t.angle, p.style === 'torpedo' ? t.cfg.accent : '#ffb03a', 0.2);
        g.fx.smoke(t.x - ca * 0.3, t.y - sa * 0.3, 0.25, 0.6);
      }
      TD.Audio.play('launch', t.era);
      t.recoil = 1;
      t.heat = Math.min(1, (t.heat || 0) + 0.7);
    },

    /* ----------------------------------------------------------- Mermi güncelleme */
    updateProjectiles(g, dt) {
      const arr = g.projectiles, W = g.map.w, H = g.map.h;
      for (let i = 0; i < arr.length; i++) {
        const p = arr[i];
        if (!p.active) continue;
        p.life -= dt; p.age += dt;
        if (p.target && !valid(p.target, p.targetUid)) p.target = null;
        if (p.target && p.homing) { p.tx = p.target.x; p.ty = p.target.y; }
        const dx = p.tx - p.x, dy = p.ty - p.y;
        const d = Math.hypot(dx, dy);

        if (p.kind === BULLET) {
          if (!p.target) {
            p.x += p.vx * dt; p.y += p.vy * dt;
            if (p.life <= 0 || p.x < -1 || p.y < -1 || p.x > W + 1 || p.y > H + 1) p.active = false;
            continue;
          }
          const step = p.speed * dt;
          if (d <= step + p.target.radius * 0.5) {
            Combat.damage(g, p.target, p.damage, p.dtype);
            g.fx.sparks(p.tx, p.ty, Math.atan2(-p.vy, -p.vx), 1.4, p.style === 'plasma' ? p.color : '#fff2c8', 2, 3, 0.12);
            p.active = false;
            continue;
          }
          p.vx = (dx / d) * p.speed; p.vy = (dy / d) * p.speed;
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.life <= 0) p.active = false;
        } else {
          const style = BLAST_STYLE[p.style] || 'missile';
          if (!p.homing) {
            const step = p.speed * dt;
            if (d <= step || p.life <= 0) { Combat.explode(g, p.tx, p.ty, p.damage, p.splash, style, p.era); p.active = false; continue; }
            p.x += (dx / d) * step; p.y += (dy / d) * step; p.travel += step;
            continue;
          }
          p.speed = Math.min(p.maxSpeed, p.speed + dt * p.maxSpeed * 2.2);
          const want = Math.atan2(dy, dx);
          p.angle = d < 0.7 ? want : U.rotateTowards(p.angle, want, (p.turn + p.age * 8) * dt);
          p.vx = Math.cos(p.angle) * p.speed; p.vy = Math.sin(p.angle) * p.speed;
          const step = p.speed * dt;
          if (d <= step + 0.12) { Combat.explode(g, p.tx, p.ty, p.damage, p.splash, style, p.era); p.active = false; continue; }
          if (p.life <= 0) { Combat.explode(g, p.x, p.y, p.damage, p.splash, style, p.era); p.active = false; continue; }
          p.x += p.vx * dt; p.y += p.vy * dt;
          p.trail -= dt;
          if (p.trail <= 0) {
            p.trail = 0.03 / g.fx.quality;
            if (p.style === 'torpedo') g.fx.puff(p.x - p.vx * 0.02, p.y - p.vy * 0.02, 0.09, p.color, 0.25, 0.02);
            else {
              // spiral duman izi
              const sw = Math.sin(p.age * 26) * 0.07, nx = -Math.sin(p.angle), ny = Math.cos(p.angle);
              g.fx.smoke(p.x - p.vx * 0.03 + nx * sw, p.y - p.vy * 0.03 + ny * sw, 0.12, 0.5, '#8a8a8a');
            }
          }
        }
      }
      TD.compact(arr, g.projPool);
    },
  };

  TD.Combat = Combat;
})();
