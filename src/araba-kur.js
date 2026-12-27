// ---------- Araba kurma ----------
// Parça renkleri: PAINT boyayı, ötekiler sabit rengi anlatır
const PARTCOLORS = {
  PAINT: -1,
  DARK: 0x16191d,
  LAMP: 0xfff6d8,
  AMBER: 0xff9a2a,
  SILVER: 0xdfe6ea,
  GLASS: 0x2a3036,
  SEAT: 0x24282e
};

const METALS = [0xb8bec4, 0xdfe6ea, 0xe2e7eb, 0x5a6068];
const { PAINT, DARK, LAMP, AMBER, SILVER, GLASS, SEAT } = PARTCOLORS;

// Adımların sırası önemlidir: rastgele sayılar ve nesne numaraları bu sırayla çekilir
function makeCar(spec, color) {
  const k = carKit(spec, color),
    { root, body, lights } = k;
  buildHull(k);
  buildArches(k);
  const doors = buildDoors(k);
  buildSills(k);
  const hood = buildHood(k),
    eng = buildEngine(k),
    [bf, br] = buildBumpers(k);
  const cabin = cabinOf(spec),
    glass = buildGlass(k, cabin);
  buildPillars(k, cabin);
  const roof = buildRoof(k, cabin);
  buildInterior(k, cabin);
  const mirrors = buildMirrors(k, cabin);
  buildWipers(k, cabin);
  const pf = buildPlates(k),
    loose = spec.extra(k);
  loose.forEach(k.own);
  const lamps = mergeParts(k);
  const { skin, solid } = recordSkin(body, glass, eng),
    flames = buildFlames(k),
    wheels = buildWheels(k);
  addShadow(root);
  const mats = setupMaterials(root);
  scene.add(root);
  const tiny = findTinyParts(root, [...lights, ...lamps, ...flames]);
  return {
    tiny,
    mats,
    root,
    body,
    wheels,
    flames,
    lights,
    lamps,
    solid,
    skin,
    hood,
    eng,
    pf,
    glass: glass.map(m => ({ m, hit: 0 })),
    panels: [
      [hood, 0, 1.5],
      [bf, 0, 2.2],
      [br, 0, -2.1],
      ...doors.map((d, i) => [
        d,
        i < spec.doors.length ? -1 : 1,
        (spec.doors[i % spec.doors.length][0] + spec.doors[i % spec.doors.length][1]) / 2
      ])
    ],
    stages: [
      [0.72, [...mirrors, ...loose]],
      [0.5, [bf, pf]],
      [0.36, [hood, doors[0]]],
      [0.2, [roof, br]]
    ]
  };
}

function carMaterial(c, color) {
  if (c === PAINT)
    return new THREE.MeshPhysicalMaterial({
      color,
      vertexColors: true,
      roughness: 0.42,
      metalness: 0.25,
      clearcoat: 1,
      clearcoatRoughness: 0.22,
      envMapIntensity: 1.15,
      side: THREE.DoubleSide
    });
  if (METALS.includes(c))
    return stdMat({ color: c, vertexColors: true, metalness: 0.85, roughness: 0.26, side: THREE.DoubleSide });
  return stdMat({
    color: c,
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: c === LAMP || c === AMBER ? 0.1 : c === GLASS ? 0.18 : 0.62,
    emissive: c === LAMP ? 0xfff0c8 : c === AMBER ? 0xff8a20 : 0,
    emissiveIntensity: c === LAMP ? 1.1 : 0.35
  });
}

