// ---------- Yol: noktalar, şeritler, yön okları, barikat ----------
// Dünya konumundan haritanın büyütülmemiş konumuna
const unscale = (x, z) => [
  track.scale.ax + (x - track.scale.ax) / track.scale.kx,
  track.scale.az + (z - track.scale.az) / track.scale.kz
];

// Zeminin yüksekliği
const height = (x, z) => track.info.h(...unscale(x, z));
// Pist noktasının numarası, turun başına sarılmış
const wrapIndex = i => ((i % track.count) + track.count) % track.count;

// Pistin i. noktası, ortadan o metre sağda: [x, z]. forkAt aynısını bir ayrım için verir
const roadAt = (i, o) => [
  track.points[wrapIndex(i)].x + track.rights[wrapIndex(i)].x * o,
  track.points[wrapIndex(i)].z + track.rights[wrapIndex(i)].z * o
];

const inGap = z => !!track.info.canyons && track.info.canyons.some(c => Math.abs(z - c) < 13.2);

const forkAt = (f, i, o) => {
  i = Math.max(0, Math.min(f.n, i));
  return [f.P[i].x + f.R[i].x * o, f.P[i].z + f.R[i].z * o];
};

// (x, z) noktalardan birine d metreden yakın mı
const anyNear = (pts, x, z, d) => {
  for (const q of pts) if ((q.x - x) ** 2 + (q.z - z) ** 2 < d * d) return true;
  return false;
};

// Daralan bölümde kenarları içeri çek
const narrowOffset = (i, o) => {
  const w = track.narrowing[wrapIndex(i)];
  return !w ? o : Math.abs(o) >= track.halfWidth ? o - Math.sign(o) * w : o * (1 - w / track.halfWidth);
};

// Düz bir şeridin kesiti: a'dan b'ye n parça, hepsi h yüksekliğinde
const flatProfile = (a, b, n, h) => Array.from({ length: n + 1 }, (_, i) => [a + ((b - a) * i) / n, h]);

// uçurum ağzına bir şey koyma
function safeIndex(f) {
  let i = Math.round(f * track.count);
  const near = () => {
    for (let q = -8; q <= 16; q++) if (track.gaps[wrapIndex(i + q)]) return true;
  };
  while (track.info.canyons && near()) i++;
  return i;
}

// bu kenar noktası başka bir yolun içine mi denk geliyor?
function blocked(i, o, f) {
  const wall = f ? Math.abs(o) >= f.wall : Math.abs(o) >= track.wallDist;
  if (f) {
    const [x, z] = forkAt(f, i, o);
    return anyNear(f.zone, x, z, wall ? track.wallDist - 0.4 : track.halfWidth + 1.2);
  }
  const [x, z] = roadAt(i, narrowOffset(i, o));
  if (track.forks.some(q => anyNear(q.P, x, z, wall ? q.wall - 0.3 : q.half + 1.2))) return true;
  if (track.crossDist[wrapIndex(i)] > 60) return false;
  return track.points.some(
    (q, j) =>
      Math.abs(wrapIndex(i) - j) > 80 &&
      Math.abs(wrapIndex(i) - j) < track.count - 80 &&
      (q.x - x) ** 2 + (q.z - z) ** 2 < (track.halfWidth + 1.5) ** 2
  );
}

