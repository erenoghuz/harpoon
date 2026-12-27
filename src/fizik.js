// ---------- Fizik ----------
// Saniye sayan alanlar: her adımda sıfıra doğru iner
const TIMERS = [
  'boost',
  'slow',
  'draft',
  'inv',
  'shield',
  'giant',
  'cd',
  'noteT',
  'heldT',
  'hold',
  'stall',
  'steam',
  'yet',
  'ram',
  'dash',
  'vanish',
  'slick',
  'bump',
  'tum'
];

// Adımın ara değerleri. Her araba için yeniden doldurulur; saniyede 120 adımda çöp üretmemek için ortak nesnedir.
// drive: sürücünün isteği, yol dışı/havada/kayıyor mu, hız sınırları, yön (sn, cs), ileri (fs) ve yana (ls) hız
const drive = {
  gas: false,
  brake: false,
  steer: 0,
  off: false,
  fly: false,
  drift: false,
  top: 0,
  max: 0,
  sn: 0,
  cs: 0,
  fs: 0,
  ls: 0
};

// road: arabanın altındaki yol noktası, sağ ve ileri yönü, bariyere kadar yer (lim), asfaltın yarısı (hw), uçurum mu
const road = { i: 0, d2: 0, p: null, r: null, t: null, lim: 0, hw: 0, gap: false };

// Bir arabanın bir adımı. Sıra önemlidir: her parça bir öncekinin bıraktığı değerlerle çalışır
function stepCar(c, dt, other) {
  for (const k of TIMERS) c[k] = Math.max(0, c[k] - dt * (k === 'tum' ? 8 : 1));
  if (!c.heldT) c.held = null;
  if (c.dead) {
    c.dead = Math.max(0, c.dead - dt);
    if (!c.dead) respawn(c);
    return;
  }
  readDriver(c, dt);
  strainEngine(c, dt);
  c.st += (drive.steer - c.st) * Math.min(1, dt * 9);
  limitSpeed(c, other);
  accelerate(c, dt);
  chargeDrift(c, dt);
  moveCar(c, dt);
  fallAndLand(c, dt);
  if (!followRoad(c, dt)) return; // uçuruma düştü
  if (c.air < 0.8) touchPads(c);
  if (c.hp < 0.45 * c.spec.hp && Math.random() < dt * 14)
    spray(
      c.x,
      height(c.x, c.z) + 1.4 + c.air,
      c.z,
      1,
      c.hp < 0.22 * c.spec.hp ? [0xff7a1a] : [0x555555],
      3,
      0.8,
      c.vx * 0.5,
      c.vz * 0.5
    );
  stepHook(c, dt);
  ground(c, dt);
}

const inTug = c => race.tug && (race.tug.a === c || race.tug.b === c);

function readDriver(c, dt) {
  if (!c.human || race.state === 'end') {
    const { gas, brake, steer } = botInput(c, dt);
    drive.gas = gas;
    drive.brake = brake;
    drive.steer = steer;
    return;
  }
  const k = KEYS[keySet(c)],
    down = menuState.keysDown;
  drive.gas = gasOn(c);
  drive.brake = down[k[1]] || (c.pad && c.pad.brake);
  drive.steer = (down[k[2]] ? 1 : 0) - (down[k[3]] ? 1 : 0) || (c.pad ? c.pad.steer : 0);
}

