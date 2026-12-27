// ---------- Zıpkın ----------
// Zıpkın: menzildeki rakibe saplanır, iki arabayı birbirine çeker
const HOOKRANGE = 75;

function fireHook(c) {
  if (c.dead || c.cd || c.hook || (race.tug && (race.tug.a === c || race.tug.b === c))) return;
  const t = foe(c),
    near1 = t && Math.hypot(t.x - c.x, t.z - c.z) < HOOKRANGE,
    h = t && t.hook;
  if (!race.tug && h && h.target === c && (!h.on || h.t < ROPECUTTIME)) return startTug(t, c); // aynı anda atıldı: halat çekme
  const ok = near1;
  c.hook = { t: 0, target: ok ? t : null, x: c.x, z: c.z, y: height(c.x, c.z) + 1.4, on: false, h: c.h };
  c.cd = ok ? 10 : 1.5;
  sfx('hook', c, 0.55);
}

function stepHook(c, dt) {
  const k = c.hook;
  if (!k) return;
  k.t += dt;
  if (k.tug) {
    k.x = k.tug.x;
    k.z = k.tug.z;
    k.y = height(k.x, k.z) + 1.2 + k.tug.air;
    return;
  }
  const o = k.target;
  if (!o || o.dead || o.vanish) {
    k.x += Math.sin(k.h) * 170 * dt;
    k.z += Math.cos(k.h) * 170 * dt;
    k.y = height(k.x, k.z) + 1.4;
    if (k.t > 0.3) c.hook = null;
    return;
  }
  if (!k.on) {
    const dx = o.x - k.x,
      dz = o.z - k.z,
      d = Math.hypot(dx, dz),
      s = Math.min(d, 190 * dt);
    k.x += (dx / (d || 1)) * s;
    k.z += (dz / (d || 1)) * s;
    k.y = height(k.x, k.z) + 1.4 + o.air;
    if (d < 3) {
      if (!alive(o) || o.shield) {
        say(c, 'KALKANDAN SEKTİ');
        c.hook = null;
        return;
      }
      k.on = true;
      k.t = 0;
      say(c, 'YAKALADIN!');
      k.at = race.clock;
      say(o, 'FREN: İPİ KES!', ROPECUTTIME);
      sfx('hit', o, 0.7, 1.25);
      hurt(o, 6, c, c.x - o.x, c.z - o.z);
    } else if (k.t > 1.4) c.hook = null;
    return;
  }
  k.x = o.x;
  k.z = o.z;
  k.y = height(o.x, o.z) + 1.2 + o.air;
  if (k.t < ROPECUTTIME && o.brakeAt > k.at) {
    // tam zamanında fren: ip kopar, atan sendeler
    c.hook = null;
    o.held = null;
    o.heldT = 0;
    c.tw = (Math.random() < 0.5 ? -1 : 1) * 2.6;
    c.vx *= 0.72;
    c.vz *= 0.72;
    c.shake = 1;
    c.boost = 0;
    say(o, 'İPİ KESTİN!');
    say(c, 'İP KOPTU!');
    sfx('clang', o, 0.7, 1.3);
    sfx('whoosh', c, 0.4);
    return;
  }
  const dx = c.x - o.x,
    dz = c.z - o.z,
    d = Math.hypot(dx, dz) || 1;
  o.held = c;
  o.heldT = 0.5;
  if (o.shield || k.t > 1.8 || d > 110) {
    c.hook = null;
    return;
  }
  if (d < 6.5 * size(c)) {
    hurt(o, 16, c, dx, dz);
    if (!o.dead) fling(o, -dx, -dz, 12, 8);
    c.hook = null;
    return;
  }
  const po = (95 / mass(o)) * dt,
    pc = (c.prog < o.prog ? 60 : 20) * dt; // geriden atan kendini daha çok öne çeker
  o.vx += (dx / d) * po;
  o.vz += (dz / d) * po;
  c.vx -= (dx / d) * pc;
  c.vz -= (dz / d) * pc;
}

