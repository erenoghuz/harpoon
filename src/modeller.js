// ---------- Arabalar ----------
// Güçler: top = son hız, acc = hızlanma, turn = viraj, hp = can, mass = ağırlık, off = çim/çamur direnci, drift = drift dolumu
// Karakterler: Ponto çevik (en iyi viraj, en düşük son hız), Leo 26 hız makinesi (en yüksek son hız ve hızlanma, orta viraj, en kötü dayanıklılık), Siesta dengeli, Kilo V6 ağır (Siesta ile aynı hızda, virajı bir çizgi düşük, dayanıklılığı bir çizgi yüksek).
// Farklar oyunda küçültülmüştür, yoksa zayıf araba yarışamaz. Her arabanın bars toplamı eşit olmalı (14)
// body / cab kesitleri: [z, alt y, üst y, yarım genişlik, üst yarım genişlik]
const MODELS = [
  {
    name: 'Ponto',
    plate: '34 PNT 99',
    bars: [3, 5, 3, 3],
    pro: 'Hafif ve çevik: virajda en iyi, yol dışında en az yavaşlayan araba',
    con: 'Düz yolda son hızı en düşük araba',
    yet: 'KOÇBAŞI',
    yetText: 'kısa süre öne atılır, vurduğunu ezer',
    top: 0.99,
    acc: 1.04,
    turn: 1.1,
    hp: 105,
    mass: 0.92,
    off: 1.35,
    drift: 1,
    eng: { cyl: 4, f: [126, 480, 1650], rough: 0.26, uneven: 0.02, rasp: 0.46, vol: 0.26 },
    front: 0.9,
    rear: 0.9,
    body: [
      [2.23, 0.28, 0.62, 0.74, 0.64],
      [2.1, 0.21, 0.78, 0.92, 0.8],
      [1.75, 0.2, 0.92, 0.99, 0.86],
      [0.95, 0.21, 1.09, 1, 0.9],
      [-1.75, 0.25, 1.2, 1, 0.9],
      [-2.04, 0.29, 1.17, 0.96, 0.87],
      [-2.14, 0.35, 1.1, 0.91, 0.84]
    ],
    cab: [
      [1.12, 1.01, 1.05, 0.87, 0.83],
      [0.16, 1.05, 1.66, 0.92, 0.74],
      [-0.6, 1.1, 1.7, 0.93, 0.73],
      [-1.72, 1.15, 1.64, 0.92, 0.73],
      [-2.08, 1.15, 1.22, 0.87, 0.81]
    ],
    roof: [0.16, -1.74],
    doors: [[0.72, -0.6]],
    hood: [1.9, 3.71],
    bump: -1,
    bumpH: 0.5,
    pillar: -0.6,
    rearWin: [-1.4, -1.5],
    ant: [0.2, -0.5],
    plateY: [0.45, 0.66, 0.09],
    pipes: [[-0.55, 0.3]],
    rim: [6, 0.075, 0.02],
    mould: 1,
    extra(k) {
      const eye = (a, b) => [a, 0.5 + (b - 0.5) * (1 - a * 0.72) * Math.min(1, 0.55 + a * 4)],
        BLK = 0x0b0d10;
      // köşeli, geriye sivrilen farlar
      k.pair(s => {
        k.patch(2.17, 1.55, 2.3, 3.72, s, 0.012, k.GLASS, eye, 16, 6);
        k.patch(2.15, 1.72, 2.5, 3.55, s, 0.02, k.LAMP, eye, 14, 6);
        k.patch(1.7, 1.56, 2.72, 3.2, s, 0.021, k.AMBER, null, 5, 3);
      });
      // ince üst ızgara
      const m = k.blob(0.5, 0.05, 0.05, 0x07090b, 0, 0.565, 2.235),
        b = [m];
      k.box(0.8, 0.011, 0.03, 0x5a6068, 0, 0.565, 2.28);
      b.push(k.blob(0.56, 0.06, 0.06, 0x07090b, 0, 0.315, 2.27));
      for (const y of [-0.02, 0.02]) k.box(0.96, 0.01, 0.03, 0x5a6068, 0, 0.315 + y, 2.318);
      k.disc(0.055, k.SILVER, 0, 0.675, 2.235);
      k.pair(s => {
        k.blob(0.085, 0.07, 0.05, k.SILVER, s * 0.7, 0.39, 2.235);
        k.blob(0.068, 0.055, 0.05, k.LAMP, s * 0.7, 0.39, 2.249);
      });
      // arka camın iki yanında dikey stoplar
      k.pair(s => {
        const t = [
          k.box(0.115, 0.44, 0.07, 0, s * 0.765, 1.4, -1.915, 0.55),
          k.box(0.12, 0.09, 0.075, k.AMBER, s * 0.8, 1.215, -2.03, 0.55),
          k.box(0.12, 0.06, 0.075, 0xdfe6ea, s * 0.815, 1.13, -2.075, 0.55)
        ];
        k.tail(t[0]);
        t.forEach(q => {
          q.rotation.z = s * 0.2;
        });
      });
      b.push(k.box(1.26, 0.04, 0.26, k.PAINT, 0, 1.67, -1.82, -0.12));
      k.box(0.36, 0.026, 0.02, 0xc01818, 0, 1.655, -1.955);
      k.box(1.3, 0.012, 0.02, BLK, 0, 0.62, -2.18);
      k.pair(s => k.box(0.012, 0.46, 0.02, BLK, s * 0.66, 0.85, -2.175));
      k.box(1.2, 0.05, 0.04, BLK, 0, 0.5, -2.18);
      k.disc(0.055, k.SILVER, 0, 1.0, -2.18);
      k.box(0.24, 0.03, 0.012, k.SILVER, 0.42, 0.95, -2.18);
      k.pipe(-0.55, 0.3, 0.06);
      return b;
    }
  },
  {
    name: 'Leo 26',
    plate: '34 LEO 26',
    bars: [5, 3, 5, 1],
    pro: 'Hız makinesi: son hızı ve hızlanması en yüksek araba',
    con: 'En dayanıksız araba: çabuk parçalanır',
    yet: 'YANA SIÇRAMA',
    yetText: 'yön tuşuna doğru atılır, rakibi duvara iter',
    top: 1.055,
    acc: 1.22,
    turn: 0.95,
    hp: 78,
    mass: 0.95,
    off: 0.9,
    drift: 1,
    eng: { cyl: 4, f: [142, 610, 2100], rough: 0.16, uneven: 0, rasp: 0.34, vol: 0.25 },
    front: 0.9,
    rear: 0.9,
    body: [
      [2.27, 0.34, 0.55, 0.66, 0.58],
      [2.12, 0.24, 0.7, 0.88, 0.76],
      [1.75, 0.22, 0.86, 0.98, 0.84],
      [0.85, 0.22, 1.08, 1, 0.9],
      [-1.8, 0.26, 1.19, 1, 0.9],
      [-2.12, 0.34, 1.13, 0.9, 0.82]
    ],
    cab: [
      [1.05, 1, 1.04, 0.86, 0.82],
      [0.1, 1.04, 1.64, 0.92, 0.72],
      [-0.6, 1.1, 1.69, 0.93, 0.71],
      [-1.55, 1.14, 1.6, 0.92, 0.69],
      [-2.04, 1.14, 1.2, 0.84, 0.78]
    ],
    roof: [0.1, -1.6],
    doors: [[0.72, -0.62]],
    hood: [1.9, 3.71],
    bump: -1,
    bumpH: 0.5,
    pillar: -0.62,
    rearWin: [-1.4, -1.5],
    ant: [-1.3, -0.7],
    plateY: [0.47, 0.7, 0.09],
    pipes: [[-0.5, 0.32]],
    rim: [5, 0.12, 0.03],
    extra(k) {
      const eye = (a, b) => [
        a,
        0.5 + (b - 0.5) * Math.sin(Math.min(1, 0.28 + a * 1.1) * Math.PI) ** 0.7 * (1 - a * 0.25)
      ];
      k.pair(s => {
        k.patch(2.2, 1.66, 2.5, 3.75, s, 0.012, k.GLASS, eye, 14, 6);
        k.patch(2.18, 1.78, 2.68, 3.55, s, 0.02, k.LAMP, eye, 12, 6);
        k.patch(1.8, 1.69, 2.75, 3.45, s, 0.021, k.AMBER, null, 5, 3);
      });
      const m = k.blob(0.56, 0.1, 0.06, 0x07090b, 0, 0.4, 2.3);
      for (const y of [-0.035, 0.02]) k.box(1, 0.012, 0.03, 0x5a6068, 0, 0.4 + y, 2.345);
      k.pair(s => {
        k.blob(0.11, 0.075, 0.05, k.SILVER, s * 0.7, 0.39, 2.2);
        k.blob(0.09, 0.06, 0.05, k.LAMP, s * 0.7, 0.39, 2.215);
      });
      k.box(0.5, 0.035, 0.03, 0x07090b, 0, 0.585, 2.325);
      k.disc(0.055, k.SILVER, 0, 0.665, 2.3);
      k.pair(s => {
        k.tail(k.blob(0.16, 0.22, 0.11, 0, s * 0.755, 1.0, -2.07));
        k.blob(0.085, 0.075, 0.04, k.AMBER, s * 0.75, 1.06, -2.17);
        k.blob(0.06, 0.05, 0.03, 0xdfe6ea, s * 0.75, 0.92, -2.175);
      });
      const sp = k.box(1.34, 0.045, 0.34, k.PAINT, 0, 1.645, -1.74, -0.12);
      k.box(0.4, 0.03, 0.02, 0xc01818, 0, 1.63, -1.915);
      k.box(1.16, 0.012, 0.02, 0x0b0d10, 0, 0.64, -2.175);
      k.pair(s => k.box(0.012, 0.44, 0.02, 0x0b0d10, s * 0.57, 0.86, -2.17));
      k.box(0.62, 0.035, 0.03, 0x0b0d10, 0, 0.81, -2.185);
      k.pipe(-0.5, 0.32, 0.06);
      k.disc(0.055, k.SILVER, 0, 0.97, -2.18);
      k.box(0.16, 0.035, 0.012, k.SILVER, 0.4, 0.93, -2.19);
      return [m, sp];
    }
  },
  {
    name: 'Kilo V6',
    plate: '34 KL 006',
    bars: [4, 3, 3, 4],
    pro: 'Sağlam ve ağır: en dayanıklı araba, çarpışmada az savrulur',
    con: 'Virajda Siesta kadar iyi değil',
    yet: 'GÖRÜNMEZLİK',
    yetText: '2,5 sn görünmez olur, ona dokunulamaz',
    top: 1.012,
    acc: 1.04,
    turn: 0.95,
    hp: 118,
    mass: 1.25,
    off: 1.15,
    drift: 1.1,
    eng: { cyl: 6, f: [96, 350, 1250], rough: 0.34, uneven: 0.09, rasp: 0.3, vol: 0.33 },
    front: 0.92,
    rear: 1.03,
    body: [
      [2.24, 0.24, 0.6, 0.8, 0.7],
      [2.06, 0.17, 0.8, 0.98, 0.82],
      [1, 0.19, 1.05, 1.02, 0.88],
      [-0.35, 0.19, 1.1, 0.98, 0.9],
      [-0.9, 0.19, 1.14, 1.12, 0.92],
      [-1.8, 0.2, 1.16, 1.14, 0.92],
      [-2.14, 0.26, 1.1, 1.02, 0.88]
    ],
    cab: [
      [1, 1, 1.04, 0.86, 0.84],
      [0.2, 1.04, 1.68, 0.92, 0.74],
      [-1.55, 1.1, 1.66, 0.92, 0.74],
      [-2.05, 1.1, 1.17, 0.85, 0.82]
    ],
    roof: [0.2, -1.6],
    doors: [[0.72, -0.6]],
    hood: [1.88, 3.71],
    bump: -1,
    bumpH: 0.5,
    pillar: -0.6,
    rearWin: [-1.36, -1.46],
    ant: [-1.35, -0.7],
    plateY: [0.47, 0.7, 0.09],
    pipes: [
      [-0.14, 0.38],
      [0.14, 0.38]
    ],
    rim: [10, 0.05, 0.02],
    flare: 0.04,
    wide: 0.03,
    extra(k) {
      const eye = (a, b) => [a, 0.5 + (b - 0.5) * Math.sin(Math.min(1, 0.35 + a * 0.75) * Math.PI) ** 0.6];
      k.pair(s => {
        k.patch(2.17, 1.74, 2.3, 3.8, s, 0.012, k.GLASS, eye, 14, 6);
        k.patch(2.155, 1.84, 2.5, 3.6, s, 0.02, k.LAMP, eye, 12, 6);
        k.blob(0.2, 0.1, 0.05, k.GLASS, s * 0.56, 0.56, 2.2, 0, s * 0.12);
        k.blob(0.15, 0.07, 0.05, k.LAMP, s * 0.56, 0.56, 2.22, 0, s * 0.12);
      });
      const b = [k.box(1.05, 0.2, 0.06, 0x07090b, 0, 0.32, 2.29)];
      for (const y of [-0.05, 0.0, 0.05]) k.box(1, 0.012, 0.03, 0x5a6068, 0, 0.32 + y, 2.325);
      k.pair(s => {
        b.push(k.box(0.28, 0.18, 0.08, 0x07090b, s * 0.76, 0.34, 2.2, 0, s * 0.35));
        k.disc(0.055, k.LAMP, s * 0.73, 0.35, 2.265);
      });
      k.pair(s => k.box(0.24, 0.05, 0.04, 0x07090b, s * 0.2, 0.6, 2.27));
      k.disc(0.055, k.SILVER, 0, 0.62, 2.28);
      k.pair(s => {
        k.patch(-0.62, -0.84, 1.1, 2.6, s, 0.016, 0x07090b, null, 6, 6);
        for (const u of [1.45, 1.85, 2.25]) k.patch(-0.63, -0.83, u, u + 0.07, s, 0.03, 0x5a6068, null, 3, 1);
      });
      k.pair(s => {
        k.tail(k.blob(0.18, 0.19, 0.08, 0, s * 0.77, 0.99, -2.11));
        k.blob(0.07, 0.07, 0.04, k.AMBER, s * 0.7, 0.98, -2.185);
      });
      b.push(k.box(1.46, 0.045, 0.4, k.PAINT, 0, 1.76, -1.8, -0.1));
      k.pair(s => b.push(k.box(0.04, 0.13, 0.22, k.PAINT, s * 0.55, 1.69, -1.74)));
      k.box(0.9, 0.16, 0.06, 0x07090b, 0, 0.38, -2.2);
      for (const x of [-0.36, -0.24, 0.24, 0.36]) k.box(0.015, 0.15, 0.1, 0x5a6068, x, 0.38, -2.22);
      k.box(1.2, 0.012, 0.02, 0x0b0d10, 0, 0.63, -2.19);
      k.pair(s => k.box(0.012, 0.44, 0.02, 0x0b0d10, s * 0.56, 0.85, -2.185));
      k.pipe(-0.14, 0.38, 0.085);
      k.pipe(0.14, 0.38, 0.085);
      k.disc(0.055, k.SILVER, 0, 0.97, -2.195);
      k.box(0.14, 0.045, 0.012, k.SILVER, 0.4, 0.93, -2.205);
      return b;
    }
  },
  {
    name: 'Siesta',
    plate: '34 SST 34',
    bars: [4, 4, 3, 3],
    pro: 'Ralli ruhlu ve dengeli: zayıf yanı yok, yol dışında az yavaşlar',
    con: 'Hiçbir özelliği en iyisi değil',
    top: 1.012,
    acc: 1.04,
    turn: 1.02,
    hp: 105,
    mass: 1.08,
    off: 1.15,
    drift: 1.1,
    eng: { cyl: 4, f: [150, 560, 1900], rough: 0.22, uneven: 0.03, rasp: 0.42, vol: 0.26 },
    front: 0.9,
    rear: 0.9,
    body: [
      [2.2, 0.25, 0.7, 0.8, 0.7],
      [2.07, 0.19, 0.85, 0.95, 0.84],
      [1.7, 0.19, 0.97, 1, 0.88],
      [0.95, 0.2, 1.1, 1.01, 0.91],
      [-1.75, 0.23, 1.21, 1.02, 0.9],
      [-2.02, 0.26, 1.18, 0.97, 0.86],
      [-2.13, 0.32, 1.13, 0.9, 0.82]
    ],
    cab: [
      [1.14, 1.02, 1.06, 0.87, 0.83],
      [0.2, 1.06, 1.66, 0.93, 0.74],
      [-0.55, 1.11, 1.71, 0.94, 0.72],
      [-1.6, 1.16, 1.62, 0.92, 0.7],
      [-2.03, 1.16, 1.24, 0.86, 0.79]
    ],
    roof: [0.2, -1.64],
    doors: [
      [0.72, -0.32],
      [-0.34, -0.84]
    ],
    hood: [1.88, 3.71],
    bump: -1,
    bumpH: 0.5,
    pillar: -0.33,
    rearWin: [-1.44, -1.53],
    ant: [-1.36, -0.7],
    plateY: [0.34, 0.76, 0.09],
    pipes: [
      [-0.62, 0.3],
      [-0.46, 0.3]
    ],
    rim: [10, 0.055, 0.03],
    flare: 0.036,
    wide: 0.015,
    extra(k) {
      const eye = (a, b) => [
          a,
          0.5 + (b - 0.5) * Math.sin(Math.min(1, 0.34 + a * 0.85) * Math.PI) ** 0.6 * (1 - a * 0.2)
        ],
        BLK = 0x0b0d10;
      // geriye çekik iri farlar
      k.pair(s => {
        k.patch(2.14, 1.5, 2.35, 3.8, s, 0.012, k.GLASS, eye, 18, 7);
        k.patch(2.12, 1.8, 2.6, 3.62, s, 0.02, k.LAMP, eye, 14, 6);
        k.patch(1.78, 1.58, 2.7, 3.35, s, 0.021, k.AMBER, null, 5, 3);
      });
      // geniş petek ızgara
      const m = k.blob(0.6, 0.115, 0.07, 0x07090b, 0, 0.53, 2.25),
        b = [m];
      for (const y of [-0.055, -0.018, 0.018, 0.055])
        k.box(1.08 - Math.abs(y) * 5, 0.011, 0.03, 0x5a6068, 0, 0.53 + y, 2.308);
      k.disc(0.055, k.SILVER, 0, 0.69, 2.255);
      k.pair(s => {
        b.push(k.box(0.25, 0.17, 0.08, 0x07090b, s * 0.76, 0.37, 2.17, 0, s * 0.38));
        k.disc(0.05, k.SILVER, s * 0.74, 0.38, 2.225);
        k.disc(0.04, k.LAMP, s * 0.74, 0.38, 2.235);
      });
      // ön dudak, yan etek
      b.push(k.blob(0.66, 0.035, 0.12, BLK, 0, 0.215, 2.2));
      k.pair(s => k.patch(0.86, -0.84, 0.3, 0.62, s, 0.03, BLK, null, 14, 2));
      k.pair(s => {
        k.tail(k.blob(0.12, 0.25, 0.1, 0, s * 0.8, 1.03, -2.05));
        k.blob(0.055, 0.065, 0.04, k.AMBER, s * 0.79, 1.11, -2.142);
        k.blob(0.05, 0.045, 0.03, 0xdfe6ea, s * 0.79, 0.96, -2.148);
      });
      // tavan kanadı
      b.push(k.box(1.38, 0.05, 0.38, k.PAINT, 0, 1.665, -1.8, -0.12));
      k.pair(s => b.push(k.box(0.035, 0.16, 0.34, BLK, s * 0.69, 1.63, -1.8, -0.12)));
      k.box(0.4, 0.028, 0.02, 0xc01818, 0, 1.64, -1.99);
      k.box(1.16, 0.17, 0.07, BLK, 0, 0.33, -2.17);
      for (const x of [-0.24, 0, 0.24]) k.box(0.018, 0.15, 0.1, 0x5a6068, x + 0.12, 0.32, -2.19);
      k.pair(s => k.box(0.15, 0.04, 0.03, 0xc01818, s * 0.7, 0.5, -2.155));
      k.box(1.2, 0.012, 0.02, BLK, 0, 0.63, -2.185);
      k.pair(s => k.box(0.012, 0.44, 0.02, BLK, s * 0.59, 0.86, -2.18));
      k.box(0.62, 0.03, 0.03, BLK, 0, 0.875, -2.195);
      k.pipe(-0.62, 0.3, 0.065);
      k.pipe(-0.46, 0.3, 0.065);
      k.disc(0.055, k.SILVER, 0, 0.99, -2.18);
      k.box(0.17, 0.03, 0.012, k.SILVER, 0.4, 0.95, -2.198);
      return b;
    }
  }
];

const COLORS = [
  [0xd8281e, '#ff6a55'],
  [0x1668e0, '#5cb4ff'],
  [0xf4f6f8, '#ffffff'],
  [0xf2bd12, '#ffd94a'],
  [0x1f9d4c, '#63dc8a'],
  [0xf0701a, '#ffa05a'],
  [0x23408f, '#8fa9ff'],
  [0x3a3f46, '#c3cad2']
];