// Gaza iki kez basıp basılı tut: motor zorlanır, ısınır, fazla ısınırsa stop eder
function strainEngine(c, dt) {
  const { gas, brake } = drive;
  if (gas && !c.gasWas) {
    if (inTug(c)) race.tug.bal += race.tug.a === c ? 1 : -1;
    else if (race.clock - c.tapT < 0.3 && !c.stall && race.state === 'race') {
      c.od = true;
      sfx('pop', c, 0.3);
    }
    c.tapT = race.clock;
  }
  if (brake && !c.brakeWas) c.brakeAt = race.clock;
  c.gasWas = !!gas;
  c.brakeWas = !!brake;
  if (c.od && (!gas || c.stall)) {
    c.od = false;
    if (c.heat > 0.5 && !c.stall) {
      c.steam = 1.5;
      sfx('splash', c, 0.25, 2);
    }
  }
  c.heat = Math.max(0, c.heat + (c.od ? 0.29 : c.steam ? -0.3 : -0.1) * dt);
  if (c.heat >= 1) {
    c.heat = 0.7;
    c.stall = 1.8;
    c.od = false;
    c.boost = 0;
    c.steam = 1.5;
    c.shake = 1;
    say(c, 'MOTOR STOP ETTİ!', 1.8);
    sfx('pop', c, 0.8, 0.6);
    sfx('clang', c, 0.5, 0.7);
  }
  if (inTug(c)) {
    drive.gas = true;
    drive.brake = false;
  }
  if (c.stall) drive.gas = false;
}

// Arabanın o an çıkabileceği hız
function limitSpeed(c, other) {
  const off = Math.abs(c.lat) > c.hw + EDGE,
    top = MAXSPEED * c.spec.top;
  drive.off = off;
  drive.top = top;
  drive.fly = c.air > 0;
  let max = off ? 32 * c.spec.off : top; // yol dışı: hız belirgin düşer ama yavaşlatıcı engelden (26) yumuşak
  if (!c.human) max *= botPace(c);
  else if (!menuState.solo) {
    // geride kalan yetişsin
    const g = other.prog - c.prog;
    max *= 1 + 0.16 * smoothStep(g, 4, 70);
  }
  if (c.fs > 35) feelDraft(c);
  if (c.draft && !off) max *= 1.1;
  if (c.od && !off) max *= 1.12;
  if (c.boost) max = off ? 46 * c.spec.off : top + 28 * c.spec.top;
  if (c.ram && !off) max = Math.max(max, top + 14);
  if (c.slow && !c.giant) max = Math.min(max, 26 * c.spec.off);
  drive.max = max;
}

// Hava koridoru: bir arabanın hemen arkasında kalınca hız artar
function feelDraft(c) {
  for (const o of race.cars) {
    const dx = o.x - c.x,
      dz = o.z - c.z,
      a = dx * Math.sin(c.h) + dz * Math.cos(c.h),
      b = dx * Math.cos(c.h) - dz * Math.sin(c.h);
    if (!o.dead && !o.ghost && a > 4 && a < 20 && Math.abs(b) < 2.2) c.draft = 0.5;
  }
}

function accelerate(c, dt) {
  const { gas, brake, max } = drive,
    sn = Math.sin(c.h),
    cs = Math.cos(c.h);
  let fs = c.vx * sn + c.vz * cs,
    ls = -c.vx * cs + c.vz * sn;
  if (brake && drive.steer) c.hold = 0.35; // direksiyonu kısa süre bıraksan da kayma sürer
  const drift = brake && c.hold > 0 && fs > 22;
  if (c.boost || c.ram) fs += 75 * dt * Math.max(0, 1 - fs / max);
  if (c.od) fs += 9 * dt * Math.max(0, 1 - fs / max);
  if (c.stall) fs *= Math.exp(-0.35 * dt);
  if (!drive.fly) {
    if (gas) fs += (fs < max ? 46 * c.spec.acc * (1 - fs / max) + 3 : 0) * dt;
    if (brake) fs = drift ? fs - 7 * dt : Math.max(-16, fs - (fs > 0 ? 75 : 25) * dt);
    if (!gas && !brake) fs *= Math.exp(-0.5 * dt);
    if (fs > max) fs += (max - fs) * Math.min(1, (c.slow ? 4.5 : 2.2) * dt);
    ls *= Math.exp(-(c.heldT || c.slick ? 1 : c.dash ? 2.5 : drift ? 1.8 : track.info.grip) * dt);
  }
  drive.sn = sn;
  drive.cs = cs;
  drive.fs = fs;
  drive.ls = ls;
  drive.drift = drift;
}

