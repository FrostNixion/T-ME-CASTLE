/* =============================================================================
 * ui.js — DOM arayüzü: yükleme ekranı, tablet dostu ana menü (OYNA / MARKET /
 * AYARLAR), sefer seçimi (çağ → stage → cephanelik), Market (Elmas), Rebirth,
 * HUD + hava desteği butonu, inşa/kule/değiştir panelleri, ipucu, rehber,
 * oyun sonu ödülleri. DOM'a yalnızca değer değişince yazar.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, C = window.GameConfig;
  const $ = function (id) { return document.getElementById(id); };
  const SVG = {
    coin: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="#f2c14e" stroke="#1d1a17" stroke-width="2"/><circle cx="9.5" cy="9.5" r="3" fill="#ffe9a6"/></svg>',
    dia: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h12l4 6-10 12L2 9z" fill="#5ec8f2" stroke="#1d1a17" stroke-width="2" stroke-linejoin="round"/><path d="M2 9h20M9 3l3 18M15 3l-3 18" stroke="#1d1a17" stroke-width="1.1" fill="none" opacity=".45"/></svg>',
    lock: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2" fill="#6e6152" stroke="#1d1a17" stroke-width="2"/><path d="M8 10V7a4 4 0 018 0v3" fill="none" stroke="#1d1a17" stroke-width="2.4"/></svg>',
    close: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>',
  };
  const SUP_ICON = {
    arrowRain: '<svg viewBox="0 0 40 40"><g stroke="#1d1a17" stroke-width="2.2" stroke-linecap="round"><path d="M8 4l6 18M18 2l6 18M28 4l6 18"/></g><g fill="#8a8a8a" stroke="#1d1a17" stroke-width="1.4"><path d="M14 22l-3 1 4 5 1-6z"/><path d="M24 20l-3 1 4 5 1-6z"/><path d="M34 22l-3 1 4 5 1-6z"/></g><ellipse cx="20" cy="35" rx="15" ry="3" fill="rgba(0,0,0,.25)"/></svg>',
    airStrike: '<svg viewBox="0 0 40 40"><path d="M20 3l3 10 13 7v3l-13-3-1 10 4 3v2l-6-1-6 1v-2l4-3-1-10-13 3v-3l13-7z" fill="#7d8a90" stroke="#1d1a17" stroke-width="2" stroke-linejoin="round"/><ellipse cx="20" cy="11" rx="2" ry="4" fill="#9fc6d9"/></svg>',
    orbital: '<svg viewBox="0 0 40 40"><rect x="17" y="3" width="6" height="30" fill="#bff6ff" stroke="#1d1a17" stroke-width="2"/><ellipse cx="20" cy="33" rx="12" ry="4" fill="#7ff3ff" stroke="#1d1a17" stroke-width="2"/><rect x="8" y="2" width="24" height="6" rx="2" fill="#8592a3" stroke="#1d1a17" stroke-width="2"/></svg>',
  };
  const ROLE_DESC = {
    gun: 'Temel atıcı kule — her zaman açık. Kalabalık sürüleri temizler; zırha karşı zayıftır.',
    fire: 'Alan hasarı + yanma. Menzildeki herkesi yakar ve can yenilemesini keser.',
    beam: 'Kilitlendikçe hasarı katlanan ışın. Zırhı yok sayar; kalkanları hızla eritir.',
    slow: 'Yavaşlatma alanı. Hareket ve boss saldırı hızını düşürür.',
    blast: 'Uzun menzilli alan patlaması. Hayalet tipleri (Vampir, Drone, Faz Hayaleti) tek vuruşta yok eder.',
  };
  const SCREENS = ['loadingScreen', 'menuScreen', 'playScreen', 'marketScreen', 'rankScreen', 'settingsScreen', 'pauseScreen', 'endScreen'];
  const ERA_ICON = ['🏰', '🏙️', '🚀'];

  /* ---------------------------------------------------------------- Piksel-art HUD ikonları (ctx ile çizilir) */
  const PX_PAL = { k: '#1d1a17', r: '#c8463d', R: '#f07a6a', w: '#ffffff', y: '#f2c14e', Y: '#ffe9a6', o: '#a86f00', b: '#3f9fd8', B: '#9fe0ff', c: '#5ec8f2', d: '#2a6f9e', g: '#6e6152' };
  const PX_ICONS = {
    heart: ['............', '.kkk....kkk.', 'kRRrk..krrrk', 'kRwrrkkrrrrk', 'krrrrrrrrrrk', 'krrrrrrrrrrk', '.krrrrrrrrk.', '..krrrrrrk..', '...krrrrk...', '....krrk....', '.....kk.....', '............'],
    coin: ['....kkkk....', '..kkYYYYkk..', '.kYYyyyyyok.', '.kYyyooyyok.', 'kYyyoyyoyyok', 'kYyyoyyyyyok', 'kYyyyooyyyok', 'kYyyyyyoyyok', '.kYyoyyoyok.', '.kyyyooyyok.', '..kkooookk..', '....kkkk....'],
    dia: ['............', '...kkkkkk...', '..kBBcBBck..', '.kBwcBBBcbk.', 'kkkkkkkkkkkk', '.kBcBBBcbbk.', '..kcBBBcbk..', '...kcBBbk...', '....kcbk....', '.....kk.....', '............', '............'],
    wave: ['..k.........', '..kkkkkkkk..', '..krrrrrrrk.', '..krwRrrrrk.', '..krrrrrrk..', '..krrrrrrrk.', '..kkkkkkkk..', '..k.........', '..k.........', '..k.........', '.kkk........', 'kgggk.......'],
  };
  TD.drawPixelIcon = function (cv, name) {
    const map = PX_ICONS[name];
    if (!cv || !map) return;
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
      const ch = map[y][x];
      if (ch !== '.') { ctx.fillStyle = PX_PAL[ch]; ctx.fillRect(x, y, 1, 1); }
    }
  };

  function fmt(v, f) {
    switch (f) {
      case 'pct': return '%' + Math.round((1 - v) * 100);
      case 'x': return '×' + v;
      case 's': return v + ' sn';
      case 'r': return (Math.round(v * 100) / 100).toString();
      default: return (Math.round(v * 10) / 10).toString();
    }
  }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  class UI {
    constructor() {
      this.game = null;
      this.cache = { gold: -1, lives: -1, wave: '', early: '', earlyVis: null, boss: '', sup: '' };
      this.panelMode = null; this.panelTower = null; this.panelSlot = null; this.replaceFrom = null;
      this.panelRefresh = 0; this.infoTimer = 0; this.lastPulse = 0;
      this.screen = 'loadingScreen';
      this.thumbs = [];
      this.pick = { era: 0, stage: 0, arsenal: 0 };
      this.confirmCb = null;
      this.liveT = 0; this.liveAcc = 0; this.infoCfg = null;
      $('ui').addEventListener('click', (ev) => this.onClick(ev));
      const px = document.querySelectorAll('canvas[data-px]');
      for (let i = 0; i < px.length; i++) TD.drawPixelIcon(px[i], px[i].dataset.px);
    }

    /** Bilgi kartlarındaki canlı mini önizlemeler (~20 fps): kule paneli, düşman kartı, rehber. */
    animateLive(dt) {
      this.liveT += dt; this.liveAcc += dt;
      if (this.liveAcc < 0.05) return;
      this.liveAcc = 0;
      const t = this.liveT;
      if (this.panelMode === 'tower' && this.panelTower) {
        const cv = $('panel').querySelector('canvas[data-icon]');
        if (cv) TD.Render.towerLive(cv, this.panelTower.type, this.panelTower.level, t);
      }
      if (this.infoCfg && !$('enemyInfo').classList.contains('hidden')) TD.Render.enemyIcon($('enemyInfo').querySelector('canvas'), this.infoCfg, t);
      if (!$('guideScreen').classList.contains('hidden')) {
        const tw = $('guideTowers').querySelectorAll('canvas[data-tw]');
        for (let i = 0; i < tw.length; i++) TD.Render.towerLive(tw[i], tw[i].dataset.tw, 2, t + i);
        const en = $('guideEnemies').querySelectorAll('canvas[data-en]');
        for (let i = 0; i < en.length; i++) if (this.guideDefs) TD.Render.enemyIcon(en[i], this.guideDefs[en[i].dataset.en], t + i * 0.7);
      }
    }

    /* ------------------------------------------------------------ Yükleme */
    setLoading(p, text, eraLabel) {
      $('loadBar').style.width = Math.round(p * 100) + '%';
      if (text) $('loadTxt').textContent = text;
      if (eraLabel) $('loadEra').textContent = eraLabel;
    }

    /** Çağ önizlemeleri (sefer kartları için) — yükleme sırasında bir kez. */
    buildThumb(i) {
      const cv = document.createElement('canvas');
      cv.width = 320; cv.height = 180;
      const gm = new TD.GameMap(C.eras[i], 7919 * (i + 3));
      const ctx = cv.getContext('2d');
      ctx.setTransform(320 / gm.w, 0, 0, 180 / gm.h, 0, 0);
      gm.paint(ctx);
      gm.drawDynamic(ctx, 1.2, 1);
      this.thumbs[i] = cv;
    }

    /* ------------------------------------------------------------ Yerleşim */
    layout() {
      const hud = $('hud');
      if (hud.classList.contains('hidden')) { document.documentElement.style.setProperty('--hud-h', '0px'); return 0; }
      const top = Math.round(hud.getBoundingClientRect().bottom);
      document.documentElement.style.setProperty('--hud-h', top + 'px');
      return top;
    }

    updateCoinTarget() {
      if (!this.game) return;
      const r = $('goldIco').getBoundingClientRect();
      this.game.fx.coinTarget.x = r.left + r.width / 2;
      this.game.fx.coinTarget.y = r.top + r.height / 2;
    }

    reposition() {
      const s = this.game && this.game.sel;
      if (this.panelMode && s) this.placePanel(s.tower ? s.tower.x : s.slot.x, s.tower ? s.tower.y : s.slot.y);
    }

    showScreen(id) {
      for (let i = 0; i < SCREENS.length; i++) $(SCREENS[i]).classList.toggle('hidden', SCREENS[i] !== id);
      this.screen = id;
    }
    hideScreens() { for (let i = 0; i < SCREENS.length; i++) $(SCREENS[i]).classList.add('hidden'); this.screen = null; }

    setEraTheme(i) { document.body.dataset.era = String(i); }

    /* ------------------------------------------------------------ Kare güncelleme */
    frame(dt) {
      const g = this.game;
      if (!g) return;
      this.animateLive(dt);
      if (g.state === 'menu') return;
      const c = this.cache;
      if (g.gold !== c.gold) { c.gold = g.gold; $('goldVal').textContent = g.gold; this.panelRefresh = 0; }
      if (g.lives !== c.lives) {
        c.lives = g.lives;
        $('livesVal').textContent = g.lives;
        $('hudLives').classList.toggle('low', g.lives <= C.hints.lowLivesThreshold);
      }
      const wv = g.waveNum + '/' + g.totalWaves;
      if (wv !== c.wave) { c.wave = wv; $('waveVal').textContent = wv; }

      const showEarly = g.state === 'playing' && g.countdown > 0 && g.waveNum < g.totalWaves;
      if (showEarly !== c.earlyVis) { c.earlyVis = showEarly; $('btnEarly').classList.toggle('hidden', !showEarly); }
      if (showEarly) {
        const secs = Math.ceil(g.countdown), bonus = g.earlyBonus();
        const key = secs + '|' + bonus + '|' + g.waveNum;
        if (key !== c.early) {
          c.early = key;
          $('earlyLabel').textContent = g.waveNum === 0 ? 'BAŞLAT' : 'ERKEN DALGA';
          $('earlyBonus').textContent = '+' + bonus;
          $('earlyTime').textContent = secs + 's';
        }
      }

      const S = g.support;
      const cd = S.cool > 0 ? S.cool / S.cooldownMax() : 0;
      const sk = Math.round(cd * 60) + '|' + (g.gold >= S.cost) + '|' + S.arming + '|' + S.charges;
      if (sk !== c.sup) {
        c.sup = sk;
        const b = $('btnSupport');
        b.style.setProperty('--cd', cd.toFixed(3));
        b.classList.toggle('poor', !S.affordable());
        $('supCost').textContent = S.charges > 0 ? 'Hak ×' + S.charges : S.cost;
        b.classList.toggle('arming', S.arming);
      }

      if (this.panelMode) {
        this.panelRefresh -= dt;
        if (this.panelRefresh <= 0) { this.panelRefresh = 0.25; this.updatePanel(); }
      }

      const bo = g.bossRef;
      if (bo && bo.active) {
        const key = Math.round((bo.hp / bo.maxHp) * 200) + '|' + Math.round((bo.maxShield ? bo.shield / bo.maxShield : 0) * 200);
        if (key !== c.boss) {
          c.boss = key;
          $('bossHp').style.transform = 'scaleX(' + Math.max(0, bo.hp / bo.maxHp) + ')';
          $('bossShield').style.transform = 'scaleX(' + (bo.maxShield ? Math.max(0, bo.shield / bo.maxShield) : 0) + ')';
        }
      }
      if (this.infoTimer > 0) { this.infoTimer -= dt; if (this.infoTimer <= 0) $('enemyInfo').classList.add('hidden'); }
    }

    /* ------------------------------------------------------------ Tıklama yönlendirme */
    onClick(ev) {
      const b = ev.target.closest('[data-act]');
      if (!b || b.disabled) return;
      const act = b.dataset.act, g = this.game;
      TD.Audio.unlock();
      const click = function () { TD.Audio.play('click'); };
      switch (act) {
        // HUD
        case 'early': g.startWave(true); break;
        case 'pause': click(); this.pause(); break;
        case 'speed': click(); this.setSpeed(+b.dataset.v); break;
        case 'support': g.support.toggleArm(); break;
        case 'hintClose': click(); g.hints.hide(); break;
        case 'infoClose': $('enemyInfo').classList.add('hidden'); break;
        // Panel
        case 'close': click(); g.select(null); break;
        case 'build': if (this.replaceFrom) g.replace(this.replaceFrom, b.dataset.type); else g.build(b.dataset.type); break;
        case 'lockedRole': TD.Audio.play('error'); this.toast(C.roles[b.dataset.role].label + ' kuleleri Market\'ten elmasla açılır', 'bad'); break;
        case 'upgrade': g.upgrade(this.panelTower); break;
        case 'sell': g.sell(this.panelTower); break;
        case 'swap': click(); this.openBuild(this.panelSlot, this.panelTower); break;
        case 'mode': click(); g.setMode(this.panelTower, b.dataset.mode); this.openTower(this.panelTower); break;
        // Menü akışı
        case 'openPlay': click(); this.openPlay(); break;
        case 'openMarket': click(); this.openMarket(); break;
        case 'openSettings': click(); this.openSettings(); break;
        case 'back': click(); this.showMenu(); break;
        case 'era': click(); this.selectEra(+b.dataset.i); break;
        case 'stage': click(); this.selectStage(+b.dataset.i); break;
        case 'arsenal': click(); this.selectArsenal(+b.dataset.i); break;
        case 'start': click(); this.startGame(); break;
        case 'buyRole': this.buyRole(b.dataset.role); break;
        case 'mkTab': click(); this.setMarketTab(b.dataset.tab); break;
        case 'buyPack': case 'buyBundle': click(); this.buyProduct(b.dataset.id); break;
        case 'restoreIap': click(); this.restorePurchases(); break;
        case 'openRanking': click(); this.openRanking(); break;
        case 'rankEra': click(); this.loadRanking(+b.dataset.i); break;
        case 'saveName': this.saveName(); break;
        case 'saveScore': click(); this.saveScore(+b.dataset.i, b); break;
        case 'share': click(); this.shareResult(); break;
        case 'buyUpgrade': this.buyUpgrade(b.dataset.id); break;
        case 'rebirth': click(); this.askRebirth(); break;
        case 'confirmYes': click(); this.closeConfirm(true); break;
        case 'confirmNo': click(); this.closeConfirm(false); break;
        // Oyun içi ekranlar
        case 'resume': click(); this.resume(); break;
        case 'restart': click(); g.restart(); break;
        case 'retry': click(); g.newGame({ era: g.eraIdx, stage: g.stageIdx, arsenal: g.arsenalIdx }); break;
        case 'next': click(); g.newGame({ era: g.eraIdx, stage: +b.dataset.i, arsenal: g.arsenalIdx }); break;
        case 'newEra': click(); this.pick.era = +b.dataset.i; this.openPlay(true); break;
        case 'quit': click(); this.showMenu(); break;
        case 'guide': click(); this.openGuide(); break;
        case 'closeGuide': click(); $('guideScreen').classList.add('hidden'); break;
        // Ayarlar
        case 'sound': TD.Audio.setMuted(!TD.Audio.muted); this.refreshToggles(); click(); break;
        case 'haptics': TD.Haptics.setEnabled(!TD.Haptics.enabled); this.refreshToggles(); if (TD.Haptics.enabled) TD.Haptics.impact('heavy'); click(); break;
        case 'hints': g.hints.setEnabled(!g.hints.enabled); this.refreshToggles(); click(); break;
        case 'resetHints': click(); g.hints.resetSeen(); this.toast('İpuçları sıfırlandı', 'gold'); break;
        case 'resetAll': click(); this.confirm('İlerlemeyi Sıfırla', 'Elmaslar, Market açılımları, çağ ilerlemesi ve Rebirth seviyesi silinir. Bu işlem geri alınamaz.', 'Sıfırla', () => {
          TD.Meta.resetAll(); g.hints.resetSeen(); this.toast('İlerleme sıfırlandı', 'bad'); this.openSettings();
        }); break;
      }
    }

    /* ------------------------------------------------------------ Ana menü */
    showMenu() {
      const g = this.game, M = TD.Meta;
      g.state = 'menu'; g.paused = false;
      g.select(null); g.support.cancel();
      $('hud').classList.add('hidden'); $('btnSupport').classList.add('hidden'); $('supportBanner').classList.add('hidden');
      $('guideScreen').classList.add('hidden');
      this.hideBoss(); this.hideHint();
      $('enemyInfo').classList.add('hidden');
      $('toastWrap').innerHTML = '';
      this.showScreen('menuScreen');
      $('menuDia').textContent = M.diamonds;
      $('menuRb').classList.toggle('hidden', M.rebirth === 0);
      $('menuRb').textContent = 'REBIRTH ' + M.rebirth;
      const LB = TD.Leaderboard, nb = $('menuName');
      nb.classList.toggle('hidden', !LB.hasName());
      if (LB.hasName()) nb.innerHTML = esc(LB.profile.name) + this.tagHtml(M.titleTag());
      const e = Math.min(M.data.lastEra, M.data.eraUnlocked);
      this.setEraTheme(e);
      g.setMenuMap(e);
    }

    /** Ünvan rozetleri: [R1]/[R2] ve "Savaş Lordu". */
    tagHtml(tags) {
      return (tags || []).map(function (t) { return ' <span class="title-tag' + (/^R\d/.test(t) ? '' : ' lord') + '">' + (/^R\d/.test(t) ? '[' + esc(t) + ']' : esc(t)) + '</span>'; }).join('');
    }

    /* ------------------------------------------------------------ Kullanıcı adı (tek seferlik) */
    showNameScreen(after) {
      this.afterName = after;
      $('nameErr').textContent = '';
      $('nameScreen').classList.remove('hidden');
      setTimeout(function () { try { $('nameInput').focus(); } catch (e) { /* yok say */ } }, 100);
    }
    saveName() {
      const err = TD.Leaderboard.setName($('nameInput').value);
      if (err) { TD.Audio.play('error'); $('nameErr').textContent = err; return; }
      TD.Audio.play('unlock');
      $('nameScreen').classList.add('hidden');
      try { $('nameInput').blur(); } catch (e) { /* yok say */ }
      const cb = this.afterName; this.afterName = null;
      if (cb) cb();
    }

    /* ------------------------------------------------------------ Sıralamalar */
    openRanking(era) {
      this.showScreen('rankScreen');
      let h = '';
      for (let i = 0; i < C.eras.length; i++) h += '<button class="tab" data-act="rankEra" data-i="' + i + '" role="tab">' + ERA_ICON[i] + ' ' + C.eras[i].year + '</button>';
      $('rankTabs').innerHTML = h;
      this.loadRanking(era != null ? era : Math.min(TD.Meta.data.lastEra, 2));
    }

    loadRanking(e) {
      const LB = TD.Leaderboard, M = TD.Meta, myUuid = LB.profile.uuid;
      this.rankEra = e;
      const tabs = $('rankTabs').querySelectorAll('.tab');
      for (let i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', +tabs[i].dataset.i === e);
      $('rankStatus').textContent = 'Yükleniyor…';
      $('rankList').innerHTML = '';
      const token = (this.rankToken = (this.rankToken || 0) + 1);
      LB.top(e).then((res) => {
        if (token !== this.rankToken) return;
        const row = (r, i, cls) => '<div class="rank-row' + (i < 3 ? ' p' + (i + 1) : '') + (cls || '') + '"><span class="rk">' + (i + 1) + '</span>' +
          '<span class="nm">' + esc(r.name) + this.tagHtml(r.titles) + '</span><span>' + r.waves + '</span><span>' + r.kills + '</span><span>' + ERA_ICON[e] + '</span></div>';
        $('rankList').innerHTML = res.rows.length ? res.rows.map(function (r, i) { return row(r, i, r.uuid === myUuid ? ' mine' : ''); }).join('')
          : '<div class="rank-empty">Bu çağda henüz skor yok. İlk sen ol!</div>';
        $('rankStatus').textContent = res.error || (res.online ? 'Küresel sıralama · Yıl ' + C.eras[e].year : 'Çevrimiçi sıralama yapılandırılmadı — bu cihazdaki skorlar gösteriliyor.');
        // Oyuncunun kendi sırası: her zaman altta sabit
        const best = M.data.bestRun[e];
        if (!best) { $('rankMe').innerHTML = '<span class="info">Bu çağda henüz skorun yok. Bir stage oyna ve skorunu kaydet.</span>'; return; }
        const idx = res.rows.findIndex(function (r) { return r.uuid === myUuid; });
        const me = { name: LB.profile.name || 'Sen', titles: M.titleTag(), waves: best.waves, kills: best.kills };
        if (idx >= 0) { $('rankMe').innerHTML = row(me, idx, '').replace('<div class="rank-row', '<div class="rank-inner'); return; }
        LB.rankOf(e, M.scoreOf(best)).then((rk) => {
          if (token !== this.rankToken) return;
          $('rankMe').innerHTML = '<span class="rk">' + rk + '</span><span class="nm">' + esc(me.name) + this.tagHtml(me.titles) + '</span><span>' + me.waves + '</span><span>' + me.kills + '</span><span>' + ERA_ICON[e] + '</span>' +
            '<span class="info">Skorun tabloda görünmüyorsa oyun sonunda “Skoru Kaydet”e dokun.</span>';
        }).catch(() => { $('rankMe').innerHTML = '<span class="info">Sıran hesaplanamadı (bağlantı yok).</span>'; });
      });
    }

    saveScore(e, btn) {
      const go = () => {
        btn.disabled = true; btn.textContent = 'Kaydediliyor…';
        TD.Leaderboard.submit(e).then((r) => {
          if (r.ok) {
            btn.textContent = r.online ? '✓ Kaydedildi · ' + r.rank + '. sıra' : '✓ Kaydedildi (yerel)';
            TD.Audio.play('buy');
          } else { btn.disabled = false; btn.textContent = 'Skoru Kaydet & Sıralamaya Gir'; this.toast(r.error, 'bad'); }
        });
      };
      if (!TD.Leaderboard.hasName()) this.showNameScreen(go); else go();
    }

    shareResult() {
      const s = this.lastSummary, g = this.game;
      if (!s) return;
      const txt = 'Zaman Kalesi — Yıl ' + g.era.year + ' · ' + g.era.stages[g.stageIdx] + ': ' + (s.win ? 'ZAFER!' : 'Kale düştü') +
        ' ' + s.cleared + '/' + s.total + ' dalga, ' + s.kills + ' öldürme, ' + s.lives + ' can. Sen de dene!';
      if (navigator.share) navigator.share({ title: 'Zaman Kalesi', text: txt }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => this.toast('Sonuç panoya kopyalandı', 'gold'), () => this.toast('Paylaşım desteklenmiyor', 'bad'));
      else this.toast('Paylaşım desteklenmiyor', 'bad');
    }

    /* ------------------------------------------------------------ Sefer seçimi */
    defaultStage(e) {
      const M = TD.Meta;
      for (let s = 0; s < C.stageRules.length; s++) if (M.stageUnlocked(e, s) && !M.stageCleared(e, s)) return s;
      for (let s = C.stageRules.length - 1; s >= 0; s--) if (M.stageUnlocked(e, s)) return s;
      return 0;
    }

    openPlay(keepEra) {
      const M = TD.Meta;
      if (!keepEra) this.pick.era = M.data.lastEra;
      if (!M.eraUnlocked(this.pick.era)) this.pick.era = M.data.eraUnlocked;
      const e = this.pick.era;
      this.pick.stage = (e === M.data.lastEra && M.stageUnlocked(e, M.data.lastStage) && !keepEra) ? M.data.lastStage : this.defaultStage(e);
      if (keepEra) this.pick.stage = this.defaultStage(e);
      this.pick.arsenal = M.maxArsenal(e);
      this.setEraTheme(e);
      if (!this.game.map || this.game.map.era.idx !== e) this.game.setMenuMap(e);
      this.game.state = 'menu';
      $('hud').classList.add('hidden'); $('btnSupport').classList.add('hidden');
      this.showScreen('playScreen');
      this.renderPlay();
    }

    renderPlay() {
      const M = TD.Meta, p = this.pick;
      $('playDia').textContent = M.diamonds;
      // Rebirth çağrısı
      const cta = $('rebirthCta');
      if (M.canRebirth()) {
        const lv = M.rebirth + 1;
        cta.innerHTML = '<p><b>REBIRTH ' + lv + ' HAZIR!</b><br>' + (lv === 1 ? 'Yıl 1000\'de Modern Çağ (2000) silahlarını kullan.' : 'Yıl 2000\'de (ve 1000\'de) Fütüristik Çağ (3000) silahlarını kullan.') +
          ' +' + C.rebirth.bonusDiamonds[lv - 1] + ' elmas.</p><button class="btn primary" data-act="rebirth">REBIRTH</button>';
        cta.classList.remove('hidden');
      } else cta.classList.add('hidden');

      // Çağ kartları
      const row = $('eraRow');
      row.innerHTML = '';
      for (let i = 0; i < C.eras.length; i++) {
        const era = C.eras[i], unlocked = M.eraUnlocked(i), stars = M.eraStars(i);
        const card = document.createElement('button');
        card.className = 'era-card' + (unlocked ? '' : ' locked') + (p.era === i ? ' sel' : '');
        card.dataset.act = 'era'; card.dataset.i = i;
        let starTxt = '';
        for (let s = 0; s < C.stageRules.length; s++) starTxt += s < stars ? '★' : '☆';
        card.innerHTML = '<canvas width="320" height="180"></canvas><span class="ec-info"><span class="ec-year">' + era.year + '</span><span class="ec-name">' + era.name + '</span><span class="ec-stars">' + starTxt + '</span></span>' +
          (unlocked ? '' : '<span class="ec-lock">' + SVG.lock + '<span>' + C.eras[i - 1].year + ' çağını tamamla</span></span>');
        row.appendChild(card);
        if (this.thumbs[i]) card.querySelector('canvas').getContext('2d').drawImage(this.thumbs[i], 0, 0);
      }

      // Stage listesi
      const era = C.eras[p.era];
      let h = '';
      for (let s = 0; s < C.stageRules.length; s++) {
        const un = M.stageUnlocked(p.era, s), cl = M.stageCleared(p.era, s), best = M.data.best[p.era][s];
        const R = C.stageRules[s];
        h += '<button class="stage-btn' + (un ? '' : ' locked') + (p.stage === s ? ' sel' : '') + '" data-act="stage" data-i="' + s + '">' +
          '<span class="sn">' + (s + 1) + '</span><span class="st"><b>' + era.stages[s] + '</b><small>' + R.count + ' dalga' + (s === C.stageRules.length - 1 ? ' · BOSS: ' + era.enemies.boss.name : '') +
          (best && !cl ? ' · en iyi ' + best + '/' + R.count : '') + '</small></span>' +
          (cl ? '<span class="sb">✓</span>' : un ? '' : SVG.lock.replace('<svg', '<svg width="22" height="22"')) + '</button>';
      }
      $('stageRow').innerHTML = h;

      // Cephanelik
      const max = M.maxArsenal(p.era);
      $('arsenalNote').textContent = max > p.era ? '(Rebirth ile ileri çağ silahları açık)' : '';
      h = '';
      for (let a = p.era; a < C.eras.length; a++) {
        const ok = a <= max, ae = C.eras[a];
        h += '<button class="ars-btn' + (ok ? '' : ' locked') + (p.arsenal === a ? ' sel' : '') + '" data-act="arsenal" data-i="' + a + '">' +
          '<span class="ay">' + ae.year + '</span><span class="ac"><span class="ai">';
        for (let r = 0; r < C.roleOrder.length; r++) h += '<canvas width="64" height="64" data-tw="' + ae.towers[C.roleOrder[r]] + '"' + (M.roleUnlocked(C.roleOrder[r]) ? '' : ' style="opacity:.3"') + '></canvas>';
        h += '</span><span class="an">' + (ok ? 'Destek: ' + C.supports[ae.support].name : 'Rebirth ' + a + ' gerekli') + '</span></span></button>';
      }
      const ar = $('arsenalRow');
      ar.innerHTML = h;
      const cvs = ar.querySelectorAll('canvas[data-tw]');
      for (let i = 0; i < cvs.length; i++) TD.Render.towerIcon(cvs[i], cvs[i].dataset.tw, 0);
      $('btnStart').disabled = !M.stageUnlocked(p.era, p.stage);
    }

    selectEra(i) {
      const M = TD.Meta;
      if (!M.eraUnlocked(i)) { TD.Audio.play('error'); this.toast('Önce ' + C.eras[i - 1].year + ' ' + C.eras[i - 1].name + ' çağını tamamla', 'bad'); return; }
      this.pick.era = i;
      this.pick.stage = this.defaultStage(i);
      this.pick.arsenal = M.maxArsenal(i);
      this.setEraTheme(i);
      this.game.setMenuMap(i);
      this.renderPlay();
    }

    selectStage(s) {
      if (!TD.Meta.stageUnlocked(this.pick.era, s)) { TD.Audio.play('error'); this.toast('Önceki stage\'i tamamla', 'bad'); return; }
      this.pick.stage = s; this.renderPlay();
    }

    selectArsenal(a) {
      if (a > TD.Meta.maxArsenal(this.pick.era)) { TD.Audio.play('error'); this.toast('Bu cephanelik için Rebirth ' + a + ' gerekli', 'bad'); return; }
      this.pick.arsenal = a; this.renderPlay();
    }

    startGame() {
      const p = this.pick;
      if (!TD.Meta.stageUnlocked(p.era, p.stage)) return;
      this.game.newGame({ era: p.era, stage: p.stage, arsenal: p.arsenal });
    }

    /* ------------------------------------------------------------ Market */
    openMarket(tab) {
      this.showScreen('marketScreen');
      TD.IAP.init();
      // Web (itch.io) sürümü: gerçek para sekmeleri gizli, yalnızca elmasla kule açma
      const real = TD.IAP.available;
      const tabs = $('marketScreen').querySelectorAll('.tab');
      for (let i = 0; i < tabs.length; i++) if (tabs[i].dataset.tab !== 'tower') tabs[i].classList.toggle('hidden', !real);
      $('marketScreen').querySelector('[data-act="restoreIap"]').classList.toggle('hidden', !real);
      const sup = $('supportLink');
      if (sup) { sup.classList.toggle('hidden', real || !C.store.supportUrl); sup.href = C.store.supportUrl || '#'; }
      this.setMarketTab(real ? (tab || this.mkTab || 'dia') : 'tower');
    }

    setMarketTab(tab) {
      this.mkTab = tab;
      const tabs = $('marketScreen').querySelectorAll('.tab');
      for (let i = 0; i < tabs.length; i++) tabs[i].classList.toggle('on', tabs[i].dataset.tab === tab);
      $('paneDia').classList.toggle('hidden', tab !== 'dia');
      $('paneBundle').classList.toggle('hidden', tab !== 'bundle');
      $('paneTower').classList.toggle('hidden', tab !== 'tower');
      this.renderMarket();
    }

    renderMarket() {
      const M = TD.Meta, IAP = TD.IAP, S = C.store;
      $('marketDia').textContent = M.diamonds;
      $('mkBalance').textContent = M.diamonds;
      $('sandboxNote').classList.toggle('hidden', !(IAP.sandbox && IAP.available));
      let h = '';
      // 💎 Elmas paketleri
      for (let i = 0; i < S.diamondPacks.length; i++) {
        const p = S.diamondPacks[i];
        h += '<div class="pack' + (p.featured ? ' featured' : '') + '">' + (p.badge ? '<span class="pack-badge">' + p.badge + '</span>' : '') +
          '<div class="pack-gems">' + this.gemStack(p.diamonds + p.bonus) + '</div>' +
          '<h4>' + p.name + '</h4><div class="pack-amt">' + SVG.dia + '<b>' + p.diamonds.toLocaleString('tr-TR') + '</b></div>' +
          (p.bonus ? '<span class="bonus-chip">+' + p.bonus + ' bonus</span>' : '<span class="bonus-chip none">&nbsp;</span>') +
          '<div class="pack-price">' + IAP.formatPrice(p.price) + '</div>' +
          '<button class="mk-buy buy" data-act="buyPack" data-id="' + p.id + '">Satın Al</button></div>';
      }
      $('mkPacks').innerHTML = h;
      // 🎁 Tek seferlik paketler
      h = '';
      for (let i = 0; i < S.bundles.length; i++) {
        const b = S.bundles[i], g = b.grants, owned = M.ownsBundle(b.id);
        const items = [];
        if (g.diamonds) items.push(['💎', g.diamonds + ' elmas']);
        if (g.roles === 'all') items.push(['🏰', 'Tüm kuleler açılır (her çağ)']);
        else if (g.roles) g.roles.forEach(function (r) { items.push(['🗼', C.roles[r].label + ' kulesi kilidi (' + C.eras.map(function (e) { return C.towers[e.towers[r]].name; }).join(' / ') + ')']); });
        if (g.supportCharges) items.push(['✈️', g.supportCharges + ' ücretsiz Hava Desteği hakkı']);
        if (g.goldBoostWaves) items.push(['🪙', g.goldBoostWaves + ' dalga boyunca 2x altın']);
        if (g.rebirthBonus) items.push(['♻️', 'Rebirth puan bonusu: kalıcı +%' + Math.round(g.rebirthBonus * 100) + ' elmas kazancı']);
        if (g.title) items.push(['👑', '"' + g.title + '" ünvanı (sıralamada görünür)']);
        h += '<div class="bundle' + (owned ? ' owned' : '') + '">' +
          '<div class="bundle-head"><h4>' + b.name + '</h4>' + (b.tag ? '<span class="pack-badge static">' + b.tag + '</span>' : '') +
          '<span class="disc">-%' + b.discount + '</span></div>' +
          '<ul class="bundle-items">' + items.map(function (it) { return '<li><span class="bi">' + it[0] + '</span>' + it[1] + '</li>'; }).join('') + '</ul>' +
          '<div class="bundle-price"><s>' + IAP.formatPrice(b.original) + '</s><b>' + IAP.formatPrice(b.price) + '</b></div>' +
          (owned ? '<button class="mk-buy owned" disabled>✓ Alındı</button>' : '<button class="mk-buy buy" data-act="buyBundle" data-id="' + b.id + '">Satın Al</button>') +
          '<small class="once">Hesap başına yalnızca bir kez</small></div>';
      }
      $('mkBundles').innerHTML = h;
      // 🛒 Kule Aç
      h = '';
      for (let r = 0; r < C.roleOrder.length; r++) {
        const role = C.roleOrder[r], owned = M.roleUnlocked(role), cost = M.roleCost(role);
        const names = C.eras.map(function (e) { return C.towers[e.towers[role]].name; }).join(' · ');
        h += '<div class="mk-card' + (owned ? ' is-owned' : '') + '"><div class="mk-top"><div class="mk-icons">';
        for (let e = 0; e < C.eras.length; e++) h += '<canvas width="80" height="80" data-tw="' + C.eras[e].towers[role] + '"></canvas>';
        h += '</div><h4>' + C.roles[role].label + '</h4></div><div class="mk-names">' + names + '</div><p>' + ROLE_DESC[role] + '</p>';
        if (owned) h += '<button class="mk-buy owned" disabled>✓ AÇIK</button>';
        else if (M.diamonds < cost) h += '<button class="mk-buy short" data-act="buyRole" data-role="' + role + '">💎 Yetersiz · ' + cost + '</button>';
        else h += '<button class="mk-buy" data-act="buyRole" data-role="' + role + '">AÇ · ' + SVG.dia + ' ' + cost + '</button>';
        h += '</div>';
      }
      $('mkTowers').innerHTML = h;
      const cvs = $('mkTowers').querySelectorAll('canvas[data-tw]');
      for (let i = 0; i < cvs.length; i++) TD.Render.towerIcon(cvs[i], cvs[i].dataset.tw, 1);

      h = '';
      for (let i = 0; i < C.market.upgradeOrder.length; i++) {
        const id = C.market.upgradeOrder[i], u = C.market.upgrades[id], lv = M.upgradeLevel(id), cost = M.upgradeCost(id);
        let pips = '';
        for (let k = 0; k < u.costs.length; k++) pips += '<span class="pip' + (k < lv ? ' on' : '') + '"></span>';
        h += '<div class="mk-card"><h4>' + u.name + '</h4><p>' + u.desc + ' (seviye başına)</p><div class="pips">' + pips + '</div>' +
          (cost == null ? '<button class="mk-buy owned" disabled>MAKS. SEVİYE</button>'
            : '<button class="mk-buy' + (M.diamonds < cost ? ' poor' : '') + '" data-act="buyUpgrade" data-id="' + id + '">SEVİYE ' + (lv + 1) + ' · ' + SVG.dia + ' ' + cost + '</button>') + '</div>';
      }
      $('mkUpgrades').innerHTML = h;
    }

    /** Paket büyüklüğüne göre elmas yığını görseli. */
    gemStack(n) {
      const k = n < 150 ? 1 : n < 400 ? 2 : n < 800 ? 3 : n < 2000 ? 4 : 5;
      let s = '';
      for (let i = 0; i < k; i++) s += '<span class="gem" style="--i:' + i + '">' + SVG.dia + '</span>';
      return s;
    }

    /** Gerçek para ile satın alma: onay → IAP sağlayıcısı → ödül. */
    buyProduct(id) {
      const S = C.store, IAP = TD.IAP;
      const p = S.diamondPacks.find(function (x) { return x.id === id; }) || S.bundles.find(function (x) { return x.id === id; });
      if (!p || this.iapBusy) return;
      const what = p.diamonds != null ? (p.diamonds + p.bonus) + ' elmas' : p.name;
      this.confirm(p.name, what + ' · ' + IAP.formatPrice(p.price) + (IAP.sandbox ? '\n\nTEST MODU: gerçek ödeme alınmaz.' : ''), 'Öde ' + IAP.formatPrice(p.price), () => {
        this.iapBusy = true;
        this.toast('Ödeme işleniyor…', '');
        IAP.purchase(id).then((r) => {
          this.iapBusy = false;
          if (r.ok) {
            TD.Audio.play('unlock'); TD.Haptics.impact('heavy');
            this.toast(r.grant.diamonds ? '+' + r.grant.diamonds + ' elmas eklendi!' : p.name + ' etkinleştirildi!', 'dia');
          } else { TD.Audio.play('error'); this.toast(r.error, 'bad'); }
          this.renderMarket();
        });
      });
    }

    restorePurchases() {
      TD.IAP.restore().then((r) => {
        this.toast(r.ok ? (r.restored ? r.restored + ' paket geri yüklendi' : 'Geri yüklenecek paket yok') : r.error, r.ok ? 'gold' : 'bad');
        this.renderMarket();
      });
    }

    buyRole(role) {
      if (TD.Meta.buyRole(role)) {
        TD.Audio.play('buy'); TD.Haptics.impact('medium');
        this.toast(C.roles[role].label + ' kuleleri açıldı!', 'dia');
      } else { TD.Audio.play('error'); this.toast('Yetersiz elmas', 'bad'); }
      this.renderMarket();
    }

    buyUpgrade(id) {
      if (TD.Meta.buyUpgrade(id)) {
        TD.Audio.play('buy'); TD.Haptics.impact('medium');
        this.toast(C.market.upgrades[id].name + ' geliştirildi!', 'dia');
      } else { TD.Audio.play('error'); this.toast('Yetersiz elmas', 'bad'); }
      this.renderMarket();
    }

    /* ------------------------------------------------------------ Rebirth / onay */
    askRebirth() {
      const M = TD.Meta;
      if (!M.canRebirth()) return;
      const lv = M.rebirth + 1;
      const gain = lv === 1 ? 'Yıl 1000 haritalarında Modern Çağ (2000) cephaneliğini seçebilirsin.' : 'Yıl 2000 (ve 1000) haritalarında Fütüristik Çağ (3000) cephaneliğini seçebilirsin.';
      this.confirm('REBIRTH ' + lv, gain + ' Çağ ilerlemen sıfırlanır; elmaslar, Market açılımları ve geliştirmeler korunur. Ödül: +' + C.rebirth.bonusDiamonds[lv - 1] +
        ' elmas ve kalıcı +%' + Math.round(C.rebirth.diamondBonusPerLevel * 100) + ' elmas kazancı.', 'Rebirth At', () => {
        const r = M.doRebirth();
        if (!r) return;
        TD.Audio.play('rebirth'); TD.Haptics.impact('heavy');
        this.toast('REBIRTH ' + r.level + '! +' + r.bonus + ' elmas', 'dia');
        this.pick.era = 0;
        this.openPlay(true);
      });
    }

    confirm(title, text, yes, cb) {
      $('confirmTitle').textContent = title;
      $('confirmText').textContent = text;
      $('confirmYes').textContent = yes || 'Onayla';
      this.confirmCb = cb;
      $('confirmModal').classList.remove('hidden');
    }
    closeConfirm(ok) {
      $('confirmModal').classList.add('hidden');
      const cb = this.confirmCb; this.confirmCb = null;
      if (ok && cb) cb();
    }

    /* ------------------------------------------------------------ Ayarlar */
    openSettings() {
      this.showScreen('settingsScreen');
      this.refreshToggles();
      const M = TD.Meta;
      $('settingsInfo').textContent = 'Elmas: ' + M.diamonds + ' · Rebirth: ' + M.rebirth + ' · Toplam kazanılan elmas: ' + Math.round(M.data.lifetimeDiamonds) + ' · v' + C.meta.version;
    }

    refreshToggles() {
      const on = function (b) { return b ? 'Açık' : 'Kapalı'; };
      const hintsOn = this.game ? this.game.hints.enabled : true;
      const pairs = [['Sound', !TD.Audio.muted, 'Ses'], ['Haptics', TD.Haptics.enabled, 'Titreşim'], ['Hints', hintsOn, 'İpuçları']];
      for (let i = 0; i < pairs.length; i++) {
        const p = pairs[i];
        ['set', 'tgl'].forEach(function (pre) {
          const el = $(pre + p[0]);
          if (el) { el.textContent = p[2] + ': ' + on(p[1]); el.classList.toggle('off', !p[1]); }
        });
      }
    }

    /* ------------------------------------------------------------ Oyun olayları */
    onNewGame() {
      const g = this.game;
      this.cache.gold = this.cache.lives = -1; this.cache.wave = ''; this.cache.early = ''; this.cache.earlyVis = null; this.cache.sup = '';
      this.hideScreens();
      $('guideScreen').classList.add('hidden');
      $('hud').classList.remove('hidden');
      $('btnSupport').classList.remove('hidden');
      $('supportBanner').classList.add('hidden');
      $('eraLbl').textContent = g.era.year + (g.arsenalIdx !== g.eraIdx ? '+' : '');
      const sup = C.supports[g.arsenal.support];
      $('supIco').innerHTML = SUP_ICON[g.arsenal.support];
      $('supName').textContent = sup.name;
      $('supCost').textContent = sup.cost;
      this.setEraTheme(g.eraIdx);
      this.hideBoss();
      $('enemyInfo').classList.add('hidden');
      $('toastWrap').innerHTML = '';
      this.setSpeed(1);
      this.closePanel();
      const M = TD.Meta;
      if (M.data.goldBoostWaves > 0) setTimeout(() => this.toast('2x altın aktif: ' + M.data.goldBoostWaves + ' dalga', 'gold'), 400);
      if (M.data.supportCharges > 0) setTimeout(() => this.toast(M.data.supportCharges + ' ücretsiz hava desteği hakkın var', 'dia'), 900);
    }

    setSpeed(s) {
      this.game.setSpeed(s);
      const bs = $('speedGroup').querySelectorAll('[data-v]');
      for (let i = 0; i < bs.length; i++) bs[i].classList.toggle('on', +bs[i].dataset.v === s);
    }

    setSupportArming(on) {
      $('supportBanner').classList.toggle('hidden', !on);
      this.cache.sup = '';
    }

    onSelect(sel) {
      if (!sel) { this.closePanel(); return; }
      if (sel.tower) this.openTower(sel.tower);
      else this.openBuild(sel.slot, null);
    }

    /* ------------------------------------------------------------ Paneller */
    openBuild(slot, from) {
      const g = this.game, M = TD.Meta;
      this.panelMode = 'build'; this.panelSlot = slot; this.panelTower = null; this.replaceFrom = from || null;
      let h = '<div class="p-head"><div class="p-title">' + (from ? 'Değiştir: ' + esc(from.cfg.name) + '<small>Satış değeri (' + g.sellValue(from) + ') düşülür</small>'
        : 'Kule İnşa Et<small>Altın: <b class="gold-t">' + g.gold + '</b> · ' + g.arsenal.year + ' cephaneliği</small>') +
        '</div><button class="p-x" data-act="close" aria-label="Kapat">' + SVG.close + '</button></div><div class="build-grid">';
      for (let i = 0; i < C.roleOrder.length; i++) {
        const role = C.roleOrder[i], id = g.arsenal.towers[role], t = C.towers[id];
        if (!M.roleUnlocked(role)) {
          h += '<button class="b-card locked" data-act="lockedRole" data-role="' + role + '"><span class="b-lock">' + SVG.lock + '</span>' +
            '<canvas class="ticon" width="96" height="96" data-icon="' + id + '"></canvas><span class="b-txt"><span class="b-name">' + t.name + '</span><span class="b-tag">Market</span></span>' +
            '<span class="b-cost">' + SVG.dia + M.roleCost(role) + '</span></button>';
          continue;
        }
        const cur = from && from.type === id;
        const cost = from ? g.replaceCost(from, id) : g.towerCost(id);
        h += '<button class="b-card' + (cur ? ' current' : '') + '" data-act="build" data-type="' + id + '"' + (cur ? ' disabled' : '') + '>' +
          '<canvas class="ticon" width="96" height="96" data-icon="' + id + '"></canvas>' +
          '<span class="b-txt"><span class="b-name">' + t.name + '</span><span class="b-tag">' + t.tag + '</span></span>' +
          '<span class="b-cost" data-cost="' + cost + '">' + SVG.coin + (cost < 0 ? '+' + (-cost) : cost) + '</span></button>';
      }
      h += '</div>';
      const p = $('panel');
      p.innerHTML = h;
      const cv = p.querySelectorAll('canvas[data-icon]');
      for (let i = 0; i < cv.length; i++) TD.Render.towerIcon(cv[i], cv[i].dataset.icon, 0);
      p.classList.remove('hidden');
      this.placePanel(slot.x, slot.y);
      this.updatePanel();
    }

    openTower(t) {
      const g = this.game;
      this.panelMode = 'tower'; this.panelTower = t; this.panelSlot = t.slot; this.replaceFrom = null;
      const cfg = t.cfg, lv = t.level, max = cfg.levels.length - 1;
      const st = cfg.levels[lv], nx = lv < max ? cfg.levels[lv + 1] : null;
      const view = C.roles[cfg.role].view;
      let rows = '';
      for (let i = 0; i < view.length; i++) {
        const v = view[i];
        rows += '<div class="s-row"><span>' + v[1] + '</span><b>' + fmt(st[v[0]], v[2]) + (nx ? ' <i>→ ' + fmt(nx[v[0]], v[2]) + '</i>' : '') + '</b></div>';
      }
      let modes;
      if (cfg.targeting) {
        modes = '<div class="t-label">Hedefleme</div><div class="modes">';
        for (let i = 0; i < C.targetingModes.length; i++) {
          const m = C.targetingModes[i];
          modes += '<button class="mode' + (t.mode === m.id ? ' on' : '') + (m.id === 'weakness' ? ' special' : '') + '" data-act="mode" data-mode="' + m.id + '">' + m.label + '</button>';
        }
        modes += '</div>';
      } else modes = '<div class="t-note">Alan etkili: menzildeki tüm düşmanları aynı anda etkiler.</div>';
      const dt = C.damageTypes[cfg.damageType];
      const upCost = g.upgradeCost(t);
      const h = '<div class="p-head"><canvas class="ticon sm" width="84" height="84" data-icon="' + t.type + '"></canvas>' +
        '<div class="p-title">' + cfg.name + '<small>Seviye ' + (lv + 1) + '/' + (max + 1) + ' · <span style="color:' + dt.color + '">' + dt.label + '</span> · Yıl ' + C.eras[cfg.era].year + '</small></div>' +
        '<button class="p-x" data-act="close" aria-label="Kapat">' + SVG.close + '</button></div>' +
        '<div class="stats">' + rows + '</div>' + modes +
        '<div class="actions">' +
        '<button class="act up" data-act="upgrade"' + (nx ? '' : ' disabled') + '>' + (nx ? 'Yükselt <span class="cost">' + SVG.coin + upCost + '</span>' : 'MAKS.') + '</button>' +
        '<button class="act swap" data-act="swap">Değiştir</button>' +
        '<button class="act sell" data-act="sell">Sat <span class="cost">+<span class="sell-v">' + g.sellValue(t) + '</span></span></button>' +
        '</div>';
      const p = $('panel');
      p.innerHTML = h;
      TD.Render.towerIcon(p.querySelector('canvas[data-icon]'), t.type, lv);
      p.classList.remove('hidden');
      this.placePanel(t.x, t.y);
      this.updatePanel();
    }

    updatePanel() {
      const p = $('panel'), g = this.game;
      if (this.panelMode === 'build') {
        const gt = p.querySelector('.gold-t');
        if (gt) gt.textContent = g.gold;
        const cards = p.querySelectorAll('.b-card[data-type]');
        for (let i = 0; i < cards.length; i++) {
          const id = cards[i].dataset.type;
          const cost = this.replaceFrom ? g.replaceCost(this.replaceFrom, id) : g.towerCost(id);
          cards[i].classList.toggle('poor', g.gold < cost);
        }
        if (this.replaceFrom && g.towers.indexOf(this.replaceFrom) === -1) g.select(null);
      } else if (this.panelMode === 'tower') {
        const t = this.panelTower;
        if (!t || g.towers.indexOf(t) === -1) { g.select(null); return; }
        const up = p.querySelector('.act.up');
        if (up && t.level < t.maxLevel) up.classList.toggle('poor', g.gold < g.upgradeCost(t));
        const sv = p.querySelector('.sell-v');
        if (sv) sv.textContent = g.sellValue(t);
      }
    }

    placePanel(wx, wy) {
      const g = this.game, p = $('panel');
      const s = g.cam.w2s(wx, wy, { x: 0, y: 0 });
      p.classList.remove('pos-left', 'pos-right', 'pos-top', 'pos-bottom');
      const landscape = g.W > g.H && g.W >= 600;
      let pos;
      if (landscape) pos = s.x > g.W / 2 ? 'left' : 'right';
      else pos = s.y > g.H * 0.55 ? 'top' : 'bottom';
      p.classList.add('pos-' + pos);
      $('ui').dataset.panel = pos;
    }

    closePanel() {
      this.panelMode = null; this.panelTower = null; this.panelSlot = null; this.replaceFrom = null;
      $('ui').dataset.panel = '';
      const p = $('panel');
      p.classList.add('hidden');
      p.innerHTML = '';
    }

    /* ------------------------------------------------------------ Bildirimler */
    showHint(text, tone) {
      const h = $('hint');
      $('hintText').textContent = text;
      h.classList.toggle('warn', tone === 'warn');
      h.classList.remove('hidden', 'show');
      void h.offsetWidth;
      h.classList.add('show');
    }
    hideHint() { $('hint').classList.add('hidden'); }

    waveBanner(n, w) {
      const g = this.game, counts = {}, order = [];
      for (let i = 0; i < w.groups.length; i++) {
        const gr = w.groups[i];
        if (!counts[gr.type]) { counts[gr.type] = 0; order.push(gr.type); }
        counts[gr.type] += gr.count;
      }
      const sub = order.map(function (k) { return counts[k] + ' ' + g.enemyDefs[k].name; }).join(' · ');
      const b = $('banner');
      b.className = 'banner';
      b.innerHTML = '<b>' + (w.boss ? 'BOSS DALGASI' : 'DALGA ' + n) + '</b><span>' + sub + '</span>';
      void b.offsetWidth;
      b.className = 'banner show' + (w.boss ? ' boss' : '');
    }

    toast(msg, kind) {
      const wrap = $('toastWrap');
      while (wrap.children.length >= 3) wrap.removeChild(wrap.firstChild);
      const d = document.createElement('div');
      d.className = 'toast ' + (kind || '');
      d.textContent = msg;
      wrap.appendChild(d);
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 2100);
    }

    flashDamage() {
      const f = $('flash');
      f.classList.remove('on'); void f.offsetWidth; f.classList.add('on');
      const l = $('hudLives');
      l.classList.remove('hit'); void l.offsetWidth; l.classList.add('hit');
    }

    pulseGold() {
      const now = performance.now();
      if (now - this.lastPulse < 120) return;
      this.lastPulse = now;
      const el = $('hudGold');
      el.classList.remove('pulse'); void el.offsetWidth; el.classList.add('pulse');
    }

    showBoss(e) {
      $('bossName').textContent = e.cfg.name.toLocaleUpperCase('tr-TR');
      this.cache.boss = '';
      $('bossBar').classList.remove('hidden');
    }
    hideBoss() { $('bossBar').classList.add('hidden'); }

    showEnemyInfo(e) {
      const c = e.cfg, weak = [], res = [], notes = [];
      for (let i = 0; i < C.matrixTypes.length; i++) {
        const k = C.matrixTypes[i], lbl = C.damageTypes[k].label;
        const m = c.mult[k] != null ? c.mult[k] : 1;
        if (c.executeBy && c.executeBy.indexOf(k) !== -1) weak.push(lbl + ' (anında ölüm)');
        else if (m >= 1.15) weak.push(lbl + ' ×' + m);
        else if (m <= 0.6) res.push(lbl + ' ×' + m);
      }
      if (e.armor) notes.push('Zırh ' + Math.round(e.armor * 10) / 10 + ' (fiziksel hasardan düşer)');
      if (e.regen) notes.push('İyileşme ' + Math.round(e.regen) + '/sn' + (e.antiRegenTimer > 0 ? ' — ATEŞ KESİYOR' : ''));
      if (e.maxShield) notes.push('Kalkan ' + Math.ceil(e.shield) + '/' + e.maxShield + ' (ışın ×' + (c.shieldMult.beam || 1) + ')');
      if (c.ability) notes.push(c.abilityName + ': ' + c.ability.radius + ' birim içindeki kuleleri ' + c.ability.disableSec + ' sn susturur');
      if (c.slowResist) notes.push('Yavaşlatma direnci %' + Math.round(c.slowResist * 100));
      const el = $('enemyInfo');
      el.style.setProperty('--c', c.color);
      el.innerHTML = '<div class="ei-top"><canvas width="92" height="92"></canvas><div><b style="color:' + U_dark(c.color) + '">' + c.name + '</b><br><span class="ei-hp">Can ' + Math.ceil(e.hp) + '/' + e.maxHp + ' · Hız ' + c.speed + '</span></div></div>' +
        (weak.length ? '<div><span class="ok">Zayıf:</span> ' + weak.join(', ') + '</div>' : '') +
        (res.length ? '<div><span class="bad">Dirençli:</span> ' + res.join(', ') + '</div>' : '') +
        (notes.length ? '<div class="ei-n">' + notes.join(' · ') + '</div>' : '') +
        '<div class="ei-d">' + c.desc + '</div>';
      TD.Render.enemyIcon(el.querySelector('canvas'), c);
      this.infoCfg = c;
      el.classList.remove('hidden');
      this.infoTimer = 4.5;
    }

    /* ------------------------------------------------------------ Oyun içi ekranlar */
    pause() {
      const g = this.game;
      if (g.state !== 'playing' || g.paused) return;
      g.setPaused(true);
      TD.Audio.setLoops(0, 0, 0);
      this.refreshToggles();
      this.showScreen('pauseScreen');
    }
    autoPause() { if (this.game.state === 'playing' && !this.game.paused) this.pause(); }
    resume() { this.hideScreens(); this.game.setPaused(false); }

    showEnd(s) {
      const g = this.game;
      if (g.state !== 'won' && g.state !== 'lost') return;
      $('endTitle').textContent = s.win ? 'ZAFER!' : 'KALE DÜŞTÜ';
      $('endTitle').className = 'title ' + (s.win ? 'win' : 'lose');
      $('endSub').textContent = g.era.year + ' · ' + g.era.stages[g.stageIdx] + (s.win ? ' tamamlandı.' : ' — Dalga ' + s.wave + '/' + s.total + ' sırasında savunma çöktü.');
      this.lastSummary = s;
      $('endReward').innerHTML = SVG.dia + '<span>+' + s.diamonds + ' Elmas</span>';
      // Elmas dökümü: dalga bonusu / stage ödülü / ilk tamamlama bonusu (çarpan dahil)
      const bd = s.breakdown || { wave: s.diamonds, stage: 0, first: 0, mul: 1 };
      let bh = '<div><span>Dalga bonusu (' + s.cleared + ' dalga)</span><b>+' + bd.wave + '</b></div>';
      if (bd.stage) bh += '<div><span>Stage tamamlama ödülü</span><b>+' + bd.stage + '</b></div>';
      if (bd.first) bh += '<div class="hl"><span>İlk tamamlama bonusu</span><b>+' + bd.first + '</b></div>';
      if (bd.mul > 1) bh += '<div class="mul"><span>Rebirth / paket çarpanı</span><b>×' + (Math.round(bd.mul * 100) / 100) + ' dahil</b></div>';
      $('endBreak').innerHTML = bh;
      $('endRecord').classList.toggle('hidden', !s.newRecord);
      const notes = [];
      if (s.win && s.first) notes.push('<div class="note good">İlk kez tamamlandı! ×' + C.diamonds.firstClearMul + ' elmas bonusu</div>');
      if (s.eraUnlocked != null) notes.push('<div class="note good">YIL ' + C.eras[s.eraUnlocked].year + ' — ' + C.eras[s.eraUnlocked].name.toLocaleUpperCase('tr-TR') + ' AÇILDI!</div>');
      else if (s.eraCompleted) notes.push('<div class="note good">' + g.era.name + ' tamamlandı!</div>');
      if (s.canRebirth) notes.push('<div class="note rb">Tüm çağlar tamamlandı — REBIRTH hazır!</div>');
      if (!s.win && TD.Meta.diamonds >= 15) notes.push('<div class="note">İpucu: Market\'ten yeni kuleler ve geliştirmeler açabilirsin.</div>');
      $('endNotes').innerHTML = notes.join('');
      const rows = [
        ['Temizlenen Dalga', s.cleared + '/' + s.total], ['Öldürülen', s.kills], ['Sızan', s.leaked], ['Kalan Can', s.lives],
        ['Kazanılan Altın', s.gold], ['Kurulan Kule', s.built], ['Oyun Süresi', Math.floor(s.minutes) + ' dk ' + Math.round((s.minutes % 1) * 60) + ' sn'],
      ];
      $('endStats').innerHTML = rows.map(function (r) { return '<div><span>' + r[0] + '</span><b>' + r[1] + '</b></div>'; }).join('');
      let b = '';
      if (s.win && s.nextStage >= 0) b += '<button class="btn primary" data-act="next" data-i="' + s.nextStage + '">Sonraki Stage: ' + g.era.stages[s.nextStage] + '</button>';
      if (s.eraUnlocked != null) b += '<button class="btn primary" data-act="newEra" data-i="' + s.eraUnlocked + '">Yeni Çağa Geç: ' + C.eras[s.eraUnlocked].year + '</button>';
      if (s.canRebirth) b += '<button class="btn primary" data-act="newEra" data-i="0">Rebirth Ekranına Git</button>';
      b += '<button class="btn' + (s.win ? '' : ' primary') + '" data-act="retry">' + (s.win ? 'Yeni Haritada Tekrar' : 'Tekrar Dene') + '</button>';
      b += '<div class="row-btns"><button class="btn score" data-act="saveScore" data-i="' + g.eraIdx + '">Skoru Kaydet &amp; Sıralamaya Gir</button>' +
        '<button class="btn share" data-act="share">Paylaş</button></div>';
      b += '<button class="btn" data-act="quit">Ana Menü</button>';
      $('endBtns').innerHTML = b;
      $('hud').classList.add('hidden'); $('btnSupport').classList.add('hidden'); $('supportBanner').classList.add('hidden');
      this.showScreen('endScreen');
    }

    /* ------------------------------------------------------------ Rehber */
    openGuide() {
      const g = this.game, inGame = g.state !== 'menu';
      const e = inGame ? g.eraIdx : this.pick.era, a = inGame ? g.arsenalIdx : this.pick.arsenal;
      this.buildGuide(e, a);
      $('guideScreen').classList.remove('hidden');
      $('guideScreen').scrollTop = 0;
    }

    buildGuide(eraIdx, arsenalIdx) {
      const era = C.eras[eraIdx], ars = C.eras[arsenalIdx], M = TD.Meta;
      $('guideCtx').textContent = 'Harita: Yıl ' + era.year + ' ' + era.name + ' · Cephanelik: Yıl ' + ars.year;
      let h = '';
      for (let i = 0; i < C.roleOrder.length; i++) {
        const role = C.roleOrder[i], id = ars.towers[role], t = C.towers[id], dt = C.damageTypes[t.damageType];
        h += '<div class="g-card" style="--c:' + t.accent + '"><div class="g-top"><canvas width="92" height="92" data-tw="' + id + '"></canvas><div><b>' + t.name + '</b>' +
          '<span class="chip" style="--c:' + dt.color + '">' + dt.label + '</span>' + (M.roleUnlocked(role) ? '' : ' <span class="chip" style="--c:#6e6152">Market</span>') + '</div></div><p>' + t.desc + '</p>' +
          '<div class="g-cost">Maliyet: ' + t.levels.map(function (l, k) { return (k ? '↑' : '') + l.cost; }).join(' · ') + '</div></div>';
      }
      $('guideTowers').innerHTML = h;
      let cv = $('guideTowers').querySelectorAll('canvas[data-tw]');
      for (let i = 0; i < cv.length; i++) TD.Render.towerIcon(cv[i], cv[i].dataset.tw, 2);

      const defs = TD.buildEnemyDefs(era);
      this.guideDefs = defs;
      h = '';
      for (let i = 0; i < C.archetypeOrder.length; i++) {
        const id = C.archetypeOrder[i], e = defs[id];
        let chips = '';
        for (let k = 0; k < C.matrixTypes.length; k++) {
          const ty = C.matrixTypes[k], m = e.mult[ty] != null ? e.mult[ty] : 1;
          const ex = e.executeBy && e.executeBy.indexOf(ty) !== -1, armored = ty === 'physical' && e.armor > 0;
          const cls = ex || m >= 1.15 ? 'good' : (m <= 0.6 || armored) ? 'bad' : '';
          chips += '<span class="mx ' + cls + '">' + C.damageTypes[ty].label + ' <b>' + (ex ? 'ÖLÜM' : '×' + m + (armored ? ' −' + Math.round(e.armor * 10) / 10 + ' zırh' : '')) + '</b></span>';
        }
        const extra = [];
        if (e.regen) extra.push('İyileşme ' + e.regen + '/sn');
        if (e.shield) extra.push('Kalkan');
        if (e.ability) extra.push(e.abilityName);
        h += '<div class="g-card" style="--c:' + e.color + '"><div class="g-top"><canvas width="92" height="92" data-en="' + id + '"></canvas><div><b>' + e.name + '</b>' +
          '<span class="g-st">Can ' + Math.round(e.hp * era.hpMul) + ' · Hız ' + e.speed + (extra.length ? ' · ' + extra.join(' · ') : '') + '</span></div></div>' +
          '<p>' + e.desc + '</p><div class="mx-row">' + chips + '</div></div>';
      }
      $('guideEnemies').innerHTML = h;
      cv = $('guideEnemies').querySelectorAll('canvas[data-en]');
      for (let i = 0; i < cv.length; i++) TD.Render.enemyIcon(cv[i], defs[cv[i].dataset.en]);

      const sp = C.supports[ars.support], lv = M.upgradeLevel('command'), U2 = C.market.upgrades.command;
      $('guideSupport').textContent = sp.name + ': ' + sp.desc + ' Maliyet ' + sp.cost + ' altın · hasar ' + Math.round(sp.damage * (1 + U2.dmgPerLevel * lv)) +
        ' · bekleme ' + Math.round(sp.cooldownSec * (1 - U2.cdPerLevel * lv)) + ' sn · yarıçap ' + sp.radius + '. Sağ alttaki butona, sonra hedef bölgeye dokun.';
      const E = C.economy;
      $('guideEconomy').textContent = 'Altın stage içinde düşmanlardan ve dalga temizlemeden kazanılır; kule kurma, yükseltme/değiştirme ve hava desteğinde harcanır. ' +
        'Satışta harcamanın %' + Math.round(E.sellRefundRate * 100) + '\'i iade edilir (son alımdan sonraki ' + E.undoRefundWindowSec + ' sn içinde tam iade). ' +
        'Erken dalga kalan her saniye için ' + E.earlyCallGoldPerSec + ' altın verir. Elmas kalıcıdır: temizlenen her dalga ' + C.diamonds.perWaveCleared +
        ' elmas, stage bitirme ' + C.diamonds.stageClear.join('/') + ' elmas (ilk kez ×' + C.diamonds.firstClearMul + ', ileri çağlarda daha fazla). Elmasla Market\'ten kule ve geliştirme açılır.';
    }

    /** Android geri tuşu. true = işlendi; false = uygulamadan çıkılabilir. */
    handleBack() {
      const g = this.game;
      if (!$('nameScreen').classList.contains('hidden')) return true;   // ad belirlenmeden kapatılamaz
      if (!$('confirmModal').classList.contains('hidden')) { this.closeConfirm(false); return true; }
      if (!$('guideScreen').classList.contains('hidden')) { $('guideScreen').classList.add('hidden'); return true; }
      if (g.state === 'playing') {
        if (g.support.arming) { g.support.cancel(); return true; }
        if (g.paused) { this.resume(); return true; }
        if (g.sel) { g.select(null); return true; }
        this.pause(); return true;
      }
      if (g.state === 'won' || g.state === 'lost') { this.showMenu(); return true; }
      if (this.screen === 'playScreen' || this.screen === 'marketScreen' || this.screen === 'settingsScreen' || this.screen === 'rankScreen') { this.showMenu(); return true; }
      return false;
    }
  }

  /** Açık renkleri kart üzerinde okunur kılmak için koyulaştır. */
  function U_dark(hex) { return TD.U.shade(hex, 0.7); }

  TD.UI = UI;
})();
