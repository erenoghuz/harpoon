// Denenen durumlar. Her senaryo oyunu baştan açar, gerçek tuş/düğme/oyun kolu olaylarıyla oynar ve parmak izini toplar.
// Düğmeler data-a değeriyle bulunur (menüdeki HTML'in parçasıdır), yarış pilotla sürülür (sayfa.js).
import { createHash } from 'node:crypto';

const ozet = s => createHash('sha256').update(s).digest('hex').slice(0, 16);

const WASD = { ile: 'wasd' },
  OK = { ile: 'ok' },
  KOL0 = { ile: 'kol', kol: 0 },
  KOL1 = { ile: 'kol', kol: 1 };

// Senaryoların kullandığı kısa komutlar
function eller(s, kayit, fps) {
  const KARE = 1000 / fps,
    e = {
      de: s.de,
      tikla: a => s.de(`__test.tikla(${JSON.stringify(a)})`),
      tus: k => s.de(`__test.tus(${JSON.stringify(k)})`),
      pilotlar: l => s.de(`__test.pilotlar(${JSON.stringify(l)}); 1`),
      // Uzun süreler parça parça ilerler; 120 karede bir kare ekran kartı çağrılarıyla birlikte yazılır
      async kos(sure, dur = '') {
        let n = Math.ceil(sure * fps);
        while (n > 0) {
          const k = Math.min(119, n),
            g = await s.de(`__test.kos(${k}, ${KARE}, __test.p, ${JSON.stringify(dur)})`);
          n -= k;
          if (g < k) return true;
          if (n > 0) {
            kayit.cizim.push(await s.de(`__test.cizimKaresi(${KARE})`));
            n--;
          }
        }
        return false;
      },
      async foto(ad) {
        await s.de(`__test.cizimKaresi(${KARE})`).then(g => kayit.cizim.push(g));
        kayit.foto[ad] = await s.resim();
      },
      // Ekrandaki yazılar: görünen metin, düğmelerin açıklamaları ve bütün HTML'in kendisi
      async yazi(ad, tam = false) {
        kayit.metin[ad] = await s.de(
          `(() => { const b = document.getElementById('big'); return { yazi: b.innerText.replace(/\\s*\\n+\\s*/g, ' | '), aciklama: [...b.querySelectorAll('[title],[aria-label]')].map(q => (q.getAttribute('aria-label') || '') + (q.title ? ' (' + q.title + ')' : '')).join(' | '), html: b.innerHTML, dil: document.documentElement.lang, baslik: document.title, govde: document.body.className }; })()`
        );
        if (!tam) kayit.metin[ad].html = ozet(kayit.metin[ad].html);
      },
      sahne: async ad => {
        kayit.sahne[ad] = await s.de('__test.sahne()');
      },
      oku: ifade => s.de(`(o => (${ifade}))(__test.oyun)`)
    };
  e.kur = async (harita, kisi, bot, pilotlar) => {
    await e.tikla('map,' + harita);
    await e.tikla('mode,' + kisi);
    if ((await e.oku('o.arabalar.length > o.oyuncular.length && !o.kadro[1].ghost')) !== bot) await e.tikla('bots');
    await e.pilotlar(pilotlar);
  };
  return e;
}