// Drift turbosu: kaydıkça dolar, bırakınca ateşlenir
function chargeDrift(c, dt) {
  if (drive.drift && !drive.fly && !drive.off) {
    c.charge = Math.min(1.6, c.charge + dt * c.spec.drift);
    if (Math.random() < dt * 45)
      spray(
        c.x - drive.sn * 2,
        height(c.x, c.z) + 0.5,
        c.z - drive.cs * 2,
        1,
        [c.charge > 1 ? 0xff7a1a : c.charge > 0.35 ? 0x3fd0ff : 0xdddddd],
        5,
        0.4
      );
  } else {
    if (c.charge > 0.35 && !c.slow) {
      c.boost = Math.max(c.boost, 0.35 + c.charge * 0.8);
      say(c, 'DRİFT TURBO!', 1);
      if (c.human) sfx('whoosh', c, 0.45, 1.2);
    }
    c.charge = 0;
  }
}

function moveCar(c, dt) {
  const { sn, cs, ls, fly } = drive;
  let fs = drive.fs;
  if (!fly) fs -= ((height(c.x + sn * 2, c.z + cs * 2) - height(c.x - sn * 2, c.z - cs * 2)) / 4) * 30 * dt; // yokuş yavaşlatır, iniş hızlandırır
  c.vx = fs * sn - ls * cs;
  c.vz = fs * cs + ls * sn;
  const turn =
    c.st *
    Math.min(1, Math.abs(fs) / 13) *
    Math.sign(fs) *
    (2.3 - 0.75 * Math.min(1, Math.abs(fs) / MAXSPEED)) *
    (drive.drift ? 1.35 : 1) *
    (fly ? 0.5 : 1) *
    c.spec.turn;
  c.tw *= Math.exp(-3.5 * dt);
  c.h += (turn + c.tw) * dt;
  c.x += c.vx * dt;
  c.z += c.vz * dt;
  c.fs = fs;
  c.ls = ls;
  c.brake = drive.brake;
  c.gas = drive.gas;
  c.spin += (fs * dt) / 0.5;
  c.shake = Math.max(0, c.shake - dt * 3);
}

function fallAndLand(c, dt) {
  if (!drive.fly && !(c.vy > 0)) return;
  c.vy -= 32 * dt;
  c.air += c.vy * dt;
  if (c.air > 0) return;
  c.air = 0;
  if (c.vy < -7) sfx('land', c, Math.min(0.9, -c.vy / 24));
  if (c.vy < -9) {
    c.shake = Math.max(c.shake, 0.6);
    spray(c.x, height(c.x, c.z) + 0.5, c.z, 6, [0x999999, 0xcccccc], 6, 0.4);
  }
  c.vy = 0;
}

// Arabayı altındaki yola bağlar: ilerleme, bariyer, uçurum, tur. Uçuruma düştüyse false döner
function followRoad(c, dt) {
  // En yakın yol noktası: yalnızca yakın çevrede aranır; yol ayrımında kestirmeye de bakılır
  const zone = track.forks.find(f => wrapIndex(c.idx - f.a + 4) <= f.len + 8),
    n = track.count;
  findMainRoad(c, zone ? 45 : 10);
  const fk = zone && findForkRoad(c, zone) ? zone : null;
  if (
    fk &&
    !fk.open &&
    fk.bar &&
    !fk.bar.off &&
    c.air < 2 &&
    c.fk === fk &&
    c.pf !== undefined &&
    c.pf < fk.bar.i !== c.fi < fk.bar.i
  )
    breakBarrier(c, fk);
  c.pf = fk ? c.fi : undefined;
  const wasGap = c.gap;
  c.prog += wrapIndex(road.i - c.idx + n / 2) - n / 2;
  c.idx = road.i;
  c.fk = fk;
  c.gap = road.gap;
  c.hw = road.hw;
  if (road.gap && c.air <= 0) {
    if (!wasGap && Math.abs(c.fs) > 14) {
      c.vy = 13;
      c.air = 0.05;
      if (c.human) beep(480, 0.15);
    } else {
      plunge(c);
      return false;
    }
  }
  const { p, r, t, lim } = road;
  c.lat = (c.x - p.x) * r.x + (c.z - p.z) * r.z;
  if (Math.abs(c.lat) > lim) {
    const s = Math.sign(c.lat),
      over = c.lat - s * lim;
    c.x -= r.x * over;
    c.z -= r.z * over;
    c.lat = s * lim;
    hitWall(c, r.x * s, r.z * s, t.x, t.z, dt);
  }
  c.wrong = c.vx * t.x + c.vz * t.z < -6 && !c.heldT ? c.wrong + dt : 0;
  countLap(c);
  return true;
}

