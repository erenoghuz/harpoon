// ---------- Haritalar ----------
const cylinder = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n),
  cone = (r, h) => new THREE.ConeGeometry(r, h, 7),
  boulder = r => lumpy(new THREE.IcosahedronGeometry(r, 3), 0.16, (1.4 / r) * 1.6);

// deco: [adet, parçalar, yola en az uzaklık]; side: yol kenarına dizilenler [aralık, duvardan uzaklık, parçalar]
// parça: [geometri, renk ya da malzeme, x, y]
const smoothStep = (v, a, b) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// ışıklı pencereli bina yüzü
function windowsMat(cols, rows, base, lit) {
  const st = Array.from({ length: cols * rows }, () => [Math.random(), Math.random()]),
    C = 32;
  const draw = glow => {
    const [k, g] = makeCanvas(cols * C, rows * C);
    g.fillStyle = glow ? '#000' : base;
    g.fillRect(0, 0, k.width, k.height);
    if (!glow)
      for (let q = 0; q < 500; q++) {
        g.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},.05)`;
        g.fillRect(Math.random() * k.width, Math.random() * k.height, 2 + Math.random() * 20, 2 + Math.random() * 50);
      }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const [a, b] = st[i * rows + j],
          on = a < 0.34,
          x = i * C + 5,
          y = j * C + 5;
        if (glow && !on) continue;
        g.globalAlpha = 1;
        g.fillStyle = on ? lit : '#0d1420';
        if (on && glow) g.globalAlpha = 0.35 + b * 0.65;
        g.fillRect(x, y, C - 10, C - 9);
        g.globalAlpha = 1;
        if (on) {
          g.fillStyle = 'rgba(20,14,10,.55)';
          if (b < 0.4) g.fillRect(x, y, C - 10, 7);
          if (b > 0.6) g.fillRect(x + 3 + b * 8, y + 11, 5, 12);
        }
        if (!glow) {
          g.fillStyle = 'rgba(0,0,0,.45)';
          g.fillRect(x - 1, y + C - 9, C - 8, 2);
        }
        g.fillStyle = glow ? '#000' : base;
        g.fillRect(x + (C - 10) / 2 - 1, y, 2, C - 9);
      }
    return canvasTex(k);
  };
  const w = stdMat({
      map: draw(false),
      emissive: 0xffffff,
      emissiveMap: draw(true),
      emissiveIntensity: 1.5,
      roughness: 0.45
    }),
    roof = stdMat({ color: 0x1c212b });
  return [w, w, roof, roof, w, w];
}

const houseMat = () => {
  const [k, g] = makeCanvas(256, 170);
  g.fillStyle = '#efe6d6';
  g.fillRect(0, 0, 256, 170);
  for (let q = 0; q < 300; q++) {
    g.fillStyle = 'rgba(120,90,60,.05)';
    g.fillRect(Math.random() * 256, Math.random() * 170, 3, 20 + Math.random() * 40);
  }
  for (const [x, y, h] of [
    [24, 24, 42],
    [106, 24, 42],
    [188, 24, 42],
    [24, 98, 42],
    [188, 98, 42],
    [110, 96, 74]
  ]) {
    g.fillStyle = '#fff';
    g.fillRect(x - 4, y - 4, 52, h + 8);
    g.fillStyle = h > 50 ? '#6b4428' : '#27394a';
    g.fillRect(x, y, 44, h);
    if (h < 50) {
      g.fillStyle = '#fff';
      g.fillRect(x + 21, y, 3, h);
      g.fillStyle = '#3f7f86';
      g.fillRect(x - 16, y - 2, 11, h + 4);
      g.fillRect(x + 49, y - 2, 11, h + 4);
    }
  }
  const w = stdMat({ map: canvasTex(k) }),
    t = stdMat({ color: 0xb0522f });
  return [w, w, t, t, w, w];
};

// Köşelerden pist çizer: her köşe [x, z, yarıçap], ilk nokta başlangıç çizgisi
function route(corners) {
  const n = corners.length,
    path = { points: [], x: corners[0][0], z: corners[0][1] }; // x, z: kalemin durduğu yer
  for (let q = 1; q < n; q++) addCorner(path, corners[q - 1], corners[q], corners[(q + 1) % n]);
  addStraight(path, corners[0][0], corners[0][1]);
  dropOverlap(path.points);
  return path.points;
}

// Bir öncekine 4 metreden yakın noktayı atlar
function addPathPoint(points, x, z) {
  const l = points[points.length - 1];
  if (!l || Math.hypot(x - l[0], z - l[1]) > 4) points.push([x, z]);
}

function addStraight(path, x, z) {
  const d = Math.hypot(x - path.x, z - path.z),
    k = Math.max(1, Math.round(d / 12));
  for (let q = 0; q <= k; q++)
    addPathPoint(path.points, path.x + ((x - path.x) * q) / k, path.z + ((z - path.z) * q) / k);
  path.x = x;
  path.z = z;
}

// Köşeye kadar düz gider, sonra köşeyi verilen yarıçapla döner
function addCorner(path, [ax, az], [cx, cz, r], [bx, bz]) {
  const l1 = Math.hypot(cx - ax, cz - az),
    l2 = Math.hypot(bx - cx, bz - cz),
    ux = (cx - ax) / l1,
    uz = (cz - az) / l1,
    vx = (bx - cx) / l2,
    vz = (bz - cz) / l2;
  const turn = Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz),
    t = r * Math.tan(Math.abs(turn) / 2),
    side = Math.sign(turn);
  addStraight(path, cx - ux * t, cz - uz * t);
  const ox = path.x - uz * side * r,
    oz = path.z + ux * side * r,
    dx = path.x - ox,
    dz = path.z - oz,
    k = Math.max(3, Math.round((r * Math.abs(turn)) / 9));
  for (let w = 1; w <= k; w++) {
    const a = (turn * w) / k,
      c = Math.cos(a),
      s = Math.sin(a);
    addPathPoint(path.points, ox + dx * c - dz * s, oz + dx * s + dz * c);
  }
  path.x = ox + dx * Math.cos(turn) - dz * Math.sin(turn);
  path.z = oz + dx * Math.sin(turn) + dz * Math.cos(turn);
}

// Kapanan turun sonunda, başlangıca fazla yaklaşan noktaları siler
function dropOverlap(points) {
  while (Math.hypot(points[points.length - 1][0] - points[0][0], points[points.length - 1][1] - points[0][1]) < 6)
    points.pop();
}

const bank = (x, z, cx, cz, sx, sz, r) => {
  const q = Math.hypot(x - cx, z - cz);
  return (
    8 *
    smoothStep(q, r - 20, r + 20) *
    (1 - smoothStep(q, r + 20, r + 48)) *
    smoothStep((x - cx) * sx, -30, 40) *
    smoothStep((z - cz) * sz, -30, 40)
  );
};

const hill = (x, z, cx, cz, a, w) => a * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (w * w));

const glowMat = (c, k = 4) => {
  const m = new THREE.MeshBasicMaterial({ color: c });
  m.color.multiplyScalar(k);
  return m;
};

const lightPoolMat = c => {
  const m = new THREE.MeshBasicMaterial({
    map: softTex,
    color: c,
    transparent: true,
    opacity: 0.3,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3
  });
  m.userData.flat = 1;
  return m;
};

const streetLamp = c => [
  [cylinder(0.12, 0.2, 9, 10), 0x3a4150, 0, 4.5],
  [new THREE.SphereGeometry(0.45, 14, 10), glowMat(c, 7), 0, 9.2],
  [new THREE.PlaneGeometry(26, 26).rotateX(-Math.PI / 2), lightPoolMat(c), 0, 0.32]
];

const tower = (w, h, base, lit) => [
  [new THREE.BoxGeometry(w, h, w), windowsMat(Math.round(w / 2), Math.round(h / 2.5), base, lit), 0, h / 2 - 1]
];

// Sekiz Kavşak bölgeleri: 0 şehir merkezi, 1 liman, 2 park
const cityZoneAtU = u => (u < -250 ? 2 : u > 130 ? 1 : 0),
  cityZone = x => cityZoneAtU(unscale(x, 0)[0]);

// Sahil bölgeleri: 0 kumsal, 1 kasaba, 2 kayalık
const coastZone = (x, z) => {
  const [u, v] = unscale(x, z);
  return u < -250 && v < 100 ? 2 : v > 150 ? 1 : 0;
};

// Kanyon bölgeleri: 0 kızıl vadi, 1 sonbahar ormanı, 2 çam dağı
const canyonZoneAtU = u => (u < -200 ? 0 : u > 150 ? 2 : 1),
  canyonZone = x => canyonZoneAtU(unscale(x, 0)[0]);

const MAPS = [
  {
    name: 'Sekiz Kavşak',
    tag: 'geniş ve uzun: park, şehir merkezi ve liman bölgeleri; iki kısa yol, bir yan yol',
    laps: 2,
    k: 1.3,
    cross: true,
    half: 11,
    wall: 14,
    grip: 6,
    night: true,
    sky: 0x2a2d52,
    zen: 0x070b1c,
    cloud: 0.42,
    dir: [-0.45, 0.62, 0.5],
    exp: 1.15,
    hemi: [0x8f9ce0, 0x3a3658, 0.5],
    sun: [0xb4c4ff, 0.45],
    h: () => 0,
    tint: (h, x) => {
      const z = cityZoneAtU(x);
      return z === 2 ? [0.37, 0.3, 0.11] : z === 1 ? [0.07, 0.22, 0.13] : [0.64, 0.12, 0.13];
    },
    road: [0x3a3f48, 0x3a3f48],
    curb: 0xf2bd12,
    wallColor: 0xe0407a,
    slow: 0x8d9094,
    slowName: 'ISLAK BETON!',
    deco: [
      [95, tower(16, 24, '#38435e', '#ffd98a'), 25, 150, x => cityZone(x) === 0],
      [75, tower(18, 40, '#4a3a55', '#9fe0ff'), 27, 150, x => cityZone(x) === 0],
      [40, tower(20, 64, '#2f3a4c', '#ffb0d8'), 30, 150, x => cityZone(x) === 0],
      [60, tower(14, 13, '#5c4840', '#ffe9b0'), 24, 150, x => cityZone(x) !== 2],
      [55, tower(28, 9, '#6a5a48', '#ffcf80'), 32, 150, x => cityZone(x) === 1],
      [24, tower(9, 26, '#50454c', '#ff9f60'), 24, 150, x => cityZone(x) === 1],
      [
        170,
        [
          [cylinder(0.12, 0.45, 13, 8), 0x4e3828, 0, 6],
          [pine(12, 4.2), leafMat(frondTex, 0x2c5a40), 0, 2.2]
        ],
        20,
        150,
        x => cityZone(x) === 2
      ],
      [
        90,
        [
          [cylinder(0.22, 0.5, 6, 9), 0x5a4030, 0, 2.8],
          [canopy(3.9, 60), leafMat(leafTex, 0x3f7a4a), 0, 7]
        ],
        20,
        150,
        x => cityZone(x) === 2
      ],
      [40, [[boulder(2.4), 0x6a6a72, 0, 0.5]], 20, 150, x => cityZone(x) === 2]
    ],
    side: [
      [14, 1.2, streetLamp(0xffe2a0)],
      [9, 12, tower(15, 17, '#4b4258', '#ffd890'), i => cityZone(track.points[i].x) === 0],
      [21, 13, tower(16, 30, '#39465c', '#bfe4ff'), i => cityZone(track.points[i].x) === 0],
      [13, 15.5, tower(26, 8, '#6a5a48', '#ffcf80'), i => cityZone(track.points[i].x) === 1],
      [
        7,
        8,
        [
          [cylinder(0.12, 0.45, 13, 8), 0x4e3828, 0, 6],
          [pine(12, 4.2), leafMat(frondTex, 0x2c5a40), 0, 2.2]
        ],
        i => cityZone(track.points[i].x) === 2
      ]
    ],
    pts: route([
      [-40, 270],
      [140, 270, 38],
      [140, -130, 38],
      [250, -130, 38],
      [250, -290, 40],
      [430, -290, 42],
      [430, 0, 40],
      [45, 0, 28],
      [45, -70, 28],
      [-45, -70, 28],
      [-45, 0, 28],
      [-300, 0, 38],
      [-300, 110, 36],
      [-440, 110, 38],
      [-440, -160, 50],
      [-330, -280, 55],
      [-140, -280, 40],
      [-140, 150, 36],
      [-210, 220, 40],
      [-140, 270, 20]
    ]),
    fork: [
      {
        a: [98, 0],
        b: [-98, 0],
        half: 4.6,
        wall: 6.2,
        color: 0x4a4640,
        sign: 1,
        barrel: [[0.36, 2.4]],
        slow: [],
        side: [15, 9, tower(12, 13, '#5c4840', '#ffe9b0')]
      },
      {
        a: [-140, 110],
        b: [-60, 270],
        via: [
          [-139, 195],
          [-126, 245],
          [-100, 266]
        ],
        half: 4.6,
        wall: 6.2,
        color: 0x4a4640,
        sign: 1,
        barrel: [[0.62, 2.4]],
        box: [[0.8, 0]],
        pad: [[0.36, 0]],
        slow: [],
        side: [15, 9, tower(12, 13, '#5c4840', '#ffe9b0')]
      },
      {
        open: 1,
        a: [140, -60],
        b: [375, -290],
        via: [
          [159, -167],
          [219, -281],
          [251, -296],
          [282, -295]
        ],
        half: 7,
        wall: 9,
        color: 0x55504a,
        sign: 1,
        barrel: [
          [0.3, 4],
          [0.7, -4]
        ],
        box: [[0.5, 0]],
        pad: [],
        slow: [],
        side: [10, 12.5, tower(20, 8, '#6a5a48', '#ffcf80')]
      }
    ],
    put: {
      box: [
        [0.075, -4],
        [0.235, 4],
        [0.482, -4],
        [0.64, 4],
        [0.85, -4]
      ],
      barrel: [
        [0.12, 6],
        [0.3, -6],
        [0.7, 6],
        [0.93, -6]
      ],
      jump: [
        [0.27, 0],
        [0.79, 4]
      ],
      pad: [
        [0.05, 4],
        [0.21, -5],
        [0.36, 4],
        [0.62, -4],
        [0.8, -5],
        [0.965, 4]
      ],
      slow: [
        [0.1, -4],
        [0.255, 5],
        [0.4, 4],
        [0.6, 4],
        [0.74, -5],
        [0.9, 4]
      ]
    }
  },
  {
    name: 'Sahil Yolu',
    tag: 'uzun sahil: kumsal, kasaba ve kayalık bölgeler; iki kısa yol, bir yan yol',
    laps: 2,
    k: 1.3,
    xf: [1.3, 1.25, 300, 0],
    half: 13,
    wall: 17,
    grip: 6,
    sky: 0xb4dcf0,
    zen: 0x2a78c8,
    cloud: 0.5,
    dir: [0.55, 0.62, -0.5],
    exp: 0.8,
    hemi: [0xdcecff, 0x9a8a62, 0.25],
    sun: [0xfff0d2, 2.5],
    sea: true,
    h: (x, z) =>
      2 +
      bank(x, z, -300, -240, -1, -1, 100) +
      bank(x, z, 190, -230, 1, -1, 110) +
      hill(x, z, -20, -90, 7, 75) -
      16 * smoothStep(x, 345, 400),
    tint: (h, x, z) =>
      x > 322 || h < 1 || (x < -375 && z > -30 && z < 130)
        ? [0.115, 0.55, 0.7]
        : x < -250 && z < 100
          ? [0.09, 0.2, 0.36]
          : z > 150
            ? [0.2, 0.28, 0.4]
            : [0.25, 0.45, 0.45],
    road: [0x66696c, 0x66696c],
    curb: 0x1596b8,
    wallColor: 0xf08a3c,
    slow: 0xecd08a,
    slowName: 'KUM!',
    deco: [
      [
        230,
        [
          [cylinder(0.22, 0.42, 9, 10), 0x8a6a48, 0, 4.2],
          [palm(), leafMat(frondTex, 0x6fa04a), 0, 8.7]
        ],
        26,
        150,
        (x, z) => coastZone(x, z) !== 2
      ],
      [
        130,
        [
          [new THREE.BoxGeometry(9, 6, 9), houseMat(), 0, 2.6],
          [new THREE.ConeGeometry(7.4, 3.4, 4).rotateY(Math.PI / 4), 0xb0522f, 0, 7.3]
        ],
        25,
        150,
        (x, z) => coastZone(x, z) === 1
      ],
      [50, [[boulder(2.2), 0x9a9288, 0, 0.5]], 24],
      [110, [[boulder(3.4), 0x8a8478, 0, 0.9]], 24, 150, (x, z) => coastZone(x, z) === 2],
      [
        90,
        [
          [cylinder(0.12, 0.45, 13, 8), 0x4e3828, 0, 6],
          [pine(12, 4.2), leafMat(frondTex, 0x3f6a44), 0, 2.2]
        ],
        22,
        150,
        (x, z) => coastZone(x, z) === 2
      ]
    ],
    side: [
      [
        5,
        6.5,
        [
          [new THREE.BoxGeometry(9, 6, 9), houseMat(), 0, 2.6],
          [new THREE.ConeGeometry(7.4, 3.4, 4).rotateY(Math.PI / 4), 0xb0522f, 0, 7.3]
        ],
        i => track.narrowing[i] > 1
      ],
      [
        11,
        3,
        [
          [cylinder(0.22, 0.42, 9, 10), 0x8a6a48, 0, 4.2],
          [palm(), leafMat(frondTex, 0x7cab50), 0, 8.7]
        ]
      ]
    ],
    pts: route([
      [300, -20],
      [300, 340, 95],
      [70, 340, 42],
      [70, 235, 42],
      [-90, 235, 42],
      [-90, 340, 42],
      [-400, 340, 80],
      [-400, 140, 60],
      [-280, 50, 38],
      [-400, -40, 60],
      [-400, -340, 100],
      [-100, -340, 60],
      [-100, -90, 48],
      [60, -90, 48],
      [60, -340, 60],
      [300, -340, 110]
    ]),
    narrow: [-112, 92, 215, 330, 4],
    fork: [
      {
        a: [-400, 182],
        b: [-400, -82],
        half: 5,
        wall: 7,
        color: 0xd8bc80,
        dirt: 1,
        sign: 1,
        barrel: [[0.5, -2.6]],
        slow: [],
        side: [
          10,
          4,
          [
            [cylinder(0.22, 0.42, 9, 10), 0x8a6a48, 0, 4.2],
            [palm(), leafMat(frondTex, 0x6fa04a), 0, 8.7]
          ]
        ]
      },
      {
        a: [120, 340],
        b: [-140, 340],
        via: [[0, 372]],
        half: 5,
        wall: 7,
        color: 0xd8bc80,
        dirt: 1,
        sign: 1,
        barrel: [[0.5, 2.6]],
        box: [[0.4, 0]],
        slow: [],
        side: [
          10,
          4,
          [
            [cylinder(0.22, 0.42, 9, 10), 0x8a6a48, 0, 4.2],
            [palm(), leafMat(frondTex, 0x6fa04a), 0, 8.7]
          ]
        ]
      },
      {
        open: 1,
        a: [-400, -170],
        b: [-215, -340],
        via: [
          [-413, -305],
          [-343, -362],
          [-298, -355]
        ],
        half: 7,
        wall: 9,
        color: 0xb0a48c,
        dirt: 1,
        sign: 1,
        barrel: [[0.35, 4]],
        box: [[0.5, 0]],
        pad: [
          [0.22, 0],
          [0.68, 0]
        ],
        slow: [],
        side: [9, 5, [[boulder(2.6), 0x8a8478, 0, 0.6]]]
      }
    ],
    put: {
      box: [
        [0.07, -5],
        [0.27, 3],
        [0.42, 5],
        [0.68, -5],
        [0.86, 5]
      ],
      barrel: [
        [0.12, 7],
        [0.3, -4],
        [0.6, 7],
        [0.76, -7],
        [0.9, 7]
      ],
      jump: [
        [0.095, 6],
        [0.635, 0]
      ],
      pad: [
        [0.04, 5],
        [0.2, -5],
        [0.4, -5],
        [0.58, 5],
        [0.82, -5],
        [0.97, -5]
      ],
      slow: [
        [0.055, -6],
        [0.16, 5],
        [0.33, 4],
        [0.65, -5],
        [0.79, 5],
        [0.94, 6]
      ]
    }
  },
  {
    name: 'Kanyon Atlayışı',
    tag: 'kızıl vadi, sonbahar ormanı ve çam dağı; turda 6 uçurum, iki kısa yol, bir yan yol',
    laps: 2,
    k: 1.2,
    xf: [1.45, 1, 0, 0],
    canyons: [83.82, -198.53],
    half: 11,
    wall: 14.5,
    grip: 5.4,
    sky: 0xf0c394,
    zen: 0x4a76ae,
    cloud: 0.55,
    dir: [-0.75, 0.36, -0.45],
    exp: 0.82,
    hemi: [0xffe8d0, 0x7a5c40, 0.25],
    sun: [0xffc080, 2.7],
    h(x, z) {
      let y =
        3 * Math.sin(x * 0.013 + 1) * Math.cos(z * 0.015) +
        hill(x, z, 80, 290, 21, 82) +
        hill(x, z, -40, -375, 16, 70) +
        hill(x, z, -330, 350, 13, 75);
      for (const c of this.canyons) y += 2.4 * (1 - smoothStep(Math.abs(z - c), 13.2, 31));
      return y;
    },
    tint: (h, x) => {
      if (h < -6) return [0.05, 0.4, 0.34];
      const z = canyonZoneAtU(x);
      return z === 0
        ? [0.04 + 0.02 * Math.sin(h), 0.55, 0.34]
        : z === 2
          ? [0.27, 0.22, 0.3]
          : [0.1 + 0.05 * Math.sin(h), 0.45, 0.38];
    },
    road: [0x716d69, 0x716d69],
    curb: 0xb8402c,
    wallColor: 0x8a5a34,
    slow: 0x5a3a20,
    slowName: 'ÇAMUR!',
    deco: [
      [
        270,
        [
          [cylinder(0.22, 0.5, 6, 9), 0x5a4030, 0, 2.8],
          [canopy(3.9, 60), leafMat(leafTex, 0xe08a34), 0, 7]
        ],
        20,
        150,
        x => canyonZone(x) === 1
      ],
      [
        230,
        [
          [cylinder(0.22, 0.5, 6, 9), 0x5a4030, 0, 2.8],
          [canopy(3.6, 56), leafMat(leafTex, 0xcc4a26), 0, 6.7]
        ],
        20,
        150,
        x => canyonZone(x) !== 2
      ],
      [
        210,
        [
          [cylinder(0.12, 0.45, 13, 8), 0x4e3828, 0, 6],
          [pine(12, 4.2), leafMat(frondTex, 0x4d7048), 0, 2.2]
        ],
        20,
        150,
        x => canyonZone(x) === 2
      ],
      [120, [[boulder(3.2), 0x9a8878, 0, 0.8]], 20, 150, x => canyonZone(x) !== 2],
      [140, [[boulder(4.2), 0xa0654a, 0, 1.1]], 20, 150, x => canyonZone(x) === 0],
      [16, [[peak(78, 96), stdMat({ vertexColors: true, flatShading: false, roughness: 1 }), 0, 36]], 170, 320]
    ],
    pts: route([
      [-400, -60],
      [-400, 345, 62],
      [-255, 345, 62],
      [-255, -70, 43],
      [-166, -70, 43],
      [-166, 235, 45],
      [-20, 235, 45],
      [-20, 345, 45],
      [180, 345, 50],
      [180, 215, 45],
      [385, 215, 37],
      [385, -40, 37],
      [310, -40, 37],
      [310, -385, 60],
      [120, -385, 50],
      [120, -280, 45],
      [-60, -280, 45],
      [-60, -385, 50],
      [-400, -385, 62]
    ]),
    fork: [
      {
        a: [262, 215],
        b: [310, -108],
        via: [
          [288, 209],
          [304, 193],
          [310, 170],
          [310, 130],
          [310, 60],
          [310, 0],
          [310, -50]
        ],
        half: 4.4,
        wall: 6.4,
        color: 0x8a5f3c,
        dirt: 1,
        sign: 1,
        barrel: [[0.24, -2.4]],
        slow: [],
        side: [12, 5, [[boulder(2.4), 0x9a8878, 0, 0.5]]]
      },
      {
        a: [160, -385],
        b: [-100, -385],
        via: [],
        half: 4.4,
        wall: 6.4,
        color: 0x8a5f3c,
        dirt: 1,
        sign: 1,
        barrel: [[0.5, 2.4]],
        box: [[0.4, 0]],
        slow: [],
        side: [12, 5, [[boulder(2.4), 0x9a8878, 0, 0.5]]]
      },
      {
        open: 1,
        a: [-235, -385],
        b: [-400, -262],
        via: [
          [-370, -428],
          [-399, -390],
          [-401, -340]
        ],
        half: 7,
        wall: 9,
        color: 0xa0583a,
        dirt: 1,
        sign: 1,
        barrel: [[0.35, 4]],
        box: [[0.5, 0]],
        pad: [
          [0.22, 0],
          [0.7, 0]
        ],
        slow: [],
        side: [9, 5, [[boulder(2.8), 0xa0654a, 0, 0.7]]]
      }
    ],
    put: {
      box: [
        [0.145, 4],
        [0.345, -4],
        [0.52, 4],
        [0.79, -4],
        [0.9, 4]
      ],
      barrel: [
        [0.13, -6],
        [0.37, 6],
        [0.545, -6],
        [0.735, 6],
        [0.86, 6]
      ],
      jump: [],
      pad: [],
      slow: [
        [0.16, -4],
        [0.31, 5],
        [0.42, -5],
        [0.6, 5],
        [0.76, 4],
        [0.885, -4]
      ]
    }
  }
];

track.info = MAPS[0];
