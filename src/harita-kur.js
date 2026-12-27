// ---------- Harita kurma ----------
// Haritayı baştan kurar. Adımların sırası önemlidir: rastgele sayılar bu sırayla çekilir, nesneler sahneye bu sırayla girer
function setMap(n) {
  chooseMap(n);
  clearWorld();
  clearSkids();
  track.world = new THREE.Group();
  scene.add(track.world);
  setAtmosphere();
  buildCenterline();
  track.forks = [].concat(track.info.fork || []).map(buildFork);
  measureTrack();
  layMainRoad();
  for (const f of track.forks) layForkRoad(f);
  layStrips();
  buildGround();
  plantScenery();
  for (const f of track.forks) buildForkEntrance(f);
  for (const cz of track.info.canyons || []) buildCanyonWalls(cz);
  addWater();
  if (track.info.night) addStars();
  buildStartGate();
  placeGuides();
  placePads();
  placeThings();
  settleWorld();
}

// ---- Harita: ölçüler, ışık
function chooseMap(n) {
  const info = MAPS[n],
    k = info.k || 1;
  track.no = n;
  track.info = info;
  track.halfWidth = info.half;
  track.wallDist = info.wall;
  track.count = Math.round(1280 * k);
  track.scale = info.xf
    ? { kx: info.xf[0], kz: info.xf[1], ax: info.xf[2], az: info.xf[3] }
    : { kx: k, kz: k, ax: 0, az: 0 };
}

function clearWorld() {
  if (!track.world) return;
  scene.remove(track.world);
  track.world.traverse(o => {
    if (o.material) {
      o.geometry.dispose();
      if (o.isInstancedMesh) o.dispose();
      [].concat(o.material).forEach(m => m.dispose());
    }
  });
  track.waterTextures.forEach(t => t.dispose());
  track.waterTextures = [];
}

function setAtmosphere() {
  const info = track.info;
  scene.fog = new THREE.Fog(info.sky, 90, info.night ? 640 : 860);
  setSky();
  syncBeams();
  sun.castShadow = !info.night; // gece gölge çizilmez: ay ışığı zayıf, arabanın altında zaten leke gölge var
  hemi.color.set(info.hemi[0]);
  hemi.groundColor.set(info.hemi[1]);
  hemi.intensity = info.hemi[2];
  sun.color.set(info.sun[0]);
  sun.intensity = info.sun[1];
}

// ---- Harita: pistin çizgisi
// Harita noktasını büyütülmüş dünyaya taşır (unscale'in tersi)
const scalePoint = q => [
  track.scale.ax + (q[0] - track.scale.ax) * track.scale.kx,
  track.scale.az + (q[1] - track.scale.az) * track.scale.kz
];

const scaledVec = q => {
  const w = scalePoint(q);
  return vec3(w[0], 0, w[1]);
};

const rightOf = t => vec3(-t.z, 0, t.x); // sağ yön

function buildCenterline() {
  const n = track.count,
    curve = new THREE.CatmullRomCurve3(track.info.pts.map(scaledVec), true, 'centripetal');
  curve.arcLengthDivisions = 8000;
  const points = curve.getSpacedPoints(n).slice(0, n);
  track.points = points;
  track.tangents = points.map((p, i) =>
    points[(i + 1) % n]
      .clone()
      .sub(points[(i + n - 1) % n])
      .normalize()
  );
  track.rights = track.tangents.map(rightOf);
  track.spacing = curve.getLength() / n;
  track.gaps = points.map(p => inGap(p.z));
  track.narrowing = findNarrowing();
}

// Yolun daraldığı bölüm (info.narrow: x0, x1, z0, z1, kaç metre); girişi ve çıkışı yumuşatılır
function findNarrowing() {
  const nr = track.info.narrow,
    box = nr && [
      scalePoint([nr[0], 0])[0],
      scalePoint([nr[1], 0])[0],
      scalePoint([0, nr[2]])[1],
      scalePoint([0, nr[3]])[1]
    ];
  const raw = track.points.map(p => (box && p.x > box[0] && p.x < box[1] && p.z > box[2] && p.z < box[3] ? nr[4] : 0));
  return raw.map((_, i) => {
    let sum = 0;
    for (let q = -9; q <= 9; q++) sum += raw[wrapIndex(i + q)];
    return sum / 19;
  });
}

