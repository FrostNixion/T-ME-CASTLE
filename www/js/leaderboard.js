/* =============================================================================
 * leaderboard.js — Küresel oyuncu sıralaması + oyuncu profili.
 *
 * Backend: Firebase Firestore (Spark ücretsiz plan) — SDK yerine REST API
 * (ek bağımlılık yok, Capacitor'da çevrimdışı açılışı bozmaz).
 *   • Çağ başına ayrı koleksiyon: scores_1000, scores_2000, scores_3000
 *   • Belge kimliği = oyuncu UUID'si (oyuncu başına tek satır; en iyi skor yazılır)
 *   • Sıralama: tek alan "score" = dalga → öldürme → kalan can → altın (Meta.scoreOf)
 *     Tek alan sıralaması olduğu için ek bileşik indeks gerekmez.
 * config.firebase.projectId placeholder kalırsa yerel modda çalışır.
 * ========================================================================== */
'use strict';
(function () {
  const TD = window.TD, C = window.GameConfig;
  const F = C.firebase;
  const NAME_RE = /^[A-Za-z0-9ÇĞİÖŞÜçğıöşü]+$/;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) { const r = (Math.random() * 16) | 0; return (c === 'x' ? r : (r & 3) | 8).toString(16); });
  }
  function base() { return 'https://firestore.googleapis.com/v1/projects/' + encodeURIComponent(F.projectId) + '/databases/(default)/documents'; }
  function key() { return 'key=' + encodeURIComponent(F.apiKey); }
  function req(url, opts, token) {
    const ac = window.AbortController ? new AbortController() : null;
    const t = ac ? setTimeout(function () { ac.abort(); }, F.timeoutMs) : 0;
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(url, Object.assign({ headers: headers, signal: ac ? ac.signal : undefined }, opts))
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }

  /* Firebase Anonymous Auth (REST). Her cihaz bir uid alır; Firestore kuralları
   * yalnızca kendi uid'sindeki belgeye yazmaya izin verir (başkasının skoru ezilemez). */
  let authPending = null;
  function signIn() {
    const a = TD.Store.get('fbAuth', null);
    if (a && a.idToken && a.exp > Date.now() + 60000) return Promise.resolve(a);
    if (authPending) return authPending;
    const save = function (uid, idToken, refreshToken, expiresIn) {
      const s = { uid: uid, idToken: idToken, refreshToken: refreshToken, exp: Date.now() + (+expiresIn || 3600) * 1000 };
      TD.Store.set('fbAuth', s); return s;
    };
    const fresh = function () {
      return req('https://identitytoolkit.googleapis.com/v1/accounts:signUp?' + key(), { method: 'POST', body: JSON.stringify({ returnSecureToken: true }) })
        .then(function (r) { return save(r.localId, r.idToken, r.refreshToken, r.expiresIn); });
    };
    const p = a && a.refreshToken
      ? req('https://securetoken.googleapis.com/v1/token?' + key(), { method: 'POST', body: JSON.stringify({ grant_type: 'refresh_token', refresh_token: a.refreshToken }) })
          .then(function (r) { return save(r.user_id, r.id_token, r.refresh_token, r.expires_in); }, fresh)
      : fresh();
    authPending = p.then(function (s) { authPending = null; return s; }, function (e) { authPending = null; throw e; });
    return authPending;
  }
  function int(v, max) { v = Math.round(+v || 0); return Math.max(0, Math.min(max, v)); }
  function toFields(o) {
    const f = {};
    for (const k in o) {
      const v = o[k];
      if (typeof v === 'string') f[k] = { stringValue: v };
      else if (Array.isArray(v)) f[k] = { arrayValue: { values: v.map(function (s) { return { stringValue: String(s) }; }) } };
      else if (Number.isInteger(v) && Math.abs(v) < 2e9) f[k] = { integerValue: String(v) };
      else f[k] = { doubleValue: v };
    }
    return { fields: f };
  }
  function fromFields(doc) {
    const o = {}, f = (doc && doc.fields) || {};
    for (const k in f) {
      const v = f[k];
      if ('stringValue' in v) o[k] = v.stringValue;
      else if ('integerValue' in v) o[k] = +v.integerValue;
      else if ('doubleValue' in v) o[k] = +v.doubleValue;
      else if ('arrayValue' in v) o[k] = (v.arrayValue.values || []).map(function (x) { return x.stringValue; });
    }
    return o;
  }

  const LB = {
    profile: null,

    get online() { return !!F.projectId && F.projectId.indexOf('YOUR_') !== 0 && !!F.apiKey && F.apiKey.indexOf('YOUR_') !== 0; },

    loadProfile() {
      const p = TD.Store.get('profile', null);
      this.profile = p && typeof p.uuid === 'string' ? p : { name: '', uuid: uuid() };
      if (!p) TD.Store.set('profile', this.profile);
      return this.profile;
    },
    hasName() { return !!(this.profile && this.profile.name); },

    /** Kullanıcı adı doğrulama: null = geçerli, aksi halde hata mesajı. */
    validateName(n) {
      n = (n || '').trim();
      if (n.length < C.profile.nameMin) return 'En az ' + C.profile.nameMin + ' karakter olmalı';
      if (n.length > C.profile.nameMax) return 'En fazla ' + C.profile.nameMax + ' karakter olabilir';
      if (!NAME_RE.test(n)) return 'Yalnızca harf ve rakam kullanılabilir';
      return null;
    },
    /** Tek seferlik: ad bir kez belirlenir. */
    setName(n) {
      if (this.hasName()) return 'Kullanıcı adı zaten belirlendi';
      const err = this.validateName(n);
      if (err) return err;
      this.profile.name = n.trim();
      TD.Store.set('profile', this.profile);
      return null;
    },

    /** Kişisel en iyi skoru çağ tablosuna yazar. Promise<{ok, online, rank?, error?}> */
    submit(eraIdx) {
      const M = TD.Meta, run = M.data.bestRun[eraIdx];
      if (!run) return Promise.resolve({ ok: false, error: 'Bu çağda kayıtlı skor yok' });
      if (!this.hasName()) return Promise.resolve({ ok: false, error: 'Önce kullanıcı adı belirle' });
      const year = C.eras[eraIdx].year;
      // Tam sayı ve sınırlar Firestore kurallarındaki skor doğrulamasıyla birebir aynı
      const clean = { waves: int(run.waves, 15), kills: int(run.kills, 99999), lives: int(run.lives, 99), gold: int(run.gold, 99999) };
      const doc = {
        name: this.profile.name, uuid: this.profile.uuid, era: year,
        waves: clean.waves, kills: clean.kills, lives: clean.lives, gold: clean.gold, stage: int(run.stage || 1, 9),
        score: M.scoreOf(clean), titles: M.titleTag(), ts: Date.now(),
      };
      // Yerel kopya (çevrimdışı ve yerel mod için)
      const loc = TD.Store.get('lbLocal', {}) || {};
      const list = (loc[year] || []).filter(function (x) { return x.uuid !== doc.uuid; });
      list.push(doc); loc[year] = list; TD.Store.set('lbLocal', loc);
      if (!this.online) return Promise.resolve({ ok: true, online: false });
      return signIn()
        .then(function (a) {
          const url = base() + '/' + F.collectionPrefix + year + '/' + encodeURIComponent(a.uid) + '?' + key();
          return req(url, { method: 'PATCH', body: JSON.stringify(toFields(doc)) }, a.idToken);
        })
        .then(() => this.rankOf(eraIdx, doc.score))
        .then(function (rank) { return { ok: true, online: true, rank: rank }; })
        .catch(function (e) { return { ok: false, online: true, error: 'Sunucuya ulaşılamadı (' + e.message + ')' }; });
    },

    /** Çağ tablosunun ilk N satırı. Promise<{ok, online, rows, error?}> */
    top(eraIdx) {
      const year = C.eras[eraIdx].year;
      const local = function () {
        const loc = TD.Store.get('lbLocal', {}) || {};
        return (loc[year] || []).slice().sort(function (a, b) { return b.score - a.score; }).slice(0, F.topLimit);
      };
      if (!this.online) return Promise.resolve({ ok: true, online: false, rows: local() });
      const body = { structuredQuery: { from: [{ collectionId: F.collectionPrefix + year }], orderBy: [{ field: { fieldPath: 'score' }, direction: 'DESCENDING' }], limit: F.topLimit } };
      return req(base() + ':runQuery?' + key(), { method: 'POST', body: JSON.stringify(body) })
        .then(function (res) { return { ok: true, online: true, rows: res.filter(function (r) { return r.document; }).map(function (r) { return fromFields(r.document); }) }; })
        .catch(function (e) { return { ok: false, online: true, rows: local(), error: 'Çevrimiçi sıralama alınamadı (' + e.message + ') — yerel skorlar gösteriliyor' }; });
    },

    /** Belirli skorun sırası (1 tabanlı). */
    rankOf(eraIdx, score) {
      const year = C.eras[eraIdx].year;
      if (!this.online) {
        const loc = (TD.Store.get('lbLocal', {}) || {})[year] || [];
        return Promise.resolve(loc.filter(function (x) { return x.score > score; }).length + 1);
      }
      const body = { structuredAggregationQuery: {
        structuredQuery: { from: [{ collectionId: F.collectionPrefix + year }], where: { fieldFilter: { field: { fieldPath: 'score' }, op: 'GREATER_THAN', value: { doubleValue: score } } } },
        aggregations: [{ alias: 'n', count: {} }] } };
      return req(base() + ':runAggregationQuery?' + key(), { method: 'POST', body: JSON.stringify(body) })
        .then(function (res) { const v = res[0] && res[0].result && res[0].result.aggregateFields && res[0].result.aggregateFields.n; return (v ? +v.integerValue : 0) + 1; });
    },
  };

  TD.Leaderboard = LB;
})();
