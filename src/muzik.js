// ---------- Müzik ----------
// Oyunun yanına muzik.mp3 konursa o çalar, yoksa her haritanın aşağıdaki kendi özgün synth parçası çalar.
const song = new Audio();

song.loop = true;
song.volume = 0.4;
song.preload = 'auto';
song.addEventListener('canplay', () => (audio.songOK = true));

song.addEventListener('error', () => {
  audio.songOK = false;
  audio.songBad = true;
});

song.src = 'muzik.mp3';

// kök + üç ses, La minör
const CITYCHORDS = [
  [0, 0, 3, 7],
  [-4, -4, 0, 3],
  [3, 3, 7, 10],
  [-2, -2, 2, 5]
];

const CITYLEAD = [
  [12, 0, 15, 19, 0, 17, 15, 0],
  [12, 0, 15, 20, 0, 19, 15, 0],
  [15, 0, 19, 22, 0, 19, 15, 0],
  [14, 0, 17, 22, 0, 19, 17, 14]
];

function musicBus() {
  if (audio.musicOut || !audio.ctx) return;
  audio.musicOut = audio.ctx.createGain();
  audio.musicOut.gain.value = 0;
  const k = audio.ctx.createDynamicsCompressor();
  audio.musicOut.connect(k);
  k.connect(audio.out);
  audio.noiseBuffer = audio.ctx.createBuffer(1, audio.ctx.sampleRate * 0.3, audio.ctx.sampleRate);
  const d = audio.noiseBuffer.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}

function tone(type, semi, t, len, vol, cut) {
  const o = audio.ctx.createOscillator(),
    f = audio.ctx.createBiquadFilter(),
    g = audio.ctx.createGain();
  o.type = type;
  o.frequency.value = 110 * 2 ** (semi / 12);
  f.frequency.setValueAtTime(cut, t);
  f.frequency.exponentialRampToValueAtTime(cut * 0.3, t + len);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(f);
  f.connect(g);
  g.connect(audio.musicOut);
  o.start(t);
  o.stop(t + len);
}

function noise(t, len, vol, type, freq) {
  const s = audio.ctx.createBufferSource(),
    f = audio.ctx.createBiquadFilter(),
    g = audio.ctx.createGain();
  s.buffer = audio.noiseBuffer;
  f.type = type;
  f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  s.connect(f);
  f.connect(g);
  g.connect(audio.musicOut);
  s.start(t);
  s.stop(t + len);
}

function kick(t) {
  const o = audio.ctx.createOscillator(),
    g = audio.ctx.createGain();
  o.frequency.setValueAtTime(150, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
  o.connect(g);
  g.connect(audio.musicOut);
  o.start(t);
  o.stop(t + 0.23);
}

const lastLap = () => race.state === 'race' && Math.max(...race.humans.map(c => c.lap)) >= track.info.laps;

function playCity(n, t) {
  const s = n % 16,
    bar = Math.floor(n / 16),
    c = CITYCHORDS[Math.floor(bar / 2) % 4],
    up = lastLap() ? 2 : 0,
    full = bar >= 2;
  if (s % 4 === 0) kick(t);
  if (full && (s === 4 || s === 12)) noise(t, 0.16, 0.4, 'highpass', 1500);
  noise(t, s % 4 === 2 ? 0.09 : 0.03, s % 4 === 2 ? 0.2 : 0.09, 'highpass', 8000);
  if (s % 2 === 0 || s % 8 === 7) tone('sawtooth', c[0] - 12 + (s % 4 === 2 ? 12 : 0) + up, t, 0.17, 0.42, 900);
  const sweep = 1200 + 1100 * Math.sin((n / 64) * Math.PI * 2); // açılıp kapanan filtre
  tone('square', c[1 + [0, 1, 2, 1, 2, 0, 1, 2][n % 8]] + 24 + (s % 8 > 4 ? 12 : 0) + up, t, 0.12, 0.1, sweep + 400);
  if (s % 2 === 0 && (bar % 16 >= 8 || up)) {
    const l = CITYLEAD[Math.floor(bar / 2) % 4][s / 2];
    if (l) tone('sawtooth', l + 12 + up, t, 0.26, 0.14, 3200);
  }
  if (bar % 8 === 7 && s >= 12) noise(t, 0.1, 0.3, 'bandpass', 700 + s * 120);
}

// davul gövdesi: hızla düşen sinüs
const drum = (t, f0, f1, len, vol) => {
  const o = audio.ctx.createOscillator(),
    g = audio.ctx.createGain();
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(f1, t + len * 0.6);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g);
  g.connect(audio.musicOut);
  o.start(t);
  o.stop(t + len + 0.01);
};

const snare = (t, vol) => {
  noise(t, 0.15, vol, 'highpass', 1600);
  drum(t, 240, 150, 0.11, vol * 0.9);
};