async function menuler(e) {
  await e.kos(0.5);
  await e.yazi('acilis', true);
  await e.foto('menu');
  await e.sahne('sehir');
  for (const n of [1, 3, 4, 2]) {
    await e.tikla('mode,' + n);
    await e.kos(0.2);
    await e.yazi(n + ' kişi');
    await e.sahne(n + ' kişi');
    if (n === 4) await e.foto('menu-4');
  }
  await e.tikla('bots');
  await e.kos(0.1);
  await e.yazi('botlar açık');
  await e.tikla('bots');
  for (const n of [1, 2]) {
    await e.tikla('map,' + n);
    await e.kos(0.3);
    await e.yazi('harita ' + n);
    await e.sahne('harita ' + n);
    await e.foto('menu-harita-' + n);
  }
  await e.tikla('map,0');
  await e.tikla('help');
  await e.kos(0.1);
  await e.yazi('kontroller 2 kişi');
  await e.foto('kontroller');
  await e.tikla('help');
  await e.tikla('mode,1');
  await e.tikla('help');
  await e.yazi('kontroller 1 kişi');
  await e.tus('Escape');
  // Araba, renk ve kontrol seçimi: fareyle, klavyeyle
  await e.tikla('mode,2');
  for (let i = 0; i < 4; i++) {
    await e.tikla('car,0,1');
    await e.kos(0.1);
    await e.yazi('araba ' + i);
    await e.sahne('araba ' + i);
  }
  await e.tikla('car,1,-1');
  await e.tikla('col,0,4');
  await e.tikla('col,1,4');
  await e.tikla('col,1,7');
  await e.yazi('renkler');
  for (const k of ['KeyD', 'KeyW', 'KeyS', 'KeyS', 'ArrowRight', 'ArrowUp', 'ArrowDown']) await e.tus(k);
  await e.kos(0.1);
  await e.yazi('klavyeyle seçim');
  await e.tikla('ctl,0,1');
  await e.yazi('kontrol değişti');
  await e.tikla('ctl,0,3');
  await e.kos(0.1);
  await e.yazi('kol 2 seçili, takılı değil');
  await e.tikla('ctl,0,0');
  for (const k of ['Digit2', 'KeyP', 'KeyB', 'KeyB', 'Digit1']) {
    await e.tus(k);
    await e.kos(0.05);
    await e.yazi('tuş ' + k);
  }
  // Dil değiştir: tabelalar da yeniden kurulur
  await e.tikla(`lang,${(await e.de('document.documentElement.lang')) === 'tr' ? 'en' : 'tr'}`);
  await e.kos(0.2);
  await e.yazi('öteki dil', true);
  await e.sahne('öteki dil');
  await e.foto('oteki-dil');
}

// Bir insan, dört bot; herkes bitiş çizgisini geçene kadar
const botYarisi = (harita, pilot) => async e => {
  await e.kur(harita, 1, true, [pilot]);
  await e.sahne('pist');
  await e.tikla('go');
  await e.kos(1);
  await e.yazi('geri sayım');
  await e.kos(9);
  await e.foto('yaris');
  await e.kos(300, 'son');
  await e.kos(1.5);
  await e.yazi('son', true);
  await e.foto('son');
  await e.kos(150, 'bitti');
  await e.sahne('bitiş');
};

