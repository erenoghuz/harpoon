// ---------- Dokular (hepsi kodla üretilir) ----------
function canvasTex(k, srgb = true, rep = false) {
  const t = new THREE.CanvasTexture(k);
  if (srgb) t.encoding = THREE.sRGBEncoding;
  if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = ANISOTROPY;
  return t;
}

// kenarları birleşen gürültü, 0-1
function tileNoise(n, f0, oct = 5, gain = 0.5) {
  const out = new Float32Array(n * n);
  let amp = 1,
    sum = 0;
  for (let o = 0, f = f0; o < oct && f <= n; o++, f *= 2, amp *= gain) {
    const g = Float32Array.from({ length: f * f }, Math.random),
      s = f / n;
    sum += amp;
    for (let y = 0; y < n; y++) {
      const v = y * s,
        j = v | 0,
        b = v - j,
        w = b * b * (3 - 2 * b),
        j1 = (j + 1) % f;
      for (let x = 0; x < n; x++) {
        const u = x * s,
          i = u | 0,
          a = u - i,
          q = a * a * (3 - 2 * a),
          i1 = (i + 1) % f,
          p = g[j * f + i],
          r = g[j1 * f + i];
        out[y * n + x] += amp * ((p + (g[j * f + i1] - p) * q) * (1 - w) + (r + (g[j1 * f + i1] - r) * q) * w);
      }
    }
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

const makeCanvas = (w, h = w) => {
  const k = document.createElement('canvas');
  k.width = w;
  k.height = h;
  return [k, k.getContext('2d')];
};

function pixelCanvas(n, f) {
  const [k, g] = makeCanvas(n),
    d = g.createImageData(n, n);
  for (let i = 0; i < n * n; i++) {
    const c = f(i % n, (i / n) | 0, i);
    d.data[i * 4] = c[0];
    d.data[i * 4 + 1] = c[1];
    d.data[i * 4 + 2] = c[2];
    d.data[i * 4 + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return k;
}

function normalTex(h, n, str) {
  return canvasTex(
    pixelCanvas(n, (x, y) => {
      const a = h[y * n + ((x + 1) % n)] - h[y * n + ((x + n - 1) % n)],
        b = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x],
        u = -a * str,
        v = b * str,
        l = Math.hypot(u, v, 1);
      return [127 + (127 * u) / l, 127 + (127 * v) / l, 127 + 127 / l];
    }),
    false,
    true
  );
}

// saydam kenarlı doku (yaprak, çimen)
function cutTex(k, avg) {
  const w = k.width,
    h = k.height,
    d = k.getContext('2d').getImageData(0, 0, w, h).data,
    a = new Uint8Array(d.length);
  for (let i = 0; i < d.length; i += 4) {
    const on = d[i + 3] > 20;
    for (let q = 0; q < 3; q++) a[i + q] = on ? d[i + q] : avg;
    a[i + 3] = d[i + 3];
  }
  const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat);
  t.encoding = THREE.sRGBEncoding;
  t.flipY = true;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

const TEX = {};

{
  const n = 1024,
    big1 = tileNoise(n, 4, 5),
    fine = tileNoise(n, 256, 2, 0.7);
  const road = pixelCanvas(n, (x, y, i) => {
    const u = x / n,
      lane =
        Math.exp(-(((Math.abs(u - 0.5) - 0.16) / 0.035) ** 2)) + Math.exp(-(((Math.abs(u - 0.5) - 0.33) / 0.035) ** 2));
    const v = 205 + (big1[i] - 0.5) * 90 + (fine[i] - 0.5) * 95 + (Math.random() - 0.5) * 34 - lane * 26;
    return [v, v, v];
  });
  const g = road.getContext('2d');
  g.lineCap = 'round';
  for (let q = 0; q < 9; q++) {
    let x = Math.random() * n,
      y = 120 + Math.random() * 700,
      a = Math.random() * 6;
    g.strokeStyle = 'rgba(40,40,42,.55)';
    g.lineWidth = 1 + Math.random() * 2;
    g.beginPath();
    g.moveTo(x, y);
    for (let s = 0; s < 14; s++) {
      a += (Math.random() - 0.5) * 1.2;
      x += Math.cos(a) * 14;
      y += Math.sin(a) * 9;
      g.lineTo(x, y);
    }
    g.stroke();
  }
  for (let q = 0; q < 3; q++) {
    g.fillStyle = 'rgba(50,50,54,.28)';
    g.fillRect(
      120 + Math.random() * 650,
      100 + Math.random() * 650,
      90 + Math.random() * 120,
      70 + Math.random() * 150
    );
  }
  g.fillStyle = 'rgba(255,255,255,.95)';
  g.fillRect(22, 0, 13, n);
  g.fillRect(n - 35, 0, 13, n);
  TEX.road = canvasTex(road, true, true);
  TEX.roadN = normalTex(fine, n, 2.2);
  const m = 512,
    b2 = tileNoise(m, 6, 6, 0.62),
    f2 = tileNoise(m, 128, 2, 0.8);
  TEX.grass = canvasTex(
    pixelCanvas(m, (x, y, i) => {
      const v = 150 + (b2[i] - 0.5) * 190 + (f2[i] - 0.5) * 120;
      return [v * 1.02, v, v * 0.86];
    }),
    true,
    true
  );
  TEX.grassN = normalTex(f2, m, 3);
  TEX.pave = canvasTex(
    pixelCanvas(m, (x, y, i) => {
      const e = x % 128 < 3 || y % 128 < 3 ? 80 : 0,
        v = 190 + (b2[i] - 0.5) * 90 + (f2[i] - 0.5) * 40 - e;
      return [v, v, v];
    }),
    true,
    true
  );
  TEX.wall = canvasTex(
    pixelCanvas(m, (x, y, i) => {
      const v = 215 + (b2[i] - 0.5) * 110 + (f2[i] - 0.5) * 40;
      return [v, v, v];
    }),
    true,
    true
  );
  const w = tileNoise(m, 8, 4, 0.5);
  TEX.water = normalTex(w, m, 9);
}

const softTex = (() => {
  const [k, g] = makeCanvas(128),
    r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.35, 'rgba(255,255,255,.55)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return canvasTex(k);
})();

const smokeTex = (() => {
  const [k, g] = makeCanvas(128);
  for (let i = 0; i < 26; i++) {
    const a = Math.random() * 7,
      d = Math.random() * 30,
      x = 64 + Math.cos(a) * d,
      y = 64 + Math.sin(a) * d,
      R = 14 + Math.random() * 18,
      r = g.createRadialGradient(x, y, 0, x, y, R),
      v = (200 + Math.random() * 55) | 0;
    r.addColorStop(0, `rgba(${v},${v},${v},.3)`);
    r.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  }
  return canvasTex(k);
})();

const leafTex = (() => {
  const [k, g] = makeCanvas(256);
  for (let i = 0; i < 190; i++) {
    const a = Math.random() * 7,
      d = Math.sqrt(Math.random()) * 108,
      v = (130 + Math.random() * 125) | 0;
    g.save();
    g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d);
    g.rotate(Math.random() * 7);
    g.fillStyle = `rgb(${v},${v},${(v * 0.92) | 0})`;
    g.beginPath();
    g.ellipse(0, 0, 13, 6, 0, 0, 7);
    g.fill();
    g.restore();
  }
  return cutTex(k, 190);
})();

const frondTex = (() => {
  const [k, g] = makeCanvas(128, 256);
  g.lineCap = 'round';
  for (let y = 252; y > 6; y -= 5) {
    const t = 1 - y / 256,
      L = 60 * Math.sin(Math.min(1, t * 1.5 + 0.25) * Math.PI * 0.5) * (1 - t * t * 0.75);
    for (const s of [-1, 1]) {
      const v = (140 + Math.random() * 110) | 0;
      g.strokeStyle = `rgb(${v},${v},${(v * 0.9) | 0})`;
      g.lineWidth = 4.2;
      g.beginPath();
      g.moveTo(64, y);
      g.lineTo(64 + s * L, y - 14 - L * 0.35);
      g.stroke();
    }
  }
  g.strokeStyle = '#b8b098';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(64, 256);
  g.lineTo(64, 8);
  g.stroke();
  return cutTex(k, 190);
})();

const bladeTex = (() => {
  const [k, g] = makeCanvas(128);
  for (let i = 0; i < 60; i++) {
    const x = 8 + Math.random() * 112,
      h = 50 + Math.random() * 70,
      b = (Math.random() - 0.5) * 40,
      v = (120 + Math.random() * 130) | 0;
    g.fillStyle = `rgb(${v},${v},${(v * 0.8) | 0})`;
    g.beginPath();
    g.moveTo(x - 2.6, 128);
    g.quadraticCurveTo(x, 128 - h * 0.6, x + b, 128 - h);
    g.quadraticCurveTo(x + 2, 128 - h * 0.5, x + 2.6, 128);
    g.fill();
  }
  return cutTex(k, 170);
})();