// 2. harita, Sahil Yolu: güneşli tropikal dans, Re majör. Çelik davul ezgisi, aksak bas, konga
const COASTCHORDS = [
  [5, 5, 9, 12],
  [0, 4, 7, 12],
  [2, 5, 9, 14],
  [-2, 2, 5, 10]
];

const COASTLEAD = [
  [17, 0, 21, 19, 17, 0, 14, 12],
  [16, 0, 19, 16, 12, 0, 14, 16],
  [17, 0, 14, 17, 21, 0, 19, 17],
  [14, 17, 0, 14, 22, 21, 19, 0],
  [21, 0, 21, 24, 0, 21, 19, 17],
  [19, 0, 19, 21, 0, 19, 16, 12],
  [17, 0, 17, 19, 21, 0, 26, 24],
  [22, 0, 21, 19, 17, 0, 19, 0]
];

function steel(semi, t, vol) {
  [
    [1, 1, 0.42],
    [2, 0.5, 0.3],
    [3.01, 0.22, 0.16],
    [4.2, 0.1, 0.07]
  ].forEach(([k, v, len]) => {
    const o = audio.ctx.createOscillator(),
      g = audio.ctx.createGain();
    o.frequency.value = 110 * 2 ** (semi / 12) * k;
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol * v, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, t + len);
    o.connect(g);
    g.connect(audio.musicOut);
    o.start(t);
    o.stop(t + len + 0.01);
  });
}

function playCoast(n, t) {
  const s = n % 16,
    bar = Math.floor(n / 16),
    c = COASTCHORDS[bar % 4],
    up = lastLap() ? 2 : 0,
    full = bar >= 2,
    fill = bar % 8 === 7 && s >= 12;
  if (s % 4 === 0) kick(t);
  // el çırpma
  if (full && (s === 4 || s === 12)) {
    noise(t, 0.14, 0.34, 'bandpass', 1900);
    noise(t + 0.012, 0.1, 0.2, 'bandpass', 2400);
  }
  noise(t, 0.035, s % 4 === 2 ? 0.2 : s % 2 ? 0.07 : 0.1, 'highpass', 7000); // marakas
  // konga
  if (full) {
    const f = { 3: 300, 6: 220, 7: 300, 11: 300, 14: 200 }[s];
    if (f) drum(t, f, f * 0.72, 0.13, 0.3);
  }
  if (fill) snare(t, 0.2 + (s - 12) * 0.06);
  const b = { 0: 0, 3: 0, 6: 12, 8: 0, 11: 7, 14: 12 }[s];
  if (b !== undefined) tone('sawtooth', c[0] - 12 + b + up, t, 0.2, 0.46, 750);
  if ([2, 6, 10, 13, 14].includes(s)) for (const q of c.slice(1)) tone('sawtooth', q + 12 + up, t, 0.13, 0.1, 2600); // aksak piyano vuruşları
  if (s % 2 === 0 && (bar % 16 >= 4 || up)) {
    const l = COASTLEAD[bar % 8][s / 2];
    if (l) steel(l + 12 + up, t, 0.3);
  }
}

// 3. harita, Kanyon Atlayışı: dörtnala giden vahşi batı rock'ı, Re minör. Bozuk gitar, davul, trompet
const CANYONROOTS = [5, 5, 1, 3, 5, 1, 3, 0],
  CANYONTWANG = { 5: [17, 20, 24], 1: [13, 17, 20], 3: [15, 19, 22], 0: [12, 16, 19] };

// [adım, ses, uzunluk]
const CANYONHORN = [
  [
    [0, 24, 6],
    [6, 22, 2],
    [8, 20, 4],
    [12, 22, 4]
  ],
  [
    [0, 17, 8],
    [8, 20, 2],
    [10, 22, 2],
    [12, 24, 4]
  ],
  [
    [0, 25, 6],
    [6, 24, 2],
    [8, 22, 4],
    [12, 20, 4]
  ],
  [
    [0, 22, 6],
    [6, 20, 2],
    [8, 19, 8]
  ],
  [
    [0, 29, 6],
    [6, 27, 2],
    [8, 24, 4],
    [12, 20, 4]
  ],
  [
    [0, 25, 4],
    [4, 29, 4],
    [8, 25, 4],
    [12, 24, 4]
  ],
  [
    [0, 27, 6],
    [6, 24, 2],
    [8, 22, 4],
    [12, 19, 4]
  ],
  [
    [0, 24, 4],
    [4, 28, 4],
    [8, 24, 2],
    [10, 25, 2],
    [12, 24, 4]
  ]
];

// kök + beşli + oktav, ortak bozucudan geçer
function guitar(semi, t, len, vol) {
  if (!audio.guitarAmp || audio.guitarAmp.context !== audio.ctx) {
    audio.guitarAmp = audio.ctx.createWaveShaper();
    const q = new Float32Array(513);
    for (let i = 0; i < 513; i++) q[i] = Math.tanh((i / 256 - 1) * 5);
    audio.guitarAmp.curve = q;
    const f = audio.ctx.createBiquadFilter(),
      g = audio.ctx.createGain();
    f.type = 'lowpass';
    f.frequency.value = 2600;
    g.gain.value = 0.2;
    audio.guitarAmp.connect(f);
    f.connect(g);
    g.connect(audio.musicOut);
  }
  const g = audio.ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  g.connect(audio.guitarAmp);
  for (const k of [0, 7, 12]) {
    const o = audio.ctx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 110 * 2 ** ((semi + k) / 12);
    o.connect(g);
    o.start(t);
    o.stop(t + len);
  }
}

