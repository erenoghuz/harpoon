// Harpoon'un otomatik testi. Kullanım:
//   node test/test.mjs                        bu klasördeki harpoon.html'i dener
//   node test/test.mjs baska/harpoon.html     başka bir harpoon.html'i dener
// Seçenekler:
//   --asil yol           hızı bu oyunla dönüşümlü ölçerek karşılaştır (yoksa hız yalnızca ölçülüp yazılır)
//   --iki-kez            her senaryoyu iki kez oyna, birebir aynı çıkmalı
//   --senaryo a,b        yalnızca bu senaryolar        --hizsiz   hız ölçümünü atla
//   --yaz dosya.json     bütün sonucu dosyaya yaz      --gecici yol   tarayıcı profilinin duracağı klasör
//   --ilk-sonucu-yaz     ölçüt dosyalarını YENİDEN YAZAR. Yalnızca oyunun davranışını bilerek değiştirdiysen kullan
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { parseArgs } from 'node:util';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tarayiciAc, kucult, pngOku, pngYaz } from './tarayici.mjs';
import { SENARYOLAR, senaryoCalistir, canliCalistir } from './senaryolar.mjs';
import { hizOlc } from './hiz.mjs';

const BURASI = path.dirname(fileURLToPath(import.meta.url)),
  ILK = path.join(BURASI, 'ilk-sonuc.json'),
  RESIMLER = path.join(BURASI, 'ilk-goruntuler');

const { values: sec, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    asil: { type: 'string' },
    'iki-kez': { type: 'boolean' },
    senaryo: { type: 'string' },
    hizsiz: { type: 'boolean' },
    yaz: { type: 'string' },
    gecici: { type: 'string' },
    'ilk-sonucu-yaz': { type: 'boolean' }
  }
});

const oyun = path.resolve(positionals[0] || path.join(BURASI, '..', 'harpoon.html')),
  t0 = Date.now(),
  kaldi = [],
  sonuc = { senaryolar: {} };

const yaz = (...a) => console.log(...a),
  kal = (kim, ne) => {
    kaldi.push(`${kim}: ${ne}`);
  };

// ---- Görüntü payı: küçültülmüş resimde (4x4 piksel ortalaması) bir renk değeri en çok PAY kadar oynayabilir.
// Aynı oyun iki kez oynanınca ölçülen en büyük fark 1/255 (kart bulanıklaştırmada yuvarlıyor), çoğu resim piksel piksel aynı; pay bunun bir basamak üstü.
const PAY = 2;

function resimFarki(a, b) {
  if (a.en !== b.en || a.boy !== b.boy) return { boyut: true, enCok: 255, asan: 1e9 };
  let enCok = 0,
    asan = 0;
  for (let i = 0; i < a.rgb.length; i++) {
    const f = Math.abs(a.rgb[i] - b.rgb[i]);
    if (f > enCok) enCok = f;
    if (f > PAY) asan++;
  }
  return { enCok, asan };
}

// İki sonucu alan alan karşılaştırır, ilk ayrıldıkları yeri söyler
function karsilastir(kim, ilk, yeni) {
  for (const k in ilk.iz) {
    const a = ilk.iz[k],
      b = yeni.iz[k],
      n = Math.max(a.length, b.length);
    for (let i = 0; i < n; i++)
      if (a[i] !== b[i]) {
        kal(kim, `"${k}" izi ilk kez ${((i + 1) / 2).toFixed(1)}. saniyede ayrılıyor`);
        break;
      }
  }
  const gez = (a, b, yol) => {
    if (a !== null && b !== null && typeof a === 'object' && typeof b === 'object') {
      if (Array.isArray(a) && a.length !== b.length) kal(kim, `${yol}: ${a.length} yerine ${b.length} kayıt`);
      for (const k of Array.isArray(a) ? a.keys() : new Set([...Object.keys(a), ...Object.keys(b)]))
        if (gez(a[k], b[k], yol + '.' + k)) return Array.isArray(a);
      return false;
    }
    if (Object.is(a, b)) return false;
    kal(kim, `${yol}: ${JSON.stringify(a)?.slice(0, 160)} yerine ${JSON.stringify(b)?.slice(0, 160)}`);
    return true;
  };
  for (const k of [
    'kare',
    'saat',
    'durum',
    'yarislar',
    'konum',
    'olay',
    'ses',
    'sesCagrisi',
    'rastgeleCagri',
    'metin',
    'sahne',
    'cizim',
    'depo',
    'uyarilar'
  ])
    gez(ilk[k], yeni[k], k);
}