const nearestPoint = q =>
  track.points.reduce(
    (b, p, i) =>
      Math.hypot(p.x - q[0], p.z - q[1]) < Math.hypot(track.points[b].x - q[0], track.points[b].z - q[1]) ? i : b,
    0
  );

// ana yoldan ayrılıp ileride birleşen kestirme
function buildFork(k) {
  const a = nearestPoint(scalePoint(k.a)),
    b = nearestPoint(scalePoint(k.b)),
    A = track.points[a],
    B = track.points[b];
  const curve = new THREE.CatmullRomCurve3(
    [
      A,
      A.clone().addScaledVector(track.tangents[a], 12),
      ...(k.via || []).map(scaledVec),
      B.clone().addScaledVector(track.tangents[b], -12),
      B
    ],
    false,
    'centripetal'
  );
  curve.arcLengthDivisions = 2000;
  const n = Math.round(curve.getLength() / track.spacing),
    points = curve.getSpacedPoints(n),
    len = wrapIndex(b - a);
  const tangents = points.map((p, i) =>
    points[Math.min(n, i + 1)]
      .clone()
      .sub(points[Math.max(0, i - 1)])
      .normalize()
  );
  return {
    ...k,
    a,
    b,
    n,
    len,
    P: points,
    T: tangents,
    R: tangents.map(rightOf),
    gaps: points.map(p => inGap(p.z)),
    zone: Array.from({ length: len + 60 }, (_, i) => track.points[wrapIndex(a - 30 + i)])
  };
}

// Bütün yol noktaları, kavşağa uzaklık, pistin sınırları
function measureTrack() {
  const points = track.points,
    n = track.count;
  track.allPoints = [...points, ...track.forks.flatMap(f => f.P)];
  track.crossDist = points.map((p, i) =>
    track.info.cross
      ? points.reduce(
          (b, q, j) =>
            Math.abs(i - j) > 80 && Math.abs(i - j) < n - 80 ? Math.min(b, Math.hypot(p.x - q.x, p.z - q.z)) : b,
          1e9
        )
      : 1e9
  );
  const xs = points.map(p => p.x),
    zs = points.map(p => p.z),
    x0 = Math.min(...xs),
    x1 = Math.max(...xs),
    z0 = Math.min(...zs),
    z1 = Math.max(...zs);
  track.bounds = { x0, x1, z0, z1 };
  track.minimapFit = { x: (x0 + x1) / 2, z: (z0 + z1) / 2, s: 290 / Math.max(x1 - x0, z1 - z0) };
}

// ---- Harita: yol, kaldırım, bariyer
const hazardColor = k => (k % 2 ? 0xffb21a : 0x1a1a1a); // uçurum ağzındaki uyarı şeridi

// Bariyerin kesiti: duvardan a, b, c, d kadar dışarıda; s: yolun hangi yanı
const wallProfile = (wall, a, b, c, d, s) =>
  [
    [wall, -0.5],
    [wall + a, 0.5],
    [wall + b, 1.35],
    [wall + c, 1.35],
    [wall + d, -0.5]
  ].map(o => [o[0] * s, o[1]]);

