/* =============================================================================
 * iap.js — Uygulama içi satın alma (IAP) katmanı.
 *
 * Oyun yalnızca TD.IAP.{init, products, purchase, restore} çağırır; ödeme
 * sağlayıcısı izole bir "provider" nesnesidir:
 *   • SandboxProvider: gerçek ödeme yok; satın alma ~0.7 sn sonra başarılı döner.
 *   • NativeProvider : Google Play Billing (cordova-plugin-purchase v13, Capacitor
 *     ile çalışır). Samsung IAP için aynı arayüzü uygulayan bir sağlayıcı yazmak
 *     yeterlidir: { name, init(), purchase(id), restore() }.
 * config.store.sandbox = false ve window.CdvPurchase mevcutsa NativeProvider seçilir.
 *
 * Her başarılı işlem bir defter (ledger) kaydına yazılır; aynı işlem iki kez
 * işlenmez. Ödül verme tek yerden yapılır: TD.Meta.grantProduct(id).
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, C = window.GameConfig;
  const LEDGER = 'iapLedger';

  function allProducts() {
    const S = C.store;
    return S.diamondPacks.map(function (p) { return { id: p.id, type: 'consumable', price: p.price, title: p.name }; })
      .concat(S.bundles.map(function (b) { return { id: b.id, type: 'nonConsumable', price: b.price, title: b.name }; }));
  }
  function ledger() { return TD.Store.get(LEDGER, []) || []; }
  function addLedger(entry) {
    const L = ledger();
    if (L.some(function (x) { return x.tx === entry.tx; })) return false;
    L.push(entry); TD.Store.set(LEDGER, L.slice(-200));
    return true;
  }

  /* ---------------------------------------------------------------- Sandbox */
  const SandboxProvider = {
    name: 'sandbox',
    init() { return Promise.resolve(true); },
    purchase(id) {
      return new Promise(function (resolve) {
        setTimeout(function () { resolve({ ok: true, productId: id, tx: 'sbx_' + Date.now() + '_' + Math.floor(Math.random() * 1e6), receipt: 'SANDBOX' }); }, 700);
      });
    },
    restore() {
      // Sandbox'ta geri yükleme: defterdeki tek seferlik ürünler
      const ids = ledger().map(function (x) { return x.id; });
      return Promise.resolve(C.store.bundles.filter(function (b) { return ids.indexOf(b.id) !== -1; }).map(function (b) { return b.id; }));
    },
  };

  /* ---------------------------------------------------------------- Google Play (cordova-plugin-purchase v13) */
  function createNativeProvider() {
    const CP = window.CdvPurchase;
    if (!CP) return null;
    const store = CP.store, pending = {};
    return {
      name: 'google-play',
      init() {
        store.register(allProducts().map(function (p) {
          return { id: p.id, type: p.type === 'consumable' ? CP.ProductType.CONSUMABLE : CP.ProductType.NON_CONSUMABLE, platform: CP.Platform.GOOGLE_PLAY };
        }));
        store.when()
          .approved(function (t) { t.verify(); })            // Üretimde sunucu tarafı makbuz doğrulaması önerilir
          .verified(function (r) {
            r.finish();
            const id = r.collection && r.collection[0] && r.collection[0].id;
            const cb = id && pending[id];
            if (cb) { delete pending[id]; cb({ ok: true, productId: id, tx: r.id || ('gp_' + Date.now()), receipt: 'GOOGLE_PLAY' }); }
          });
        return store.initialize([CP.Platform.GOOGLE_PLAY]).then(function () { return true; });
      },
      purchase(id) {
        return new Promise(function (resolve) {
          const prod = store.get(id, CP.Platform.GOOGLE_PLAY);
          const offer = prod && prod.getOffer();
          if (!offer) { resolve({ ok: false, error: 'Ürün mağazada bulunamadı' }); return; }
          pending[id] = resolve;
          offer.order().then(function (err) { if (err) { delete pending[id]; resolve({ ok: false, error: err.message || 'İptal edildi' }); } });
        });
      },
      restore() {
        return store.restorePurchases().then(function () {
          return C.store.bundles.filter(function (b) { const p = store.get(b.id, CP.Platform.GOOGLE_PLAY); return p && p.owned; }).map(function (b) { return b.id; });
        });
      },
    };
  }

  /* ---------------------------------------------------------------- Samsung IAP (Galaxy Store)
   * Yerel taraf: android/.../SamsungIapPlugin.java (native/samsung-iap). Tüketilebilir ürünler
   * (elmas paketleri) ödül verildikten sonra consume edilir; tek seferlik paketler non-consumable. */
  function createSamsungProvider() {
    const cap = window.Capacitor, P = cap && cap.Plugins && cap.Plugins.SamsungIap;
    if (!P) return null;
    const isConsumable = function (id) { return C.store.diamondPacks.some(function (p) { return p.id === id; }); };
    return {
      name: 'samsung',
      init() { return P.init({ mode: C.store.samsungMode }).then(function () { return true; }); },
      purchase(id) {
        return P.purchase({ itemId: id })
          .then(function (r) { return { ok: true, productId: id, tx: r.purchaseId, purchaseId: r.purchaseId, receipt: 'SAMSUNG' }; })
          .catch(function (e) { return { ok: false, error: (e && e.message) || 'Ödeme iptal edildi' }; });
      },
      finish(id, r) { return isConsumable(id) && r.purchaseId ? P.consume({ purchaseIds: r.purchaseId }).catch(function () {}) : Promise.resolve(); },
      restore() {
        return P.getOwned().then(function (res) {
          return (res.items || []).filter(function (i) { return !isConsumable(i.itemId); }).map(function (i) { return i.itemId; });
        });
      },
      /** Ödemesi alınmış ama (uygulama kapanması vb.) tüketilmemiş elmas paketleri. */
      pending() {
        return P.getOwned().then(function (res) { return (res.items || []).filter(function (i) { return isConsumable(i.itemId); }); });
      },
    };
  }

  let provider = SandboxProvider, ready = null, isWeb = true;

  TD.IAP = {
    get sandbox() { return provider.name === 'sandbox'; },
    get providerName() { return provider.name; },
    /** Gerçek para mağazası bu platformda gösterilsin mi? (itch.io web sürümünde kapalı) */
    get available() { return !isWeb || C.store.webStore || C.store.sandbox; },

    init() {
      if (ready) return ready;
      const cap = window.Capacitor;
      isWeb = !(cap && cap.isNativePlatform && cap.isNativePlatform());
      if (!C.store.sandbox && !isWeb) {
        const nat = C.store.nativeProvider === 'samsung' ? createSamsungProvider() : createNativeProvider();
        if (nat) provider = nat;
        else console.warn('[IAP] Yerel ödeme eklentisi bulunamadı (' + C.store.nativeProvider + ').');
      }
      ready = provider.init().then(function () {
        // Yarım kalmış tüketilebilir alımları kurtar (ödeme alındı, ödül verilmeden uygulama kapandı)
        if (!provider.pending) return true;
        return provider.pending().then(function (items) {
          items.forEach(function (it) {
            if (addLedger({ tx: it.purchaseId, id: it.itemId, ts: Date.now(), provider: provider.name, recovered: true })) TD.Meta.grantProduct(it.itemId);
            provider.finish(it.itemId, it);
          });
          return true;
        }).catch(function () { return true; });
      }).catch(function (e) { console.warn('[IAP] init', e); return true; });
      return ready;
    },

    products() { return allProducts(); },

    formatPrice(v) { return v.toLocaleString('tr-TR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ₺'; },

    /** Satın alır, doğrular, ödülü hesaba işler. Promise<{ok, grant?, error?}> */
    purchase(id) {
      const S = C.store;
      if (!this.available) return Promise.resolve({ ok: false, error: 'Bu sürümde mağaza kullanılamıyor' });
      if (S.bundles.some(function (b) { return b.id === id; }) && TD.Meta.ownsBundle(id)) return Promise.resolve({ ok: false, error: 'Bu paket zaten alındı' });
      return this.init().then(function () { return provider.purchase(id); }).then(function (r) {
        if (!r || !r.ok) return { ok: false, error: (r && r.error) || 'Satın alma tamamlanamadı' };
        if (!addLedger({ tx: r.tx, id: id, ts: Date.now(), provider: provider.name })) return { ok: false, error: 'İşlem zaten işlendi' };
        const grant = TD.Meta.grantProduct(id);
        if (grant && provider.finish) provider.finish(id, r);   // ödül verildikten SONRA tüket
        return { ok: !!grant, grant: grant, error: grant ? null : 'Ödül işlenemedi' };
      }).catch(function (e) { return { ok: false, error: (e && e.message) || 'Satın alma hatası' }; });
    },

    /** Tek seferlik paketleri geri yükler (cihaz değişimi / yeniden kurulum). */
    restore() {
      return this.init().then(function () { return provider.restore(); }).then(function (ids) {
        let n = 0;
        ids.forEach(function (id) { if (!TD.Meta.ownsBundle(id) && TD.Meta.grantProduct(id)) n++; });
        return { ok: true, restored: n };
      }).catch(function (e) { return { ok: false, error: (e && e.message) || 'Geri yükleme hatası' }; });
    },
  };
})();