function findMainRoad(c, reach) {
  let bi = c.idx,
    bd = 1e9;
  for (let o = -reach; o <= reach; o++) {
    const p = track.points[wrapIndex(c.idx + o)],
      d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2;
    if (d < bd) {
      bd = d;
      bi = wrapIndex(c.idx + o);
    }
  }
  road.i = bi;
  road.d2 = bd;
  road.p = track.points[bi];
  road.r = track.rights[bi];
  road.t = track.tangents[bi];
  road.lim = track.wallDist - track.narrowing[bi] - 1.6;
  road.hw = track.halfWidth - track.narrowing[bi];
  road.gap = track.gaps[bi];
}

// Araba kestirmeye ana yoldan daha yakınsa road'u kestirmeyle doldurur ve true döner
function findForkRoad(c, f) {
  let fi = 0,
    fd = 1e9;
  for (let i = 0; i < f.P.length; i++) {
    const p = f.P[i],
      d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2;
    if (d < fd) {
      fd = d;
      fi = i;
    }
  }
  const aside = (right, p) => Math.abs((c.x - p.x) * right.x + (c.z - p.z) * right.z);
  const main = Math.max(aside(road.r, road.p) / road.lim, (Math.sqrt(road.d2) - track.spacing) / road.lim),
    fork = Math.max(aside(f.R[fi], f.P[fi]), Math.sqrt(fd) - track.spacing) / (f.wall - 1.3);
  if (!(fi > 0 && fi < f.n && (main > 1 ? fork < main : fork < 1 && fork < main * (c.fk ? 1.1 : 0.9)))) return false;
  c.fi = fi;
  road.i = wrapIndex(f.a + Math.round((fi / f.n) * f.len));
  road.p = f.P[fi];
  road.r = f.R[fi];
  road.t = f.T[fi];
  road.lim = f.wall - 1.3;
  road.hw = f.half;
  road.gap = f.gaps[fi];
  return true;
}

// n: duvara doğru yön, t: duvar boyunca yön
function hitWall(c, nx, nz, tx, tz, dt) {
  const vn = c.vx * nx + c.vz * nz;
  if (vn > 0) {
    if (vn > 9) {
      c.shake = 1;
      if (c.human) sfx(vn > 20 ? 'crash' : 'hit', c, Math.min(0.9, 0.2 + vn / 45));
    }
    c.vx -= nx * vn * 1.35;
    c.vz -= nz * vn * 1.35;
    const along = Math.sin(c.h) * tx + Math.cos(c.h) * tz >= 0 ? 1 : -1,
      want = Math.atan2(tx * along, tz * along);
    if (!c.tw || Math.abs(c.tw) < 0.5)
      c.h += Math.atan2(Math.sin(want - c.h), Math.cos(want - c.h)) * Math.min(1, 5 * dt);
    if (vn > 24) hurt(c, (vn - 18) * 0.7, c.held, nx, nz);
    else if (vn > 11 && race.state === 'race') dent(c, nx, nz, (vn - 8) * 0.5);
  }
  c.rub = 0.09;
  const q = Math.exp(-0.9 * dt);
  c.vx *= q;
  c.vz *= q;
}

function countLap(c) {
  const laps = track.info.laps;
  c.lap = Math.max(1, Math.floor(c.prog / track.count) + 1);
  if (race.state !== 'race' || c.lap <= c.seen) return;
  c.seen = c.lap;
  const rec = lapDone(c);
  if (c.human) beep(980, 0.2);
  if (c.lap > laps) {
    if (!race.endAt) {
      c.won = 1;
      c.ft = race.clock;
      race.endAt = race.clock + 1.2;
      say(c, menuState.solo ? 'BİTTİ!' : 'KAZANDIN!', 3);
    }
  } else if (c.lap === laps) say(c, rec ? 'TUR REKORU! SON TUR' : 'SON TUR!', 2);
  else if (rec) say(c, 'TUR REKORU!', 2);
}

