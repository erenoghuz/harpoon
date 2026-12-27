// ---------- Dil ----------
// Yazılar kodda Türkçe durur, tr() seçili dildeki karşılığını verir. Yeni yazı eklersen İngilizcesini buraya da ekle
const ENGLISH = {
  'KAZANDI': 'WINS',
  'Araban': 'Your car',
  'Klavye': 'Keyboard',
  'Yön tuşları': 'Arrow keys',
  'Oyun kolu': 'Controller',
  'Oyun kolu 1': 'Controller 1',
  'Oyun kolu 2': 'Controller 2',
  'Oyun kolu 3': 'Controller 3',
  'Oyun kolu 4': 'Controller 4',
  'Sekiz Kavşak': 'Eight Junction',
  'Sahil Yolu': 'Coast Road',
  'Kanyon Atlayışı': 'Canyon Jump',
  'Botlar açık': 'Bots on',
  'Botlar kapalı': 'Bots off',
  'Son hız': 'Top speed',
  'Viraj': 'Cornering',
  'Hızlanma': 'Acceleration',
  'Dayanıklılık': 'Toughness',
  'BAŞLA': 'START',
  'Kontroller': 'Controls',
  'Menü': 'Menu',
  'RÖVANŞ': 'REMATCH',
  'TEKRAR': 'AGAIN',
  'TAMAM': 'OK',
  'Önceki araba': 'Previous car',
  'Sonraki araba': 'Next car',
  'Seçersen o oyuncuyla değişirsiniz': 'Pick it to swap with that player',
  'Oyun kolunu tak, bir düğmesine bas': 'Plug in a controller and press a button',
  'bağlı, bir oyuncu için seç': 'is connected, pick it for a player',
  'Hayaletin': 'Your ghost',
  'Bu yarış hayaletin olacak': 'This run will become your ghost',
  'Tur rekoru': 'Lap record',
  'Sürüm': 'Version',
  '24 Aralık': '24 December',
  'Hafif ve çevik: virajda en iyi, yol dışında en az yavaşlayan araba':
    'Light and nimble: best in corners, slows down least off the road',
  'Düz yolda son hızı en düşük araba': 'Lowest top speed on the straights',
  'Hız makinesi: son hızı ve hızlanması en yüksek araba': 'Speed machine: highest top speed and acceleration',
  'En dayanıksız araba: çabuk parçalanır': 'The most fragile car: breaks apart quickly',
  'Sağlam ve ağır: en dayanıklı araba, çarpışmada az savrulur':
    'Tough and heavy: takes the most damage, hard to knock around',
  'Virajda Siesta kadar iyi değil': 'Not as good in corners as the Siesta',
  'Ralli ruhlu ve dengeli: zayıf yanı yok, yol dışında az yavaşlar':
    'Balanced, with a rally spirit: no weak spot, slows down little off the road',
  'Hiçbir özelliği en iyisi değil': 'Not the best at anything',
  'Sür': 'Drive',
  'ya da': 'or',
  'Sol çubuk': 'Left stick',
  'gaz': 'gas',
  'fren': 'brake',
  'Turbo': 'Turbo',
  'Silah': 'Weapon',
  'Silahı arkaya at': 'Weapon backwards',
  'Zıpkın': 'Harpoon',
  'Boşluk': 'Space',
  'Başlat / menü': 'Start / menu',
  'Gaza iki kez basıp tut: motor zorlanır, gazı bırakınca soğur.':
    'Tap the gas twice and hold: the engine pushes harder, and cools when you let go.',
  'Virajda fren + yön ile kay.': 'Brake while turning to drift.',
  'Zıpkın yersen hemen frene bas, ip kopar.': 'If you get hooked, brake right away and the rope snaps.',
  'Oyun kolunu tak, bir düğmesine bas ve menüden seç: ilk basılan 1, sonraki 2 olur. Menüde sol çubuk araba ve renk seçer.':
    'Plug in a controller, press a button and pick it in the menu: the first one is 1, the next is 2. The left stick picks car and color.',
  'ses': 'sound',
  'müzik': 'music',
  'oyuncu sayısı': 'players',
  'botlar': 'bots',
  'harita': 'track',
  'Kırmızı': 'Red',
  'Mavi': 'Blue',
  'Beyaz': 'White',
  'Sarı': 'Yellow',
  'Yeşil': 'Green',
  'Turuncu': 'Orange',
  'Lacivert': 'Navy',
  'Siyah': 'Black',
  'HAYALETİN HAZIR!': 'YOUR GHOST IS READY!',
  'HAYALETİ GEÇTİN!': 'YOU BEAT THE GHOST!',
  'HAYALET KAZANDI': 'THE GHOST WINS',
  'Süren': 'Your time',
  'Hayalet': 'Ghost',
  'Fark': 'Gap',
  'sn': 's',
  'öndesin': 'ahead',
  'geridesin': 'behind',
  'En iyi turun': 'Your best lap',
  'Bu yarış yeni hayaletin oldu.': 'This run is your new ghost.',
  'm geride': 'm behind',
  'Tur': 'Lap',
  'Dev': 'Giant',
  'Kalkan': 'Shield',
  'BAS!': 'GO!',
  'YAN YOL': 'SIDE ROAD',
  'ANA YOL': 'MAIN ROAD',
  'ÇALIŞMA VAR': 'ROADWORK',
  'FÜZE': 'MISSILE',
  'KALKAN': 'SHIELD',
  'DEV MOD': 'GIANT',
  'SÜPER TURBO': 'SUPER TURBO',
  'MAYIN': 'MINE',
  'ŞOK': 'SHOCK',
  'YILDIRIM': 'LIGHTNING',
  'YAN DARBE': 'SIDE SLAM',
  'FÜZE ARKANDA!': 'MISSILE BEHIND!',
  'FÜZE KARŞIDAN!': 'MISSILE AHEAD!',
  'GAZA BAS BAS BAS!': 'TAP TAP TAP THE GAS!',
  'OYUN KOLU BAĞLI DEĞİL': 'CONTROLLER NOT CONNECTED',
  'TERS YÖN!': 'WRONG WAY!',
  'MOTOR KIZIYOR!': 'ENGINE OVERHEATING!',
  'ISLAK BETON!': 'WET CONCRETE!',
  'KUM!': 'SAND!',
  'ÇAMUR!': 'MUD!',
  'ARKADA RAKİP YOK': 'NO RIVAL BEHIND',
  'ÖNDE RAKİP YOK': 'NO RIVAL AHEAD',
  'MENZİLDE RAKİP YOK': 'NO RIVAL IN RANGE',
  'RAKİP YAKIN DEĞİL': 'NO RIVAL CLOSE BY',
  'BARİKATI KIRDIN!': 'BARRIER SMASHED!',
  'BİTTİ!': 'FINISHED!',
  'KAZANDIN!': 'YOU WIN!',
  'DEV MOD: EZ GEÇ!': 'GIANT: CRUSH THEM!',
  'DRİFT TURBO!': 'DRIFT BOOST!',
  'EZDİN!': 'CRUSHED!',
  'FREN: İPİ KES!': 'BRAKE: CUT THE ROPE!',
  'İPİ KESTİN!': 'ROPE CUT!',
  'İP KOPTU!': 'THE ROPE SNAPPED!',
  'İP KOPTU: BERABERE': 'ROPE SNAPPED: DRAW',
  'YAKALADIN!': 'HOOKED!',
  'KALKANDAN SEKTİ': 'BOUNCED OFF THE SHIELD',
  'HALATI KAZANDIN!': 'YOU WON THE TUG!',
  'SAVRULDUN!': 'THROWN OFF!',
  'FÜZEYİ VURDUN!': 'MISSILE SHOT DOWN!',
  'MAYIN ATTIN!': 'MINE THROWN!',
  'MAYIN BIRAKTIN!': 'MINE DROPPED!',
  'ŞOK!': 'SHOCK!',
  'ŞOKLANDIN!': 'SHOCKED!',
  'YILDIRIM!': 'LIGHTNING!',
  'YAN DARBE!': 'SIDE SLAM!',
  'YAĞ!': 'OIL!',
  'MOTOR STOP ETTİ!': 'ENGINE STALLED!',
  'ROKET KALKIŞ!': 'ROCKET START!',
  'PARÇALADIN!': 'WRECKED THEM!',
  'PARÇALANDIN!': 'WRECKED!',
  'UÇURUMA ATTIN!': 'KNOCKED INTO THE GAP!',
  'UÇURUMA DÜŞTÜN!': 'YOU FELL IN!',
  'SON TUR!': 'FINAL LAP!',
  'TUR REKORU! SON TUR': 'LAP RECORD! FINAL LAP',
  'TUR REKORU!': 'LAP RECORD!',
  'KOÇBAŞI!': 'RAM!',
  'SIÇRA!': 'LEAP!',
  'GÖRÜNMEZSİN!': 'INVISIBLE!',
  '3D kütüphanesi açılamadı. Dosya eksik ya da bozuk olabilir.':
    'The 3D library could not be loaded. The file may be incomplete or damaged.'
};

// ilk açılışta tarayıcının dili
menuState.lang = (navigator.language || '').toLowerCase().startsWith('tr') ? 'tr' : 'en';

try {
  const v = localStorage.getItem('yaris_dil');
  if (v === 'tr' || v === 'en') menuState.lang = v;
} catch (e) {}

const tr = s => (menuState.lang === 'en' && ENGLISH[s]) || s,
  plural = (n, t, one, many) => n + ' ' + (menuState.lang === 'tr' ? t : n === 1 ? one : many);
document.documentElement.lang = menuState.lang;

function setLang(l) {
  if (l === menuState.lang) return;
  menuState.lang = l;
  document.documentElement.lang = l;
  try {
    localStorage.setItem('yaris_dil', l);
  } catch (e) {}
  // yol tabelaları da yeni dilde kurulur
  setMap(track.no);
  beep(520, 0.06);
  menu();
}

if (!window.THREE) {
  bigEl.innerHTML = `<p>${tr('3D kütüphanesi açılamadı. Dosya eksik ya da bozuk olabilir.')}</p>`;
  throw new Error('three.js yok');
}