export const SENARYOLAR = {
  'menu-tr': {
    ayar: { dil: 'tr-TR' },
    async oyna(e) {
      await menuler(e);
    }
  },
  'menu-en': {
    ayar: { dil: 'en-US' },
    async oyna(e) {
      await menuler(e);
    }
  },
  'bot-sehir': {
    bot: true,
    ayar: { dil: 'tr-TR', tohum: 11 },
    oyna: botYarisi(0, { ...WASD, serit: 2, silah: 50, kanca: 90 })
  },
  'bot-sahil': {
    bot: true,
    ayar: { dil: 'en-US', tohum: 12 },
    oyna: botYarisi(1, { ...WASD, serit: -2, silah: 70, kanca: 150, drift: true })
  },
  'bot-kanyon': { bot: true, ayar: { dil: 'tr-TR', tohum: 13 }, oyna: botYarisi(2, { ...WASD, serit: 0, silah: 30 }) },

  // İki kişi, botsuz, şehir: kestirmeler, barikat, zıpkın, ip kesme, motor zorlama, rövanş
  'iki-kisi': {
    ayar: { dil: 'tr-TR', tohum: 21 },
    async oyna(e) {
      await e.kur(0, 2, false, [
        { ...WASD, serit: 1, sap: [0, 2], silah: 60, kanca: 80, zorla: 400 },
        { ...OK, serit: -1, sap: [1], silah: 90, kanca: 130, keser: true, drift: true }
      ]);
      await e.tikla('car,1,1');
      await e.tikla('go');
      await e.kos(20);
      await e.foto('yaris');
      await e.kos(300, 'son');
      await e.kos(1);
      await e.yazi('son', true);
      await e.foto('son');
      await e.tus('Space');
      await e.kos(0.2);
      await e.yazi('erken basış');
      await e.kos(1.5);
      await e.tus('Space');
      await e.kos(12);
      await e.tus('Escape');
      await e.kos(0.5);
      await e.yazi('menü');
    }
  },
  // Üç kişi + bot, sahil: klavye, klavye, oyun kolu; dördüncü köşede sıralama
  'uc-kisi': {
    fps: 30,
    ayar: { dil: 'en-US', tohum: 22, kol: 1 },
    async oyna(e) {
      await e.de('__test.dugme(0, 9, true)');
      await e.kos(0.1);
      await e.de('__test.dugme(0, 9, false)');
      await e.kos(0.1);
      await e.kur(1, 3, true, [
        { ...WASD, serit: 3, sap: [2], silah: 40, kanca: 70 },
        { ...OK, serit: -3, sap: [0], silah: 80, kanca: 100, drift: true },
        { ...KOL0, serit: 0, sap: [1], silah: 55, kanca: 60, zorla: 500 }
      ]);
      await e.yazi('kol takılı');
      await e.tikla('go');
      await e.kos(15);
      await e.foto('yaris');
      await e.kos(300, 'son');
      await e.kos(1);
      await e.yazi('son', true);
      await e.foto('son');
      await e.kos(5);
    }
  },
  // Dört kişi + iki bot, kanyon: uçurumlar, iki oyun kolu
  'dort-kisi': {
    fps: 30,
    ayar: { dil: 'tr-TR', tohum: 23, kol: 2 },
    async oyna(e) {
      for (const k of [0, 1]) {
        await e.de(`__test.dugme(${k}, 0, true)`);
        await e.kos(0.05);
        await e.de(`__test.dugme(${k}, 0, false)`);
        await e.kos(0.05);
      }
      await e.kur(2, 4, true, [
        { ...WASD, serit: 2, sap: [1], silah: 40, kanca: 60 },
        { ...OK, serit: -2, sap: [2], silah: 60, kanca: 90, keser: true },
        { ...KOL0, serit: 4, sap: [0], silah: 45, kanca: 75, drift: true },
        { ...KOL1, serit: -4, silah: 100, kanca: 50, zorla: 300 }
      ]);
      await e.yazi('kollar takılı');
      await e.de('__test.dugme(1, 15, true)');
      await e.kos(0.1);
      await e.de('__test.dugme(1, 15, false)');
      await e.kos(0.1);
      await e.yazi('kolla araba seçimi');
      await e.de('__test.dugme(0, 9, true)');
      await e.kos(0.1);
      await e.de('__test.dugme(0, 9, false)');
      await e.kos(12);
      await e.foto('yaris');
      await e.kos(300, 'son');
      await e.kos(1);
      await e.yazi('son', true);
      await e.foto('son');
      await e.de('__test.dugme(1, 8, true)');
      await e.kos(0.1);
      await e.de('__test.dugme(1, 8, false)');
      await e.yazi('kolla menüye dönüş');
      await e.de('__test.kollar[1].connected = false; 1');
      await e.kos(0.2);
      await e.yazi('kol çıkarıldı');
    }
  },
  // Tek başına, botsuz: hayalet kaydı, hayalete karşı yarış, rekor
  'hayalet': {
    ayar: { dil: 'tr-TR', tohum: 24 },
    async oyna(e) {
      await e.kur(1, 1, false, [{ ...WASD, serit: 2, silah: 60, zorla: 900 }]);
      await e.yazi('menü');
      await e.tikla('go');
      await e.kos(300, 'son');
      await e.kos(1.3);
      await e.yazi('ilk yarış', true);
      await e.pilotlar([{ ...WASD, serit: 0, sap: [0], silah: 60, drift: true }]);
      await e.tus('Enter');
      await e.kos(25);
      await e.foto('yaris');
      await e.kos(300, 'son');
      await e.kos(1.3);
      await e.yazi('ikinci yarış', true);
      await e.foto('son');
      await e.tikla('menu');
      await e.kos(0.3);
      await e.yazi('menüde rekor');
      await e.tikla('mode,2');
      await e.kos(0.2);
      await e.yazi('iki kişiye dönüş');
    }
  },
  // Her silah, iki yöne; dev, kalkan, dağılma, çift zıpkın, ters yön
  'silahlar': {
    ayar: { dil: 'tr-TR', tohum: 25 },
    async oyna(e) {
      await e.kur(0, 2, true, [
        { ...WASD, serit: 2 },
        { ...OK, serit: -2 }
      ]);
      await e.tikla('go');
      await e.kos(5);
      const ver = (i, ad) => e.oku(`(o.oyuncular[${i}].item = '${ad}', 1)`);
      let n = 0;
      for (const ad of ['missile', 'mine', 'bolt', 'shock', 'barge', 'giant', 'shield', 'repair'])
        for (const [i, tus] of [
          [0, 'KeyE'],
          [1, 'KeyK'],
          [0, 'KeyQ'],
          [1, 'KeyJ']
        ]) {
          if (ad === 'barge')
            await e.oku(
              `((a, b) => { b.x = a.x + 6 * Math.cos(a.h); b.z = a.z - 6 * Math.sin(a.h); b.idx = a.idx; b.h = a.h; b.prog = a.prog; b.fk = a.fk; b.fi = a.fi; return 1; })(...o.oyuncular)`
            );
          await ver(i, ad);
          await e.kos(0.1);
          await e.tus(tus);
          await e.kos(1.1);
          if (n++ === 1 || n === 20) await e.foto('silah-' + n);
        }
      // Çift zıpkın: iki oyuncu yan yana, aynı anda atar; hangisi gaza hızlı basarsa
      const yanyana = `((a, b) => { b.x = a.x + 9 * Math.cos(a.h) - 9 * Math.sin(a.h); b.z = a.z - 9 * Math.sin(a.h) - 9 * Math.cos(a.h); b.idx = a.idx; b.h = a.h; b.prog = a.prog; b.fk = a.fk; b.fi = a.fi; for (const c of [a, b]) Object.assign(c, { cd: 0, hook: null, inv: 0, dead: 0, vx: 0, vz: 0, shield: 0, giant: 0 }); return 1; })(...o.oyuncular)`;
      await e.pilotlar([
        { ...WASD, hizliBas: 4 },
        { ...OK, hizliBas: 30 }
      ]);
      await e.oku(yanyana);
      await e.tus('Space');
      await e.tus('KeyL');
      await e.kos(0.6);
      await e.foto('halat');
      await e.kos(4);
      await e.pilotlar([
        { ...WASD, hizliBas: 10 },
        { ...OK, hizliBas: 10 }
      ]);
      await e.oku(yanyana);
      await e.tus('KeyL');
      await e.tus('Space');
      await e.kos(4);
      // Az can: duman, kopan parçalar, dağılma, geri dönüş
      for (const [i, hp] of [
        [0, 45],
        [1, 20],
        [0, 3]
      ]) {
        await e.oku(yanyana);
        await e.oku(
          `(o.oyuncular[${i}].hp = ${hp}, o.oyuncular[1].vx = -30 * Math.cos(o.oyuncular[1].h), o.oyuncular[1].vz = 30 * Math.sin(o.oyuncular[1].h), 1)`
        );
        await e.kos(2.5);
        if (hp === 20) await e.foto('hasar');
      }
      await e.oku(`(o.oyuncular.forEach(c => { c.h += Math.PI; c.camH = c.h; c.hp = 60; }), 1)`);
      await e.pilotlar([
        { ...WASD, dur: true },
        { ...OK, dur: true }
      ]);
      await e.de(`document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })); 1`);
      await e.kos(3);
      await e.de(`document.body.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', bubbles: true })); 1`);
      await e.kos(1);
      await e.tus('KeyM');
      await e.kos(1);
      await e.tus('KeyM');
      await e.tus('KeyN');
      await e.kos(1);
      await e.tus('KeyN');
      await e.kos(1);
      await e.tus('KeyR');
      await e.kos(5);
    }
  },
  // Seyrek durumlar: arabalar elle yerleştirilip durum hazırlanır, olay yine tuşla başlatılır
  'koseler': {
    ayar: {
      dil: 'tr-TR',
      tohum: 27,
      kol: 1,
      depo: {
        yaris_hayalet: JSON.stringify({
          'Sekiz Kavşak': {
            v: 2,
            t: 5,
            m: 1,
            c: 3,
            d: Array.from({ length: 300 }, (_, i) => [-1000 + i * 20, 7000, 700, 0, -5 + i, i % 7].slice(0, 6)).flat()
          }
        })
      }
    },
    async oyna(e) {
      // koy: arabayı yolun (ya da ayrımın) bir noktasına, yol yönüne bakar halde bırakır; ters: arkasını döner
      const koy = (i, nokta, { ayrim = -1, yan = 0, hiz = 0, ters = false, ek = {} } = {}) =>
        e.oku(`(c => { const f = ${ayrim} < 0 ? null : o.ayrimlar[${ayrim}], n = o.noktaSayisi, q = ((${nokta}) % n + n) % n, p = f ? f.P[${nokta}] : o.noktalar[q], r = f ? f.R[${nokta}] : o.saglar[q], h = Math.atan2(r.z, -r.x) + ${ters ? 'Math.PI' : 0};
      const idx = f ? (f.a + Math.round(${nokta} / f.n * f.len)) % n : q; Object.assign(c, { x: p.x + r.x * ${yan}, z: p.z + r.z * ${yan}, h, camH: h, vx: Math.sin(h) * ${hiz}, vz: Math.cos(h) * ${hiz}, idx, prog: idx, lat: ${yan}, fk: f, fi: f ? ${nokta} : 0, pf: undefined, gap: false, air: 0, vy: 0, tw: 0, st: 0, cd: 0, hook: null, held: null, heldT: 0, inv: 0, dead: 0, shield: 0, giant: 0, slow: 0, boost: 0, stall: 0, item: null, hp: c.spec.hp, wrong: 0 }, ${JSON.stringify(ek)}); return 1; })(o.oyuncular[${i}])`);
      const dur = l =>
          e.pilotlar(
            l || [
              { ...WASD, dur: true },
              { ...OK, dur: true }
            ]
          ),
        basla = async (h, bot) => {
          await e.tus('Escape');
          await e.kur(h, 2, bot, [
            { ...WASD, dur: true },
            { ...OK, dur: true }
          ]);
          await e.tikla('go');
          await e.kos(2.6);
        };
      // Menü: üst üste renk, odaktaki düğmeye Boşluk, yardım açıkken Boşluk, zaten seçili kontrol
      await e.kos(0.1);
      for (const [i, k] of ['KeyS', 'KeyS', 'KeyW', 'ArrowDown', 'ArrowUp'].entries()) {
        await e.tus(k);
        await e.yazi(`renk ${i + 1} ${k}`);
      }
      await e.tikla('help');
      await e.tus('Space');
      await e.yazi('yardım kapandı');
      await e.de(
        `(b => (b.click(), b.dispatchEvent(new KeyboardEvent('keydown', { code: 'Space', bubbles: true, cancelable: true })), 1))(document.querySelector('[data-a="map,1"]'))`
      );
      await e.yazi('düğmeyle harita');
      await e.tikla('mode,1');
      await e.tikla('ctl,0,0');
      await e.yazi('tek kişi');
      await e.tikla('ctl,0,2');
      await e.yazi('tek kişi, kol bağlı değil');
      await e.pilotlar(null);
      const kol = async n => {
        await e.de(`__test.dugme(0, ${n}, true)`);
        await e.kos(0.05);
        await e.de(`__test.dugme(0, ${n}, false)`);
        await e.kos(0.05);
      };
      for (const n of [2, 15, 13, 14, 12]) {
        await kol(n);
        await e.yazi('kol düğmesi ' + n);
      }
      await e.tikla('help');
      await kol(0);
      await e.yazi('kolla yardım kapandı');
      await e.tikla('ctl,0,0');
      // Hayalete yenilmek
      await e.kur(0, 1, false, [{ ...WASD, serit: 1 }]);
      await e.yazi('kayıtlı hayalet');
      await e.tikla('go');
      await e.kos(7);
      await e.foto('hayalet');
      await e.oku('(o.oyuncular[0].prog += 2 * o.noktaSayisi - 220, 1)');
      await e.kos(30, 'son');
      await e.kos(1.4);
      await e.yazi('hayalet kazandı', true);
      await e.tus('Digit1');
      await e.kos(0.1);
      await e.yazi('sondan menüye');
      // Şimşek boşa: önde/arkada kimse yok
      await basla(0, false);
      await koy(0, 60, { ek: { item: 'bolt' } });
      await koy(1, 90, { ek: { item: 'bolt' } });
      await e.tus('KeyQ');
      await e.tus('KeyK');
      await e.kos(0.3);
      // Karşı karşıya füzeler, füzeyi şimşekle vurma, kalkana çarpan füze, varilin yanında patlama
      await koy(0, 100, { ek: { item: 'missile' } });
      await koy(1, 122, { ters: true, ek: { item: 'missile' } });
      await e.tus('KeyE');
      await e.tus('KeyK');
      await e.kos(1.2);
      await koy(0, 100, { ek: { item: 'missile' } });
      await koy(1, 128, { ek: { item: 'bolt' } });
      await e.tus('KeyE');
      await e.kos(0.25);
      await e.tus('KeyJ');
      await e.kos(1);
      await koy(0, 100, { ek: { item: 'missile' } });
      await koy(1, 115, { ek: { shield: 5 } });
      await e.tus('KeyE');
      await e.kos(1);
      await e.oku(
        `(t => { const c = o.oyuncular[1]; c.x = t.x + 4.5; c.z = t.z; c.shield = 0; return 1; })(o.esyalar.find(t => t.type === 'barrel'))`
      );
      const varil = await e.oku(
        `(t => o.noktalar.reduce((b, p, i) => Math.hypot(p.x - t.x, p.z - t.z) < Math.hypot(o.noktalar[b].x - t.x, o.noktalar[b].z - t.z) ? i : b, 0))(o.esyalar.find(t => t.type === 'barrel'))`
      );
      await koy(1, varil, { yan: 1.5 });
      await koy(0, varil - 14, { ek: { item: 'missile' } });
      await e.tus('KeyE');
      await e.kos(1.5);
      // Ayrımda: içerideki rakibi izleyen füze, rakipsiz giden füze, ayrımın içine atılan mayın, ayrımda dağılıp doğma
      const a0 = await e.oku('o.ayrimlar[0].a');
      await koy(1, 40, { ayrim: 0 });
      await koy(0, a0 - 8, { ek: { item: 'missile' } });
      await e.tus('KeyE');
      await e.kos(2);
      await koy(0, 20, { ayrim: 2, ek: { item: 'mine' } });
      await e.tus('KeyE');
      await e.kos(1.2);
      await koy(0, 12, { ayrim: 2, ek: { item: 'missile' } });
      await koy(1, 1200);
      await e.tus('KeyE');
      await e.kos(3);
      await koy(1, 34, { ayrim: 2 });
      await koy(0, 24, { ayrim: 2, ek: { item: 'missile' } });
      await e.oku('(o.oyuncular[1].hp = 5, 1)');
      await e.tus('KeyE');
      await e.kos(4);
      // Halat çekme: ikisi de kazanır, kalkanla kopar
      for (const [x, y] of [
        [4, 40],
        [40, 4]
      ]) {
        await koy(0, 200, { yan: -4 });
        await koy(1, 200, { yan: 4 });
        await dur([
          { ...WASD, hizliBas: x },
          { ...OK, hizliBas: y }
        ]);
        await e.tus('Space');
        await e.tus('KeyL');
        await e.kos(3);
      }
      await dur();
      await koy(0, 300, { yan: -4 });
      await koy(1, 300, { yan: 4 });
      await e.tus('KeyL');
      await e.tus('Space');
      await e.kos(0.3);
      await e.oku('(o.oyuncular[0].shield = 1, 1)');
      await e.kos(0.5);
      // Ters yön; kapalı duran yetenek alanları (koç, atılma, görünmezlik) yine de aynı işlemeli
      await koy(0, 400, { ters: true, hiz: 20 });
      await koy(1, 380, { ters: true, hiz: 25 });
      await e.de(`document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', bubbles: true })); 1`);
      await e.kos(1.6);
      await e.foto('ters-yon');
      await e.de(`dispatchEvent(new Event('blur')); 1`);
      await e.kos(0.3);
      await koy(0, 420, { hiz: 30, ek: { ram: 1.2, vanish: 0 } });
      await koy(1, 424, { hiz: 5, ek: { dash: 0.4 } });
      await e.kos(0.6);
      await koy(0, 440, { hiz: 5, ek: { vanish: 2 } });
      await koy(1, 436, { hiz: 30, ek: { ram: 1.2 } });
      await e.kos(1);
      await koy(0, 460, { hiz: 5 });
      await koy(1, 457, { hiz: 35, ek: { dash: 1 } });
      await e.kos(1);
      await koy(1, 480, { hiz: 5 });
      await koy(0, 477, { hiz: 35, ek: { ram: 1 } });
      await e.kos(1);
      // Kimse vurmadan, duvara hızla çarpıp dağılma: iki araba varken puan ötekine yazılır
      await koy(1, 700);
      await koy(0, 500, { yan: 6 });
      await e.oku(
        '(c => { const r = o.saglar[500]; c.vx = r.x * 45; c.vz = r.z * 45; c.hp = 1; return 1; })(o.oyuncular[0])'
      );
      await e.kos(2.5);
      // Zıpkınla çekerken yerdeki parçanın üstünden geçme: aynı adımda iki etki, sırası önemli
      await koy(0, 560, { hiz: 30 });
      await koy(1, 574, { hiz: 30 });
      await e.oku(
        `(m => { const p = o.noktalar[566]; m.x = p.x; m.z = p.z; return 1; })(o.izler.find(m => m.type === 'junk'))`
      );
      await e.tus('Space');
      await e.kos(2.5);
      // Kanyon: kestirmedeki ve ana yoldaki uçuruma yavaş girip düşme
      await basla(2, true);
      const uc = await e.oku('o.ayrimlar[0].gaps.indexOf(true)'),
        ucAna = await e.oku(
          'o.oyuncular.length && (() => { for (let i = 30; i < o.noktaSayisi; i++) if (o.harita.canyons.some(c => Math.abs(o.noktalar[i].z - c) < 13.2)) return i; })()'
        );
      await koy(0, Math.max(1, uc - 2), { ayrim: 0, hiz: 9 });
      await koy(1, ucAna - 2, { hiz: 9 });
      await e.de(
        `for (const code of ['KeyW', 'ArrowUp']) document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true })); 1`
      );
      await e.kos(1);
      await e.foto('ucurum');
      await e.kos(4);
      await e.tus('Escape');
    }
  },
  // Ses aygıtı ve tarayıcı deposu kapalıyken, çalınamayan muzik.mp3 ile
  'kisitli': {
    ayar: { dil: 'en-US', tohum: 28, kisitli: true, muzik: true },
    async oyna(e) {
      await e.kos(0.2);
      await e.yazi('açılış');
      await e.tikla('lang,tr');
      await e.kur(1, 1, false, [{ ...WASD, serit: 1 }]);
      await e.tikla('ctl,0,3');
      await e.tikla('ctl,0,0');
      await e.tikla('go');
      await e.kos(8);
      await e.oku('(o.oyuncular[0].prog += 2 * o.noktaSayisi - 250, 1)');
      await e.kos(30, 'son');
      await e.kos(1.3);
      await e.yazi('son');
    }
  },
  // Yanına konan muzik.mp3 çalar; saklanan seçimlerle açılış; pencere boyu değişimi
  'saklanan': {
    ayar: {
      dil: 'en-US',
      tohum: 26,
      muzik: true,
      depo: {
        yaris_dil: 'tr',
        yaris_kontrol: '[1,0,2,3]',
        yaris_rekor3: '{"Kanyon Atlayışı":{"t":61.25,"car":"Leo 26"}}',
        yaris_hayalet: '{bozuk'
      }
    },
    async oyna(e, s) {
      await e.kos(0.3);
      await e.yazi('açılış', true);
      await e.kur(2, 2, false, [
        { ...OK, serit: 1, silah: 60, kanca: 60 },
        { ...WASD, serit: -1, dur: true }
      ]);
      await e.yazi('rekorlu menü');
      await e.tikla('go');
      await e.kos(8);
      await s.ekranBoyu(1000, 900);
      await e.kos(1);
      await e.foto('dar-pencere');
      await s.ekranBoyu(2560, 1440);
      await e.kos(0.5);
      await e.foto('buyuk-pencere');
      await s.ekranBoyu(1280, 720);
      await e.kos(20);
      await e.foto('yaris');
      await e.tus('KeyN');
      await e.kos(1);
      await e.tus('Escape');
      await e.kos(0.5);
    }
  }
};

