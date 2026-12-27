// ---------- Hasar ----------
// Hasar: vurulan yer içeri göçer, boya sıyrılır, yakın cam çatlar ve kırılır, far söner
function fixCar(c) {
  const m = c.m;
  m.solid.forEach(q => (q.visible = true));
  m.eng.visible = false;
  if (!m.bent) return;
  m.bent = false;
  for (const s of m.skin) {
    const a = s.g.attributes;
    a.position.array.set(s.p);
    a.normal.array.set(s.n);
    a.color.array.fill(1);
    a.position.needsUpdate = a.normal.needsUpdate = a.color.needsUpdate = true;
  }
  for (const q of m.glass) {
    q.hit = 0;
    q.m.visible = true;
    q.m.material.emissive.setHex(0);
  }
  [...m.lamps, ...m.lights].forEach(l => (l.userData.off = false));
  m.lamps.forEach(l => {
    l.material.color.setHex(0xfff6d8);
  });
}

function dent(c, wx, wz, d, top) {
  if (c.shield || c.giant || c.dead) return;
  const m = c.m,
    l = Math.hypot(wx, wz) || 1,
    cs = Math.cos(c.h),
    sn = Math.sin(c.h);
  let lx = (wx * cs - wz * sn) / l,
    lz = (wx * sn + wz * cs) / l;
  if (top) lx = lz = 0;
  const q = Math.min(1 / (Math.abs(lx) || 0.001), 2.22 / (Math.abs(lz) || 0.001)),
    long = Math.abs(lz) * q >= 2.2,
    sl = (Math.random() - 0.5) * (long ? 0.9 : 1.4);
  const hx = top ? (Math.random() - 0.5) * 0.8 : lx * q + (long ? sl : 0),
    hz = top ? -0.4 - Math.random() * 0.8 : lz * q + (long ? 0 : sl),
    hy = top ? 1.7 : 0.55 + Math.random() * 0.35;
  const depth = Math.min(0.34, 0.05 + d * 0.0065),
    rad = Math.min(1.15, 0.5 + d * 0.009),
    dx = top ? 0 : -lx,
    dy = top ? -1 : 0,
    dz = top ? 0 : -lz;
  m.bent = true;
  for (const s of m.skin) {
    const P = s.g.attributes.position.array,
      O = s.p,
      col = s.g.attributes.color.array;
    let hit = false;
    for (let i = 0; i < O.length; i += 3) {
      const x = O[i],
        y = O[i + 1],
        z = O[i + 2],
        r = ((x - hx) ** 2 + ((y - hy) * 0.8) ** 2 + (z - hz) ** 2) / (rad * rad);
      if (r >= 1) continue;
      const n = Math.sin(x * 11 + z * 7 + hz * 9) * Math.sin(y * 13 + z * 9 + hx * 7),
        f = (1 - r) ** 2 * depth * (1 + n * 0.55),
        up = top ? 0 : Math.max(0, y - 0.8) * 1.1 * f * (1 + n); // üst paneller yukarı katlanır
      let a = P[i] + dx * f - x * f * (top ? 0.1 : 0.05),
        b = P[i + 1] + dy * f + up,
        e = P[i + 2] + dz * f;
      const w = Math.hypot(a - x, b - y, e - z),
        g = w > 0.42 ? 0.42 / w : 1;
      P[i] = x + (a - x) * g;
      P[i + 1] = y + (b - y) * g;
      P[i + 2] = z + (e - z) * g;
      hit = true;
      const v = 1 - Math.min(0.72, (1 - r) * (0.16 + depth * 1.6) * (0.75 + n * 0.6));
      col[i] *= v;
      col[i + 1] *= v;
      col[i + 2] *= v;
      if (col[i] < 0.28) col[i] = col[i + 1] = col[i + 2] = 0.28;
    }
    if (hit) {
      s.g.computeVertexNormals();
      s.g.attributes.position.needsUpdate = s.g.attributes.color.needsUpdate = true;
    }
  }
  const side = top ? -1 : lz * q > 1.5 ? 0 : lz * q < -1.5 ? 1 : lx > 0 ? 2 : 3;
  m.glass.forEach((g, i) => {
    if (g.hit >= 1) return;
    const was = g.hit;
    g.hit += (d / 42) * (i === side ? 1 : top ? 0.8 : 0.22);
    if (g.hit >= 1) shatter(c, g, wx / l, wz / l);
    else if (g.hit > 0.3) {
      g.m.material.emissive.setHex(track.info.night ? 0x5a6268 : 0xb8c4cc);
      if (was <= 0.3) sfx('crack', c, 0.5);
    }
  });
  if (d > 9 && long)
    for (const p of lz > 0 ? m.lamps : m.lights)
      if (!p.userData.off && hx * p.userData.side > -0.25) {
        p.userData.off = true;
        if (lz > 0) {
          p.material.color.setHex(0x3a3f44);
        }
        shards(c, hx, 0.75, hz, 5);
        sfx('glass', c, 0.35);
      }
  if (d > 20 && !top) {
    const p = m.panels
      .filter(a => a[0].visible)
      .sort((a, b) => Math.hypot(a[1] - hx, a[2] - hz) - Math.hypot(b[1] - hx, b[2] - hz))[0];
    if (p && Math.hypot(p[1] - hx, p[2] - hz) < 1) shed(c, [p[0]], 10);
  }
}

const shardGeo = (() => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.3, 0, 0.5, -0.2, 0.1, 0.05, 0.55, 0], 3));
  g.computeVertexNormals();
  return g;
})();

function shards(c, x, y, z, n) {
  const cs = Math.cos(c.h),
    sn = Math.sin(c.h),
    X = c.x + x * cs + z * sn,
    Z = c.z - x * sn + z * cs,
    Y = height(c.x, c.z) + 0.2 + c.air + y;
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(
      shardGeo,
      new THREE.MeshBasicMaterial({
        color: track.info.night ? 0x7f96a4 : 0xd6eef6,
        transparent: true,
        opacity: 0.85,
        side: THREE.DoubleSide
      })
    );
    m.position.set(X + (Math.random() - 0.5) * 0.9, Y + (Math.random() - 0.5) * 0.3, Z + (Math.random() - 0.5) * 0.9);
    m.scale.setScalar(0.04 + Math.random() * 0.09);
    m.rotation.set(Math.random() * 6, Math.random() * 6, 0);
    addPart(
      m,
      c.vx * 0.75 + (Math.random() - 0.5) * 11,
      2 + Math.random() * 6,
      c.vz * 0.75 + (Math.random() - 0.5) * 11,
      1 + Math.random() * 0.8
    );
  }
}

function shatter(c, g) {
  g.hit = 1;
  g.m.visible = false;
  const p = [
    [0, 1.4, 0.7],
    [0, 1.4, -1.8],
    [0.85, 1.4, -0.4],
    [-0.85, 1.4, -0.4]
  ][c.m.glass.indexOf(g)];
  shards(c, ...p, 13);
  sfx('glass', c, 1);
}
