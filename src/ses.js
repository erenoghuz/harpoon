// ---------- Ses ----------

const randBetween = (a = 1, b = 0) => b + Math.random() * (a - b);

function audioInit() {
  if (audio.ctx) return;
  try {
    audioBuild(new AudioContext());
  } catch (e) {
    audio.ctx = null;
    audio.engines = null;
  }
}

function toBuffer(d) {
  const b = audio.ctx.createBuffer(1, d.length, audio.ctx.sampleRate);
  b.copyToChannel(d, 0);
  return b;
}

function normalizeSound(d, top = 0.9) {
  let m = 0;
  for (const v of d) m = Math.max(m, Math.abs(v));
  if (m) for (let i = 0; i < d.length; i++) d[i] *= top / m;
  return d;
}

// Sönümlü çınlama: sacın, camın, jantın her bir titreşimi
function addRing(d, t0, f, amp, dec) {
  const sr = audio.ctx.sampleRate,
    i0 = Math.floor(t0 * sr),
    n = Math.min(d.length - i0, Math.floor(dec * 6 * sr)),
    w = (2 * Math.PI * f) / sr,
    k = Math.exp(-1 / (dec * sr)),
    ph = Math.random() * 6;
  let e = amp;
  for (let i = 0; i < n; i++) {
    d[i0 + i] += Math.sin(ph + w * i) * e * Math.min(1, i / 12);
    e *= k;
  }
}

// Süzülmüş gürültü patlaması
function addBurst(d, t0, len, amp, lo, hi, pow = 2) {
  const sr = audio.ctx.sampleRate,
    i0 = Math.floor(t0 * sr),
    n = Math.min(d.length - i0, Math.floor(len * sr)),
    a = 1 - Math.exp((-2 * Math.PI * Math.min(hi, sr * 0.45)) / sr),
    b = 1 - Math.exp((-2 * Math.PI * lo) / sr);
  let x = 0,
    y = 0;
  for (let i = 0; i < n; i++) {
    x += (Math.random() * 2 - 1 - x) * a;
    y += (x - y) * b;
    d[i0 + i] += (x - y) * amp * (1 - i / n) ** pow * Math.min(1, i / 20);
  }
}

const silence = s => new Float32Array(Math.floor(s * audio.ctx.sampleRate));

// Motor: her silindirin ateşlemesi ayrı bir egzoz darbesidir; silindirler arası küçük farklar gerçek motorun titremesini verir
function engineLoop(e, rpm) {
  const sr = audio.ctx.sampleRate,
    cyc = 120 / rpm,
    n = Math.max(6, Math.round(1.1 / cyc)),
    L = Math.round(n * cyc * sr),
    d = new Float32Array(L),
    step = L / n / e.cyl;
  const amp = Array.from({ length: e.cyl }, (_, i) => 1 - e.rough * [0, 0.55, 0.2, 0.8, 0.35, 0.65][i % 6]),
    off = amp.map((_, i) => e.uneven * (i % 2) * step);
  for (let q = 0; q < n * e.cyl; q++) {
    const c = q % e.cyl,
      i0 = Math.floor(q * step + off[c] + (Math.random() - 0.5) * step * 0.05),
      A = amp[c] * (0.93 + Math.random() * 0.14),
      len = Math.floor(Math.min(0.045, (step * 2.6) / sr) * sr);
    let x = 0;
    for (let i = 0; i < len; i++) {
      const t = i / sr,
        at = Math.min(1, i / 9);
      x += (Math.random() * 2 - 1 - x) * 0.35;
      d[(i0 + i + L) % L] +=
        A *
        at *
        (Math.exp(-t / 0.0065) * Math.sin(2 * Math.PI * e.f[0] * t) +
          0.6 * Math.exp(-t / 0.0032) * Math.sin(2 * Math.PI * e.f[1] * t) +
          0.28 * Math.exp(-t / 0.0014) * Math.sin(2 * Math.PI * e.f[2] * t) +
          e.rasp * Math.exp(-t / 0.0025) * x);
    }
  }
  let m = 0;
  for (const v of d) m += v;
  m /= L;
  for (let i = 0; i < L; i++) d[i] = Math.tanh((d[i] - m) * 1.5);
  return toBuffer(normalizeSound(d, 0.85));
}

