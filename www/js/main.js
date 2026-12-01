/* =============================================================================
 * main.js — Önyükleme ve yükleme ekranı (gerçek adımlara bağlı ilerleme çubuğu),
 * mobil jest engelleri, görünürlük/arka plan yönetimi ve Capacitor entegrasyonu
 * (StatusBar, SplashScreen, Android geri tuşu). Capacitor yoksa sessizce atlanır.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, C = window.GameConfig;

  function boot() {
    TD.Meta.load();
    TD.Leaderboard.loadProfile();
    TD.IAP.init();
    const ui = new TD.UI();
    const game = new TD.Game(document.getElementById('game'), ui);
    TD.game = game;

    // ---------------------------------------------------------- Yükleme adımları
    const steps = [
      ['Zaman çizgisi hazırlanıyor…', 'YIL 1000', function () {}],
      ['Orta Çağ köyleri ve nehirleri çiziliyor…', 'YIL 1000', function () { ui.buildThumb(0); }],
      ['Modern Çağ otoyolları döşeniyor…', 'YIL 2000', function () { ui.buildThumb(1); }],
      ['Uzay üsleri ve gökdelenler kuruluyor…', 'YIL 3000', function () { ui.buildThumb(2); }],
      ['Cephanelik hazırlanıyor…', null, function () {
        const cv = document.createElement('canvas'); cv.width = cv.height = 64;
        for (const id in C.towers) TD.Render.towerIcon(cv, id, 2);
        ['#ff8a1e', '#ffd27a', '#56524c', '#4d4740', '#ffffff', '#7ff3ff', '#fff2a8', '#ffb02e', '#4a4440'].forEach(function (c) { TD.softSprite(c); });
      }],
      ['Hazır!', null, function () {}],
    ];
    const t0 = performance.now(), MIN_MS = 1300;
    let i = 0;
    function next() {
      if (i < steps.length) {
        const s = steps[i];
        ui.setLoading((i + 0.5) / steps.length, s[0], s[1]);
        // Önce ilerlemeyi çiz, sonra adımı çalıştır
        requestAnimationFrame(function () {
          try { s[2](); } catch (e) { console.error(e); }
          i++;
          setTimeout(next, 30);
        });
      } else {
        ui.setLoading(1, 'Hazır!');
        setTimeout(function () {
          ui.showMenu();
          // İlk açılış: tek seferlik kullanıcı adı ekranı
          if (!TD.Leaderboard.hasName()) ui.showNameScreen(function () { ui.showMenu(); });
        }, Math.max(150, MIN_MS - (performance.now() - t0)));
      }
    }
    next();

    // PWA manifest yalnızca http(s) üzerinden (file:// testlerinde konsol hatası olmasın)
    if (/^https?:/.test(location.protocol)) {
      const l = document.createElement('link');
      l.rel = 'manifest'; l.href = 'manifest.webmanifest';
      document.head.appendChild(l);
    }

    // Mobil tarayıcı jestlerini engelle
    document.addEventListener('touchmove', function (e) {
      if (e.touches.length > 1 || !(e.target.closest && e.target.closest('.scroll, .panel'))) e.preventDefault();
    }, { passive: false });
    document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
    document.addEventListener('dblclick', function (e) { e.preventDefault(); });
    document.addEventListener('contextmenu', function (e) { e.preventDefault(); });

    const unlock = function () { TD.Audio.unlock(); };
    window.addEventListener('pointerdown', unlock, { passive: true });
    window.addEventListener('keydown', unlock);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { ui.autoPause(); TD.Audio.suspend(); }
      else TD.Audio.resume();
    });

    // Masaüstü test kısayolları
    window.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.key === 'Escape') { ui.handleBack(); return; }
      if (game.state !== 'playing') return;
      if (e.key === ' ') { e.preventDefault(); if (game.paused) ui.resume(); else ui.pause(); }
      else if (e.key === '1' || e.key === '2' || e.key === '3') ui.setSpeed(+e.key);
      else if (e.key === 'e' || e.key === 'E') game.startWave(true);
      else if (e.key === 'q' || e.key === 'Q') game.support.toggleArm();
    });

    // Capacitor (Android) entegrasyonu
    const cap = window.Capacitor;
    if (cap && cap.isNativePlatform && cap.isNativePlatform()) {
      const P = cap.Plugins || {};
      const safe = function (fn) { try { const r = fn(); if (r && r.catch) r.catch(function () {}); } catch (e) { /* eklenti yok */ } };
      if (P.StatusBar) safe(function () { return P.StatusBar.hide(); });
      if (P.SplashScreen) setTimeout(function () { safe(function () { return P.SplashScreen.hide(); }); }, 200);
      if (P.App) {
        safe(function () { return P.App.addListener('backButton', function () { if (!ui.handleBack()) P.App.exitApp(); }); });
        safe(function () {
          return P.App.addListener('appStateChange', function (s) {
            if (!s.isActive) { ui.autoPause(); TD.Audio.suspend(); } else TD.Audio.resume();
          });
        });
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
