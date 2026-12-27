// ---------- Hayalet: haritadaki en iyi yarışın kaydı ----------
// saniyede kare; pistler değişirse sürümü artır, eski kayıtlar geçersiz olur
const GHOSTHZ = 15,
  GHOSTVERSION = 2;

try {
  race.ghosts = JSON.parse(localStorage.getItem('yaris_hayalet')) || {};
} catch (e) {}

function loadGhost() {
  const g = race.ghosts[track.info.name],
    c = roster[1];
  race.ghostRun = g && g.v === GHOSTVERSION ? g : null;
  race.tape = [];
  race.tapeCount = race.ghostIndex = 0;
  race.ghostGap = null;
  if (race.ghostRun && (c.model !== g.m || c.color !== g.c || !c.pale)) {
    setCar(c, g.m, g.c);
    c.m.root.traverse(o => (o.castShadow = false));
    c.pale = true;
  }
}

function record(c) {
  if (race.state !== 'race' || c.won) return;
  while (race.tapeCount <= race.clock * GHOSTHZ) {
    race.tape.push(
      Math.round(c.x * 20),
      Math.round(c.z * 20),
      Math.round(c.h * 500),
      Math.round(c.air * 20),
      c.prog,
      (c.boost > 0 ? 1 : 0) + (c.brake ? 2 : 0) + (c.dead ? 4 : 0)
    );
    race.tapeCount++;
  }
  const g = race.ghostRun;
  if (!g) return;
  const n = g.d.length / 6; // hayalet buradan ne zaman geçmişti
  while (race.ghostIndex < n - 1 && g.d[race.ghostIndex * 6 + 4] < c.prog) race.ghostIndex++;
  race.ghostGap = race.clock - race.ghostIndex / GHOSTHZ;
}

function stepGhost(c) {
  const g = race.ghostRun,
    f = race.clock * GHOSTHZ,
    i = Math.floor(f);
  c.on = !!g && race.state === 'race' && (i + 1) * 6 < g.d.length;
  if (!c.on) return;
  const a = i * 6,
    b = a + 6,
    d = g.d,
    far = Math.hypot(d[b] - d[a], d[b + 1] - d[a + 1]) > 260,
    k = far ? 0 : f - i,
    m = q => d[a + q] + (d[b + q] - d[a + q]) * k,
    h = c.h;
  const x = m(0) / 20,
    z = m(1) / 20;
  c.spin += Math.min(1, Math.hypot(x - c.x, z - c.z)) / 0.5;
  c.x = x;
  c.z = z;
  c.h = m(2) / 500;
  c.air = m(3) / 20;
  c.st = Math.max(-1, Math.min(1, (c.h - h) * 60));
  c.fs = 40;
  c.boost = d[a + 5] & 1;
  c.brake = !!(d[a + 5] & 2);
  c.dead = d[a + 5] & 4 ? 1 : 0;
}
