const bigEl = document.getElementById('big');

// ---------- Ortak durum ----------
// Oyun sürerken değişen her şey bu dört nesnededir: yarış (race), harita (track), ses (audio), menü (menuState)

// Yarış: arabalar, pistteki nesneler, saatler, hayalet
const race = {
  state: 'menu', // 'menu', 'count' (geri sayım), 'race' ya da 'end' (sonuç ekranı)
  clock: 0, // yarış saati, saniye
  countdown: 0, // geri sayımda kalan süre
  lastBeep: 0, // geri sayımda en son çalınan sayı
  endAt: 0, // birinci çizgiyi geçince: yarışın kapanacağı an (yarış saatiyle)
  endedAt: 0, // sonuç ekranının açıldığı an (gerçek saatle)
  slowmo: 0, // kalan ağır çekim, saniye
  lastFrameAt: 0,
  pendingTime: 0, // çizilen kareden artan, fiziğin henüz işlemediği süre

  humans: [], // oyuncuların arabaları
  bots: [],
  cars: [], // pisttekilerin hepsi

  parts: [], // uçan parçacıklar ve kopan araba parçaları
  shots: [], // füzeler ve mayınlar
  things: [], // kutular, variller, rampalar
  tug: null, // sürmekte olan halat çekme
  steamClouds: [],
  marks: [], // yerde kalan yağ ve parça
  skidCount: 0, // çizilmiş lastik izi sayısı

  ghosts: {}, // haritalara göre en iyi yarışın kaydı
  ghostRun: null, // şu an karşısında yarışılan kayıt
  tape: [], // bu yarışın kaydı
  tapeCount: 0,
  ghostIndex: 0, // oyuncunun bulunduğu yerden hayaletin geçtiği kare
  ghostGap: null // hayaletle fark, saniye (artı: geride)
};

// Harita: setMap() her seçimde baştan doldurur
const track = {
  no: 0,
  info: null, // MAPS içindeki tanımı
  world: null, // sahnedeki bütün harita
  halfWidth: 11, // asfaltın yarısı
  wallDist: 17, // yolun ortasından bariyere
  scale: { kx: 1, kz: 1, ax: 0, az: 0 }, // harita büyütme: pist noktaları ve arazi birlikte ölçeklenir

  count: 1280, // pist noktalarının sayısı; aşağıdaki listelerde her nokta için bir değer vardır
  spacing: 2.9, // iki nokta arası metre
  points: null,
  tangents: null, // ileri yön
  rights: null, // sağ yön
  gaps: [], // uçurum mu
  narrowing: [], // daralma, metre
  crossDist: [], // kavşak: kesişen yola uzaklık

  forks: [], // yol ayrımları: kısa yollar ve yan yol
  allPoints: [], // ayrımlarla birlikte bütün yol noktaları
  bounds: null, // pistin sınırları
  minimapFit: null,
  groundSize: 1500, // zemin kenarı

  boostPads: null,
  slowZones: null,
  guides: [], // yön okları
  strips: {}, // aynı malzemeli şeritler (kaldırım, bariyer) tek örgüde toplanır
  waterTextures: [],
  grassTiles: [],
  signs: {}, // çizilmiş tabelalar
  workTextures: {} // dile göre çalışma tabelası
};

// Ses: audioInit() ilk tuşta kurar, tarayıcı daha önce ses açtırmaz
const audio = {
  ctx: null,
  out: null, // bütün seslerin çıkışı
  echoIn: null, // yankı
  sounds: {}, // ad -> kayıtlar
  lastPlayed: {}, // ad -> en son çalındığı an
  muted: false,
  engines: null, // her oyuncunun motor sesi
  engineBuffers: {}, // arabaya göre motor kayıtları

  songOK: false, // muzik.mp3 var, çalınabiliyor
  songBad: false,
  musicOn: true,
  musicPlaying: false,
  musicOut: null,
  noiseBuffer: null,
  musicStep: 0,
  nextStepAt: 0,
  guitarAmp: null
};

// Menü: dil, oyuncular, kontroller, rekorlar
const menuState = {
  lang: 'en',
  players: 2,
  botsOn: false,
  solo: false, // tek kişi, botsuz, hayalete karşı
  grid: false, // yarıştaki ekran düzeni
  helpOn: false,
  controls: [0, 1, 2, 3], // hangi oyuncu hangi kontrolde
  keysDown: {},
  padIndex: [null, null, null, null], // kol numarası -> tarayıcının verdiği sıra
  padConnected: [false, false, false, false],
  savedCar: null, // hayalet modunda 2. oyuncunun arabası; çıkınca geri verilir
  records: {},
  standingsHtml: ''
};