// Kurma takımı: gövde grubuna parça ekleyen kısa işlevler. Modellerin extra() işlevi de bunları kullanır.
// Yer: x sağ/sol, y yukarı, z öne; patch gövde yüzeyine yapışır (za-zb boy, ua-ub yükseklik, off dışa taşma)
function carKit(spec, color) {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const K = skinOf(spec),
    lights = [],
    keep = new Set(),
    cache = {};
  const mat = c => cache[c] || (cache[c] = carMaterial(c, color));
  const add = (g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0) => {
    const m = new THREE.Mesh(g, c.isMaterial ? c : mat(c));
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, 0);
    m.userData.c = c.isMaterial ? 0 : c;
    body.add(m);
    return m;
  };
  // birleştirilmesin: kopabilir ya da ayrı davranır
  const own = m => {
    keep.add(m);
    return m;
  };
  return {
    ...PARTCOLORS,
    spec,
    color,
    root,
    body,
    K,
    lights,
    keep,
    mat,
    add,
    own,
    pair: f => {
      f(-1);
      f(1);
    },
    box: (w, h, d, c, ...p) => add(new THREE.BoxGeometry(w, h, d), c, ...p),
    blob: (a, b, d, c, ...p) => {
      const m = add(new THREE.SphereGeometry(1, 16, 12), c, ...p);
      m.scale.set(a, b, d);
      return m;
    },
    disc: (r, c, x, y, z) => add(new THREE.CylinderGeometry(r, r, 0.05, 18).rotateX(Math.PI / 2), c, x, y, z),
    pipe: (x, y, r = 0.07) => {
      add(new THREE.CylinderGeometry(r, r, 0.3, 14, 1, true).rotateX(Math.PI / 2), 0xb8bec4, x, y, -2.16);
      add(new THREE.CircleGeometry(r * 0.96, 14), 0x050607, x, y, -2.2);
    },
    patch: (za, zb, ua, ub, s, off, c, shape, n = 8, m = 5) =>
      add(
        sheet(
          (a, b) => {
            const [p, q] = shape ? shape(a, b) : [a, b];
            return K.on(mix(za, zb, p), mix(ua, ub, q), s, off);
          },
          n,
          m
        ),
        c
      ),
    tail: m => {
      m.material = stdMat({
        color: 0x8a0000,
        vertexColors: true,
        emissive: 0x3a0000,
        roughness: 0.12,
        side: THREE.DoubleSide
      });
      lights.push(own(m));
      return m;
    }
  };
}

// Ana gövde: sık örgülü yüzey, önü ve arkası yuvarlatılmış
function buildHull(k) {
  const K = k.K,
    { Z, U, cut } = hullGrid(k);
  const ring = z => [
      ...U.map(u => K.on(z, u, 1)),
      ...U.slice(0, -1)
        .reverse()
        .map(u => K.on(z, u, -1))
    ],
    rows = Z.map(ring);
  const cap = (r, dir) => {
    const cy = (r[0][1] + r[18][1]) / 2;
    return [
      [1, 0],
      [0.975, 0.025],
      [0.93, 0.042],
      [0.8, 0.052],
      [0.6, 0.056],
      [0.4, 0.058],
      [0.2, 0.06],
      [0, 0.06]
    ].map(([q, d]) => [...r, r[0]].map(p => [p[0] * q, cy + (p[1] - cy) * q, p[2] + dir * d]));
  };
  const hole = (i, j) => {
    const u = j < 18 ? j : 35 - j,
      z = (Z[i] + Z[i + 1]) / 2;
    return cut.some(([a, b, p, q]) => z < a && z > b && u >= p && u < q);
  };
  k.own(
    k.add(
      weld([
        sheetFromRows(rows, hole),
        sheetFromRows(cap(rows[0], 1)),
        sheetFromRows(cap(rows[rows.length - 1], -1)),
        sheetFromRows(rows.map(r => [r[0], r[r.length - 1]]))
      ]),
      PAINT
    )
  ).name = 'hull';
}