function layMainRoad() {
  const info = track.info,
    half = track.halfWidth;
  const nearGap = i => info.canyons && (track.gaps[wrapIndex(i + 6)] || track.gaps[wrapIndex(i + 1)]);
  const roadColor = (i, k) =>
    i < 3 ? ((i + k) % 2 ? 0xffffff : 0x111111) : nearGap(i) ? hazardColor(k) : info.road[0];
  ribbon(flatProfile(-half, half, 8, 0.2), roadColor, false, {
    road: 1,
    wet: 1,
    o: { map: TEX.road, normalMap: TEX.roadN, normalScale: new THREE.Vector2(0.24, 0.24), roughness: 0.92 }
  });
  ribbon(flatProfile(-0.25, 0.25, 1, 0.26), i => (i % 10 < 5 && i > 3 ? 0xf2f2f2 : null), true, { off: 2 });
  for (const s of [-1, 1]) {
    ribbon(flatProfile(s * half, s * (half + 1.4), 1, 0.28), i => (i % 6 < 3 ? info.curb : 0xffffff), true);
    ribbon(wallProfile(track.wallDist, 0.12, 0.3, 0.62, 0.85, s), i => (i % 12 < 6 ? 0xe6e6e6 : info.wallColor), true);
  }
}

function layForkRoad(f) {
  const inMainRoad = p => anyNear(f.zone, p.x, p.z, track.halfWidth - f.half),
    nearGap = i => f.gaps[Math.min(f.n, i + 6)] || f.gaps[Math.min(f.n, i + 1)];
  const roadColor = (i, k) =>
    inMainRoad(f.P[i]) && inMainRoad(f.P[i + 1]) ? null : nearGap(i) ? hazardColor(k) : f.color;
  ribbon(
    flatProfile(-f.half, f.half, 4, 0.1),
    roadColor,
    false,
    {
      road: 1,
      wet: 1,
      o: {
        map: f.dirt ? TEX.grass : TEX.pave,
        normalMap: f.dirt ? TEX.grassN : TEX.roadN,
        normalScale: new THREE.Vector2(0.3, 0.3),
        roughness: 0.95
      }
    },
    f
  );
  for (const s of [-1, 1]) {
    ribbon(flatProfile(s * f.half, s * (f.half + 1), 1, 0.27), i => (i % 4 < 2 ? 0xffc21a : 0x1c1c1c), true, {}, f);
    ribbon(wallProfile(f.wall, 0.1, 0.25, 0.5, 0.7, s), i => (i % 6 < 3 ? 0xffc21a : 0x2a2a2a), true, {}, f);
  }
}

// ---- Harita: zemin
function buildGround() {
  // aralık sabit: uçurum kenarı ızgara sırasına denk gelir
  const { x0, x1, z0, z1 } = track.bounds,
    cellW = 1500 / 170,
    cells =
      170 +
      2 *
        Math.max(0, Math.ceil((Math.max(Math.abs(x0), Math.abs(x1), Math.abs(z0), Math.abs(z1)) + 330 - 750) / cellW));
  track.groundSize = cells * cellW;
  const g = new THREE.PlaneGeometry(track.groundSize, track.groundSize, cells, cells);
  g.rotateX(-Math.PI / 2);
  shapeGround(g);
  addTiles(g, groundMat(), false, q => q.layers.set(1));
}

// Zemini araziye göre yükseltir ve boyar
function shapeGround(g) {
  const canyons = track.info.canyons,
    p = g.attributes.position,
    col = [],
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      under =
        anyNear(track.points, x, z, track.halfWidth) || track.forks.some(f => anyNear(f.P, x, z, f.half + 2)) ? 0.4 : 0;
    p.setY(i, height(x, z) - under);
    // uçurum: iç sıraları kenara çekip dik kayalık yap
    const cz = canyons ? canyons.find(c => Math.abs(z - c) < 12) : undefined,
      deep = cz !== undefined;
    if (deep) {
      p.setZ(i, cz + Math.sign(z - cz) * 13.1);
      p.setY(i, -34 + Math.sin(x * 0.4) * 2);
    }
    const tint = deep ? [0.05, 0.35, 0.16 + 0.05 * Math.sin(x * 0.5)] : track.info.tint(p.getY(i), ...unscale(x, z));
    const patch = Math.sin(x * 0.031 + Math.sin(z * 0.023) * 2) * Math.cos(z * 0.037 + x * 0.011); // geniş, belirsiz lekeler
    c.setHSL(tint[0] + patch * 0.012, tint[1], tint[2] + patch * 0.045 + Math.random() * 0.02);
    col.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  const uvs = g.attributes.uv;
  for (let i = 0; i < uvs.count; i++) uvs.setXY(i, p.getX(i) / 9, p.getZ(i) / 9);
}