const islenmis = s => {
  const foto = {};
  for (const ad in s.foto)
    foto[ad] = { ozet: createHash('sha256').update(s.foto[ad].rgb).digest('hex'), resim: kucult(s.foto[ad]) };
  return { ...s, foto };
};

yaz(`Oyun: ${oyun}`);

const adlar = sec.senaryo ? sec.senaryo.split(',') : Object.keys(SENARYOLAR),
  kuyruk = [...adlar],
  ikinci = {};

sonuc.oyun = createHash('sha256').update(fs.readFileSync(oyun)).digest('hex');

// ---- 0. harpoon.html, yanındaki src/ klasörünün son halinden mi derlenmiş?
const derleyici = path.join(path.dirname(oyun), 'derle.mjs');

if (fs.existsSync(derleyici)) {
  const { derle, CIKTI } = await import(pathToFileURL(derleyici).href);
  if (path.resolve(CIKTI) === oyun) {
    if (derle() === fs.readFileSync(oyun, 'utf8').replace(/\r\n/g, '\n')) yaz('geçti  harpoon.html, src/ ile aynı');
    else
      kal(
        'derleme',
        'harpoon.html ile src/ aynı değil. src/ içinde değişiklik yaptıysan önce "node derle.mjs" çalıştır'
      );
  }
}

// ---- 1. Senaryolar: dört tarayıcı yan yana, her biri sıradaki senaryoyu alır
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    const b = await tarayiciAc({ gecici: sec.gecici });
    sonuc.tarayici = b.surum;
    try {
      for (let ad; (ad = kuyruk.shift());)
        try {
          const t = Date.now();
          sonuc.senaryolar[ad] = islenmis(await senaryoCalistir(b, oyun, ad));
          if (sec['iki-kez']) ikinci[ad] = islenmis(await senaryoCalistir(b, oyun, ad));
          yaz(`  oynandı: ${ad} (${((Date.now() - t) / 1000).toFixed(0)} sn)`);
        } catch (e) {
          kal(ad, 'yarıda kaldı: ' + e.message);
        }
    } finally {
      await b.kapat();
    }
  })
);

// ---- 2. Sabitlenmemiş, gerçek zamanlı açılış
if (!sec.senaryo) {
  const b = await tarayiciAc({ gecici: sec.gecici });
  try {
    sonuc.canli = {};
    for (const dil of ['tr-TR', 'en-US']) {
      const c = (sonuc.canli[dil] = await canliCalistir(b, oyun, dil));
      c.hatalar.forEach(h => kal('gerçek zamanlı ' + dil, h));
    }
  } finally {
    await b.kapat();
  }
}

// ---- 3. Denetimler
const ilk = !sec['ilk-sonucu-yaz'] && fs.existsSync(ILK) ? JSON.parse(fs.readFileSync(ILK, 'utf8')) : null;

let enCokFark = 0,
  ayniResim = 0,
  resimSayisi = 0;