const ROPECUTTIME = 0.65;

// ---- Çifte zıpkın: halat çekme, gaza en çok basan kazanır
function startTug(a, b) {
  race.tug = { a, b, bal: 0, t: 2.4 };
  a.hook = { tug: b, t: 0, x: b.x, z: b.z, y: 0 };
  b.hook = null;
  a.cd = b.cd = 10;
  a.boost = b.boost = 0;
  a.od = b.od = false;
  sfx('hook', b, 0.6);
  sfx('clang', null, 0.6);
}

function stepTug(dt) {
  const { a, b } = race.tug;
  race.tug.t -= dt;
  const dx = b.x - a.x,
    dz = b.z - a.z,
    d = Math.hypot(dx, dz) || 1;
  if (!alive(a) || !alive(b) || a.shield || b.shield) {
    a.hook = null;
    race.tug = null;
    return;
  }
  const pull = Math.max(-20, Math.min(45, (d - 9) * 3)) * dt;
  a.vx += (dx / d) * pull;
  a.vz += (dz / d) * pull;
  b.vx -= (dx / d) * pull;
  b.vz -= (dz / d) * pull;
  if (race.tug.t > 0 && Math.abs(race.tug.bal) < 7) return;
  const v = race.tug.bal;
  a.hook = null;
  race.tug = null;
  if (Math.abs(v) < 2) {
    say(a, 'İP KOPTU: BERABERE');
    say(b, 'İP KOPTU: BERABERE');
    return;
  }
  const [w, l] = v > 0 ? [a, b] : [b, a],
    cs = Math.cos(l.h),
    sn = Math.sin(l.h),
    sd = (w.x - l.x) * cs - (w.z - l.z) * sn > 0 ? 1 : -1;
  l.held = w;
  l.heldT = 0.8;
  hurt(l, 20, w, w.x - l.x, w.z - l.z);
  if (!l.dead) {
    fling(l, cs * sd, -sn * sd, 13, 8);
    l.tw = sd * 4;
  }
  w.boost = Math.max(w.boost, 1);
  say(w, 'HALATI KAZANDIN!');
  say(l, 'SAVRULDUN!');
  sfx('crash', l, 0.6);
}

// ---- Özel yetenekler
function ability(c) {
  return; // araca özgü yetenekler kapalı
  if (c.dead || c.yet || menuState.solo || race.tug) return;
  c.yet = ABILITYWAIT;
  c.used = (c.used || 0) + 1;
  if (c.model === 0) {
    c.ram = 1.25;
    say(c, 'KOÇBAŞI!', 1);
    sfx('whoosh', c, 0.7, 0.8);
  } else if (c.model === 1) {
    const cs = Math.cos(c.h),
      sn = Math.sin(c.h),
      o = foe(c),
      sd =
        Math.abs(c.st) > 0.2
          ? Math.sign(c.st)
          : o && Math.hypot(o.x - c.x, o.z - c.z) < 20
            ? Math.sign((o.x - c.x) * cs - (o.z - c.z) * sn) || 1
            : c.lat > 0
              ? 1
              : -1;
    c.dash = 0.45;
    c.boost = Math.max(c.boost, 0.55);
    c.vx += cs * sd * 25;
    c.vz -= sn * sd * 25;
    c.vy = Math.max(c.vy, 3);
    c.air = Math.max(c.air, 0.05);
    say(c, 'SIÇRA!', 0.8);
    sfx('whoosh', c, 0.7, 1.3);
  } else {
    c.vanish = 2.5;
    race.cars.forEach(o => {
      if (o.hook && o.hook.target === c) o.hook = null;
    });
    c.heldT = 0;
    c.held = null;
    say(c, 'GÖRÜNMEZSİN!', 1.2);
    sfx('whoosh', c, 0.5, 0.6);
  }
}