function groundMat() {
  const night = track.info.night;
  // gece ay ışığı zemini kar gibi parlatmasın
  const m = stdMat({
    vertexColors: true,
    map: night ? TEX.pave : TEX.grass,
    normalMap: night ? null : TEX.grassN,
    roughness: 1
  });
  m.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <map_fragment>',
      'vec3 g1 = mapTexelToLinear(texture2D(map, vUv)).rgb, g2 = mapTexelToLinear(texture2D(map, vUv * .137 + .3)).rgb; diffuseColor.rgb *= g1 * g2 * 4.2;'
    );
  };
  return m;
}

// ---- Harita: binalar, ağaçlar, kayalar
// Ekilecek nesne: [x, z, büyüklük]; parçaları: [geometri, renk ya da malzeme, x, y]
function plantScenery() {
  const info = track.info,
    taken = []; // taken: büyük nesnelerin kapladığı yerler
  track.grassTiles = [];
  for (const kind of info.side || []) plantAlongRoad(kind, taken);
  for (const f of track.forks) if (f.side) plantAlongFork(f, taken);
  for (const kind of info.deco) scatter(kind, taken);
  if (!info.night) plantGrass();
}

function plantAlongRoad([every, out, parts, only], taken) {
  const spots = [],
    dist = track.wallDist + out;
  for (let i = 8, q = 1; i < track.count; i += every, q = -q) {
    const [x, z] = roadAt(i, q * dist);
    if ((!only || only(i)) && isClear(x, z, dist - 0.8)) spots.push([x, z, 1]);
  }
  plant(keepFitting(spots, parts, taken), parts);
}

function plantAlongFork(f, taken) {
  const [every, out, parts] = f.side,
    spots = [];
  for (let i = 6; i < f.n; i += every)
    for (const q of [-1, 1]) {
      const [x, z] = forkAt(f, i, q * (f.wall + out));
      if (!anyNear(track.points, x, z, track.wallDist + 8) && !anyNear(f.P, x, z, f.wall + out - 0.8) && !inGap(z))
        spots.push([x, z, 1]);
    }
  plant(keepFitting(spots, parts, taken), parts);
}

// Haritanın her yerine rastgele serpilenler
function scatter([count0, parts, gap, edge = 150, where], taken) {
  const { x0, x1, z0, z1 } = track.bounds,
    k = track.info.k || 1,
    spots = [],
    count = Math.round(count0 * k * k);
  for (let t = 0; t < 20000 && spots.length < count; t++) {
    const x = x0 - edge + Math.random() * (x1 - x0 + 2 * edge),
      z = z0 - edge + Math.random() * (z1 - z0 + 2 * edge);
    if ((!where || where(x, z)) && isClear(x, z, gap)) spots.push([x, z, 0.8 + Math.random() * (gap < 24 ? 0.7 : 0.4)]);
  }
  plant(keepFitting(spots, parts, taken), parts);
}

// yol kenarı otları
function plantGrass() {
  const { sea, canyons } = track.info,
    spots = [];
  for (let t = 0; t < 24000 && spots.length < 11000; t++) {
    const i = (Math.random() * track.count) | 0,
      narrow = track.narrowing[i],
      [x, z] = roadAt(i, (Math.random() < 0.5 ? -1 : 1) * (track.wallDist + 1.2 - narrow + Math.random() ** 1.6 * 34));
    if (
      isClear(x, z, narrow ? track.wallDist + 1 - narrow : track.wallDist + 1) &&
      !(sea && height(x, z) < 1) &&
      !(sea && x > 322)
    )
      spots.push([x, z, 0.55 + Math.random() * 0.75]);
  }
  const blades = leafCards([
    [
      [0, 0.55, 0],
      [0.8, 0, 0],
      [0, 0.6, 0],
      [0, 1, 0]
    ],
    [
      [0, 0.55, 0],
      [0, 0, 0.8],
      [0, 0.6, 0],
      [0, 1, 0]
    ]
  ]);
  plant(spots, [[blades, leafMat(bladeTex, canyons ? 0xb09a4a : 0x7c9a48), 0, 0]], 55, true);
}

