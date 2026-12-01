/* =============================================================================
 * support.js — Altınla çağrılan, bekleme süreli Hava Desteği:
 *   1000: Ok Yağmuru · 2000: Savaş Uçağı Hava Saldırısı · 3000: Yörünge İyon Bombardımanı
 * Akış: HUD butonu → "hedef seç" modu → haritaya dokun → yaklaşma görseli
 * (hedef halkası, düşen oklar / alçak uçuş / şarj olan ışın) → alan hasarı +
 * yavaşlatma/sersemletme.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, U = TD.U, C = window.GameConfig, TAU = U.TAU, INK = U.INK;

  class Support {
    constructor(game) {
      this.g = game; this.id = 'arrowRain'; this.def = C.supports.arrowRain;
      this.cool = 0; this.arming = false; this.strikes = []; this.used = 0;
    }

    reset(id) {
      this.id = id; this.def = C.supports[id];
      this.cool = 0; this.arming = false; this.strikes.length = 0; this.used = 0;
    }

    get level() { return TD.Meta.upgradeLevel('command'); }
    get cost() { return this.def.cost; }
    cooldownMax() { return this.def.cooldownSec * (1 - C.market.upgrades.command.cdPerLevel * this.level); }
    damage() { return this.def.damage * (1 + C.market.upgrades.command.dmgPerLevel * this.level); }
    ready() { return this.cool <= 0; }
    /** Mağaza paketlerinden gelen ücretsiz destek hakkı varsa altın harcanmaz. */
    get charges() { return TD.Meta.data.supportCharges; }
    affordable() { return this.charges > 0 || this.g.gold >= this.cost; }
    canUse() { return this.g.state === 'playing' && !this.g.paused && this.ready() && this.affordable(); }

    toggleArm() {
      if (this.arming) { this.arming = false; this.g.ui.setSupportArming(false); return; }
      if (!this.ready()) { TD.Audio.play('error'); this.g.ui.toast('Destek hazırlanıyor…', 'bad'); return; }
      if (!this.affordable()) { TD.Audio.play('error'); this.g.ui.toast('Yetersiz altın (' + this.cost + ')', 'bad'); return; }
      this.arming = true;
      this.g.select(null);
      this.g.ui.setSupportArming(true);
      TD.Audio.play('click');
    }

    cancel() { if (this.arming) { this.arming = false; this.g.ui.setSupportArming(false); } }

    fire(x, y) {
      this.arming = false;
      this.g.ui.setSupportArming(false);
      if (!this.canUse()) return false;
      x = U.clamp(x, 0, this.g.map.w); y = U.clamp(y, 0, this.g.map.h);
      if (!TD.Meta.useSupportCharge()) this.g.gold -= this.cost;
      this.cool = this.cooldownMax();
      this.used++;
      this.strikes.push({ x: x, y: y, t: 0, delay: this.def.delaySec, seed: Math.random() * 1000, ang: Math.random() * TAU, hit: false, fx: 0 });
      TD.Audio.play('support', this.def.era);
      TD.Haptics.impact('medium');
      return true;
    }

    update(dt) {
      if (this.cool > 0) this.cool -= dt;
      const S = this.strikes, fx = this.g.fx;
      for (let i = S.length - 1; i >= 0; i--) {
        const s = S[i];
        s.t += dt;
        const u = s.t / s.delay;
        if (!s.hit) {
          s.fx -= dt;
          if (this.id === 'orbital' && s.fx <= 0) {
            s.fx = 0.12;
            fx.ring(s.x, s.y, this.def.radius * (1.2 - u * 0.6), 0.1, 0.35, '#7ff3ff', 0.035);
          }
          if (s.t >= s.delay) { s.hit = true; this.impact(s); }
        }
        if (s.t > s.delay + 0.7) S.splice(i, 1);
      }
    }

    impact(s) {
      const g = this.g, d = this.def, R = d.radius, dmg = this.damage(), arr = g.enemies;
      for (let i = 0; i < arr.length; i++) {
        const e = arr[i];
        if (!e.active) continue;
        const rr = R + e.radius, d2 = U.dist2(s.x, s.y, e.x, e.y);
        if (d2 > rr * rr) continue;
        const f = 1 - U.clamp(Math.sqrt(d2) / rr, 0, 1) * 0.3;
        TD.Combat.damage(g, e, dmg * f, 'support');
        if (!e.active) continue;
        if (d.stunSec) e.stunTimer = Math.max(e.stunTimer, d.stunSec * (1 - (e.cfg.stunResist || 0)));
        if (d.slow) {
          const m = 1 - (1 - d.slow) * (1 - (e.cfg.slowResist || 0));
          if (m < e.slowApplied) e.slowApplied = m;
          if (d.slowSec > e.slowDurApplied) e.slowDurApplied = d.slowSec;
        }
      }
      const fx = g.fx;
      if (this.id === 'arrowRain') {
        for (let k = 0; k < fx.n(18); k++) {
          const a = Math.random() * TAU, r = Math.sqrt(Math.random()) * R;
          const x = s.x + Math.cos(a) * r, y = s.y + Math.sin(a) * r;
          fx.smoke(x, y, 0.16, 0.6, '#b9a27a');
          if (k % 3 === 0) fx.decal(x, y, 0.05, '#5c3a1c', 4, 0.8);
        }
        fx.ring(s.x, s.y, 0.2, R, 0.4, '#e8c170', 0.04);
      } else if (this.id === 'airStrike') {
        const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
        for (let k = -1; k <= 1; k++) fx.explosion(s.x + ca * k * R * 0.55, s.y + sa * k * R * 0.55, R * 0.55, 'support', k === 0);
      } else {
        fx.explosion(s.x, s.y, R * 0.9, 'orbital', true);
        fx.ring(s.x, s.y, 0.2, R * 1.3, 0.6, '#e6fbff', 0.08);
      }
      fx.shake(C.fx.shake.support);
      TD.Haptics.impact('heavy');
      TD.Audio.play('supportHit', d.era);
    }

    /** Hedef halkaları (birimlerin altında). */
    drawGround(ctx, time) {
      const S = this.strikes, R = this.def.radius;
      for (let i = 0; i < S.length; i++) {
        const s = S[i];
        if (s.hit) continue;
        const u = U.clamp(s.t / s.delay, 0, 1), p = 0.5 + 0.5 * Math.sin(time * 16);
        ctx.fillStyle = 'rgba(200,60,40,' + (0.08 + 0.1 * u) + ')'; U.circle(ctx, s.x, s.y, R); ctx.fill();
        ctx.setLineDash([0.16, 0.1]);
        ctx.strokeStyle = U.rgba(INK, 0.7); ctx.lineWidth = 0.06; U.circle(ctx, s.x, s.y, R); ctx.stroke();
        ctx.strokeStyle = 'rgba(230,70,50,' + (0.7 + 0.3 * p) + ')'; ctx.lineWidth = 0.035; ctx.stroke();
        ctx.setLineDash([]);
        ctx.strokeStyle = '#ffe066'; ctx.lineWidth = 0.06;
        ctx.beginPath(); ctx.arc(s.x, s.y, R, -Math.PI / 2, -Math.PI / 2 + u * TAU); ctx.stroke();
        ctx.strokeStyle = U.rgba(INK, 0.8); ctx.lineWidth = 0.03; ctx.beginPath();
        ctx.moveTo(s.x - 0.25, s.y); ctx.lineTo(s.x + 0.25, s.y); ctx.moveTo(s.x, s.y - 0.25); ctx.lineTo(s.x, s.y + 0.25); ctx.stroke();
      }
    }

    /** Yaklaşma görselleri (oklar, uçak, yörünge ışını) — en üst katman. */
    drawAir(ctx, time) {
      const S = this.strikes, R = this.def.radius;
      for (let i = 0; i < S.length; i++) {
        const s = S[i], u = s.t / s.delay;
        if (this.id === 'arrowRain') {
          if (s.hit) continue;
          const rnd = U.seeded(s.seed | 0);
          ctx.lineCap = 'round';
          for (let k = 0; k < 26; k++) {
            const a = rnd() * TAU, r = Math.sqrt(rnd()) * R, start = rnd() * 0.45;
            const lu = (u - start) / (1 - start);
            if (lu <= 0) continue;
            const h = (1 - lu) * 3.0;
            const x = s.x + Math.cos(a) * r - h * 0.35, y = s.y + Math.sin(a) * r - h;
            ctx.strokeStyle = '#4a2f16'; ctx.lineWidth = 0.025;
            ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 0.07, y - 0.2); ctx.stroke();
            ctx.fillStyle = 'rgba(20,16,10,0.25)'; U.circle(ctx, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 0.025 * lu); ctx.fill();
          }
        } else if (this.id === 'airStrike') {
          const ca = Math.cos(s.ang), sa = Math.sin(s.ang);
          const k = (u - 0.85) * 14;
          if (k > 9) continue;
          const jx = s.x + ca * k, jy = s.y + sa * k;
          ctx.save(); ctx.translate(jx + 0.7, jy + 1.0); ctx.rotate(s.ang); ctx.fillStyle = 'rgba(20,16,10,0.25)'; jetShape(ctx); ctx.fill(); ctx.restore();
          ctx.save(); ctx.translate(jx, jy); ctx.rotate(s.ang); jetShape(ctx);
          ctx.fillStyle = '#7d8a90'; ctx.fill(); ctx.lineWidth = 0.03; ctx.strokeStyle = INK; ctx.stroke();
          ctx.fillStyle = '#9fc6d9'; U.ellipse(ctx, 0.35, 0, 0.12, 0.05); ctx.fill();
          ctx.globalAlpha = 0.8; ctx.drawImage(TD.softSprite('#ffb02e'), -0.75, -0.1, 0.25, 0.2); ctx.globalAlpha = 1;
          ctx.restore();
          if (u > 0.55 && u < 1) {
            for (let b = 0; b < 3; b++) {
              const bu = U.clamp((u - 0.55 - b * 0.06) / 0.4, 0, 1);
              if (bu <= 0 || bu >= 1) continue;
              const bx = s.x + ca * (b - 1) * R * 0.55, by = s.y + sa * (b - 1) * R * 0.55 - (1 - bu) * 1.2;
              U.ellipse(ctx, bx, by, 0.08, 0.05, s.ang); ctx.fillStyle = '#2b2e30'; ctx.fill();
            }
          }
        } else {
          const a = s.hit ? Math.max(0, 1 - (s.t - s.delay) / 0.7) : U.clamp(u, 0, 1);
          const w = s.hit ? R * 0.9 * a : 0.04 + u * 0.12;
          ctx.globalAlpha = 0.35 + 0.5 * a;
          ctx.fillStyle = s.hit ? 'rgba(230,252,255,0.85)' : 'rgba(127,243,255,0.6)';
          ctx.fillRect(s.x - w / 2, s.y - 8, w, 8);
          ctx.globalAlpha = 0.9 * a;
          ctx.drawImage(TD.softSprite('#e6fbff'), s.x - w * 1.5 - 0.1, s.y - w * 1.5 - 0.1, w * 3 + 0.2, w * 3 + 0.2);
          ctx.globalAlpha = 1;
        }
      }
    }
  }

  function jetShape(ctx) {
    ctx.beginPath();
    ctx.moveTo(0.55, 0); ctx.lineTo(0.15, 0.08); ctx.lineTo(-0.05, 0.42); ctx.lineTo(-0.18, 0.42); ctx.lineTo(-0.1, 0.09);
    ctx.lineTo(-0.42, 0.08); ctx.lineTo(-0.52, 0.22); ctx.lineTo(-0.6, 0.22); ctx.lineTo(-0.55, 0); ctx.lineTo(-0.6, -0.22);
    ctx.lineTo(-0.52, -0.22); ctx.lineTo(-0.42, -0.08); ctx.lineTo(-0.1, -0.09); ctx.lineTo(-0.18, -0.42); ctx.lineTo(-0.05, -0.42);
    ctx.lineTo(0.15, -0.08); ctx.closePath();
  }

  TD.Support = Support;
})();
