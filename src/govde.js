// ---------- Gövde yüzeyi: arabaların şekli ----------
function plateTex(text) {
  const k = document.createElement('canvas');
  k.width = 256;
  k.height = 64;
  const g = k.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#1747b5';
  g.fillRect(0, 0, 30, 64);
  g.strokeStyle = '#111';
  g.lineWidth = 4;
  g.strokeRect(2, 2, 252, 60);
  g.fillStyle = '#111';
  g.font = 'bold 44px Arial';
  g.textAlign = 'center';
  g.fillText(text, 142, 48, 212);
  return canvasTex(k);
}

// Kesitler arasına yüzey ger
function loft(st, straight) {
  const pos = [],
    ring = ([z, b, t, w, u]) => {
      const h = t - b,
        half = straight
          ? [
              [w, b],
              [(w + u) / 2, b + h / 2],
              [u, t]
            ]
          : [
              [w * 0.93, b],
              [w, b + h * 0.25],
              [w, b + h * 0.62],
              [w * 0.3 + u * 0.7, b + h * 0.9],
              [u * 0.86, t]
            ];
      const top = [0, t + (straight ? 0.03 : 0.035)];
      const out = [...half.map(p => [p[0], p[1], z]), [...top, z], ...half.reverse().map(p => [-p[0], p[1], z])];
      if (straight) return out;
      return out.flatMap((p, i) => {
        const a = out[(i + out.length - 1) % out.length],
          b = out[(i + 1) % out.length],
          t = 0.17;
        return [
          [mix(p[0], a[0], t), mix(p[1], a[1], t), z],
          [mix(p[0], b[0], t), mix(p[1], b[1], t), z]
        ];
      });
    };
  const rs = st.map(ring),
    n = rs[0].length;
  for (let i = 0; i < rs.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const q = (j + 1) % n,
        a = rs[i][j],
        b = rs[i][q],
        c = rs[i + 1][j],
        d = rs[i + 1][q];
      pos.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  for (const r of [rs[0], rs[rs.length - 1]]) for (let j = 1; j < n - 1; j++) pos.push(...r[0], ...r[j], ...r[j + 1]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return smoothNormals(g, straight ? 25 : 38);
}

const mix = (a, b, t) => a + (b - a) * t;

// verilen z'deki ara kesit
function section(st, z) {
  for (let i = 0; i < st.length - 1; i++)
    if (z <= st[i][0] && z >= st[i + 1][0]) {
      const t = (st[i][0] - z) / (st[i][0] - st[i + 1][0]);
      return st[i].map((v, q) => mix(v, st[i + 1][q], t));
    }
  return st[z > st[0][0] ? 0 : st.length - 1];
}

// Gövde yüzeyi: S.body kesitlerinden z (boy) ve u (0 = marşpiyel, 6 = kaput ortası) ile nokta verir; çamurluk kemerleri oyulmuştur
const WHEELRADIUS = 0.41,
  ARCHRADIUS = 0.485,
  AXLES = [1.38, -1.35];

function skinOf(S) {
  const B = S.body,
    z1 = B[0][0],
    z0 = B[B.length - 1][0];
  const sec = z => {
    const k = Math.max(0, Math.min(0.15, z1 - z, z - z0)),
      a = [0, 0, 0, 0, 0];
    for (const q of [-1, -0.5, 0, 0.5, 1]) section(B, z + q * k).forEach((v, i) => (a[i] += v / 5));
    return a;
  };
  const pt = (z, u) => {
    const [, b, t, w, r] = sec(z),
      h = t - b,
      C = [
        [w * 0.92, b],
        [w * 0.992, b + h * 0.2],
        [w, b + h * 0.6],
        [w * 0.35 + r * 0.65, b + h * 0.88],
        [r * 0.88, t],
        [r * 0.45, t + 0.026],
        [0, t + 0.035],
        [-r * 0.45, t + 0.026]
      ];
    const i = Math.min(5, Math.floor(u)),
      f = u - i,
      g = q => C[Math.max(0, Math.min(7, q))],
      cr = d => {
        const p = g(i - 1)[d],
          a = g(i)[d],
          c = g(i + 1)[d],
          e = g(i + 2)[d];
        return a + 0.5 * f * (c - p + f * (2 * p - 5 * a + 4 * c - e + f * (3 * (a - c) + e - p)));
      };
    let x = cr(0),
      y = cr(1);
    for (const zw of AXLES) {
      const d = z - zw;
      if (Math.abs(d) < ARCHRADIUS) y = Math.max(y, WHEELRADIUS + Math.sqrt(ARCHRADIUS * ARCHRADIUS - d * d));
      const D = Math.hypot(d, y - WHEELRADIUS);
      if (u < 3.4) x += (S.flare || 0.024) * Math.exp(-(((D - ARCHRADIUS - 0.015) / 0.075) ** 2));
    }
    return [x, y];
  };
  // yüzeyde nokta, dışa doğru off kadar
  const on = (z, u, s = 1, off = 0) => {
    const [x, y] = pt(z, u);
    if (!off) return [x * s, y, z];
    const e = 0.02,
      a = pt(z, Math.min(6, u + e)),
      b = pt(z, Math.max(0, u - e)),
      c = pt(z + e, u),
      d = pt(z - e, u);
    const du = vec3(a[0] - b[0], a[1] - b[1], 0),
      dz = vec3(c[0] - d[0], c[1] - d[1], 2 * e),
      n = dz.cross(du).normalize();
    if (n.x * x + n.y * 0.3 < 0) n.negate();
    return [(x + n.x * off) * s, y + n.y * off, z + n.z * off];
  };
  return { z0, z1, sec, pt, on };
}

// f(a, b) → [x, y, z], a ve b 0..1
function sheet(f, nu, nv, skip) {
  const pos = [],
    uv = [],
    ix = [];
  for (let i = 0; i <= nu; i++)
    for (let j = 0; j <= nv; j++) {
      pos.push(...f(i / nu, j / nv));
      uv.push(i / nu, j / nv);
      if (i < nu && j < nv && !(skip && skip(i, j))) {
        const a = i * (nv + 1) + j;
        ix.push(a, a + 1, a + nv + 1, a + 1, a + nv + 2, a + nv + 1);
      }
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ix);
  g.computeVertexNormals();
  return g;
}

const sheetFromRows = (rows, skip) =>
  sheet(
    (a, b) => {
      const r = rows[Math.round(a * (rows.length - 1))];
      return r[Math.round(b * (r.length - 1))];
    },
    rows.length - 1,
    rows[0].length - 1,
    skip
  );

// aynı malzemeli parçaları tek çizime birleştir
function weld(list) {
  const pos = [],
    nor = [],
    ix = [];
  for (const g of list) {
    const o = pos.length / 3,
      p = g.attributes.position;
    if (!g.attributes.normal) g.computeVertexNormals();
    for (let i = 0; i < p.array.length; i++) {
      pos.push(p.array[i]);
      nor.push(g.attributes.normal.array[i]);
    }
    if (g.index) for (const i of g.index.array) ix.push(o + i);
    else for (let i = 0; i < p.count; i++) ix.push(o + i);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(ix);
  return g;
}

const crackTex = (() => {
  const [k, g] = makeCanvas(256, 256);
  g.fillStyle = '#000';
  g.fillRect(0, 0, 256, 256);
  g.strokeStyle = '#fff';
  for (const [x, y, n] of [
    [90, 120, 19],
    [190, 70, 11]
  ]) {
    const A = Array.from({ length: n }, (_, i) => (i / n) * 6.283 + Math.random() * 0.25);
    A.forEach(a => {
      g.lineWidth = 1 + Math.random() * 1.6;
      g.beginPath();
      g.moveTo(x, y);
      let q = a;
      for (let r = 12; r < 190; r += 18) {
        q += (Math.random() - 0.5) * 0.16;
        g.lineTo(x + Math.cos(q) * r, y + Math.sin(q) * r);
      }
      g.stroke();
    });
    for (let r = 10; r < 95; r *= 1.45) {
      g.lineWidth = 1;
      g.beginPath();
      A.forEach((a, i) => {
        const q = r * (0.85 + Math.random() * 0.3),
          X = x + Math.cos(a) * q,
          Y = y + Math.sin(a) * q;
        i ? g.lineTo(X, Y) : g.moveTo(X, Y);
      });
      g.closePath();
      g.stroke();
    }
    g.fillStyle = '#ccc';
    g.beginPath();
    g.arc(x, y, 7, 0, 7);
    g.fill();
  }
  return canvasTex(k);
})();