const isClear = (x, z, gap) =>
  !anyNear(track.allPoints, x, z, gap) &&
  !(track.info.sea && height(x, z) < -0.5) &&
  !(track.info.canyons && track.info.canyons.some(c => Math.abs(z - c) < 24));

function onRoad(x, z) {
  for (let i = 0; i < track.count; i++) {
    const p = track.points[i],
      w = track.wallDist + 0.9 - track.narrowing[i];
    if ((p.x - x) ** 2 + (p.z - z) ** 2 < w * w) return true;
  }
  return track.forks.some(f => anyNear(f.P, x, z, f.wall + 1.2));
}

// Parçaların yere değen kısmının yarı eni ve boyu
function footprint(parts) {
  let hx = 0,
    hz = 0,
    spins = false;
  for (const [geo, mat, dx, y] of parts) {
    if (mat.userData && mat.userData.flat) continue;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const b = geo.boundingBox;
    if (b.min.y + y > 3.5) continue;
    spins = spins || geo.userData.spin;
    hx = Math.max(hx, Math.abs(b.min.x) + dx, b.max.x + dx);
    hz = Math.max(hz, -b.min.z, b.max.z);
  }
  if (spins) hx = hz = Math.max(hx, hz);
  return [hx, hz];
}

// Taban alanı yola, bariyere ya da başka bir binaya değen nesneleri ele
function keepFitting(spots, parts, taken) {
  const [hx, hz] = footprint(parts);
  return spots.filter(([x, z, k]) => {
    const a = hx * k,
      b = hz * k;
    if (taken.some(t => Math.abs(t[0] - x) < t[2] + a + 1.5 && Math.abs(t[1] - z) < t[3] + b + 1.5)) return false;
    if (anyNear(track.allPoints, x, z, track.wallDist + Math.hypot(a, b) + 1.5) && edgeOnRoad(x, z, a, b)) return false;
    if (a > 3.5 && a < 40) taken.push([x, z, a, b]);
    return true;
  });
}

function edgeOnRoad(x, z, a, b) {
  for (let i = 0; i <= 8; i++)
    for (const [u, v] of [
      [i / 4 - 1, -1],
      [i / 4 - 1, 1],
      [-1, i / 4 - 1],
      [1, i / 4 - 1]
    ])
      if (onRoad(x + u * a, z + v * b)) return true;
  return false;
}

// kutunun aynı malzemeli yüzlerini tek çizimde topla
function packFaces(geo, mats) {
  const list = [...new Set(mats)],
    g = geo.clone(),
    ix = [];
  g.clearGroups();
  g.userData = geo.userData;
  list.forEach((m, i) => {
    const a = ix.length;
    for (const q of geo.groups)
      if (mats[q.materialIndex] === m) for (let k = 0; k < q.count; k++) ix.push(geo.index.array[q.start + k]);
    g.addGroup(a, ix.length - a, i);
  });
  g.setIndex(ix);
  return [g, list];
}