// Gövde örgüsünün kesitleri (Z: boy, U: marşpiyelden kaput ortasına) ve açık kalacak yerleri
function hullGrid({ K, spec }) {
  const zs = [],
    a = K.z1 - 0.06,
    b = K.z0 + 0.06;
  for (let z = a; z > b; z -= 0.07) zs.push(z);
  zs.push(b);
  for (const w of AXLES) for (let q = 0; q <= 16; q++) zs.push(w + Math.cos((q / 16) * Math.PI) * ARCHRADIUS * 0.9999);
  // kapı ve kaput altı açık
  const cut = [...spec.doors.map(([p, q]) => [p, q, 1, 10]), [spec.hood[0], 1, 11, 18]],
    edge = cut.flatMap(q => [q[0], q[1]]),
    nearEdge = z => edge.some(e => e !== z && Math.abs(e - z) < 0.012);
  zs.push(...edge);
  zs.sort((p, q) => q - p);
  const Z = zs.filter(
    (z, i) =>
      !i || (zs[i - 1] - z > 0.004 && !(nearEdge(z) && !edge.includes(z))) || (edge.includes(z) && zs[i - 1] !== z)
  );
  return { Z, U: Array.from({ length: 19 }, (_, i) => i / 3), cut };
}

// davlumbaz
function buildArches(k) {
  for (const zw of AXLES)
    k.pair(s => {
      const w = k.K.sec(zw)[3],
        r = ARCHRADIUS - 0.004,
        P = t => [WHEELRADIUS + Math.sin(t * Math.PI) * r, zw + Math.cos(t * Math.PI) * r];
      k.add(
        sheet((a, b) => [s * (w - 0.01 - b * 0.4), ...P(a)], 16, 1),
        0x0a0b0d
      );
      k.add(
        sheet(
          (a, b) => {
            const [y, z] = P(a);
            return [s * (w - 0.4), WHEELRADIUS + (y - WHEELRADIUS) * b - (1 - b) * 0.15, zw + (z - zw) * b];
          },
          16,
          1
        ),
        0x0a0b0d
      );
    });
  k.box(1.1, 0.2, 3.9, 0x0a0b0d, 0, 0.32, 0);
}

// Kapılar, kaput: altta koyu boşluk, üstte panel; aradaki pay fitil çizgisi gibi görünür
function buildDoors(k) {
  const doors = [];
  k.pair(s =>
    k.spec.doors.forEach(([a, b]) => {
      k.patch(a + 0.03, b - 0.03, 0.2, 3.45, s, -0.035, 0x0b0d10, null, 14, 10);
      const d = k.own(k.patch(a - 0.012, b + 0.012, 0.37, 3.29, s, 0.004, PAINT, null, 14, 10)),
        h = k.K.on(b + 0.16, 2.72, s, 0.028);
      d.geometry = weld([d.geometry, new THREE.BoxGeometry(0.035, 0.035, 0.17).translate(...h)]);
      doors.push(d);
      if (k.spec.mould) {
        const m = k.own(k.patch(a - 0.02, b + 0.02, 1.55, 1.85, s, 0.024, DARK, null, 12, 1));
        d.add(m);
      }
    })
  );
  return doors;
}

// marşpiyel ve depo kapağı
function buildSills(k) {
  k.pair(s => k.patch(0.86, -0.84, 0.02, 0.4, s, 0.012, DARK, null, 14, 2));
  const f = k.K.on(-1.62, 2.75, -1, 0.008);
  k.add(new THREE.CylinderGeometry(0.085, 0.085, 0.012, 18).rotateZ(Math.PI / 2), PAINT, ...f);
  const q = k.K.on(-1.62, 2.75, -1, 0.004);
  k.add(new THREE.CylinderGeometry(0.097, 0.097, 0.012, 18).rotateZ(Math.PI / 2), 0x0b0d10, ...q);
}

function buildHood(k) {
  const lid = (za, zb, ua, off, c) =>
    k.add(
      sheet(
        (a, b) => {
          const q = b * 2 - 1,
            u = 6 - Math.abs(q) * (6 - ua),
            z = mix(za, zb, a);
          return k.K.on(z, u, q < 0 ? -1 : 1, off);
        },
        14,
        16
      ),
      c
    );
  const [hz, hu] = k.spec.hood;
  lid(0.97, hz + 0.03, hu - 0.1, -0.035, 0x0b0d10);
  return k.own(lid(1.012, hz - 0.012, hu, 0.005, PAINT));
}