// eki belli olmasın
const loopify = (d, x) => {
  const n = d.length - x,
    o = d.slice(0, n);
  for (let i = 0; i < x; i++) {
    const k = i / x;
    o[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k);
  }
  return o;
};

function buildSounds() {
  // push: ses kartını zorlayan dolgunluk
  const sr = audio.ctx.sampleRate,
    S = audio.sounds,
    many = (n, f, push = 1) =>
      Array.from({ length: n }, (_, i) => {
        const d = normalizeSound(f(i), push);
        if (push > 1) for (let q = 0; q < d.length; q++) d[q] = Math.tanh(d[q]);
        return toBuffer(normalizeSound(d));
      });
  // Çarpışma: tok darbe + ezilen sac + metal çınlaması + dökülen parçalar
  S.crash = many(
    4,
    () => {
      const d = silence(1.5);
      addBurst(d, 0, 0.09, 1.5, 40, 700, 1.5);
      for (const f of [62, 88, 131]) addRing(d, 0, f * randBetween(1.1, 0.9), 0.5, 0.06);
      for (let i = 0; i < 16; i++)
        addRing(
          d,
          randBetween(0.012),
          190 * 1.27 ** i * randBetween(1.12, 0.9),
          0.42 / (1 + i * 0.1),
          randBetween(0.12, 0.03)
        );
      for (let i = 0, t = 0.01; i < 46; i++) {
        t += randBetween(0.016, 0.001) * (1 + i * 0.025);
        const k = Math.exp(-t / 0.16);
        addBurst(
          d,
          t,
          randBetween(0.03, 0.006),
          3.6 * k * randBetween(1, 0.3),
          randBetween(900, 250),
          randBetween(5200, 1500),
          2
        );
        if (i % 3 === 0) addRing(d, t, randBetween(3400, 500), 0.24 * k, randBetween(0.05, 0.012));
      }
      for (let i = 0; i < 9; i++) {
        const t = randBetween(1.1, 0.28);
        addRing(d, t, randBetween(4200, 900), 0.12 * (1.2 - t), randBetween(0.07, 0.02));
        addBurst(d, t, 0.015, 0.35 * (1.2 - t), 1200, 6000);
      }
      return d;
    },
    2.6
  );
  // Hafif vuruş: çamurluk, bariyer
  S.hit = many(
    3,
    () => {
      const d = silence(0.5);
      addBurst(d, 0, 0.05, 2, 40, 600);
      for (const f of [92, 147]) addRing(d, 0, f * randBetween(1.1, 0.9), 0.5, 0.045);
      for (let i = 0; i < 9; i++)
        addRing(d, randBetween(0.006), 260 * 1.36 ** i * randBetween(1.1, 0.9), 0.34, randBetween(0.06, 0.015));
      for (let i = 0; i < 10; i++) addBurst(d, randBetween(0.12), 0.012, 1.3, 700, 4500);
      return d;
    },
    2
  );
  // Yere düşen kaput, kapı, tampon
  S.clang = many(3, () => {
    const d = silence(1);
    for (const t of [0, randBetween(0.2, 0.13), randBetween(0.38, 0.3)]) {
      const k = 1 - t * 2;
      addBurst(d, t, 0.03, 1.1 * k, 200, 5000);
      for (let i = 0; i < 11; i++)
        addRing(d, t, 330 * 1.31 ** i * randBetween(1.08, 0.93), (0.3 * k) / (1 + i * 0.1), randBetween(0.16, 0.05));
    }
    return d;
  });
  // Cam: ilk çatırtı, ardından yüzlerce kırığın dökülmesi
  S.glass = many(4, () => {
    const d = silence(1.6);
    addBurst(d, 0, 0.035, 1.8, 1800, 14000, 1.2);
    addBurst(d, 0.004, 0.16, 0.7, 3000, 15000, 2.5);
    for (let i = 0; i < 8; i++) addRing(d, randBetween(0.01), randBetween(6500, 1700), 0.32, randBetween(0.05, 0.012));
    for (let i = 0; i < 130; i++) {
      const t = 0.02 - Math.log(1 - Math.random() * 0.98) * 0.24,
        k = Math.exp(-t * 1.9);
      if (t > 1.35) continue;
      const f = randBetween(9500, 2600);
      addRing(d, t, f, 0.22 * k * randBetween(1, 0.15), randBetween(0.045, 0.006));
      addRing(d, t, f * randBetween(1.62, 1.41), 0.1 * k, 0.012);
      if (i % 3 === 0) addBurst(d, t, 0.006, 0.35 * k, 3500, 15000);
    }
    return d;
  });
  S.crack = many(3, () => {
    const d = silence(0.35);
    for (let i = 0, t = 0; i < 9; i++) {
      addBurst(d, t, 0.008, randBetween(1.3, 0.4), 1500, 12000, 1);
      addRing(d, t, randBetween(5200, 2200), 0.3, randBetween(0.018, 0.005));
      t += randBetween(0.035, 0.002);
    }
    return d;
  });
  S.boom = many(
    2,
    () => {
      const d = silence(2.2);
      addBurst(d, 0, 0.05, 2, 200, 9000, 1);
      addBurst(d, 0, 1.7, 5, 18, 150, 2.4);
      addBurst(d, 0, 0.8, 2.2, 60, 900, 3);
      for (const f of [38, 52]) addRing(d, 0, f, 1.4, 0.2);
      for (let i = 0; i < 40; i++) {
        const t = randBetween(1.5, 0.1);
        addBurst(d, t, randBetween(0.05, 0.01), 1.4 * Math.exp(-t * 1.8), 300, 3500);
      }
      return d;
    },
    2.4
  );
  S.splash = many(1, () => {
    const d = silence(1.8);
    for (let i = 0; i < 9000; i++) d[i] = 0;
    addBurst(d, 0.35, 0.25, 3, 60, 900, 1.3);
    addBurst(d, 0.37, 1.3, 1.5, 700, 7000, 2.4);
    for (let i = 0; i < 50; i++) addRing(d, 0.5 + randBetween(0.9), randBetween(1700, 500), 0.1, 0.014);
    return d;
  });
  S.land = many(2, () => {
    const d = silence(0.5);
    addBurst(d, 0, 0.1, 2.6, 25, 260, 1.6);
    addRing(d, 0, 64, 1.1, 0.06);
    for (let i = 0; i < 6; i++) addRing(d, randBetween(0.03, 0.004), randBetween(1100, 210), 0.16, 0.035);
    addBurst(d, 0.01, 0.06, 0.5, 500, 3000);
    return d;
  });
  S.pop = many(4, () => {
    const d = silence(0.16);
    for (let i = 0, t = 0; i < 1 + randBetween(3); i++) {
      addBurst(d, t, 0.022, 2, 90, 1700, 1.3);
      addRing(d, t, randBetween(170, 110), 0.8, 0.012);
      t += randBetween(0.05, 0.022);
    }
    return d;
  });
  S.whoosh = many(1, () => {
    const d = silence(1),
      sr = audio.ctx.sampleRate;
    let a = 0,
      b = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / sr,
        f = 350 + 2600 * Math.sin(Math.min(1, t * 1.6) * Math.PI * 0.5) ** 2,
        k = 1 - Math.exp((-6.28 * f) / sr);
      a += (Math.random() * 2 - 1 - a) * k;
      b += (a - b) * k * 0.25;
      d[i] = (a - b) * Math.min(1, t * 9) * (1 - t) ** 1.4;
    }
    return d;
  });
  S.hook = many(1, () => {
    const d = silence(0.6);
    addBurst(d, 0, 0.05, 1.8, 300, 6000);
    for (let i = 0; i < 22; i++) {
      const t = 0.02 + i * 0.017;
      addRing(d, t, randBetween(4200, 2500), 0.28 * (1 - i / 24), 0.008);
      addBurst(d, t, 0.006, 0.4 * (1 - i / 24), 1500, 7000);
    }
    return d;
  });
  // Sürekli sesler: lastik, asfalt/rüzgâr, toprak, bariyere sürtme
  {
    // Lastik: kauçuğun tutunup bırakması → titrek, neredeyse nota gibi iki ses + hışırtı
    const d = silence(2.3);
    let p1 = 0,
      p2 = 0,
      w1 = 0,
      w2 = 0,
      am = 1,
      n1 = 0,
      n2 = 0;
    for (let i = 0; i < d.length; i++) {
      w1 += (Math.random() - 0.5) * 0.006 - w1 * 0.0007;
      w2 += (Math.random() - 0.5) * 0.007 - w2 * 0.0007;
      am += (Math.random() - 0.5) * 0.012 - (am - 1) * 0.0011;
      p1 += (820 * (1 + w1 * 0.5)) / sr;
      p2 += (1130 * (1 + w2 * 0.5)) / sr;
      const saw = p => {
        p %= 1;
        return (
          Math.sin(p * 6.283) +
          0.55 * Math.sin(p * 12.566 + 1) +
          0.32 * Math.sin(p * 18.85 + 2) +
          0.16 * Math.sin(p * 25.13)
        );
      };
      const r = Math.random() * 2 - 1;
      n1 += (r - n1) * 0.32;
      n2 += (n1 - n2) * 0.09;
      d[i] = (saw(p1) * 0.5 + saw(p2) * 0.32) * Math.max(0.15, am) + (n1 - n2) * 0.85;
    }
    S.tyre = toBuffer(normalizeSound(loopify(d, Math.floor(sr * 0.3)), 0.8));
  }
  {
    const d = silence(2.4);
    let a = 0,
      b = 0,
      c = 0;
    for (let i = 0; i < d.length; i++) {
      const r = Math.random() * 2 - 1;
      a += (r - a) * 0.02;
      b += (r - b) * 0.12;
      c += (r - c) * 0.5;
      d[i] = a * 3 + b * 0.7 + c * 0.08;
    }
    S.road = toBuffer(normalizeSound(loopify(d, Math.floor(sr * 0.4)), 0.8));
  }
  {
    const d = silence(2.4);
    for (let i = 0; i < 700; i++)
      addBurst(
        d,
        randBetween(2.35),
        randBetween(0.02, 0.004),
        randBetween(1, 0.15),
        randBetween(500, 90),
        randBetween(3800, 700),
        1.5
      );
    S.dirt = toBuffer(normalizeSound(loopify(d, Math.floor(sr * 0.3)), 0.85));
  }
  {
    const d = silence(2);
    addBurst(d, 0, 2, 0.5, 1500, 6500, 0.01);
    for (let i = 0; i < 420; i++) {
      const t = randBetween(1.95);
      addRing(d, t, randBetween(4600, 700), randBetween(0.4, 0.06), randBetween(0.02, 0.004));
    }
    S.scrape = toBuffer(normalizeSound(loopify(d, Math.floor(sr * 0.3)), 0.85));
  }
}