// Nesneleri kare kare toplu çizilecek örgülere böler: ekran kartı yalnızca görünen kareleri çizer
function plant(all, parts, cell = track.info.night ? 180 : 130, grass) {
  const cells = new Map();
  for (const q of all) {
    const k = Math.floor(q[0] / cell) + ',' + Math.floor(q[1] / cell);
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k).push(q);
  }
  for (let [geo, color, dx, y] of parts) {
    if (Array.isArray(color)) [geo, color] = packFaces(geo, color);
    const flags = color.userData || {},
      mat = Array.isArray(color) || color.isMaterial ? color : stdMat({ color });
    const depth =
      flags.leaf &&
      new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: flags.leaf, alphaTest: 0.42 });
    if (!geo.boundingSphere) geo.computeBoundingSphere();
    for (const spots of cells.values()) {
      const m = plantCell(geo, mat, spots, dx, y);
      if (flags.flat) m.layers.set(1);
      else m.castShadow = !mat.isMeshBasicMaterial && !grass;
      if (depth) m.customDepthMaterial = depth;
      if (grass) {
        const s = m.geometry.boundingSphere;
        m.userData.x = s.center.x;
        m.userData.z = s.center.z;
        track.grassTiles.push(m);
      }
      track.world.add(m);
    }
  }
}

const plantMatrix = new THREE.Matrix4(),
  plantTint = new THREE.Color();

function plantCell(geo, mat, spots, dx, y) {
  const g = new THREE.BufferGeometry();
  g.index = geo.index;
  Object.assign(g.attributes, geo.attributes);
  g.groups = geo.groups;
  const m = new THREE.InstancedMesh(g, mat, spots.length),
    box = new THREE.Box3(),
    spins = geo.userData.spin;
  m.frustumCulled = true;
  spots.forEach(([x, z, s], i) => {
    plantMatrix.makeRotationY(spins ? x * 7.3 + z : 0).scale(vec3(s, s, s));
    if (spins) {
      const v = 0.78 + ((((x * 13.7 + z * 7.1) % 1) + 1) % 1) * 0.44;
      m.setColorAt(i, plantTint.setRGB(v * (1 + Math.sin(x) * 0.1), v, v));
    }
    plantMatrix.setPosition(x + dx * s, height(x, z) + y * s, z);
    m.setMatrixAt(i, plantMatrix);
    box.expandByPoint(vec3(x, height(x, z) + y * s, z));
  });
  g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
  g.boundingSphere.radius += (geo.boundingSphere.radius + geo.boundingSphere.center.length()) * 1.6;
  return m;
}

// ---- Harita: ayrım tabelası, uçurum, su, yıldız, başlangıç kapısı
// ayrımın ucunda tabela, biraz ilerisinde barikat
function buildForkEntrance(f) {
  const night = track.info.night,
    right = track.rights[f.a],
    t = track.tangents[f.a];
  let i = 0;
  while (i < f.n && anyNear(f.zone, f.P[i].x, f.P[i].z, track.wallDist + f.wall + (f.open ? 8 : 1.5))) i++;
  const tip = f.P[i],
    road = nearestRoadPoint(f, tip),
    w = f.wall / (f.wall + track.wallDist),
    x = tip.x + (road.x - tip.x) * w,
    z = tip.z + (road.z - tip.z) * w;
  const left = (tip.x - road.x) * right.x + (tip.z - road.z) * right.z < 0;
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(9, 4.5),
    stdMat({
      map: forkSign(left, f.open),
      emissive: 0xffffff,
      emissiveMap: forkSign(left, f.open),
      emissiveIntensity: night ? 0.9 : 0.06,
      side: THREE.DoubleSide
    })
  );
  m.position.set(x, height(x, z) + 5, z);
  m.rotation.y = Math.atan2(-t.x, -t.z);
  m.castShadow = true;
  track.world.add(m);
  buildBarrier(f, i + 3);
  for (const q of [-3.4, 3.4]) {
    const c = new THREE.Mesh(cylinder(0.14, 0.14, 5.4, 8), stdMat({ color: 0x3a4150 }));
    c.position.set(x + right.x * q, height(x, z) + 2.4, z + right.z * q);
    c.castShadow = true;
    track.world.add(c);
  }
}

