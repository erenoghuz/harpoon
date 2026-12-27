// Hız ölçümü (ms/kare). Aynı tohum, aynı yarış anı. Oyunlar aynı tarayıcıda iki sayfada açık durur, kısa dilimlerle sırayla
// ölçülür; bilgisayarın o anki yükü ikisine de aynı yansır, oran dilim dilim alınır. Kareler elle ilerletildiği için ekran
// tazeleme sınırı işin içine girmez. İki süre ölçülür:
//   islem    oyunun bir kare için yaptığı iş; ekran kartı çağrıları boşa çıkarılmıştır, bu yüzden az oynar
//   ekranli  aynı kare, ekran kartının işini bitirmesi beklenerek; sürücü ve ısınma yüzünden çok oynar
import { tarayiciAc, bekle } from './tarayici.mjs';
const medyan = l => [...l].sort((a, b) => a - b)[l.length >> 1],
  ort = l => l.reduce((a, b) => a + b, 0) / l.length;
const DILIM = { ekranli: 20, islem: 40 },
  TUR = 24;

const DURUMLAR = {
  '2 kişi + 4 bot, şehir': {
    harita: 0,
    kisi: 2,
    pilot: [
      { ile: 'wasd', serit: 2, silah: 60 },
      { ile: 'ok', serit: -2, silah: 60 }
    ]
  },
  '4 kişi + 2 bot, kanyon': {
    harita: 2,
    kisi: 4,
    kol: 2,
    pilot: [
      { ile: 'wasd', serit: 2 },
      { ile: 'ok', serit: -2 },
      { ile: 'kol', kol: 0, serit: 4 },
      { ile: 'kol', kol: 1, serit: -4 }
    ]
  }
};

async function hazirla(b, oyun, d) {
  // yarışın 8. saniyesine kadar getir
  const s = await b.sayfaAc({ oyun, tohum: 31, gl: false, seyrek: 1, kol: d.kol || 0 });
  await s.git();
  for (let k = 0; k < (d.kol || 0); k++)
    await s.de(`__test.dugme(${k}, 9, true); __test.kos(3, 16); __test.dugme(${k}, 9, false); __test.kos(3, 16)`);
  await s.de(
    `__test.tikla('map,${d.harita}'); __test.tikla('mode,${d.kisi}'); __test.tikla('bots'); __test.pilotlar(${JSON.stringify(d.pilot)}); __test.tikla('go'); __test.kos(480, 1000 / 60, __test.p)`
  );
  return s;
}

async function copOlc(s) {
  // kare başına ayrılan geçici bellek, KB
  await s.k('HeapProfiler.enable');
  await s.k('HeapProfiler.collectGarbage');
  await s.k('HeapProfiler.startSampling', {
    samplingInterval: 4096,
    includeObjectsCollectedByMajorGC: true,
    includeObjectsCollectedByMinorGC: true
  });
  await s.de('__test.olc(300, 1000 / 60, false)');
  const { profile } = await s.k('HeapProfiler.stopSampling');
  let n = 0;
  (function gez(d) {
    n += d.selfSize;
    d.children.forEach(gez);
  })(profile.head);
  return n / 300 / 1024;
}

// Oyunun kendi döngüsü, tazeleme sınırı kapalı: saniyede kaç kare çizebiliyor (oynak, yalnızca bilgi için)
async function serbestFps(b, oyun) {
  const s = await b.sayfaAc({ oyun, canli: true });
  try {
    await s.git();
    await s.de(
      `document.querySelector('[data-a="go"]').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); 1`
    );
    await bekle(3500);
    return await s.de(
      `new Promise(r => { let n = 0; const a = performance.now(), f = () => { n++; performance.now() - a < 2500 ? requestAnimationFrame(f) : r(n / (performance.now() - a) * 1000); }; requestAnimationFrame(f); })`,
      true
    );
  } finally {
    await s.kapat();
  }
}

// Dönen: her oyun için { durum: { islem, ekranli (ms/kare), cop (KB/kare) }, serbestFps }; oranlar ilk oyunun ikinciye oranıdır
export async function hizOlc(oyunlar, { gecici } = {}) {
  const b = await tarayiciAc({ gecici, ek: ['--disable-frame-rate-limit', '--disable-gpu-vsync'] }),
    sonuc = oyunlar.map(() => ({})),
    oranlar = {};
  try {
    for (const ad in DURUMLAR) {
      const s = [];
      for (const o of oyunlar) s.push(await hazirla(b, o, DURUMLAR[ad]));
      const l = { islem: oyunlar.map(() => []), ekranli: oyunlar.map(() => []) };
      for (const tur of ['ekranli', 'islem']) {
        if (tur === 'islem') for (const q of s) await q.de('__test.glSustur(); __test.olc(200, 1000 / 60, false); 1');
        for (let t = 0; t < TUR; t++)
          for (const i of t % 2 ? [...s.keys()].reverse() : s.keys())
            l[tur][i].push(ort(await s[i].de(`__test.olc(${DILIM[tur]}, 1000 / 60, ${tur === 'ekranli'})`)));
      }
      const cop = [];
      for (const q of s) cop.push(await copOlc(q));
      for (const q of s) await q.kapat();
      sonuc.forEach(
        (r, i) =>
          (r[ad] = {
            islem: +medyan(l.islem[i]).toFixed(3),
            ekranli: +medyan(l.ekranli[i]).toFixed(3),
            cop: +cop[i].toFixed(1)
          })
      );
      if (oyunlar.length > 1)
        oranlar[ad] = {
          islem: +medyan(l.islem[0].map((v, i) => v / l.islem[1][i])).toFixed(3),
          ekranli: +medyan(l.ekranli[0].map((v, i) => v / l.ekranli[1][i])).toFixed(3),
          cop: +(cop[0] / cop[1]).toFixed(3)
        };
    }
    const f = oyunlar.map(() => []);
    for (let t = 0; t < 2; t++) for (const i of oyunlar.keys()) f[i].push(await serbestFps(b, oyunlar[i]));
    f.forEach((q, i) => (sonuc[i].serbestFps = Math.round(Math.max(...q))));
  } finally {
    await b.kapat();
  }
  return { sonuc, oranlar };
}
