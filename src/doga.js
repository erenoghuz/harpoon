// ---------- Doğa: ağaç, çimen, kaya, dağ ----------
// Kesik dokulu yaprak malzemesi: iki yüzü de aynı ışığı alır
function leafMat(map, color) {
  const m = stdMat({ map, color, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.8 });
  m.userData.leaf = map;
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'float faceDirection = 1.; vec3 normal = normalize(vNormal); vec3 geometryNormal = normal;'
    );
  };
  return m;
}

// [merkez, sağ, yukarı, normal]
function leafCards(list) {
  const pos = [],
    nor = [],
    uv = [];
  for (const [c, r, u, n] of list) {
    const p = (a, b) => [c[0] + r[0] * a + u[0] * b, c[1] + r[1] * a + u[1] * b, c[2] + r[2] * a + u[2] * b],
      A = p(-1, -1),
      B = p(1, -1),
      C = p(1, 1),
      D = p(-1, 1);
    pos.push(...A, ...B, ...C, ...A, ...C, ...D);
    uv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
    for (let i = 0; i < 6; i++) nor.push(...n);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.userData.spin = true;
  return g;
}

const markSpin = g => {
  g.userData.spin = true;
  return g;
};

function canopy(r, n) {
  return leafCards(
    Array.from({ length: n }, (_, i) => {
      const y = 1 - (2 * (i + 0.5)) / n,
        a = i * 2.4,
        q = Math.sqrt(1 - y * y),
        d = vec3(Math.cos(a) * q, y * 0.8, Math.sin(a) * q),
        c = d.clone().multiplyScalar(r * (0.45 + 0.45 * Math.random())),
        t = vec3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(),
        u = vec3().crossVectors(t, d).normalize(),
        w = vec3().crossVectors(u, d).normalize().lerp(d, 0.35).normalize(),
        s = r * 0.52;
      d.y += 0.25;
      d.normalize();
      return [c.toArray(), u.multiplyScalar(s).toArray(), w.multiplyScalar(s).toArray(), d.toArray()];
    })
  );
}

function pine(h, r) {
  const l = [];
  for (let k = 0; k < 9; k++) {
    const t = k / 9,
      R = r * (1 - t * 0.88),
      n = 9 - (k >> 1);
    for (let i = 0; i < n; i++) {
      const a = ((i + k * 0.5) / n) * Math.PI * 2,
        x = Math.cos(a),
        z = Math.sin(a),
        d = 0.42 + Math.random() * 0.1;
      l.push([
        [x * R * 0.5, t * h - R * d * 0.5 + 1, z * R * 0.5],
        [-z * R * 0.42, 0, x * R * 0.42],
        [x * R * 0.55, -R * d * 0.55, z * R * 0.55],
        vec3(x, 0.7, z).normalize().toArray()
      ]);
    }
  }
  l.push(
    [
      [0, h + 0.4, 0],
      [0.5, 0, 0],
      [0, 1.4, 0],
      [0, 1, 0]
    ],
    [
      [0, h + 0.4, 0],
      [0, 0, 0.5],
      [0, 1.4, 0],
      [0, 1, 0]
    ]
  );
  return leafCards(l);
}

function palm() {
  const pos = [],
    uv = [],
    nor = [];
  for (let i = 0; i < 15; i++) {
    const a = i * 2.4,
      x = Math.cos(a),
      z = Math.sin(a),
      L = 4.4 + Math.random(),
      up = 0.15 + (i % 3) * 0.55,
      w = 1.05,
      pt = t => [x * L * t * (1 - 0.12 * t), up * t * 3 - t * t * (3.4 - up), z * L * t * (1 - 0.12 * t)];
    for (let k = 0; k < 6; k++) {
      const A = pt(k / 6),
        B = pt((k + 1) / 6),
        q = (p, s) => [p[0] - z * w * s, p[1] - 0.28, p[2] + x * w * s],
        v0 = k / 6,
        v1 = (k + 1) / 6;
      for (const s of [-1, 1]) {
        const C = q(A, s),
          D = q(B, s),
          us = 0.5 + s * 0.5;
        pos.push(...A, ...C, ...D, ...A, ...D, ...B);
        uv.push(0.5, v0, us, v0, us, v1, 0.5, v0, us, v1, 0.5, v1);
        for (let j = 0; j < 6; j++) nor.push(-x * 0.2 - z * s * 0.3, 0.92, -z * 0.2 + x * s * 0.3);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return markSpin(g);
}

// kaya yüzeyi
function lumpy(g, amp, f = 1) {
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * f,
      y = p.getY(i) * f,
      z = p.getZ(i) * f,
      k = 1 + amp * (Math.sin(x * 2.1 + y * 1.3) * Math.cos(z * 1.9 - y) + 0.5 * Math.sin(x * 5.3 + z * 4.1 + y * 3.7));
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
  }
  g.computeVertexNormals();
  return markSpin(g);
}

// karlı dağ
function peak(r, h) {
  const g = new THREE.ConeGeometry(r, h, 64, 30).toNonIndexed(),
    p = g.attributes.position,
    col = [],
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i),
      t = (y + h / 2) / h,
      a = Math.atan2(z, x),
      n = Math.sin(a * 5 + t * 3) * 0.16 + Math.sin(a * 11 - t * 9) * 0.09 + Math.sin(a * 23 + t * 21) * 0.05,
      k = 1 + n * (1.2 - t);
    p.setXYZ(i, x * k, y + Math.sin(a * 7 + t * 14) * h * 0.025 * (1 - t), z * k);
  }
  g.computeVertexNormals();
  const N1 = g.attributes.normal;
  for (let i = 0; i < p.count; i += 3) {
    const t = (p.getY(i) + h / 2) / h,
      snow = t + N1.getY(i) * 0.25 > 0.72;
    for (let q = 0; q < 3; q++) {
      c.setHSL(snow ? 0.6 : 0.07, snow ? 0.15 : 0.14, snow ? 0.92 : 0.36 + 0.03 * Math.sin(t * 40));
      col.push(c.r, c.g, c.b);
    }
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return markSpin(g);
}

// açısı küçük kenarları yumuşat
function smoothNormals(g, deg) {
  const p = g.attributes.position,
    n = p.count,
    F = [],
    map = new Map(),
    out = new Float32Array(n * 3),
    lim = Math.cos((deg * Math.PI) / 180),
    a = vec3(),
    b = vec3(),
    c = vec3();
  const key = i => Math.round(p.getX(i) * 500) + ',' + Math.round(p.getY(i) * 500) + ',' + Math.round(p.getZ(i) * 500);
  for (let i = 0; i < n; i += 3) {
    a.fromBufferAttribute(p, i);
    b.fromBufferAttribute(p, i + 1);
    c.fromBufferAttribute(p, i + 2);
    const f = vec3().crossVectors(b.clone().sub(a), c.clone().sub(a));
    F.push([f, f.clone().normalize()]);
    for (let q = 0; q < 3; q++) {
      const k = key(i + q);
      if (!map.has(k)) map.set(k, []);
      map.get(k).push(i / 3);
    }
  }
  for (let i = 0; i < n; i++) {
    const me = F[(i / 3) | 0][1],
      s = vec3();
    for (const f of map.get(key(i))) if (F[f][1].dot(me) > lim) s.add(F[f][0]);
    s.normalize();
    if (!s.lengthSq()) s.copy(me);
    out.set([s.x, s.y, s.z], i * 3);
  }
  g.setAttribute('normal', new THREE.BufferAttribute(out, 3));
  return g;
}
