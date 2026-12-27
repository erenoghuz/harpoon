// src/ içindeki dosyaları tek harpoon.html'de birleştirir. Kullanım: node derle.mjs
// Çıktıda modül ya da dışarıdan yüklenen bir şey yoktur; dosya çift tıklanınca internetsiz açılır.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BURASI = path.dirname(fileURLToPath(import.meta.url));
const KAYNAK = path.join(BURASI, 'src');
export const CIKTI = path.join(BURASI, 'harpoon.html');

// Oyunun dosyaları, çalışma sırasıyla. Hepsi tek bir betikte birleşir, bu yüzden adları birbirine açıktır.
// Sırayı değiştirme: dokular, modeller ve haritalar açılışta rastgele sayıları bu sırayla çeker, bir dosyanın sabitleri de
// ondan sonrakilerce kullanılır. Yeni dosya eklersen buraya da yaz.
const SIRA = [
  'durum', // ortak durum: race, track, audio, menuState
  'dil',
  'ayarlar',
  'goruntu', // three.js sahnesi, ışıklar, kameralar
  'dokular',
  'doga', // ağaç, çimen, kaya, dağ
  'gokyuzu',
  'ekran', // ekranın oyunculara bölünmesi, son işlem
  'izler', // duman ve lastik izi
  'haritalar', // üç haritanın tanımı
  'yol', // yol noktaları, şeritler, yön okları, barikat
  'harita-kur',
  'modeller', // dört arabanın tanımı, renkler
  'govde', // gövde yüzeyini üreten işlevler
  'araba-kur',
  'hasar',
  'kadro', // arabalar, kontroller, başlangıç dizilişi
  'girdi', // klavye, fare, oyun kolu
  'ses',
  'muzik',
  'savas', // silahlar, hasar verme, patlama
  'zipkin',
  'pist', // yerdeki izler, füzeler, kutular
  'botlar',
  'fizik',
  'hayalet',
  'sonuc', // yarış sonu, rekorlar
  'menu',
  'cizim', // her karede sahne, kamera, gösterge
  'dongu' // oyunun başladığı yer
];

const oku = ad => fs.readFileSync(path.join(KAYNAK, ad), 'utf8').replace(/\r\n/g, '\n');

export function derle() {
  const fazla = fs
    .readdirSync(KAYNAK)
    .filter(f => f.endsWith('.js') && f !== 'three.js' && !SIRA.includes(f.slice(0, -3)));
  if (fazla.length) throw new Error('derle.mjs içindeki SIRA listesinde olmayan dosya: ' + fazla.join(', '));
  const parcalar = {
    'stil.css': oku('stil.css'),
    'three.js': oku('three.js'),
    'oyun': SIRA.map(ad => `// ===== src/${ad}.js =====\n${oku(ad + '.js')}`).join('\n')
  };
  return oku('sayfa.html').replace(/\{\{(.+?)\}\}\n/g, (_, ad) => parcalar[ad]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const html = derle();
  fs.writeFileSync(CIKTI, html);
  console.log(`harpoon.html yazıldı (${Math.round(Buffer.byteLength(html) / 1024)} KB)`);
}
