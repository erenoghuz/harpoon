// ---------- Botlar ----------
function botInput(c, dt) {
  let want = c.base;
  track.slowZones.forEach((s, k) => {
    // yavaşlatıcıdan kaç; her bot bazılarını fark etmez
    const a = wrapIndex(s.idx - c.idx);
    if (a < 24 && (k + c.id) % 5 && Math.abs(s.lat - want) < 5.6) want = s.lat > 0 ? s.lat - 6.5 : s.lat + 6.5;
  });
  for (const o of race.cars) {
    // öndeki yavaş arabayı solla
    const a = wrapIndex(o.idx - c.idx);
    if (o !== c && a > 0 && a < 7 && Math.abs(o.lat - c.lat) < 3 && o.fs < c.fs + 2)
      want = o.lat > 0 ? o.lat - 4.5 : o.lat + 4.5;
  }
  {
    const w = Math.min(8, c.hw - 2);
    want = Math.max(-w, Math.min(w, want));
  }
  c.lane += Math.max(-9 * dt, Math.min(9 * dt, want - c.lane));
  const [x, z] = roadAt(c.idx + Math.round(6 + Math.max(0, c.fs) * 0.12), c.lane),
    w = Math.atan2(x - c.x, z - c.z);
  const d = Math.atan2(Math.sin(w - c.h), Math.cos(w - c.h));
  if (Math.random() < dt * 0.25) c.base = Math.random() * 13 - 6.5;
  return { gas: Math.abs(d) < 0.6 || c.fs < 30, brake: false, steer: Math.max(-1, Math.min(1, d * 5)) };
}

// botlar oyunculardan kopmasın
function botPace(c) {
  const gap = c.prog - Math.max(...race.humans.map(h => h.prog));
  return (0.98 - (c.id - 4) * 0.02) * (gap > 25 ? 0.86 : gap < -40 ? 1.05 : 1);
}