function audioBuild(ctx) {
  audio.ctx = ctx;
  audio.out = audio.ctx.createGain();
  audio.out.gain.value = 0.9;
  const k = audio.ctx.createDynamicsCompressor();
  k.threshold.value = -14;
  k.ratio.value = 5;
  k.attack.value = 0.004;
  k.release.value = 0.18;
  audio.out.connect(k);
  k.connect(audio.ctx.destination);
  audio.echoIn = audio.ctx.createGain();
  audio.echoIn.gain.value = 0.22;
  {
    const c = audio.ctx.createConvolver(),
      n = Math.floor(audio.ctx.sampleRate * 0.9),
      b = audio.ctx.createBuffer(2, n, audio.ctx.sampleRate);
    for (const ch of [0, 1]) {
      const d = b.getChannelData(ch);
      let x = 0;
      for (let i = 0; i < n; i++) {
        x += (Math.random() * 2 - 1 - x) * 0.45;
        d[i] = x * (1 - i / n) ** 3.2;
      }
    }
    c.buffer = b;
    audio.echoIn.connect(c);
    c.connect(audio.out);
  }
  buildSounds();
  const loop = (buf, to) => {
    const s = audio.ctx.createBufferSource(),
      g = audio.ctx.createGain();
    s.buffer = buf;
    s.loop = true;
    g.gain.value = 0;
    s.connect(g);
    g.connect(to);
    s.start(0, Math.random());
    return { s, g };
  };
  audio.engines = [0, 1, 2, 3].map(i => {
    const pan = audio.ctx.createStereoPanner();
    pan.pan.value = i % 2 ? 0.55 : -0.55;
    pan.connect(audio.out);
    const g = audio.ctx.createGain(),
      lp = audio.ctx.createBiquadFilter(),
      pk = audio.ctx.createBiquadFilter();
    g.gain.value = 0;
    lp.frequency.value = 600;
    lp.Q.value = 0.6;
    pk.type = 'peaking';
    pk.Q.value = 1.1;
    pk.gain.value = 7;
    pk.frequency.value = 320;
    lp.connect(pk);
    pk.connect(g);
    g.connect(pan);
    return {
      pan,
      g,
      lp,
      pk,
      tyre: loop(audio.sounds.tyre, pan),
      road: loop(audio.sounds.road, pan),
      dirt: loop(audio.sounds.dirt, pan),
      scrape: loop(audio.sounds.scrape, pan),
      model: -1,
      rpm: 900,
      thr: 0,
      gear: 1,
      shift: 0,
      layers: []
    };
  });
}