export async function senaryoCalistir(tarayici, oyun, ad) {
  const { ayar, oyna, bot, fps = 60 } = SENARYOLAR[ad],
    s = await tarayici.sayfaAc({ ...ayar, oyun }),
    kayit = { foto: {}, metin: {}, sahne: {}, cizim: [] };
  try {
    await s.git();
    const e = eller(s, kayit, fps);
    await oyna(e, s);
    const sonuc = await s.de('__test.bitir()'),
      depo = ayar.kisitli
        ? {}
        : await s.de(`Object.fromEntries(Object.keys(localStorage).sort().map(k => [k, localStorage[k]]))`),
      gl = await s.de('__test.glHatasi()');
    for (const k in depo)
      if (depo[k].length > 300) depo[k] = `${depo[k].slice(0, 60)}... (${depo[k].length} harf, özet ${ozet(depo[k])})`; // hayalet kaydı uzun
    const hatalar = [...s.hatalar, ...(await s.de('__test.hatalar')), ...(gl ? ['WebGL hatası ' + gl] : [])];
    if (bot && Object.keys(sonuc.yarislar[0].bitis).length !== 5)
      hatalar.push('botların hepsi bitiremedi: ' + JSON.stringify(sonuc.yarislar));
    return {
      hatalar,
      uyarilar: s.uyarilar,
      foto: kayit.foto,
      ...sonuc,
      metin: kayit.metin,
      sahne: kayit.sahne,
      cizim: kayit.cizim.map(c => `${c.cagri} çağrı, ${c.cizim} çizim, ${c.ozet}`),
      depo
    };
  } finally {
    await s.kapat();
  }
}