// Büyük örgüyü karelere böl: ekran kartı yalnızca kameranın gördüğü parçaları çizer. Köşe verisi ortaktır, görüntü aynıdır
function addTiles(g, m, quads, setup) {
  const p = g.attributes.position,
    src = g.index ? g.index.array : null,
    n = src ? src.length : p.count,
    cells = new Map(),
    Q = [0, 1, 2, 1, 4, 2];
  for (let i = 0; i < n; i += 3) {
    const v = [0, 1, 2].map(q => (src ? src[i + q] : quads ? i - (i % 6) + Q[(i % 6) + q] : i + q)),
      k = Math.floor(p.getX(v[0]) / 170) + ',' + Math.floor(p.getZ(v[0]) / 170);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(...v);
  }
  const a = new THREE.Vector3();
  for (const ix of cells.values()) {
    const t = new THREE.BufferGeometry(),
      b = new THREE.Box3();
    Object.assign(t.attributes, g.attributes);
    t.setIndex(new THREE.BufferAttribute(new Uint32Array(ix), 1));
    for (const i of ix) b.expandByPoint(a.fromBufferAttribute(p, i));
    t.boundingBox = b;
    t.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
    const q = new THREE.Mesh(t, m);
    setup(q);
    track.world.add(q);
  }
}

// aynı malzemeli şeritler (kaldırım, bariyer) tek örgüde toplanır
function layStrips() {
  for (const k in track.strips) {
    const l = track.strips[k],
      g = new THREE.BufferGeometry();
    for (const [n, q] of [
      ['position', 3],
      ['normal', 3],
      ['color', 3],
      ['uv', 2]
    ]) {
      const o = new Float32Array(l.reduce((t, e) => t + e.attributes[n].array.length, 0));
      let at = 0;
      for (const e of l) {
        o.set(e.attributes[n].array, at);
        at += e.attributes[n].array.length;
      }
      g.setAttribute(n, new THREE.BufferAttribute(o, q));
    }
    addTiles(g, stdMat({ vertexColors: true, side: THREE.DoubleSide, map: TEX.wall }), k === 'flat', q => {
      if (k === 'flat') q.layers.set(1);
      else q.castShadow = true;
    });
  }
  track.strips = {};
}

// Pist boyunca şerit: offs = [yanal, yükseklik] listesi
function ribbon(offs, colorFn, open, mat = {}, f = null) {
  const pos = [],
    col = [],
    uv = [],
    nor = [],
    c = new THREE.Color(),
    flat = offs.every(o => o[1] === offs[0][1]),
    wide = offs[offs.length - 1][0] - offs[0][0];
  const pt = (i, o) => {
    const [x, z] = f ? forkAt(f, i, o[0]) : roadAt(i, narrowOffset(i, o[0]));
    return [
      x,
      height(x, z) +
        o[1] +
        (f ? 0.02 : track.crossDist[wrapIndex(i)] < 60 && wrapIndex(i) > track.count / 2 ? 0.03 : 0),
      z
    ];
  };
  const up = p => {
    const e = 0.8,
      x = height(p[0] - e, p[2]) - height(p[0] + e, p[2]),
      z = height(p[0], p[2] - e) - height(p[0], p[2] + e),
      l = Math.hypot(x, 2 * e, z);
    return [x / l, (2 * e) / l, z / l];
  };
  const U = o => (mat.road ? (o[0] - offs[0][0]) / wide : (o[0] + o[1]) / 4);
  const reps = Math.round((track.count * track.spacing) / 24) / track.count;
  for (let i = 0; i < (f ? f.n : track.count); i++)
    for (let k = 0; k < offs.length - 1; k++) {
      if ((f ? f.gaps : track.gaps)[i] || (open && (blocked(i, offs[k][0], f) || blocked(i + 1, offs[k][0], f))))
        continue;
      const cc = colorFn(i, k);
      if (cc === null) continue;
      const a = pt(i, offs[k]),
        b = pt(i, offs[k + 1]),
        d = pt(i + 1, offs[k]),
        e = pt(i + 1, offs[k + 1]);
      pos.push(...a, ...b, ...d, ...b, ...e, ...d);
      if (flat) nor.push(...up(a), ...up(b), ...up(d), ...up(b), ...up(e), ...up(d));
      const v = mat.road ? i * reps : (i * track.spacing) / 4,
        w = mat.road ? (i + 1) * reps : ((i + 1) * track.spacing) / 4,
        u0 = U(offs[k]),
        u1 = U(offs[k + 1]);
      uv.push(u0, v, u1, v, u0, w, u1, v, u1, w, u0, w);
      c.set(cc);
      for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
    }
  const g = new THREE.BufferGeometry(),
    F = (n, a, q) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, q));
  F('position', pos, 3);
  F('color', col, 3);
  F('uv', uv, 2);
  if (flat) F('normal', nor, 3);
  else g.computeVertexNormals();
  if (!Object.keys(mat).length) {
    const k = flat ? 'flat' : 'wall';
    (track.strips[k] = track.strips[k] || []).push(g);
    return;
  }
  let m = stdMat({ vertexColors: true, side: THREE.DoubleSide, map: TEX.wall, ...mat.o });
  if (mat.wet && track.info.night) {
    m.roughness = 0.55;
    wetMat(m);
  }
  if (mat.off) {
    m.polygonOffset = true;
    m.polygonOffsetFactor = m.polygonOffsetUnits = -mat.off;
  }
  addTiles(g, m, flat, q => {
    if (flat) q.layers.set(1);
    else q.castShadow = true;
  });
}