for (const ad of adlar) {
  const s = sonuc.senaryolar[ad];
  if (!s) continue;
  const once = kaldi.length;
  s.hatalar.forEach(h => kal(ad, h));
  if (ikinci[ad]) {
    const i = ikinci[ad];
    karsilastir(ad + ' (ikinci oynayış)', s, i);
    for (const f in s.foto)
      if (s.foto[f].ozet !== i.foto[f].ozet) {
        const r = resimFarki(s.foto[f].resim, i.foto[f].resim);
        (sonuc.gurultu ??= []).push(`${ad}/${f}: en çok ${r.enCok}`);
        if (r.asan) kal(ad + ' (ikinci oynayış)', `${f} görüntüsü farklı`);
      }
  }
  if (ilk) {
    if (!ilk.senaryolar[ad]) kal(ad, 'ilk sonuçlarda yok');
    else {
      karsilastir(ad, ilk.senaryolar[ad], s);
      for (const f of new Set([...Object.keys(ilk.senaryolar[ad].foto), ...Object.keys(s.foto)])) {
        const a = ilk.senaryolar[ad].foto[f],
          b = s.foto[f];
        resimSayisi++;
        if (!a || !b) {
          kal(ad, `${f} görüntüsü eksik`);
          continue;
        }
        if (a === b.ozet) {
          ayniResim++;
          continue;
        }
        const r = resimFarki(pngOku(fs.readFileSync(path.join(RESIMLER, `${ad}-${f}.png`))), b.resim);
        enCokFark = Math.max(enCokFark, r.enCok);
        if (r.asan) kal(ad, `${f} görüntüsü farklı: ${r.asan} değer paydan (${PAY}) çok, en çok ${r.enCok}`);
      }
    }
  }
  yaz(
    `${kaldi.length === once ? 'geçti' : 'KALDI'}  ${ad.padEnd(11)} ${s.kare} kare, ${s.olay.length} olay, ${s.ses.length} ses` +
      s.yarislar
        .filter(y => y.siralama)
        .map(y =>
          SENARYOLAR[ad].bot
            ? `; bitiş (sn): ${Object.keys(y.bitis)
                .sort((a, b) => y.bitis[a] - y.bitis[b])
                .map(i => `araba ${i} ${y.bitis[i].toFixed(2)}`)
                .join(', ')}`
            : `; kazanan araba ${y.kazanan}, ${y.sure.toFixed(3)} sn, sıra ${y.siralama.join(' ')}`
        )
        .join('')
  );
}

if (sonuc.canli)
  for (const d in sonuc.canli)
    yaz(
      `${sonuc.canli[d].hatalar.length ? 'KALDI' : 'geçti'}  gerçek zamanlı ${d}: ${sonuc.canli[d].fps} kare/sn (ekran sınırlı), ${sonuc.canli[d].hiz} km/s`
    );

if (ilk) {
  yaz(
    `Görüntüler: ${resimSayisi} resmin ${ayniResim} tanesi piksel piksel aynı, kalanlarda en büyük fark ${enCokFark}/255`
  );
  if (ilk.tarayici !== sonuc.tarayici)
    yaz(
      `Not: ilk sonuçlar ${ilk.tarayici} ile alınmış, bu ${sonuc.tarayici}. Fark çıkarsa önce son sağlam oyunu dene; o da kalıyorsa neden tarayıcıdır.`
    );
}

if (sonuc.gurultu) yaz('İki oynayış arasında görüntü gürültüsü: ' + sonuc.gurultu.join('; '));
else if (sec['iki-kez']) yaz('İki oynayış arasında görüntü gürültüsü: yok, bütün resimler piksel piksel aynı');

// ---- 4. Hız: asıl oyun verildiyse iki oyun sırayla ölçülür. Oranların payı, aynı oyun kendisiyle karşılaştırılınca görülen
// oynamadan (işlem -%8..+%3, ekran kartı dahil -%3..+%1, bellek ±%3) seçildi. Kalırsa iki kez daha denenir, üçünde de kalırsa test kalır.
const HIZPAYI = { islem: 1.1, ekranli: 1.15, cop: 1.1 };