const GEARS = [17, 31, 45, 60, 76],
  IDLERPM = 950,
  REDLINE = 6700,
  LOOPRPMS = [1700, 4700];

function engineSwap(e, c) {
  e.model = c.model;
  e.layers.forEach(l => {
    l.s.stop();
    l.g.disconnect();
  });
  const b =
    audio.engineBuffers[c.model] || (audio.engineBuffers[c.model] = LOOPRPMS.map(r => engineLoop(c.spec.eng, r)));
  e.pk.frequency.value = c.spec.eng.f[1] * 0.7;
  e.layers = b.map(buf => {
    const s = audio.ctx.createBufferSource(),
      g = audio.ctx.createGain();
    s.buffer = buf;
    s.loop = true;
    g.gain.value = 0;
    s.connect(g);
    g.connect(e.lp);
    s.start();
    return { s, g };
  });
}

const hush = e =>
  [e, e.tyre, e.road, e.dirt, e.scrape].forEach(q => q.g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.05));

function engineTick(c, dt) {
  const e = audio.engines[c.id],
    t = audio.ctx.currentTime,
    set = (p, v, k = 0.04) => p.setTargetAtTime(v, t, k),
    on = !audio.muted && (race.state === 'race' || race.state === 'count');
  if (e.model !== c.model) engineSwap(e, c);
  e.pan.pan.value = menuState.players === 1 ? 0 : c.id % 2 ? 0.55 : -0.55;
  const v = Math.abs(c.fs),
    top = g => GEARS[g - 1] * c.spec.top,
    gas = race.state === 'count' ? gasOn(c) : !!c.gas;
  let want;
  if (race.state === 'count') {
    e.gear = 1;
    want = gas ? 5600 + Math.sin(performance.now() / 28) * 500 : IDLERPM;
  } else {
    e.shift = Math.max(0, e.shift - dt);
    if (!e.shift && c.air <= 0) {
      if (e.gear < 5 && v > top(e.gear) * 0.93) {
        e.gear++;
        e.shift = 0.2;
        if (gas) sfx('pop', c, 0.16);
      } else if (e.gear > 1 && v < top(e.gear - 1) * 0.78) {
        e.gear--;
        e.shift = 0.14;
        e.blip = 0.14;
      }
    }
    want = Math.max(IDLERPM, (REDLINE * v) / top(e.gear));
    if (e.gear === 1 && gas) want = Math.max(want, 3300); // kalkışta debriyaj
    if (gas && c.air > 0.3) want = Math.min(REDLINE + 300, want + 1600);
    if (c.boost) want *= 1.05;
    if (c.od) want = want * 1.07 + 250;
    if (e.blip > 0) {
      e.blip -= dt;
      want += 900;
    }
    want = Math.min(REDLINE + 350, want);
    if (want > REDLINE) want -= Math.random() * 450; // devir kesici
  }
  if (c.dead || c.stall) want = IDLERPM * 0.7;
  e.rpm += (want - e.rpm) * (1 - Math.exp(-dt * (race.state === 'count' ? 7 : e.shift ? 16 : 11)));
  const thr = c.dead ? 0 : e.shift > 0.06 ? 0.12 : gas ? 1 : 0.16,
    was = e.thr;
  e.thr += (thr - e.thr) * (1 - Math.exp(-dt * 16));
  // gaz kesince egzoz patlar
  if (race.state === 'race' && was > 0.8 && !gas && e.rpm > 4300 && Math.random() < 0.6) {
    sfx('pop', c, 0.22);
    if (Math.random() < 0.5) setTimeout(sfx, 110, 'pop', c, 0.15);
  }
  const x = smoothStep(e.rpm, 2300, 4300),
    T = e.thr,
    live = on && !c.dead;
  e.layers.forEach((l, i) => {
    set(l.s.playbackRate, Math.max(0.3, e.rpm / LOOPRPMS[i]) * (1 + (Math.random() - 0.5) * 0.012), 0.025);
    set(l.g.gain, Math.sqrt(i ? x : 1 - x) * (i ? 0.8 : 1));
  });
  set(e.lp.frequency, 380 + T * 2300 + e.rpm * (0.1 + T * 0.42));
  set(
    e.g.gain,
    live
      ? (menuState.players > 2 ? 0.72 : 1) * c.spec.eng.vol * (0.36 + T * 0.64) * (0.62 + (e.rpm / REDLINE) * 0.5)
      : 0,
    0.05
  );
  const racing = live && race.state === 'race' && c.air <= 0 && !c.gap,
    dirt = (c.fk && c.fk.dirt && !anyNear(c.fk.zone, c.x, c.z, track.halfWidth)) || Math.abs(c.lat) > c.hw + EDGE,
    slip = Math.max(Math.abs(c.ls) - 5, 0) / 13 + (c.brake && c.fs > 16 ? 0.3 : 0) + (gas && v < 9 ? 0.35 : 0);
  set(e.tyre.g.gain, racing && !dirt ? Math.min(1, slip) ** 0.8 * (track.info.night ? 0.13 : 0.2) : 0, 0.035);
  set(e.tyre.s.playbackRate, 0.82 + Math.min(1, slip) * 0.22 + (v / MAXSPEED) * 0.12, 0.06);
  set(e.road.g.gain, live && race.state === 'race' ? (v / MAXSPEED) ** 1.6 * (dirt ? 0.1 : 0.2) : 0, 0.1);
  set(e.road.s.playbackRate, 0.6 + (v / MAXSPEED) * 0.9, 0.1);
  set(e.dirt.g.gain, racing && dirt ? Math.min(1, v / 30) * 0.3 : 0, 0.05);
  set(e.dirt.s.playbackRate, 0.7 + (v / MAXSPEED) * 0.7, 0.1);
  c.rub = Math.max(0, (c.rub || 0) - dt);
  set(e.scrape.g.gain, racing && c.rub ? Math.min(1, v / 40) * 0.3 : 0, 0.03);
}