const waterMat = (color, u, v) => {
  const n = TEX.water.clone();
  n.needsUpdate = true;
  n.repeat.set(u, v);
  const m = stdMat({
    color,
    roughness: 0.1,
    metalness: 0.25,
    normalMap: n,
    normalScale: new THREE.Vector2(0.55, 0.55)
  });
  track.waterTextures.push(n);
  return m;
};

// Yön okları: kavşağa ya da ayrıma yaklaşınca oyuncunun ekranında çıkar
function placeGuides() {
  const deg = (i, x, z) => {
    const t = track.tangents[wrapIndex(i)],
      p = track.points[wrapIndex(i)],
      a = Math.atan2(
        (x - p.x) * track.rights[wrapIndex(i)].x + (z - p.z) * track.rights[wrapIndex(i)].z,
        (x - p.x) * t.x + (z - p.z) * t.z
      );
    return a;
  };
  track.guides = track.forks.map(f => {
    const a = deg(f.a, ...roadAt(f.a + 30, 0)),
      b = deg(f.a, ...forkAt(f, 30, 0)),
      turn = v => (Math.abs(v) < 0.16 ? 0 : Math.sign(v));
    let main = turn(a),
      side = turn(b);
    if (main === side) Math.abs(a) > Math.abs(b) ? (side = 0) : (main = 0);
    return { i: f.a, from: 42, to: f.bar.i - 2, main, side, fork: true, open: f.open };
  });
  for (let i = 0; i < track.count; i++)
    if (
      track.crossDist[i] < 20 &&
      track.crossDist[i] <= track.crossDist[wrapIndex(i - 1)] &&
      track.crossDist[i] < track.crossDist[wrapIndex(i + 1)]
    )
      track.guides.push({ i, from: 40, to: 1, main: 0 });
  track.guides.sort((a, b) => !!a.fork - !!b.fork); // önce kavşak, geçince ayrım
}

const ARROWS = ['M50 4 L88 46 H64 V96 H36 V46 H12 Z', 'M22 96 V52 Q22 28 46 28 H56 V6 L96 41 L56 76 V54 H50 V96 Z'];
const arrowSvg = (d, cls) =>
  `<svg class="${cls}" viewBox="0 0 100 100"${d < 0 ? ' style="transform:scaleX(-1)"' : ''}><path d="${ARROWS[d ? 1 : 0]}"/></svg>`;