// Kaput kopunca görünen motor
function buildEngine(k) {
  const y = k.K.sec(1.45)[2],
    eng = k.own(
      k.add(
        weld(
          [
            [0.62, 0.1, 0.34, 0, 1.42],
            [0.3, 0.13, 0.3, -0.42, 1.55],
            [0.22, 0.11, 0.3, 0.44, 1.3],
            [0.7, 0.06, 0.08, 0, 1.68]
          ].map(q => new THREE.BoxGeometry(q[0], q[1], q[2]).translate(q[3], y - 0.01, q[4]))
        ),
        0x5a6068
      )
    );
  eng.visible = false;
  return eng;
}

function buildBumpers(k) {
  k.keep.delete(bumper(k, 1, 0x0b0d10, -0.012));
  k.keep.delete(bumper(k, -1, 0x0b0d10, -0.012)); // tampon düşünce altından çıkan koyu gövde
  return [bumper(k, 1, k.spec.bump), bumper(k, -1, k.spec.bump)];
}

// Tamponlar: gövdenin planını izleyen kuşak
function bumper(k, dir, c, sink = 0) {
  const K = k.K,
    ze = dir > 0 ? K.z1 : K.z0,
    zs = AXLES[dir > 0 ? 0 : 1] + dir * (ARCHRADIUS + 0.015),
    e = K.sec(ze - dir * 0.05),
    path = [];
  for (let q = 0; q <= 6; q++) {
    const z = mix(zs, ze - dir * 0.05, q / 6);
    path.push([K.sec(z)[3] + 0.018 + sink, z]);
  }
  path.push(
    [e[3] * 0.9, ze + dir * 0.012],
    [e[3] * 0.62, ze + dir * 0.034],
    [e[3] * 0.3, ze + dir * 0.044],
    [0, ze + dir * 0.047]
  );
  const all = [
      ...path,
      ...path
        .slice(0, -1)
        .reverse()
        .map(p => [-p[0], p[1]])
    ],
    yb = e[1] - 0.06,
    yt = e[1] + (e[2] - e[1]) * k.spec.bumpH;
  return k.own(
    k.add(
      sheet(
        (a, b) => {
          const t = a * (all.length - 1),
            i = Math.min(all.length - 2, Math.floor(t)),
            f = t - i,
            x = mix(all[i][0], all[i + 1][0], f),
            z = mix(all[i][1], all[i + 1][1], f),
            o = Math.sin(Math.min(1, b * 1.02) * Math.PI) * 0.03 - (b > 0.97 ? 0.035 : 0);
          return [
            x * (1 + o * 0.6),
            mix(yb - sink * 2, yt + sink * 2, b),
            z + dir * (sink + o) * Math.min(1, Math.abs(z - zs) * 4)
          ];
        },
        44,
        8
      ),
      c
    )
  );
}

// Camlı bölümün ölçüleri: C kesitler, c0-c1 ön cam, cr-ce arka cam, pz orta direk; side(z, t): yan yüzde nokta (t: 0 alt, 1 üst)
function cabinOf(spec) {
  const C = spec.cab,
    side = (z, t, o = 0) => {
      const s = section(C, z);
      return [mix(s[3], s[4], t) + o, mix(s[1], s[2], t), z];
    };
  return { C, c0: C[0], c1: C[1], cr: C[C.length - 2], ce: C[C.length - 1], pz: spec.pillar, side };
}