// Ayrımın yanından geçen ana yolun p'ye en yakın noktası
function nearestRoadPoint(f, p) {
  let k = f.a,
    b = 1e9;
  for (let q = 0; q < f.len; q++) {
    const r = track.points[wrapIndex(f.a + q)],
      d = Math.hypot(r.x - p.x, r.z - p.z);
    if (d < b) {
      b = d;
      k = wrapIndex(f.a + q);
    }
  }
  return track.points[k];
}

// kat kat kayalık duvarlar
function buildCanyonWalls(cz) {
  const pos = [],
    col = [],
    c = new THREE.Color(),
    levels = [0.1, -2.5, -7, -11, -17, -34],
    tone = [0x9a5a34, 0x6e3c26, 0x8a4e30, 0x5a3020, 0x44261c],
    end = track.groundSize / 2;
  for (const side of [-1, 1])
    for (let x = -end; x < end; x += 10)
      for (let k = 0; k < 5; k++) {
        const v = (X, q) => [
          X,
          height(X, cz + side * 13.2) + levels[q] + (q && q < 5 ? Math.sin(X * 0.13 + q) * 0.7 : 0),
          cz + side * (13.2 - q * 0.16)
        ];
        const A = v(x, k),
          B = v(x + 10, k),
          C = v(x, k + 1),
          D = v(x + 10, k + 1);
        pos.push(...A, ...B, ...C, ...B, ...D, ...C);
        c.set(tone[k]);
        for (let q = 0; q < 6; q++) col.push(c.r, c.g, c.b);
      }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  track.world.add(new THREE.Mesh(g, stdMat({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 })));
}

// Uçurumların dibindeki dere, sahildeki deniz
function addWater() {
  const lay = (w, d, color, u, v, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), waterMat(color, u, v));
    m.position.set(x, y, z);
    track.world.add(m);
  };
  for (const cz of track.info.canyons || []) lay(track.groundSize, 26, 0x1c6f80, 90, 1.6, 0, -20, cz);
  if (track.info.sea) lay(900, 1800, 0x0c5a84, 45, 90, track.bounds.x1 + 480, -2.5, 0);
}

function addStars() {
  const pos = [];
  for (let i = 0; i < 700; i++) {
    const a = Math.random() * 7,
      e = Math.random() * 1.3 + 0.06;
    pos.push(Math.cos(a) * Math.cos(e) * 700, Math.sin(e) * 700, Math.sin(a) * Math.cos(e) * 700);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  track.world.add(
    new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }))
  );
}

// Başlangıç kapısı
function buildStartGate() {
  const g = new THREE.Group(),
    byColor = {},
    box = (w, h, d, c, x, y) => (byColor[c] = byColor[c] || []).push(new THREE.BoxGeometry(w, h, d).translate(x, y, 0));
  const half = track.halfWidth + 2,
    p = track.points[0],
    t = track.tangents[0];
  box(1.2, 12, 1.2, 0x14202b, -half, 5);
  box(1.2, 12, 1.2, 0x14202b, half, 5);
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 2; j++)
      box(half / 7, 1.5, 0.6, (i + j) % 2 ? 0xffffff : 0x111111, -half + half / 14 + (i * half) / 7, 9.5 + j * 1.5);
  for (const c in byColor) {
    const m = new THREE.Mesh(weld(byColor[c]), stdMat({ color: +c }));
    m.castShadow = true;
    g.add(m);
  }
  g.position.set(p.x, height(p.x, p.z), p.z);
  g.rotation.y = Math.atan2(t.x, t.z);
  track.world.add(g);
}