function showGuide(c) {
  const g =
      race.state === 'race' &&
      !c.dead &&
      track.guides.find(g => {
        const d = wrapIndex(g.i - c.idx + track.count / 2) - track.count / 2;
        return d < g.from && d > -g.to;
      }),
    gone = g && g.fork && c.fk && c.fi > 12,
    key = g && !gone ? track.guides.indexOf(g) : -1;
  if (c.guide === key) return;
  c.guide = key;
  c.dirEl.className = 'dir' + (key >= 0 ? ' on' : '');
  if (key < 0) return;
  const main = `${arrowSvg(g.main, '')}`,
    work = g.fork ? `${arrowSvg(g.side, g.open ? 'alt' : 'work')}` : '';
  const left = g.fork && g.side < g.main;
  c.dirEl.innerHTML = left ? work + main : main + work;
}

// Çalışma barikatı: kestirmeyi boydan boya kapatır; kırılır ama hız keser, bir süre sonra yeniden kurulur
const stripeTex = (() => {
  const [k, g] = makeCanvas(256, 64);
  g.fillStyle = '#f4f4f0';
  g.fillRect(0, 0, 256, 64);
  g.fillStyle = '#e8501a';
  for (let x = -64; x < 256; x += 64) {
    g.beginPath();
    g.moveTo(x, 64);
    g.lineTo(x + 32, 64);
    g.lineTo(x + 96, 0);
    g.lineTo(x + 64, 0);
    g.fill();
  }
  return canvasTex(k);
})();

const workTex = () =>
  (track.workTextures[menuState.lang] =
    track.workTextures[menuState.lang] ||
    (() => {
      const [k, g] = makeCanvas(512, 160);
      g.fillStyle = '#ffb21a';
      g.fillRect(0, 0, 512, 160);
      g.strokeStyle = '#111';
      g.lineWidth = 10;
      g.strokeRect(8, 8, 496, 144);
      g.fillStyle = '#111';
      g.font = 'bold 70px Arial';
      g.textAlign = 'center';
      g.fillText(tr('ÇALIŞMA VAR'), 256, 105, 460);
      return canvasTex(k);
    })());

function buildBarrier(f, i) {
  // yan yol: barikatsız
  if (f.open) {
    f.bar = { i, off: 0, bits: [], lamp: glowMat(0xff9a1a, 3) };
    return;
  }
  while (i < f.n - 10 && [-4, 0, 4, 8, 12].some(q => f.gaps[i + q])) i++;
  const t = f.T[i],
    h = Math.atan2(t.x, t.z),
    w = f.wall * 2 - 0.3,
    n = Math.round(w / 2.2),
    L = w / n,
    bits = [];
  const put = (geo, mat, o, y, along = 0, flip) => {
    const [x, z] = forkAt(f, i, o),
      m = new THREE.Mesh(geo, mat);
    m.position.set(x + t.x * along, height(x, z) + y, z + t.z * along);
    m.rotation.y = h + (flip ? Math.PI : 0);
    m.castShadow = true;
    track.world.add(m);
    bits.push(m);
  };
  const plank = stdMat({
      map: stripeTex,
      emissive: 0xffffff,
      emissiveMap: stripeTex,
      emissiveIntensity: track.info.night ? 0.35 : 0.05,
      roughness: 0.5
    }),
    leg = stdMat({ color: 0x33383f }),
    lamp = glowMat(0xff9a1a, 3);
  for (let q = 0; q < n; q++) {
    const o = -w / 2 + L * (q + 0.5);
    for (const y of [0.62, 1.25]) put(new THREE.BoxGeometry(L - 0.06, 0.42, 0.1), plank, o, y);
    put(new THREE.BoxGeometry(0.12, 1.6, 0.5), leg, o - L * 0.36, 0.75, 0.12);
    put(new THREE.SphereGeometry(0.17, 10, 8), lamp, o, 1.68);
  }
  put(
    new THREE.PlaneGeometry(4.8, 1.5),
    stdMat({
      map: workTex(),
      emissive: 0xffffff,
      emissiveMap: workTex(),
      emissiveIntensity: track.info.night ? 0.6 : 0.08,
      side: THREE.DoubleSide
    }),
    0,
    2.65,
    0,
    true
  );
  f.bar = { i, off: 0, bits, lamp };
  const cones = [];
  for (let q = i - 4; q < f.n - 4; q += 7)
    for (const s of [-1, 1])
      if (
        ![-2, 0, 2].some(e => f.gaps[q + e]) &&
        !anyNear(track.points, ...forkAt(f, q, s * (f.half + 0.7)), track.halfWidth + 1)
      )
        cones.push([...forkAt(f, q, s * (f.half + 0.7)), 1]);
  if (cones.length)
    plant(cones, [
      [cone(0.34, 1), 0xf0561a, 0, 0.72],
      [cylinder(0.2, 0.25, 0.2, 10), 0xf4f4f0, 0, 0.78],
      [new THREE.BoxGeometry(0.75, 0.08, 0.75), 0x22262b, 0, 0.26]
    ]);
}

