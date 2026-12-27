// ---------- Duman ve lastik izi ----------
const MAXSKIDS = 1400,
  skidGeo = new THREE.BufferGeometry(),
  skidPositions = new Float32Array(MAXSKIDS * 18),
  skidColors = new Float32Array(MAXSKIDS * 24);

skidGeo.setAttribute('position', new THREE.BufferAttribute(skidPositions, 3));
skidGeo.setAttribute('color', new THREE.BufferAttribute(skidColors, 4));

const skidMesh = new THREE.Mesh(
  skidGeo,
  new THREE.MeshBasicMaterial({
    color: 0x050505,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    polygonOffsetUnits: -4
  })
);

skidMesh.frustumCulled = false;
skidMesh.layers.set(1);
scene.add(skidMesh);

function clearSkids() {
  skidPositions.fill(0);
  skidGeo.attributes.position.needsUpdate = true;
}

function skidMarks(c) {
  const slip = Math.abs(c.ls),
    on = !c.dead && c.air <= 0 && Math.abs(c.lat) < c.hw + 1 && !c.gap && (slip > 5.5 || (c.brake && c.fs > 18)),
    sn = Math.sin(c.h),
    cs = Math.cos(c.h);
  if (!on || race.state !== 'race') {
    c.sk = null;
    return;
  }
  const now = [-1, 1].map(s => [c.x - sn * 1.35 + cs * s * 0.85, c.z - cs * 1.35 - sn * s * 0.85]);
  if (!c.sk) {
    c.sk = now;
    return;
  }
  if (Math.hypot(now[0][0] - c.sk[0][0], now[0][1] - c.sk[0][1]) < 0.7) return;
  const a = Math.min(0.75, 0.25 + slip * 0.03);
  now.forEach((B, s) => {
    const A = c.sk[s],
      dx = B[0] - A[0],
      dz = B[1] - A[1],
      l = Math.hypot(dx, dz) || 1,
      X = (dz / l) * 0.14,
      Z = (-dx / l) * 0.14;
    if (l > 6) return;
    const v = (p, q) => [p[0] + X * q, height(p[0], p[1]) + 0.25, p[1] + Z * q],
      a1 = v(A, 1),
      a2 = v(A, -1),
      b1 = v(B, 1),
      b2 = v(B, -1),
      k = race.skidCount++ % MAXSKIDS;
    skidPositions.set([...a1, ...b1, ...a2, ...a2, ...b1, ...b2], k * 18);
    for (let q = 0; q < 6; q++) skidColors.set([1, 1, 1, a], k * 24 + q * 4);
  });
  c.sk = now;
  skidGeo.attributes.position.needsUpdate = skidGeo.attributes.color.needsUpdate = true;
}

function puff(x, y, z, color, sz, life = 0.9, op = 0.5, vx = 0, vz = 0, hot = 0) {
  const c = new THREE.Color(color);
  if (hot) c.multiplyScalar(hot);
  else if (track.info.night) c.multiplyScalar(0.22);
  const m = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: hot ? softTex : smokeTex,
      color: c,
      transparent: true,
      opacity: op,
      depthWrite: false,
      depthTest: !hot,
      rotation: Math.random() * 6,
      blending: hot ? THREE.AdditiveBlending : THREE.NormalBlending
    })
  );
  m.position.set(x, y, z);
  m.scale.setScalar(sz * 0.4);
  addPart(m, vx, 1.2, vz, life, sz);
  race.parts[race.parts.length - 1].puff = op;
}