// Tek vuruşluk sesler: her seferinde başka bir kayıt ve perde
function sfx(name, c, vol = 1, at) {
  if (!audio.ctx || audio.muted || !audio.sounds[name] || vol < 0.02) return;
  const now = audio.ctx.currentTime;
  if ((audio.lastPlayed[name] || 0) > now - 0.045) return;
  audio.lastPlayed[name] = now;
  const s = audio.ctx.createBufferSource(),
    g = audio.ctx.createGain(),
    p = audio.ctx.createStereoPanner(),
    l = audio.sounds[name];
  s.buffer = l[Math.floor(Math.random() * l.length)];
  s.playbackRate.value = randBetween(1.12, 0.9) * (at || 1);
  g.gain.value = Math.min(1.1, vol);
  p.pan.value = c && c.human && menuState.players > 1 ? (c.id % 2 ? 0.45 : -0.45) : 0;
  s.connect(g);
  g.connect(p);
  p.connect(audio.out);
  p.connect(audio.echoIn);
  s.start();
}

function beep(freq, len = 0.15, vol = 0.07) {
  if (!audio.ctx || audio.muted) return;
  const o = audio.ctx.createOscillator(),
    g = audio.ctx.createGain(),
    t = audio.ctx.currentTime;
  o.type = 'triangle';
  o.frequency.value = freq;
  g.gain.setValueAtTime(vol * 1.6, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + len);
  o.connect(g);
  g.connect(audio.out);
  o.start(t);
  o.stop(t + len);
}