// Ön, arka, sağ ve sol camlar
function buildGlass(k, { c0, c1, cr, ce, pz, side }) {
  const rearWin = k.spec.rearWin;
  const bow = (a, b, d, n) =>
    sheet(
      (p, q) => {
        const x = q * 2 - 1,
          w = mix(a[0], b[0], p);
        return [
          x * w,
          mix(a[1], b[1], p) + (1 - x * x) * d * 0.35,
          mix(a[2], b[2], p) + (1 - x * x) * d * Math.sin(p * Math.PI * 0.5 + 0.6)
        ];
      },
      n,
      12
    );
  const pane = g =>
    k.own(
      k.add(
        g,
        new THREE.MeshPhysicalMaterial({
          color: 0x070c10,
          roughness: 0.1,
          metalness: 0,
          envMapIntensity: 0.75,
          transparent: true,
          opacity: 0.62,
          side: THREE.DoubleSide,
          emissive: 0,
          emissiveMap: crackTex
        })
      )
    );
  const win = (s, za, zb, zc) =>
    sheet(
      (a, b) => {
        const z = mix(za, mix(zb, zc, b), a),
          p = side(z, 0.05 + b * 0.9, 0.004);
        return [p[0] * s, p[1], p[2]];
      },
      10,
      5
    );
  return [
    pane(bow([c0[3] - 0.03, c0[2] - 0.01, c0[0]], [c1[4] - 0.03, c1[2] - 0.02, c1[0]], 0.05, 6)),
    pane(bow([ce[3] - 0.06, ce[2] - 0.01, ce[0]], [cr[4] - 0.06, cr[2] - 0.02, cr[0]], -0.04, 6)),
    ...[1, -1].map(s => {
      const a = win(s, c0[0] - 0.2, pz + 0.04, pz + 0.04),
        b = win(s, pz - 0.06, rearWin[0], rearWin[1]),
        g = weld([a, b]);
      g.setAttribute('uv', new THREE.Float32BufferAttribute([...a.attributes.uv.array, ...b.attributes.uv.array], 2));
      return pane(g);
    })
  ];
}

function buildPillars(k, { c0, c1, cr, ce, pz, side }) {
  const rearWin = k.spec.rearWin,
    quads = [],
    strip = (f, n = 6) =>
      k.pair(s =>
        quads.push(
          sheet(
            (a, b) => {
              const p = f(a, b);
              return [p[0] * s, p[1], p[2]];
            },
            n,
            1
          )
        )
      );
  const lerp = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t), mix(p[2], q[2], t)];
  // ön direk
  const F = [c0[3] + 0.012, c0[2] - 0.02, c0[0] + 0.02],
    G = [c1[4] + 0.014, c1[2] + 0.01, c1[0]];
  strip((a, b) => lerp(lerp(F, G, a), lerp([F[0], F[1] - 0.02, F[2] - 0.2], [G[0], G[1], G[2] - 0.1], a), b));
  strip((a, b) => {
    const p = lerp(F, G, a);
    return [p[0] - b * 0.07, p[1] + b * 0.012, p[2] + b * 0.012];
  });
  strip((a, b) => side(mix(pz + 0.04, pz - 0.06, b), a, 0.012)); // orta direk
  // arka direk
  const lo = [ce[3] + 0.012, ce[1] - 0.02, ce[0]],
    hi = [cr[4] + 0.012, cr[2] + 0.01, cr[0]];
  strip((a, b) => lerp(side(mix(rearWin[0], rearWin[1], a), a, 0.012), lerp(lo, hi, a), b), 8);
  strip((a, b) => {
    const p = lerp(lo, hi, a);
    return [p[0] - b * 0.1, p[1] + b * 0.015, p[2] - b * 0.012];
  });
  strip((a, b) => side(mix(c1[0] - 0.04, cr[0], a), 0.9 + b * 0.13, 0.014), 10); // cam üstü çerçeve
  k.add(weld(quads), PAINT);
  // cam fitili
  k.pair(s =>
    k.add(
      sheet(
        (a, b) => {
          const p = side(mix(c0[0] - 0.12, rearWin[0], a), b * 0.07 - 0.01, 0.02);
          return [p[0] * s, p[1], p[2]];
        },
        12,
        1
      ),
      0x0b0d10
    )
  );
}

