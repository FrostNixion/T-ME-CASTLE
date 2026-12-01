/* =============================================================================
 * hints.js — Akıllı ve koşullu ipucu sistemi (çağ ve cephanelik farkında).
 *  • Metinler şablondur: {enemy} çağdaki düşman adı, {tower} cephanelikteki
 *    karşı kule, {support} hava desteği, {ability} boss yeteneği.
 *  • Karşı kule kilitliyse "Market'ten elmasla açılır" eki otomatik eklenir.
 *  • "İlk karşılaşma": oyuncu doğru karşı kuleyi zaten kurduysa gösterilmez.
 *  • "Geçilemiyor": aynı tip eşik kadar sızınca (oyun başına bir kez).
 *  • Global bekleme + kuyruk: spam yok, oyun durmaz.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, C = window.GameConfig;
  const H = C.hints;

  class Hints {
    constructor(game) {
      this.g = game;
      this.enabled = TD.Store.get('hints', true);
      this.seen = TD.Store.get('hintsSeen', {}) || {};
      this.queue = [];
      this.current = null;
      this.showT = 0;
      this.cool = 0;
      this.leaks = {};
      this.leakShown = {};
      this.elapsed = 0;
      this.lowLivesShown = false;
    }

    newGame() {
      this.queue.length = 0;
      this.leaks = {}; this.leakShown = {};
      this.elapsed = 0; this.lowLivesShown = false;
      this.hide(true);
      this.cool = 2;
    }

    setEnabled(b) {
      this.enabled = !!b;
      TD.Store.set('hints', this.enabled);
      if (!this.enabled) { this.queue.length = 0; this.hide(true); }
    }

    resetSeen() { this.seen = {}; TD.Store.set('hintsSeen', this.seen); }
    markSeen(id) { this.seen[id] = true; TD.Store.set('hintsSeen', this.seen); }

    hasRole(role) {
      const T = this.g.towers;
      for (let i = 0; i < T.length; i++) if (T[i].role === role) return true;
      return false;
    }
    enemyAlive(type) {
      const E = this.g.enemies;
      for (let i = 0; i < E.length; i++) if (E[i].active && E[i].type === type) return true;
      return false;
    }

    trigger(id) {
      if (!this.enabled) return;
      const h = H.list[id];
      if (!h) return;
      if (h.persist && this.seen[id]) return;
      if (this.current === id || this.queue.indexOf(id) !== -1) return;
      if (h.priority) this.queue.unshift(id); else this.queue.push(id);
      if (this.queue.length > 3) this.queue.splice(h.priority ? 3 : 0, 1);
    }

    relevant(id) {
      const h = H.list[id];
      if (h.persist && this.seen[id]) return false;
      if (id === 'build') return this.g.towers.length === 0;
      if (id === 'earlyCall') return this.g.countdown > 0;
      if (id === 'support') return this.g.support.used === 0;
      if (id.indexOf('first_') === 0) {
        if (h.counter && this.hasRole(h.counter) && id !== 'first_boss') { this.markSeen(id); return false; }
        if (!this.enemyAlive(id.slice(6))) return false;
      }
      return true;
    }

    /** Şablonu çağ/cephanelik adlarıyla doldurur. */
    format(id) {
      const h = H.list[id], g = this.g;
      let type = null;
      if (id.indexOf('first_') === 0) type = id.slice(6);
      else if (id.indexOf('leak_') === 0) type = id.slice(5);
      const enemy = type && g.enemyDefs[type] ? g.enemyDefs[type].name : '';
      const role = h.counter;
      const towerName = role ? C.towers[g.arsenal.towers[role]].name : '';
      const boss = g.enemyDefs.boss;
      let text = h.text
        .replace(/\{enemy\}/g, enemy)
        .replace(/\{tower\}/g, towerName)
        .replace(/\{support\}/g, C.supports[g.arsenal.support].name)
        .replace(/\{ability\}/g, boss ? boss.abilityName : '');
      if (role && !TD.Meta.roleUnlocked(role)) text += H.lockedSuffix.replace('{tower}', towerName);
      return text;
    }

    onSpawn(type) {
      const id = 'first_' + type, h = H.list[id];
      if (!h || this.seen[id]) return;
      if (h.counter && this.hasRole(h.counter) && type !== 'boss') { this.markSeen(id); return; }
      this.trigger(id);
    }

    onLeak(type) {
      this.leaks[type] = (this.leaks[type] || 0) + 1;
      if (this.leaks[type] >= H.leakThreshold && !this.leakShown[type] && H.list['leak_' + type]) {
        this.leakShown[type] = true;
        this.trigger('leak_' + type);
      }
      if (!this.lowLivesShown && this.g.lives > 0 && this.g.lives <= H.lowLivesThreshold) {
        this.lowLivesShown = true;
        this.trigger('lowLives');
      }
    }

    onBuild(count) { if (count >= 3) this.trigger('targeting'); }
    onCountdown() { if (this.g.waveNum >= 2 && this.g.enemies.length === 0) this.trigger('earlyCall'); }

    update(dt) {
      if (dt <= 0) return;
      this.elapsed += dt;
      if (this.g.state === 'playing' && this.elapsed > H.idleBuildPromptSec && this.g.towers.length === 0) this.trigger('build');
      if (this.current) {
        this.showT -= dt;
        if (this.showT <= 0) this.hide();
        return;
      }
      if (this.cool > 0) { this.cool -= dt; return; }
      while (this.queue.length) {
        const id = this.queue.shift();
        if (this.relevant(id)) { this.show(id); break; }
      }
    }

    show(id) {
      const h = H.list[id];
      this.current = id;
      this.showT = H.displaySec;
      if (h.persist) this.markSeen(id);
      this.g.ui.showHint(this.format(id), h.tone);
    }

    hide(silent) {
      if (!this.current) { if (silent) this.g.ui.hideHint(); return; }
      this.current = null;
      this.cool = H.globalCooldownSec;
      this.g.ui.hideHint();
    }
  }

  TD.Hints = Hints;
})();