// titreşimli trompet
function horn(semi, t, len, vol) {
  const o = audio.ctx.createOscillator(),
    v = audio.ctx.createOscillator(),
    d = audio.ctx.createGain(),
    f = audio.ctx.createBiquadFilter(),
    g = audio.ctx.createGain(),
    hz = 110 * 2 ** (semi / 12);
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(hz * 0.97, t);
  o.frequency.exponentialRampToValueAtTime(hz, t + 0.04);
  v.frequency.value = 5.8;
  d.gain.setValueAtTime(0, t);
  d.gain.linearRampToValueAtTime(hz * 0.011, t + 0.25);
  v.connect(d);
  d.connect(o.frequency);
  f.frequency.setValueAtTime(700, t);
  f.frequency.linearRampToValueAtTime(2900, t + 0.06);
  g.gain.setValueAtTime(0.001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.025);
  g.gain.setValueAtTime(vol, t + len * 0.7);
  g.gain.linearRampToValueAtTime(0.001, t + len);
  o.connect(f);
  f.connect(g);
  g.connect(audio.musicOut);
  o.start(t);
  v.start(t);
  o.stop(t + len + 0.01);
  v.stop(t + len + 0.01);
}

function playCanyon(n, t, dt) {
  const s = n % 16,
    bar = Math.floor(n / 16),
    c = CANYONROOTS[bar % 8],
    up = lastLap() ? 2 : 0,
    full = bar >= 2,
    fill = bar % 4 === 3 && s >= 10;
  if ([0, 3, 8, 10, 11].includes(s) || (!full && s % 4 === 0)) kick(t);
  if (full && !fill && (s === 4 || s === 12)) snare(t, 0.42);
  else if (full && s % 4 === 3) noise(t, 0.05, 0.1, 'highpass', 2500);
  if (fill && full) drum(t, 230 - (s - 10) * 22, 80, 0.2, 0.55); // tom geçişi
  if (s % 2 === 0) noise(t, 0.04, s % 4 ? 0.1 : 0.16, 'highpass', 8500);
  if (s === 0 && bar % 8 === 0 && bar) noise(t, 0.3, 0.3, 'highpass', 5000);
  // dörtnal: uzun, kısa kısa
  if (s % 4 !== 1) {
    guitar(c + up, t, s % 4 ? 0.09 : 0.2, s % 4 ? 0.22 : 0.32);
    tone('sawtooth', c - 12 + up, t, 0.13, 0.36, 700);
  }
  if (bar % 16 >= 8 || up)
    for (const [q, l, len] of CANYONHORN[bar % 8]) {
      if (q === s) horn(l + up, t, len * dt * 0.95, 0.22);
    }
  else if (full) tone('square', CANYONTWANG[c][[0, 2, 1, 2][s % 4]] + 12 + up, t, 0.1, 0.1, 2400);
}

// haritaya göre: parça, hız, son tur hızı
const SONGS = [
  [playCity, 146, 164],
  [playCoast, 138, 154],
  [playCanyon, 156, 172]
];

function musicTick() {
  const want = audio.musicOn && !audio.muted && (race.state === 'count' || race.state === 'race');
  if (want && !audio.musicPlaying) {
    audio.musicStep = 0;
    audio.nextStepAt = audio.ctx ? audio.ctx.currentTime + 0.06 : 0;
    if (audio.songOK) song.currentTime = 0;
  }
  audio.musicPlaying = want;
  const file = audio.songOK || (!audio.songBad && song.readyState > 1);
  if (want && file) {
    if (song.paused)
      song.play().catch(() => {
        audio.songOK = false;
        audio.songBad = true;
      });
  } else if (!song.paused) song.pause();
  musicBus();
  if (!audio.musicOut) return;
  audio.musicOut.gain.setTargetAtTime(want && !file ? 0.34 : 0, audio.ctx.currentTime, 0.05);
  if (!want || file) return;
  if (audio.nextStepAt < audio.ctx.currentTime - 0.2) audio.nextStepAt = audio.ctx.currentTime + 0.05; // sekme arka plandaydı
  const [play, slow, fast] = SONGS[MAPS.indexOf(track.info)] || SONGS[0],
    dt = 60 / (lastLap() ? fast : slow) / 4;
  while (audio.nextStepAt < audio.ctx.currentTime + 0.15) {
    play(audio.musicStep++, audio.nextStepAt, dt);
    audio.nextStepAt += dt;
  }
}

setInterval(musicTick, 40);