// ---- Harita: turbo okları ve yavaşlatıcı alanlar
function placePads() {
  const put = track.info.put,
    edges = track.points.map((_, i) => i).filter(i => track.gaps[i] && !track.gaps[wrapIndex(i - 1)]); // uçurumların başladığı noktalar: önlerine turbo konur
  const pads = [
    ...put.pad,
    ...edges.map((g, k) => [(g - 24) / track.count, k % 2 ? 4 : -4]),
    ...track.forks.flatMap(q => (q.pad || []).map(w => [...w, q]))
  ];
  track.boostPads = pads.map(([f, o, fk]) => placeFlat(arrowShape(), 0x19e3ff, f, o, 0.45, fk));
  track.slowZones = [...put.slow, ...track.forks.flatMap(q => q.slow.map(w => [...w, q]))].map(([f, o, fk], k) => {
    const s = puddleShape(k, fk ? 0.62 : 1),
      inner = new THREE.Color(track.info.slow);
    placeFlat(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2), inner.clone().multiplyScalar(0.72), f, o, 0.36, fk);
    return {
      ...placeFlat(new THREE.ShapeGeometry(s).rotateX(Math.PI / 2).scale(0.78, 1, 0.78), inner, f, o, 0.42, fk),
      fk
    };
  });
}

function arrowShape() {
  const s = new THREE.Shape();
  s.moveTo(-2.5, -3);
  s.lineTo(0, -0.5);
  s.lineTo(2.5, -3);
  s.lineTo(2.5, 0);
  s.lineTo(0, 3);
  s.lineTo(-2.5, 0);
  return new THREE.ShapeGeometry(s).rotateX(Math.PI / 2);
}

function puddleShape(k, width) {
  const s = new THREE.Shape();
  for (let q = 0; q < 18; q++) {
    const a = (q / 18) * Math.PI * 2,
      r = 3.4 + Math.sin(q * 2.3 + k) * 0.5;
    s[q ? 'lineTo' : 'moveTo'](Math.cos(a) * r * width, Math.sin(a) * r * 1.3);
  }
  return s;
}

// Yere yatık şekli yolun f (0-1) noktasına, ortadan o kadar yana koyar; fk: kestirmedeyse hangisi. .43'ten yüksekte duranlar parlar (turbo)
function placeFlat(geo, color, f, o, up, fk) {
  const info = track.info,
    i = fk ? Math.round(f * fk.n) : safeIndex(f),
    [x, z] = fk ? forkAt(fk, i, o) : roadAt(i, o),
    t = fk ? fk.T[i] : track.tangents[wrapIndex(i)];
  const m = new THREE.Mesh(
    geo,
    up > 0.43
      ? glowMat(color, info.night ? 2.2 : 1.6)
      : stdMat({ color, side: THREE.DoubleSide, roughness: info.canyons || info.sea ? 0.8 : 0.08 })
  );
  m.material.side = THREE.DoubleSide;
  m.layers.set(1);
  m.position.set(x, height(x, z) + up, z);
  orient(m, x, z, Math.atan2(t.x, t.z));
  track.world.add(m);
  return { x, z, idx: i, lat: o };
}

// Gölgeleri aç, duranları sabitle
function settleWorld() {
  const eachThing = f => race.things.forEach(t => t.mesh.traverse(f));
  track.world.traverse(o => {
    if (o.isMesh) o.receiveShadow = true;
  });
  eachThing(o => {
    if (o.isMesh && !o.material.transparent) o.castShadow = o.receiveShadow = true;
  });
  // duranların konumu bir kez hesaplanır
  track.world.traverse(o => {
    o.updateMatrix();
    o.matrixAutoUpdate = false;
  });
  eachThing(o => {
    o.matrixAutoUpdate = true;
  });
}

// orient() her karede her araba için çalışır; geçici vektörler çöp üretmemek için ortaktır
const orientUp = vec3(),
  orientFront = vec3(),
  orientSide = vec3(),
  orientBasis = new THREE.Matrix4();

// Zeminin o noktada baktığı yön
function groundUp(x, z, up) {
  const e = 1.5;
  return up.set(height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)).normalize();
}

// zemine oturt
function orient(obj, x, z, h) {
  groundUp(x, z, orientUp);
  orientFront.set(Math.sin(h), 0, Math.cos(h));
  orientSide.crossVectors(orientUp, orientFront).normalize();
  orientFront.crossVectors(orientSide, orientUp);
  obj.quaternion.setFromRotationMatrix(orientBasis.makeBasis(orientSide, orientUp, orientFront));
}