// Tavan, yan çıtaları ve anteni; üçü birlikte kopar
function buildRoof(k, { C }) {
  const {
    roof: [z0, z1],
    ant
  } = k.spec;
  const roof = k.own(
    k.add(
      sheet(
        (a, b) => {
          const z = mix(z0 + 0.02, z1 - 0.03, a),
            s = section(C, z),
            x = b * 2 - 1,
            e = Math.max(0, Math.abs(x) - 0.86) / 0.14;
          return [
            x * (s[4] + 0.03),
            s[2] + 0.012 + 0.05 * (1 - x * x) * Math.sin(Math.min(1, a * 1.6 + 0.25) * Math.PI * 0.5) - e * e * 0.025,
            z
          ];
        },
        14,
        16
      ),
      PAINT
    )
  );
  k.pair(s =>
    roof.add(
      k.own(
        k.add(
          sheet(
            (a, b) => {
              const z = mix(z0, z1, a),
                q = section(C, z);
              return [s * (q[4] - 0.07 + b * 0.022), q[2] + 0.032, z];
            },
            8,
            1
          ),
          0x0b0d10
        )
      )
    )
  );
  const q = section(C, ant[0]),
    a = k.add(new THREE.CylinderGeometry(0.006, 0.012, 0.5, 6), 0x0b0d10, 0, q[2] + 0.27, ant[0] - 0.1);
  a.rotation.x = ant[1];
  roof.add(k.own(a));
  return roof;
}

// İç mekân ve sürücü
function buildInterior(k, { c0 }) {
  const by = c0[1];
  k.box(1.5, 0.1, 0.4, SEAT, 0, by + 0.03, c0[0] - 0.32);
  k.box(1.45, 0.06, 2, 0x0a0b0d, 0, by - 0.02, -0.6);
  k.pair(s => {
    k.box(0.46, 0.52, 0.14, SEAT, s * 0.4, by + 0.16, -0.36, -0.16);
    k.box(0.24, 0.16, 0.1, SEAT, s * 0.4, by + 0.5, -0.43, -0.16);
  });
  k.box(1.3, 0.4, 0.14, SEAT, 0, by + 0.12, -1.25, -0.2);
  const w = k.add(new THREE.TorusGeometry(0.17, 0.022, 8, 20), 0x0b0d10, 0.4, by + 0.16, 0.32);
  w.rotation.x = -0.35;
  k.blob(0.2, 0.22, 0.14, 0x2b3440, 0.4, by + 0.1, -0.16);
  k.blob(0.145, 0.155, 0.16, k.color, 0.4, by + 0.41, -0.14);
  k.blob(0.12, 0.055, 0.05, 0x07090b, 0.4, by + 0.42, -0.01);
  k.pair(s => k.blob(0.05, 0.05, 0.2, 0x2b3440, 0.4 + s * 0.17, by + 0.14, 0.08, 0.3));
}

// Aynalar, silecekler, plaka
function buildMirrors(k, { c0 }) {
  const by = c0[1],
    wd = k.K.sec(0.66)[3],
    mirrors = [];
  k.pair(s => {
    const m = k.own(k.blob(0.125, 0.085, 0.095, PAINT, s * (wd + 0.1), by + 0.16, 0.7));
    mirrors.push(m);
    k.box(0.12, 0.03, 0.05, 0x0b0d10, s * wd, by + 0.1, 0.7);
    const f = k.own(k.box(0.19, 0.115, 0.012, SILVER, s * (wd + 0.1), by + 0.16, 0.608));
    mirrors.push(f);
  });
  return mirrors;
}

function buildWipers(k, { c0, c1, cr, ce }) {
  const wipe = (x, l, a) => {
    const t = 0.16,
      w = k.box(l, 0.012, 0.022, 0x07090b, x, mix(c0[2], c1[2], t) + 0.06, mix(c0[0], c1[0], t) + 0.05);
    w.rotation.set(-0.75, 0, a);
  };
  wipe(0.32, 0.62, 0.07);
  wipe(-0.34, 0.55, 0.07);
  const t = 0.2,
    w = k.box(0.5, 0.012, 0.02, 0x07090b, 0.08, mix(ce[2], cr[2], t) + 0.015, mix(ce[0], cr[0], t) - 0.05);
  w.rotation.set(0.9, 0, 0.25);
}