function touchPads(c) {
  for (const pad of track.boostPads)
    if (!(c.boost > 0.9) && (pad.x - c.x) ** 2 + (pad.z - c.z) ** 2 < 13) {
      c.boost = 1.2;
      c.slow = 0;
      if (c.human) sfx('whoosh', c, 0.5);
    }
  for (const m of track.slowZones)
    if ((m.x - c.x) ** 2 + (m.z - c.z) ** 2 < 14) {
      if (!c.slow && c.human) {
        beep(150, 0.25);
        c.shake = 0.6;
      }
      c.slow = m.fk ? 0.95 : 0.35;
      c.boost = 0;
    }
}

function collide(a, b) {
  if (!alive(a) || !alive(b)) return;
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz) || 0.01,
    dy = a.air - b.air;
  const nx = dx / d,
    nz = dz / d,
    al = nx * Math.sin(a.h) + nz * Math.cos(a.h);
  const min = (size(a) + size(b)) / 2 / Math.sqrt((al * al) / 23 + (1 - al * al) / 6.8); // uzunlamasına 4.8, yanlamasına 2.6
  if (d > min || Math.abs(dy) > 2.4) return;
  // Üstüne düşme
  const [up, low] = dy > 0 ? [a, b] : [b, a];
  if (Math.abs(dy) > 0.9 && up.vy < 0) {
    up.vy = 11;
    say(up, 'EZDİN!');
    sfx('crash', null, 0.7);
    hurt(low, 38, up);
    return;
  }
  const push = min - d,
    ma = mass(a),
    mb = mass(b),
    sa = mb / (ma + mb),
    sb = 1 - sa;
  a.x -= nx * push * sa;
  a.z -= nz * push * sa;
  b.x += nx * push * sb;
  b.z += nz * push * sb;
  const va = a.vx * nx + a.vz * nz,
    vb = -(b.vx * nx + b.vz * nz),
    rel = va + vb;
  if (rel <= 0) return;
  const j = rel * 1.6;
  a.vx -= nx * j * sa;
  a.vz -= nz * j * sa;
  b.vx += nx * j * sb;
  b.vz += nz * j * sb;
  if (rel < 5) return;
  // Hızı getiren az, çarpılan çok hasar alır
  let share = Math.max(0.12, Math.min(0.88, Math.max(0, va) / (Math.max(0, va) + Math.max(0, vb) || 1)));
  if (a.held === b) share = 0.1;
  else if (b.held === a) share = 0.9;
  // yeteneğiyle vuran az hasar alır
  const pw = c => c.ram || c.dash;
  if (pw(a) && !pw(b)) share = 0.92;
  else if (pw(b) && !pw(a)) share = 0.08;
  const dmg = Math.min(95, (rel - 3) * 1.9 * (a.ram || b.ram ? 1.35 : 1));
  sfx(rel > 11 ? 'crash' : 'hit', null, Math.min(1, 0.25 + rel / 38), 1.15 - Math.min(0.35, rel / 110));
  flash((a.x + b.x) / 2, height(a.x, a.z) + 1.2, (a.z + b.z) / 2, 1 + rel / 14, 0xfff2b0, 0.18);
  a.shake = Math.max(a.shake, 0.7);
  b.shake = Math.max(b.shake, 0.7);
  for (const [c, s] of [
    [a, 1 - share],
    [b, share]
  ]) {
    if (s > 0.4 && rel > 12 && !c.giant) {
      c.vy = Math.min(10, rel * 0.22);
      c.air = Math.max(c.air, 0.05);
      c.tw = (Math.random() < 0.5 ? -1 : 1) * Math.min(6, rel * 0.12);
    }
  }
  hurt(b, dmg * share * (a.giant ? 1.7 : 1), a, -nx, -nz);
  hurt(a, dmg * (1 - share) * (b.giant ? 1.7 : 1), b, nx, nz);
}