// Hiçbir şey sabitlenmeden: gerçek saat, gerçek ses aygıtı, gerçek tuşlar. Dosya çift tıklanmış gibi açılır, bir yarış başlatılır
export async function canliCalistir(tarayici, oyun, dil) {
  const s = await tarayici.sayfaAc({ oyun, dil, canli: true }),
    sorun = [];
  try {
    await s.git();
    const bekle = ms => new Promise(r => setTimeout(r, ms)),
      tus = async (code, key, vk, basili) =>
        s.k('Input.dispatchKeyEvent', { type: basili ? 'keyDown' : 'keyUp', code, key, windowsVirtualKeyCode: vk });
    const yazi = () => s.de(`document.getElementById('big').innerText`);
    let y = await yazi();
    if (!y.includes(dil.startsWith('tr') ? 'BAŞLA' : 'START')) sorun.push('menü açılmadı: ' + y.slice(0, 80));
    await bekle(300);
    await tus('Enter', 'Enter', 13, true);
    await tus('Enter', 'Enter', 13, false);
    await bekle(1200);
    await tus('KeyW', 'w', 87, true);
    await bekle(4000);
    const kareler = await s.de(
      `new Promise(r => { let n = 0; const a = performance.now(), f = () => { n++; performance.now() - a < 2000 ? requestAnimationFrame(f) : r(n / (performance.now() - a) * 1000); }; requestAnimationFrame(f); })`,
      true
    );
    const hiz = parseInt(await s.de(`document.querySelector('#h0 .spd').innerText`)),
      saat = await s.de(`document.querySelector('#h0 .lap').innerText`);
    await tus('KeyW', 'w', 87, false);
    await tus('Escape', 'Escape', 27, true);
    await bekle(300);
    if (!(hiz > 20)) sorun.push('araba gitmiyor, hız ' + hiz);
    if (!/0:0[1-9]/.test(saat)) sorun.push('yarış saati işlemiyor: ' + saat);
    y = await yazi();
    if (!y.includes(dil.startsWith('tr') ? 'BAŞLA' : 'START')) sorun.push('Esc menüye döndürmedi');
    const disari = s.ag.filter(u => !u.startsWith('file:'));
    if (disari.length) sorun.push('internete istek: ' + disari.join(' '));
    return { hatalar: [...s.hatalar, ...sorun], uyarilar: s.uyarilar, fps: Math.round(kareler), hiz };
  } finally {
    await s.kapat();
  }
}