function buildPlates(k) {
  const { plate: text, plateY } = k.spec,
    tex = plateTex(text),
    plate = (y, z, ry) =>
      k.own(k.add(new THREE.PlaneGeometry(0.62, 0.16), stdMat({ map: tex, emissive: 0x222222 }), 0, y, z, 0, ry));
  const front = plate(plateY[0], k.K.z1 + 0.085, 0);
  plate(plateY[1], k.K.z0 - plateY[2], Math.PI);
  return front;
}

// Dönüşümleri geometriye işle, aynı malzemeleri birleştir. Dönen: farlar (sağ ve sol ayrı kalır, ayrı söner)
function mergeParts({ body, keep, lights, mat, color }) {
  const groups = new Map(),
    all = [],
    lamps = [];
  body.updateMatrixWorld(true);
  body.traverse(o => {
    if (o.isMesh) all.push(o);
  });
  const inv = body.matrixWorld.clone().invert();
  for (const m of all) {
    m.userData.mx = inv.clone().multiply(m.matrixWorld);
  }
  for (const m of all) {
    if (m.geometry.isBufferGeometry) m.geometry = m.geometry.clone();
    m.geometry.applyMatrix4(m.userData.mx);
    m.position.set(0, 0, 0);
    m.rotation.set(0, 0, 0);
    m.scale.set(1, 1, 1);
  }
  for (const m of all)
    if (!keep.has(m)) {
      const c = m.userData.c,
        key = c === LAMP ? 'L' + Math.sign(m.geometry.attributes.position.getX(0)) : c;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(m);
    }
  for (const [key, list] of groups) {
    const lamp = String(key)[0] === 'L',
      m = new THREE.Mesh(weld(list.map(q => q.geometry)), lamp ? carMaterial(LAMP, color) : mat(key));
    list.forEach(q => {
      body.remove(q);
      q.geometry.dispose();
    });
    body.add(m);
    if (lamp) {
      m.userData.side = +String(key).slice(1);
      lamps.push(m);
    }
  }
  lights.forEach(m => {
    m.geometry.computeBoundingBox();
    m.userData.side = Math.sign(m.geometry.boundingBox.min.x + m.geometry.boundingBox.max.x);
  });
  return lamps;
}

// Hasar için: her parçanın sağlam halinin kopyası (skin) ve dağılınca savrulacak parçalar (solid)
function recordSkin(body, glass, eng) {
  const skin = [],
    solid = [];
  body.traverse(o => {
    if (!o.isMesh) return;
    const g = o.geometry,
      n = g.attributes.position.count;
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    skin.push({ g, p: g.attributes.position.array.slice(), n: g.attributes.normal.array.slice() });
    if (o.parent === body && !glass.includes(o) && o !== eng) solid.push(o);
  });
  return { skin, solid };
}

const buildFlames = k =>
  k.spec.pipes.map(([x, y]) =>
    k.add(new THREE.ConeGeometry(0.13, 1.9, 12), glowMat(0xff8a1a, 6), x, y, -3.2, -Math.PI / 2)
  );

// Tekerlekler: lastik, jant, disk ve kaliper
function buildWheels(k) {
  const tyre = new THREE.LatheGeometry(
    [
      [0.27, -0.12],
      [0.29, -0.135],
      [0.36, -0.14],
      [0.392, -0.122],
      [0.408, -0.09],
      [0.408, -0.05],
      [0.398, -0.045],
      [0.398, -0.03],
      [0.408, -0.025],
      [0.408, 0.025],
      [0.398, 0.03],
      [0.398, 0.045],
      [0.408, 0.05],
      [0.408, 0.09],
      [0.392, 0.122],
      [0.36, 0.14],
      [0.29, 0.135],
      [0.27, 0.12]
    ].map(q => new THREE.Vector2(...q)),
    40
  ).rotateZ(Math.PI / 2);
  return AXLES.flatMap(z => [-1, 1].map(s => [s * (k.K.sec(z)[3] + (z < 0 ? k.spec.wide || 0 : 0) - 0.135), z, s])).map(
    ([x, z, s]) => buildWheel(k, tyre, x, z, s)
  );
}

