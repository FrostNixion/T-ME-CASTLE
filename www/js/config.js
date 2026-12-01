/* =============================================================================
 * ZAMAN KALESİ / CHRONO DEFENSE — GameConfig
 * -----------------------------------------------------------------------------
 * Oyun dengesinin TAMAMI bu dosyadadır: çağlar, kuleler (çağ başına 5 rol),
 * düşman arketipleri + çağa özel görünümleri, zayıflık matrisi, dalga şablonları,
 * stage kuralları, ekonomi (Altın + Elmas), Market, Rebirth, hava destekleri,
 * harita üretim parametreleri ve ipucu metinleri.
 *
 * Birimler: mesafe = dünya birimi (harita 16x9), süre = saniye, hız = birim/sn.
 * ========================================================================== */
'use strict';
(function () {
  /** Temel (Yıl 1000) kule kademelerinden ileri çağ sürümlerini türetir. */
  function scale(levels, k) {
    return levels.map(function (l) {
      const o = {};
      for (const key in l) {
        let v = l[key];
        if (key === 'cost') v = Math.round((v * (k.cost || 1)) / 5) * 5;
        else if (key === 'damage' || key === 'dps' || key === 'burnDps') v = Math.round(v * (k.dmg || 1) * 10) / 10;
        else if (key === 'range') v = Math.round(v * (k.range || 1) * 100) / 100;
        else if (key === 'fireRate') v = Math.round(v * (k.rate || 1) * 100) / 100;
        else if (key === 'slow' && k.slow) v = Math.round(v * k.slow * 100) / 100;
        else if (key === 'splash' && k.splash) v = Math.round(v * k.splash * 100) / 100;
        else if (key === 'projectileSpeed' && k.speed) v = Math.round(v * k.speed * 10) / 10;
        o[key] = v;
      }
      return o;
    });
  }

  // ------------------------------------------------------------ Rol temel değerleri (Yıl 1000)
  const BASE = {
    gun: [
      { cost: 55,  damage: 8,  fireRate: 3.5, range: 2.7,  projectileSpeed: 11 },
      { cost: 70,  damage: 12, fireRate: 4.5, range: 2.95, projectileSpeed: 12 },
      { cost: 125, damage: 18, fireRate: 5.5, range: 3.2,  projectileSpeed: 13 },
    ],
    fire: [
      { cost: 85,  dps: 14, burnDps: 5,  burnDuration: 2.0, antiRegenSec: 3.0, range: 1.65 },
      { cost: 100, dps: 23, burnDps: 9,  burnDuration: 2.5, antiRegenSec: 3.5, range: 1.85 },
      { cost: 165, dps: 36, burnDps: 15, burnDuration: 3.0, antiRegenSec: 4.0, range: 2.05 },
    ],
    beam: [
      { cost: 120, dps: 9,  rampGrowth: 1.55, rampMax: 6, range: 3.0 },
      { cost: 140, dps: 15, rampGrowth: 1.6,  rampMax: 7, range: 3.3 },
      { cost: 230, dps: 24, rampGrowth: 1.65, rampMax: 8, range: 3.6 },
    ],
    slow: [
      { cost: 75,  slow: 0.55, slowDurationSec: 0.9, dps: 2, range: 2.0,  pulseSec: 0.9 },
      { cost: 90,  slow: 0.45, slowDurationSec: 1.1, dps: 4, range: 2.25, pulseSec: 0.8 },
      { cost: 150, slow: 0.33, slowDurationSec: 1.3, dps: 7, range: 2.5,  pulseSec: 0.7 },
    ],
    blast: [
      { cost: 140, damage: 50,  splash: 1.0,  fireRate: 0.45, range: 4.2, projectileSpeed: 5.5, turnRate: 6 },
      { cost: 165, damage: 90,  splash: 1.15, fireRate: 0.55, range: 4.6, projectileSpeed: 6.2, turnRate: 7 },
      { cost: 260, damage: 150, splash: 1.3,  fireRate: 0.7,  range: 5.0, projectileSpeed: 7.0, turnRate: 8 },
    ],
  };
  const E2 = { cost: 1.15, dmg: 1.6, range: 1.05 };   // Yıl 2000 kule ölçeği
  const E3 = { cost: 1.3,  dmg: 2.5, range: 1.1 };    // Yıl 3000 kule ölçeği

  window.GameConfig = {
    meta: { title: 'ZAMAN KALESİ', subtitle: 'CHRONO DEFENSE', version: '2.0.0' },

    world: { w: 16, h: 9 },

    // ---------------------------------------------------------------- Ekonomi (Altın: stage içi)
    economy: {
      startGold: 220,
      startLives: 20,
      sellRefundRate: 0.7,
      undoRefundWindowSec: 4,
      earlyCallGoldPerSec: 3,
      earlyCallMaxBonus: 75,
      waveClearBonusBase: 15,
      waveClearBonusPerWave: 4,
    },

    // ---------------------------------------------------------------- Elmas (kalıcı meta para)
    diamonds: {
      starting: 10,                 // İlk açılış hediyesi
      perWaveCleared: 2,            // Kaybedilen oyunlarda da kazanılır
      stageClear: [15, 25, 40],     // Stage 1/2/3 bitirme ödülü (çağ çarpanıyla)
      firstClearMul: 1.5,           // Stage'i ilk kez bitirme bonusu
    },

    waveTiming: { firstDelaySec: 25, betweenDelaySec: 14, hpGrowthPerWave: 0.14, goldGrowthPerWave: 0.02 },
    gameSpeeds: [1, 2, 3],

    combat: {
      armorMinDamageFraction: 0.15,
      ricochetFxThreshold: 0.6,
      resistFxThreshold: 0.3,
      retargetIntervalSec: 0.2,
      idleSearchIntervalSec: 0.08,
      splashEdgeFalloff: 0.5,
      enemyLateralSpread: 0.16,
    },

    damageTypes: {
      physical:  { label: 'Fiziksel',  color: '#c9a25a' },
      fire:      { label: 'Ateş',      color: '#e2622b' },
      beam:      { label: 'Işın',      color: '#d94fa8' },
      cold:      { label: 'Soğuk',     color: '#4f9fd1' },
      explosive: { label: 'Patlayıcı', color: '#7f9a2e' },
      support:   { label: 'Destek',    color: '#c8463d' },
    },
    matrixTypes: ['physical', 'fire', 'beam', 'cold', 'explosive'],

    targetingModes: [
      { id: 'first',    label: 'İlk' },
      { id: 'last',     label: 'Son' },
      { id: 'strong',   label: 'En Yüksek Can' },
      { id: 'weak',     label: 'En Düşük Can' },
      { id: 'weakness', label: 'Anti-Zırh' },
    ],

    // ---------------------------------------------------------------- Kule rolleri
    // view: panelde gösterilecek istatistikler [anahtar, etiket, biçim]
    roleOrder: ['gun', 'fire', 'beam', 'slow', 'blast'],
    roles: {
      gun:   { label: 'Atıcı',      view: [['damage', 'Hasar', 'n'], ['fireRate', 'Atış/sn', 'n'], ['range', 'Menzil', 'r']] },
      fire:  { label: 'Ateş',       view: [['dps', 'Alan Hasarı/sn', 'n'], ['burnDps', 'Yanma/sn', 'n'], ['antiRegenSec', 'İyileşme Kesme', 's'], ['range', 'Menzil', 'r']] },
      beam:  { label: 'Işın',       view: [['dps', 'Taban Hasar/sn', 'n'], ['rampMax', 'Maks. Çarpan', 'x'], ['range', 'Menzil', 'r']] },
      slow:  { label: 'Yavaşlatma', view: [['slow', 'Yavaşlatma', 'pct'], ['dps', 'Soğuk Hasar/sn', 'n'], ['range', 'Menzil', 'r']] },
      blast: { label: 'Top / Füze', view: [['damage', 'Patlama Hasarı', 'n'], ['splash', 'Etki Alanı', 'r'], ['fireRate', 'Atış/sn', 'n'], ['range', 'Menzil', 'r']] },
    },

    // ---------------------------------------------------------------- Kuleler (çağ başına 5)
    // style: çizim stili, proj: mermi görünümü, beam: ışın görünümü
    towers: {
      // ===== YIL 1000 — ORTA ÇAĞ
      archer: { era: 0, role: 'gun', name: 'Okçu Kulesi', tag: 'Ok atışı', style: 'archer', proj: 'arrow',
        color: '#8a5a2b', accent: '#e8c170', damageType: 'physical', behavior: 'projectile', targeting: true, turnSpeed: 10,
        desc: 'Hızlı ok atışları. Kalabalık ve hızlı birlikler için temel savunma; zırha karşı zayıf.', levels: BASE.gun },
      oil: { era: 0, role: 'fire', name: 'Kızgın Yağ Kulesi', tag: 'Alan DoT', style: 'oil',
        color: '#6b3a1f', accent: '#ff8a1e', damageType: 'fire', behavior: 'area', targeting: false, turnSpeed: 8,
        desc: 'Kaynar yağ döker: menzildeki TÜM düşmanlara yanma hasarı verir ve iyileşmeyi keser.', levels: BASE.fire },
      mirror: { era: 0, role: 'beam', name: 'Güneş Aynası', tag: 'Artan ışın', style: 'mirror', beam: 'sun',
        color: '#b08a2e', accent: '#fff2a8', damageType: 'beam', behavior: 'beam', targeting: true, turnSpeed: 8,
        desc: 'Güneşi tek hedefe odaklar; kilitli kaldıkça hasar katlanır. Zırhı yok sayar.', levels: BASE.beam },
      rune: { era: 0, role: 'slow', name: 'Ayaz Rünü', tag: 'Yavaşlatır', style: 'rune',
        color: '#5f7c99', accent: '#9fe3ff', damageType: 'cold', behavior: 'aura', targeting: false, turnSpeed: 0,
        desc: 'Kadim buz rünü: alandaki düşmanların hareket ve saldırı hızını düşürür.', levels: BASE.slow },
      cannon: { era: 0, role: 'blast', name: 'Kuşatma Topu', tag: 'Gülle', style: 'cannon', proj: 'ball',
        color: '#5b4a3a', accent: '#c9a25a', damageType: 'explosive', behavior: 'missile', targeting: true, turnSpeed: 5,
        desc: 'Uzun menzilli balistik gülle; alan patlaması. Gece Vampirlerinin tek gerçek zayıflığı.', levels: BASE.blast },

      // ===== YIL 2000 — MODERN ÇAĞ
      mg: { era: 1, role: 'gun', name: 'Çift Namlulu MG', tag: 'Yüksek atış hızı', style: 'mg', proj: 'tracer',
        color: '#5d6b4a', accent: '#f2c14e', damageType: 'physical', behavior: 'projectile', targeting: true, turnSpeed: 14,
        desc: 'Çift namlulu ağır makineli: çok yüksek atış hızı, düşük tekil hasar.',
        levels: scale(BASE.gun, { cost: 1.15, dmg: 0.75, rate: 2.2, range: 1.05, speed: 1.5 }) },
      flamer: { era: 1, role: 'fire', name: 'Alev Püskürtücü', tag: 'Alan DoT', style: 'flamer',
        color: '#8c2f24', accent: '#ffb02e', damageType: 'fire', behavior: 'area', targeting: false, turnSpeed: 10,
        desc: 'Basınçlı alev: alandaki tüm düşmanları yakar ve iyileşmeyi keser.', levels: scale(BASE.fire, E2) },
      laser: { era: 1, role: 'beam', name: 'Taktik Lazer', tag: 'Artan ışın', style: 'laser', beam: 'laser',
        color: '#4b5560', accent: '#ff3b3b', damageType: 'beam', behavior: 'beam', targeting: true, turnSpeed: 9,
        desc: 'Kilitlendikçe hasarı katlanan lazer. Tank ve Gunship avcısı.', levels: scale(BASE.beam, E2) },
      cryo: { era: 1, role: 'slow', name: 'Kriyo / Şok Kulesi', tag: 'Yavaşlatır', style: 'cryo',
        color: '#5c87a8', accent: '#bfefff', damageType: 'cold', behavior: 'aura', targeting: false, turnSpeed: 0,
        desc: 'Sıvı azot sisi ve şok darbesi: hareket ve saldırı hızını düşürür.', levels: scale(BASE.slow, { cost: 1.15, dmg: 1.6, range: 1.05, slow: 0.92 }) },
      missile: { era: 1, role: 'blast', name: 'Güdümlü Füze Bataryası', tag: 'Güdümlü', style: 'missile', proj: 'missile',
        color: '#56603f', accent: '#e04a3a', damageType: 'explosive', behavior: 'missile', targeting: true, turnSpeed: 6,
        desc: 'Hedefi takip eden füzeler; ağır alan hasarı. Hayalet Drone\'ları tek vuruşta düşürür.', levels: scale(BASE.blast, E2) },

      // ===== YIL 3000 — FÜTÜRİSTİK ÇAĞ
      plasma: { era: 2, role: 'gun', name: 'Plazma Pulse Topu', tag: 'Plazma atımı', style: 'plasma', proj: 'plasma',
        color: '#d7e3ea', accent: '#2fd3c8', damageType: 'physical', behavior: 'projectile', targeting: true, turnSpeed: 14,
        desc: 'Yüksek frekanslı plazma atımları; hızlı ve isabetli.',
        levels: scale(BASE.gun, { cost: 1.3, dmg: 1.4, rate: 1.8, range: 1.1, speed: 1.6 }) },
      arc: { era: 2, role: 'fire', name: 'Termal Ark', tag: 'Alan DoT', style: 'arc',
        color: '#8a5a3c', accent: '#ff9a3c', damageType: 'fire', behavior: 'area', targeting: false, turnSpeed: 0,
        desc: 'Isıl plazma arkları menzildeki herkese sıçrar; yakar ve rejenerasyonu bastırır.', levels: scale(BASE.fire, E3) },
      prism: { era: 2, role: 'beam', name: 'Kuantum Prizma', tag: 'Artan ışın', style: 'prism', beam: 'prism',
        color: '#7a5cd6', accent: '#7ff3ff', damageType: 'beam', behavior: 'beam', targeting: true, turnSpeed: 10,
        desc: 'Kırılan kuantum ışını; kilitlendikçe katlanır. Mech ve Ana Gemi kalkanını eritir.', levels: scale(BASE.beam, E3) },
      graviton: { era: 2, role: 'slow', name: 'Graviton Stasis Alanı', tag: 'Stasis', style: 'graviton',
        color: '#4b3d7a', accent: '#c59cff', damageType: 'cold', behavior: 'aura', targeting: false, turnSpeed: 0,
        desc: 'Yerçekimi alanı zamanı büker: düşmanları ağır çekime sokar.', levels: scale(BASE.slow, { cost: 1.3, dmg: 2.5, range: 1.1, slow: 0.82 }) },
      torpedo: { era: 2, role: 'blast', name: 'Foton Torpido Bataryası', tag: 'Foton', style: 'torpedo', proj: 'torpedo',
        color: '#39465e', accent: '#ffd86b', damageType: 'explosive', behavior: 'missile', targeting: true, turnSpeed: 7,
        desc: 'Güdümlü foton torpidoları; devasa alan patlaması. Faz Hayaletlerini yok eder.', levels: scale(BASE.blast, E3) },
    },

    // ---------------------------------------------------------------- Düşman arketipleri (Yıl 1000 ölçeği)
    // mult: hasar tipi çarpanları (yoksa 1). armor: fiziksel hasardan düşülür (çağ armorMul ile ölçeklenir).
    archetypes: {
      runner:  { hp: 28,  speed: 2.1,  gold: 4,  lives: 1, radius: 0.18, regen: 0,  armor: 0, mult: {} },
      raider:  { hp: 85,  speed: 1.35, gold: 7,  lives: 1, radius: 0.23, regen: 3,  armor: 0, mult: { fire: 1.15 } },
      brute:   { hp: 560, speed: 0.6,  gold: 28, lives: 3, radius: 0.36, regen: 18, armor: 0, mult: { physical: 0.9, fire: 1.2 } },
      phantom: { hp: 120, speed: 2.9,  gold: 15, lives: 2, radius: 0.22, regen: 0,  armor: 0,
        mult: { physical: 0.06, fire: 0.25, beam: 0.2, cold: 0.5, explosive: 3 }, executeBy: ['explosive'] },
      armored: { hp: 420, speed: 0.85, gold: 24, lives: 2, radius: 0.3,  regen: 0,  armor: 7,
        mult: { fire: 0.5, beam: 1.4, cold: 0.6, explosive: 0.75 } },
      boss:    { hp: 4600, speed: 0.42, gold: 300, lives: 20, radius: 0.6, regen: 0, armor: 3, boss: true,
        shield: 2200, shieldRegenDelaySec: 3, shieldRegenPerSec: 90,
        shieldMult: { beam: 1.6, fire: 0.5, cold: 0.5 }, mult: { beam: 1.2, explosive: 0.9 },
        slowResist: 0.5, stunResist: 0.6,
        ability: { cooldownSec: 7, radius: 2.4, disableSec: 2.5, telegraphSec: 0.8 } },
    },
    archetypeOrder: ['runner', 'raider', 'brute', 'phantom', 'armored', 'boss'],

    // ---------------------------------------------------------------- Çağlar
    eras: [
      {
        idx: 0, year: 1000, key: 'medieval', name: 'Orta Çağ', hpMul: 1.0, goldMul: 1.0, armorMul: 1.0, diamondMul: 1.0,
        support: 'arrowRain', desc: 'Toprak yollar, köyler, ormanlar ve kale surları.',
        towers: { gun: 'archer', fire: 'oil', beam: 'mirror', slow: 'rune', blast: 'cannon' },
        stages: ['Sınır Köyü', 'Değirmen Geçidi', 'Kara Kale Kuşatması'],
        enemies: {
          runner:  { name: 'Goblin Akıncı', shape: 'goblin', color: '#6fa33c', desc: 'Çevik goblin akıncılar; düşük can, yüksek hız.' },
          raider:  { name: 'Berserker', shape: 'berserker', color: '#c0562f', desc: 'Öfkeli savaşçılar; sürü halinde gelir, yaraları kapanır.' },
          brute:   { name: 'Kaya Trolü', shape: 'rockTroll', color: '#7d8a80', desc: 'Taştan dev; çok ağır yürür, hızla iyileşir.' },
          phantom: { name: 'Gece Vampiri', shape: 'vampire', color: '#5d3a8c', flying: true, desc: 'Uçan gece avcısı; oklara neredeyse bağışık, gülleyle anında ölür.' },
          armored: { name: 'Zırhlı Şövalye', shape: 'knight', color: '#9aa4b1', desc: 'Plaka zırh okları sektirir; güneş ışını zırhı ısıtıp deler.' },
          boss:    { name: 'Kara Ejderha', shape: 'dragon', color: '#3d2b4f', flying: true, shieldColor: '#b07bff', abilityName: 'Korku Kükremesi',
            desc: 'Büyülü pullarla korunan ejderha. Kükremesi yakındaki kuleleri dehşete düşürüp susturur.' },
        },
      },
      {
        idx: 1, year: 2000, key: 'modern', name: 'Modern Çağ', hpMul: 1.95, goldMul: 1.4, armorMul: 1.0, diamondMul: 1.3,
        support: 'airStrike', desc: 'Otoyollar, kavşaklar, rüzgar türbinleri ve askeri üsler.',
        towers: { gun: 'mg', fire: 'flamer', beam: 'laser', slow: 'cryo', blast: 'missile' },
        stages: ['Otoyol Kavşağı', 'Rüzgar Vadisi', 'Komuta Üssü'],
        enemies: {
          runner:  { name: 'Piyade', shape: 'infantry', color: '#6b7a4a', desc: 'Hafif piyade timleri; hızlı ve kalabalık.' },
          raider:  { name: 'Komando', shape: 'commando', color: '#3d4a5a', desc: 'Sahra sağlık kiti taşıyan seçkin birlik; yavaşça iyileşir.' },
          brute:   { name: 'Juggernaut', shape: 'juggernaut', color: '#5a5f66', desc: 'Ağır zırhlı bomba timi; devasa can, sürekli onarım.' },
          phantom: { name: 'Hayalet Drone', shape: 'drone', color: '#2b2f36', flying: true, desc: 'Radar görünmez drone; mermilere dayanıklı, füzeyle anında düşer.' },
          armored: { name: 'Muharebe Tankı', shape: 'tank', color: '#6e7d52', desc: 'Kalın çelik zırh mermileri sektirir; lazer zırhı keser.' },
          boss:    { name: 'Gunship', shape: 'gunship', color: '#3f4a3a', flying: true, shieldColor: '#7fc8ff', abilityName: 'Elektronik Karıştırma',
            desc: 'Ağır zırhlı saldırı helikopteri. Elektronik karıştırma ile yakın kuleleri kör eder.' },
        },
      },
      {
        idx: 2, year: 3000, key: 'future', name: 'Fütüristik Çağ', hpMul: 3.25, goldMul: 2.0, armorMul: 1.4, diamondMul: 1.6,
        support: 'orbital', desc: 'Terraform gezegen, gökdelenler, enerji köprüleri ve uzay limanları.',
        towers: { gun: 'plasma', fire: 'arc', beam: 'prism', slow: 'graviton', blast: 'torpedo' },
        stages: ['Krater Kolonisi', 'Enerji Köprüleri', 'Yörünge Limanı'],
        enemies: {
          runner:  { name: 'Nano-Drone', shape: 'nanodrone', color: '#3fb6c9', flying: true, desc: 'Sürü zekâlı minik drone\'lar; çok hızlı.' },
          raider:  { name: 'Biyo-Siborg', shape: 'cyborg', color: '#b4527a', desc: 'Organik-mekanik melez; dokusu kendini onarır.' },
          brute:   { name: 'Titan Exo-Golem', shape: 'golem', color: '#5e6a7d', desc: 'Dev dış iskelet; devasa can ve nano-onarım.' },
          phantom: { name: 'Faz Hayaleti', shape: 'wraith', color: '#7a6cff', flying: true, desc: 'Boyutlar arası titreşir; enerjiye dayanıklı, torpidoyla anında yok olur.' },
          armored: { name: 'Savaş Mechi', shape: 'mech', color: '#8c96a8', desc: 'Kompozit zırh; plazmayı saptırır, prizma ışınıyla erir.' },
          boss:    { name: 'Ana Gemi', shape: 'mothership', color: '#4a5068', flying: true, shieldColor: '#7ff3ff', abilityName: 'EMP Dalgası',
            desc: 'İstila ana gemisi: dev kalkan ve EMP dalgasıyla kuleleri susturur.' },
        },
      },
    ],

    // ---------------------------------------------------------------- Stage kuralları
    // Her çağda 3 stage: şablon dalgalarından kesit + zorluk çarpanları. Son stage'de (15. şablon) boss vardır.
    // goldMul: stage başlangıç altını çarpanı.
    stageRules: [
      { from: 0, count: 10, hpMul: 1.0,  countMul: 1.0,  goldMul: 1.0 },
      { from: 1, count: 12, hpMul: 1.1,  countMul: 1.05, goldMul: 1.15 },
      { from: 0, count: 15, hpMul: 1.2,  countMul: 1.1,  goldMul: 1.3 },
    ],

    // groups: { type (arketip), count, gap (sn), at (dalga başından gecikme) }
    waveTemplates: [
      { groups: [{ type: 'runner', count: 10, gap: 0.9 }] },
      { groups: [{ type: 'runner', count: 14, gap: 0.7 }, { type: 'raider', count: 3, gap: 1.4, at: 6 }] },
      { groups: [{ type: 'raider', count: 8, gap: 1.0 }, { type: 'runner', count: 12, gap: 0.5, at: 4 }] },
      { groups: [{ type: 'brute', count: 1 }, { type: 'runner', count: 14, gap: 0.5, at: 3 }, { type: 'raider', count: 6, gap: 1.0, at: 8 }] },
      { groups: [{ type: 'runner', count: 12, gap: 0.45 }, { type: 'phantom', count: 4, gap: 1.6, at: 4 }] },
      { groups: [{ type: 'armored', count: 2, gap: 3.5 }, { type: 'raider', count: 10, gap: 0.7, at: 3 }] },
      { groups: [{ type: 'raider', count: 12, gap: 0.6 }, { type: 'brute', count: 2, gap: 5, at: 2 }, { type: 'phantom', count: 4, gap: 1.2, at: 10 }] },
      { groups: [{ type: 'runner', count: 30, gap: 0.3 }, { type: 'phantom', count: 6, gap: 1.0, at: 6 }] },
      { groups: [{ type: 'armored', count: 4, gap: 2.4 }, { type: 'brute', count: 2, gap: 4, at: 6 }, { type: 'runner', count: 15, gap: 0.4, at: 2 }] },
      { groups: [{ type: 'runner', count: 20, gap: 0.35 }, { type: 'phantom', count: 10, gap: 0.8, at: 3 }, { type: 'armored', count: 3, gap: 2.5, at: 5 }] },
      { groups: [{ type: 'raider', count: 18, gap: 0.45 }, { type: 'brute', count: 4, gap: 3, at: 2 }] },
      { groups: [{ type: 'armored', count: 6, gap: 1.8 }, { type: 'phantom', count: 8, gap: 0.7, at: 5 }] },
      { groups: [{ type: 'runner', count: 40, gap: 0.22 }, { type: 'brute', count: 3, gap: 3, at: 4 }, { type: 'armored', count: 3, gap: 2, at: 8 }] },
      { groups: [{ type: 'raider', count: 16, gap: 0.5 }, { type: 'phantom', count: 14, gap: 0.6, at: 3 }, { type: 'armored', count: 5, gap: 1.6, at: 4 }, { type: 'brute', count: 3, gap: 3, at: 7 }] },
      { boss: true, groups: [{ type: 'runner', count: 25, gap: 0.3 }, { type: 'phantom', count: 8, gap: 0.9, at: 3 }, { type: 'armored', count: 4, gap: 2, at: 5 }, { type: 'boss', count: 1, at: 8 }] },
    ],

    // ---------------------------------------------------------------- Hava destekleri (Altın + bekleme)
    supports: {
      arrowRain: { name: 'Ok Yağmuru', era: 0, cost: 60, cooldownSec: 26, radius: 1.4, damage: 75, delaySec: 0.9, stunSec: 0, slow: 0.5, slowSec: 2.2,
        desc: 'Yüzlerce ok hedef bölgeye yağar; hasar verir ve yavaşlatır.' },
      airStrike: { name: 'Hava Saldırısı', era: 1, cost: 85, cooldownSec: 28, radius: 1.7, damage: 170, delaySec: 1.3, stunSec: 1.2, slow: 0, slowSec: 0,
        desc: 'Savaş uçağı alçak irtifada bomba bırakır; hasar ve sersemletme.' },
      orbital: { name: 'Yörünge İyon Bombardımanı', era: 2, cost: 120, cooldownSec: 30, radius: 1.6, damage: 340, delaySec: 1.6, stunSec: 1.6, slow: 0, slowSec: 0,
        desc: 'Yörüngedeki uydu iyon ışını indirir; devasa hasar ve sersemletme.' },
    },

    // ---------------------------------------------------------------- Market (Elmas)
    market: {
      roles: { fire: 15, slow: 15, blast: 20, beam: 25 },  // 'gun' daima açık
      upgrades: {
        treasury:    { name: 'Hazine',             desc: 'Başlangıç altını +%12',                     costs: [20, 35, 55], perLevel: 0.12 },
        walls:       { name: 'Kale Surları',       desc: '+3 başlangıç canı',                          costs: [15, 30, 45], perLevel: 3 },
        command:     { name: 'Destek Komutanlığı', desc: 'Hava desteği hasarı +%20, bekleme −%10',    costs: [20, 35, 55], dmgPerLevel: 0.2, cdPerLevel: 0.1 },
        engineering: { name: 'Mühendislik',        desc: 'Kule yükseltme maliyetleri −%6',            costs: [25, 40, 60], perLevel: 0.06 },
      },
      upgradeOrder: ['treasury', 'walls', 'command', 'engineering'],
    },

    // ---------------------------------------------------------------- Mağaza (gerçek para — IAP)
    // id'ler Google Play / Samsung IAP ürün kimlikleriyle birebir eşleşmelidir.
    store: {
      currency: 'TRY',
      // Platform davranışı (iap.js çalışma anında seçer):
      //  • Web (itch.io): webStore=false → gerçek para sekmeleri gizlenir (itch.io'da sandbox bedava elmas dağıtmasın)
      //  • Android (Galaxy Store): nativeProvider='samsung' → Samsung IAP (Galaxy Store'da Google Play Billing kullanılamaz)
      sandbox: false,           // true: her platformda sahte (test) mağaza — yalnızca geliştirme için
      webStore: false,          // web sürümünde gerçek para mağazası açık mı?
      nativeProvider: 'samsung', // 'samsung' (Galaxy Store) | 'googleplay'
      samsungMode: 'test',      // 'test' (lisanslı test hesapları, ücretsiz) | 'production' — YAYINDAN ÖNCE 'production' YAP
      supportUrl: '',           // web sürümünde "Geliştiriciyi Destekle" bağlantısı (ör. itch.io sayfan); boşsa gizli
      privacyUrl: 'privacy.html',
      diamondPacks: [
        { id: 'dia_starter', name: 'Başlangıç Paketi', diamonds: 80,   bonus: 0,   price: 29.99,  badge: null },
        { id: 'dia_small',   name: 'Küçük Paket',      diamonds: 200,  bonus: 20,  price: 59.99,  badge: null },
        { id: 'dia_medium',  name: 'Orta Paket',       diamonds: 500,  bonus: 100, price: 129.99, badge: 'EN İYİ DEĞER', featured: true },
        { id: 'dia_large',   name: 'Büyük Paket',      diamonds: 1200, bonus: 300, price: 279.99, badge: null },
        { id: 'dia_mega',    name: 'Mega Paket',       diamonds: 2800, bonus: 900, price: 599.99, badge: 'EN İYİ FİYAT/ELMAS', featured: true },
      ],
      // Tek seferlik paketler (non-consumable): her hesap bir kez alabilir.
      // grants: diamonds, roles ('all' = tüm kuleler), supportCharges, goldBoostWaves, rebirthBonus, title
      bundles: [
        { id: 'bundle_hero', name: 'Yeni Kahraman Paketi', price: 49.99, original: 199.99, discount: 75,
          grants: { diamonds: 150, roles: ['blast'], supportCharges: 3, goldBoostWaves: 10 } },
        { id: 'bundle_command', name: 'Komutanlık Paketi', price: 129.99, original: 329.99, discount: 60,
          grants: { diamonds: 400, roles: ['beam', 'slow'], supportCharges: 5 } },
        { id: 'bundle_warlord', name: 'Savaş Lordu Paketi', price: 249.99, original: 749.99, discount: 67, tag: 'EN KAPSAMLI',
          grants: { diamonds: 1000, roles: 'all', supportCharges: 10, rebirthBonus: 0.25, title: 'Savaş Lordu' } },
      ],
    },

    // ---------------------------------------------------------------- Küresel sıralama (Firebase Firestore, Spark planı)
    // projectId / apiKey'i Firebase konsolundan doldur. Placeholder kalırsa sıralama yerel modda çalışır.
    firebase: {
      projectId: 'tme-castle-dc861',
      apiKey: 'AIzaSyBHTL8cbNswpeDqfWZOuT6vtHQcpsg0uUQ',
      collectionPrefix: 'scores_',   // scores_1000, scores_2000, scores_3000
      topLimit: 50,
      timeoutMs: 8000,
    },
    profile: { nameMin: 3, nameMax: 12 },

    // ---------------------------------------------------------------- Rebirth
    // Üç çağ da tamamlanınca atılabilir. Seviye 1: 1000'de 2000 silahları. Seviye 2: 2000'de (ve 1000'de) 3000 silahları.
    rebirth: { maxLevel: 2, bonusDiamonds: [60, 100], diamondBonusPerLevel: 0.25, resetProgress: true },

    // ---------------------------------------------------------------- Harita üretimi
    mapGen: {
      minCtrl: 5, maxCtrl: 7, minLen: 26, maxLen: 46, minCorridor: 1.6, roadWidth: 0.82,
      slotStep: 0.7, slotOffset: 0.98, slotOffset2: 1.85, slotJitter: 0.22, slotMinPathDist: 0.86, slotMinSep: 0.98, slotRadius: 0.42,
      maxSlots: 34, castleClear: 1.55, tapTolerance: 0.14,
    },

    // ---------------------------------------------------------------- İpuçları
    // {enemy} = çağdaki düşman adı, {tower} = cephanelikteki karşı kule adı, {support}, {ability}
    hints: {
      globalCooldownSec: 6,
      displaySec: 9,
      leakThreshold: 2,
      lowLivesThreshold: 6,
      idleBuildPromptSec: 6,
      lockedSuffix: ' ({tower} Market\'ten elmasla açılır.)',
      list: {
        build:          { persist: true, text: 'Yol kenarındaki platformlara dokunarak kule kur. İki parmakla yakınlaştırıp kaydırabilirsin.' },
        targeting:      { persist: true, text: 'Bir kuleye dokun: menzilini gör, yükselt, değiştir, sat ve hedefleme modunu (İlk, Son, Anti-Zırh…) seç.' },
        earlyCall:      { persist: true, text: 'Hazırsan “Erken Dalga” ile sıradaki dalgayı çağır; kalan her saniye için bonus altın kazanırsın.' },
        support:        { persist: true, text: 'Zor durumdasın! Altınla {support} çağır: sağ alttaki desteğe dokun, sonra hedef bölgeye dokun.' },
        first_raider:   { persist: true, counter: 'fire',  text: '{enemy} sürü halinde gelir ve yavaşça iyileşir. {tower} iyileşmeyi keser.' },
        first_brute:    { persist: true, counter: 'fire',  text: 'İpucu: {enemy} devasa canlıdır ve sürekli iyileşir! {tower} yanma hasarıyla iyileşmeyi durdurur.' },
        first_phantom:  { persist: true, counter: 'blast', text: 'İpucu: {enemy} standart silahlara dayanıklıdır! Onları durdurmak için {tower} inşa etmelisin.' },
        first_armored:  { persist: true, counter: 'beam',  text: 'İpucu: {enemy} ağır zırhlıdır ve atıcı kulelerin hasarını sektirir. {tower} kilitlendikçe artan hasarıyla zırhı eritir.' },
        first_boss:     { persist: true, priority: true, tone: 'warn', text: '{enemy} geliyor! Kalkanı ışın silahlarıyla hızlı erir. {ability} yakındaki kuleleri susturur — kırmızı uyarı halkasına dikkat!' },
        ability:        { persist: true, tone: 'warn', text: '{ability} kulelerini susturdu! Yavaşlatma kuleleri saldırı hızını düşürür; kulelerini yola yayarak kur.' },
        leak_runner:    { tone: 'warn', counter: 'slow',  text: '{enemy} sürüleri sızıyor. Atıcı kuleleri yükselt ve {tower} ile yavaşlat.' },
        leak_raider:    { tone: 'warn', counter: 'fire',  text: '{enemy} iyileşerek geçiyor. {tower} hem alan hasarı verir hem iyileşmeyi keser.' },
        leak_brute:     { tone: 'warn', counter: 'beam',  text: '{enemy} çok dayanıklı! Ateşle iyileşmeyi kes, {tower} ile hasarı katla.' },
        leak_phantom:   { tone: 'warn', counter: 'blast', text: '{enemy} savunmanı delip geçiyor! Yolun başına {tower} kur ve hedeflemeyi “Anti-Zırh” yap.' },
        leak_armored:   { tone: 'warn', counter: 'beam',  text: '{enemy} zırhı mermileri sektiriyor. {tower} kur ve hedeflemeyi “Anti-Zırh” yap.' },
        lowLives:       { tone: 'warn', text: 'Canın azalıyor! Kuleleri yükseltmek ya da {support} çağırmak hayat kurtarır.' },
      },
    },

    // ---------------------------------------------------------------- Efektler
    fx: {
      maxParticles: 900,
      shake: { maxOffsetPx: 12, decayPerSec: 1.7, blast: 0.14, bossDeath: 1.0, bossSpawn: 0.3, leak: 0.35, ability: 0.45, bigKill: 0.1, defeat: 0.8, support: 0.5 },
      coin: { flightSec: 0.75, max: 40 },
      floatingTextSec: 0.9,
      haptics: { lightGapMs: 350, mediumGapMs: 150 },
    },

    camera: { minZoom: 1, maxZoom: 2.6, tapMovePx: 12, padPx: 6, wheelStep: 1.15 },

    perf: {
      maxDpr: 2,
      fixedStepSec: 1 / 60,
      maxSubSteps: 12,
      staticLayerMaxPx: 3600,
      staticLayerMaxArea: 8e6,
      poolSizes: { enemies: 96, projectiles: 192, particles: 900, texts: 40, coins: 48 },
    },
  };
})();