if (!sec.hizsiz && !sec.senaryo) {
  const oyunlar = sec.asil ? [oyun, path.resolve(sec.asil)] : [oyun];
  let yavas;
  for (let d = 1; d <= 3; d++) {
    const { sonuc: h, oranlar } = await hizOlc(oyunlar, { gecici: sec.gecici });
    sonuc.hiz = { bu: h[0], asil: h[1], oranlar, deneme: d };
    yavas = [];
    for (const ad in oranlar)
      for (const k in HIZPAYI)
        if (oranlar[ad][k] > HIZPAYI[k])
          yavas.push(`${ad}, ${k}: asıl oyunun ${oranlar[ad][k]} katı (${h[1][ad][k]} yerine ${h[0][ad][k]})`);
    if (!yavas.length) break;
  }
  for (const [kim, h] of [
    ['bu oyun', sonuc.hiz.bu],
    ['asıl oyun', sonuc.hiz.asil]
  ])
    if (h)
      for (const ad in h)
        yaz(
          ad === 'serbestFps'
            ? `Hız  ${kim}: tazeleme sınırı kapalıyken ${h[ad]} kare/sn`
            : `Hız  ${kim}, ${ad}: işlem ${h[ad].islem} ms/kare, ekran kartı dahil ${h[ad].ekranli} ms/kare, geçici bellek ${h[ad].cop} KB/kare`
        );
  for (const ad in sonuc.hiz.oranlar)
    yaz(
      `Hız  oran (bu / asıl), ${ad}: işlem ${sonuc.hiz.oranlar[ad].islem}, ekran kartı dahil ${sonuc.hiz.oranlar[ad].ekranli}, bellek ${sonuc.hiz.oranlar[ad].cop} (${sonuc.hiz.deneme}. deneme)`
    );
  yavas.forEach(y => kal('hız', y));
}

// ---- 5. Kayıt ve sonuç
const kayit = {
  oyun: sonuc.oyun,
  tarayici: sonuc.tarayici,
  senaryolar: Object.fromEntries(
    adlar
      .filter(a => sonuc.senaryolar[a])
      .map(a => {
        const s = sonuc.senaryolar[a];
        return [a, { ...s, foto: Object.fromEntries(Object.entries(s.foto).map(([k, v]) => [k, v.ozet])) }];
      })
  ),
  canli: sonuc.canli,
  hiz: sonuc.hiz
};

// sayı dizileri tek satırda
const kisa = o =>
  JSON.stringify(o, null, 1).replace(/\[\s+([^[\]{}]*?)\s+\]/g, (t, i) =>
    /^("[0-9a-f]{8}"|[-\d.]+)(,|$)/.test(i) ? '[' + i.replace(/\s+/g, ' ') + ']' : t
  );

if (sec.yaz) fs.writeFileSync(sec.yaz, kisa({ ...kayit, kaldi }));

if (sec['ilk-sonucu-yaz'] && !kaldi.length) {
  fs.rmSync(RESIMLER, { recursive: true, force: true });
  fs.mkdirSync(RESIMLER);
  for (const a of adlar)
    for (const f in sonuc.senaryolar[a].foto)
      fs.writeFileSync(path.join(RESIMLER, `${a}-${f}.png`), pngYaz(sonuc.senaryolar[a].foto[f].resim));
  fs.writeFileSync(ILK, kisa(kayit));
  yaz('İlk sonuçlar yazıldı: ' + ILK);
}

yaz(`${((Date.now() - t0) / 1000).toFixed(0)} sn sürdü.`);

if (kaldi.length) {
  yaz(`\nTEST KALDI, ${kaldi.length} sorun:`);
  kaldi.slice(0, 40).forEach(k => yaz('  - ' + k));
  if (kaldi.length > 40) yaz(`  ... ve ${kaldi.length - 40} tane daha`);
} else
  yaz(
    ilk
      ? 'TEST GEÇTİ: her şey ilk sonuçlarla aynı.'
      : 'TEST GEÇTİ (karşılaştırılacak ilk sonuç yok, yalnızca hatasız çalıştığı görüldü).'
  );

process.exit(kaldi.length ? 1 : 0);