function buildWheel(k, tyre, x, z, s) {
  const { mat } = k,
    piv = new THREE.Group(),
    w = new THREE.Mesh(tyre, mat(0x17191c)),
    rim = rimParts(k.spec.rim, s);
  if (!tyre.attributes.color) whiten(tyre);
  w.add(new THREE.Mesh(whiten(weld(rim)), mat(0xe2e7eb)));
  piv.add(
    new THREE.Mesh(
      whiten(new THREE.CylinderGeometry(0.19, 0.19, 0.025, 26).rotateZ(Math.PI / 2).translate(s * 0.045, 0, 0)),
      mat(0x5a6068)
    ),
    new THREE.Mesh(whiten(new THREE.BoxGeometry(0.07, 0.2, 0.1).translate(s * 0.05, 0.04, -0.17)), mat(0xb01c18))
  );
  piv.add(w);
  piv.position.set(x, 0.41, z);
  k.root.add(piv);
  return { piv, w };
}

// Jant: çember, göbek, kollar, bijonlar. rim: [kol sayısı, kol genişliği, kol eğikliği]
function rimParts([n, sw, twist], s) {
  const rim = [
    new THREE.TorusGeometry(0.272, 0.018, 8, 36).rotateY(Math.PI / 2).translate(s * 0.13, 0, 0),
    new THREE.CylinderGeometry(0.27, 0.27, 0.2, 30, 1, true).rotateZ(Math.PI / 2),
    new THREE.CylinderGeometry(0.05, 0.062, 0.05, 14).rotateZ((-s * Math.PI) / 2).translate(s * 0.115, 0, 0)
  ];
  for (let q = 0; q < n; q++) {
    const g = sheet(
      (a, b) => {
        const r = 0.045 + a * 0.225,
          u = (b - 0.5) * mix(sw, sw * 0.72, a);
        return [s * (0.118 - Math.abs(b - 0.5) * 0.05 - (1 - a) * 0.018), r, u + a * a * twist];
      },
      5,
      2
    );
    rim.push(g.rotateX((q / n) * Math.PI * 2));
  }
  for (let q = 0; q < 4; q++)
    rim.push(
      new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6)
        .rotateZ(Math.PI / 2)
        .translate(s * 0.128, Math.cos(q * 1.571) * 0.042, Math.sin(q * 1.571) * 0.042)
    );
  return rim;
}

const whiten = g => {
  g.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3)
  );
  return g;
};

// Arabanın altındaki leke gölge: root'un son çocuğu olmalı, draw onu oradan bulur
function addShadow(root) {
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 6.2),
    new THREE.MeshBasicMaterial({ map: softTex, color: 0, transparent: true, opacity: 0.85, depthWrite: false })
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.13;
  root.add(sh);
}

// Gölge atacak parçaları seçer; dönen: [malzeme, saydamlığı, saydam mı] (arabayı saydamlaştırıp geri almak için)
function setupMaterials(root) {
  const mats = [],
    seen = new Set();
  root.traverse(o => {
    if (o.material) {
      if (!seen.has(o.material)) {
        seen.add(o.material);
        mats.push([o.material, o.material.opacity, o.material.transparent]);
      }
      if (!o.material.isMeshBasicMaterial) {
        o.geometry.computeBoundingSphere();
        o.castShadow =
          !o.material.transparent && o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) > 0.4;
        o.receiveShadow = !o.material.transparent;
      }
    }
  });
  return mats;
}

// Uzaktan seçilemeyen ufak parçalar
function findTinyParts(root, except) {
  const tiny = [];
  root.traverse(o => {
    if (o.isMesh && o.geometry.boundingSphere && o.geometry.boundingSphere.radius < 0.22 && !except.includes(o))
      tiny.push(o);
  });
  return tiny;
}