function breakBarrier(c, f) {
  const b = f.bar;
  b.off = 6;
  c.shake = 1.2;
  say(c, 'BARİKATI KIRDIN!', 1.2);
  sfx('crash', c, 0.8, 1.15);
  sfx('clang', c, 0.6);
  const sn = Math.sin(c.h),
    cs = Math.cos(c.h);
  for (const m of b.bits) {
    const k = new THREE.Mesh(m.geometry, m.material.clone());
    k.position.copy(m.position);
    k.quaternion.copy(m.quaternion);
    addPart(
      k,
      c.vx * (0.5 + Math.random() * 0.5) + (Math.random() - 0.5) * 12,
      4 + Math.random() * 9,
      c.vz * (0.5 + Math.random() * 0.5) + (Math.random() - 0.5) * 12,
      1.6 + Math.random()
    );
  }
  if (c.giant) return; // dev araba umursamaz
  c.vx *= 0.42;
  c.vz *= 0.42;
  c.fs *= 0.42;
  c.boost = 0;
  c.slow = 0.7;
  if (!c.shield) dent(c, sn, cs, 9);
}

function forkSign(left, open) {
  const key = menuState.lang + left + '/' + !!open;
  if (track.signs[key]) return track.signs[key];
  const [k, g] = makeCanvas(512, 256);
  g.fillStyle = '#10233a';
  g.fillRect(0, 0, 512, 256);
  g.strokeStyle = '#ffc21a';
  g.lineWidth = 12;
  g.strokeRect(10, 10, 492, 236);
  g.fillStyle = '#ffc21a';
  g.textAlign = 'center';
  const half = (y, text, c, flip) => {
    g.fillStyle = c;
    g.font = 'bold 54px Arial';
    g.fillText(text, flip ? 196 : 316, y + 20, 340);
    g.save();
    g.translate(flip ? 424 : 88, y);
    if (flip) g.scale(-1, 1);
    for (const x of [-22, 22]) {
      g.beginPath();
      g.moveTo(x - 34, 0);
      g.lineTo(x + 6, -36);
      g.lineTo(x + 30, -36);
      g.lineTo(x - 8, 0);
      g.lineTo(x + 30, 36);
      g.lineTo(x + 6, 36);
      g.fill();
    }
    g.restore();
  };
  half(72, tr(open ? 'YAN YOL' : 'ÇALIŞMA VAR'), open ? '#35d0ff' : '#ff9d1a', !left);
  half(186, tr('ANA YOL'), '#2dff7a', left);
  return (track.signs[key] = canvasTex(k));
}

// Islak yol: su birikintileri daha pürüzsüz ve koyu, gökyüzünü yansıtır (gece haritası)
function wetMat(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWp = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
varying vec3 vWp;
float wh(vec2 p){ return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); }
float wn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + 1.), f.x), f.y); }`
      )
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nfloat pud = smoothstep(.45, .7, wn(vWp.xz * .16)); roughnessFactor = mix(roughnessFactor, .12, pud); diffuseColor.rgb *= mix(1., .6, pud);'
      );
  };
  return m;
}
