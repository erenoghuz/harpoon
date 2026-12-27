// ---------- Savaş ----------
const ITEMS = {
  missile: 'FÜZE',
  shield: 'KALKAN',
  giant: 'DEV MOD',
  repair: 'SÜPER TURBO',
  mine: 'MAYIN',
  shock: 'ŞOK',
  bolt: 'YILDIRIM',
  barge: 'YAN DARBE'
};

const ITEMCOLORS = {
  missile: 0xff4a3a,
  shield: 0x4ad8ff,
  giant: 0xffb020,
  repair: 0x42ff7a,
  mine: 0xff8a00,
  shock: 0x9a6bff,
  bolt: 0xffe94a,
  barge: 0xff5ab4
};

const hexColor = n => '#' + n.toString(16).padStart(6, '0');
const fxGroup = new THREE.Group();
scene.add(fxGroup);

const size = c => (c.giant ? 1.8 : 1),
  mass = c => c.spec.mass * (c.giant ? 4 : 1) * (c.ram ? 1.6 : 1);
const alive = c => !c.dead && !c.inv && !c.ghost && !c.vanish;

const say = (c, t, s = 1.6) => {
  c.note = tr(t);
  c.noteT = s;
};

const foe = c =>
  race.cars
    .filter(o => o !== c && !o.dead && !o.ghost && !o.vanish)
    .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];

const cubeGeo = new THREE.BoxGeometry(1, 1, 1),
  ballGeo = new THREE.SphereGeometry(1, 14, 10);

// Uçan parçacıklar ve kopan araba parçaları
function addPart(mesh, vx, vy, vz, life, grow = 0) {
  if (race.parts.length > 320) killPart(race.parts.shift());
  fxGroup.add(mesh);
  race.parts.push({
    mesh,
    vx,
    vy,
    vz,
    life,
    max: life,
    grow,
    s: mesh.scale.clone(),
    a: Math.random() * 9 - 4,
    b: Math.random() * 9 - 4
  });
}

function killPart(p) {
  fxGroup.remove(p.mesh);
  p.mesh.material.dispose();
  if (p.mesh.userData.own) p.mesh.geometry.dispose();
}

function spray(x, y, z, n, colors, pow, sz = 0.5, vx = 0, vz = 0) {
  for (let i = 0; i < n; i++) {
    const cc = colors[i % colors.length],
      R1 = cc >> 16,
      G1 = (cc >> 8) & 255,
      B1 = cc & 255,
      grey = Math.max(R1, G1, B1) - Math.min(R1, G1, B1) < 30;
    if (grey) {
      puff(
        x + (Math.random() - 0.5),
        y,
        z + (Math.random() - 0.5),
        cc,
        sz * 4.5,
        0.7 + Math.random() * 0.6,
        0.4,
        vx * 0.3 + (Math.random() - 0.5) * 4,
        vz * 0.3 + (Math.random() - 0.5) * 4
      );
      continue;
    }
    const m = new THREE.Mesh(cubeGeo, glowMat(cc, 2));
    m.position.set(x, y, z);
    m.scale.setScalar(sz * 0.32 * (0.4 + Math.random()));
    addPart(
      m,
      vx + (Math.random() - 0.5) * pow * 2,
      Math.random() * pow,
      vz + (Math.random() - 0.5) * pow * 2,
      0.5 + Math.random() * 0.8
    );
  }
}

function flash(x, y, z, r, color, life = 0.4) {
  puff(x, y, z, color, r * 1.7, life, 0.8, 0, 0, 2.4);
  if (r > 6)
    for (let i = 0; i < 9; i++)
      puff(
        x + (Math.random() - 0.5) * r * 0.6,
        y + Math.random() * r * 0.4,
        z + (Math.random() - 0.5) * r * 0.6,
        i < 4 ? 0xff9a40 : 0x3a3634,
        r * (0.7 + Math.random() * 0.5),
        i < 4 ? 0.5 : 1.5 + Math.random(),
        i < 4 ? 0.7 : 0.75,
        (Math.random() - 0.5) * 6,
        (Math.random() - 0.5) * 6,
        i < 4 ? 1.6 : 0
      );
}

// gövdeden parça kopar
function shed(c, list, pow) {
  for (const src of list) {
    if (!src.visible) continue;
    const g = src.geometry.clone();
    g.computeBoundingBox();
    const o = g.boundingBox.getCenter(vec3());
    g.translate(-o.x, -o.y, -o.z); // kendi ortasında dönsün
    const m = new THREE.Mesh(
      g,
      stdMat({ color: src.material.color, vertexColors: true, roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide })
    );
    m.castShadow = true;
    m.userData.own = true;
    c.m.root.updateMatrixWorld(true);
    src.matrixWorld.decompose(m.position, m.quaternion, m.scale);
    m.position.copy(o.applyMatrix4(src.matrixWorld));
    src.visible = false;
    addPart(
      m,
      c.vx * 0.6 + (Math.random() - 0.5) * pow,
      6 + Math.random() * pow * 0.7,
      c.vz * 0.6 + (Math.random() - 0.5) * pow,
      3
    );
  }
}

// dx, dz: darbenin geldiği yön
function hurt(c, d, by, dx = 0, dz = 0, top = !dx && !dz) {
  if (!alive(c) || c.shield || c.giant || d < 1 || race.state !== 'race') return;
  dent(c, dx, dz, d, top);
  c.hp -= d;
  c.shake = Math.max(c.shake, Math.min(1.6, d / 25));
  spray(
    c.x,
    height(c.x, c.z) + 1 + c.air,
    c.z,
    Math.min(16, 3 + d / 3),
    [0xffd040, 0xffffff, 0xff8020],
    12,
    0.3,
    c.vx * 0.5,
    c.vz * 0.5
  );
  // can azaldıkça kopar
  for (const [lim, list] of c.m.stages)
    if (c.hp < lim * c.spec.hp) {
      if (list.some(q => q.visible)) {
        addMark(c, 'junk');
      }
      shed(c, list, 12);
    }
  if (c.hp <= 0) wreck(c, by);
}

function wreck(c, by) {
  const y = height(c.x, c.z) + 1 + c.air;
  c.m.glass.forEach(g => {
    if (g.m.visible) shatter(c, g);
  });
  shed(c, c.m.solid, 26);
  for (const w of c.m.wheels) {
    const m = new THREE.Mesh(w.w.geometry, stdMat({ color: 0x15171a }));
    m.position.set(c.x, y, c.z);
    addPart(
      m,
      c.vx * 0.7 + (Math.random() - 0.5) * 34,
      10 + Math.random() * 14,
      c.vz * 0.7 + (Math.random() - 0.5) * 34,
      3.5
    );
  }
  flash(c.x, y, c.z, 9, 0xff7a1a, 0.5);
  flash(c.x, y, c.z, 5, 0xfff0a0, 0.3);
  spray(c.x, y, c.z, 45, [0xff5a10, 0xffc030, 0x333333], 22, 0.8);
  sfx('boom', c, 1);
  sfx('crash', null, 0.9);
  addMark(c, 'junk');
  addMark(c, 'oil');
  c.dead = 1.6;
  c.charge = 0;
  c.hp = 0;
  c.hook = null;
  c.item = null;
  race.slowmo = 0.7;
  race.cars.forEach(o => {
    if (Math.hypot(o.x - c.x, o.z - c.z) < 40) o.shake = 1.5;
  });
  const k = by && by !== c ? by : !menuState.solo && race.cars.length === 2 ? race.cars.find(o => o !== c) : null;
  say(c, 'PARÇALANDIN!', 2);
  if (k) {
    k.kills++;
    say(k, 'PARÇALADIN!', 2);
    beep(880, 0.3);
  }
}

// uçuruma düşme
function plunge(c) {
  const by = c.held;
  c.dead = 1.5;
  c.charge = 0;
  c.hook = null;
  c.vx = c.vz = 0;
  c.shake = 1;
  sfx('splash', c, 0.8);
  spray(c.x, -20, c.z, 40, [0xffffff, 0x7fd0e6, 0x2f8fa8], 26, 1);
  say(c, 'UÇURUMA DÜŞTÜN!', 1.6);
  if (by) {
    by.kills++;
    say(by, 'UÇURUMA ATTIN!', 2);
    beep(880, 0.3);
  }
}

function respawn(c) {
  const o = rival(c);
  let f = c.fk,
    i = f ? c.fi : c.idx;
  const G = k => (f ? f.gaps[Math.max(0, Math.min(f.n, k))] : track.gaps[wrapIndex(k)]);
  if ([0, 1, 2, 3, 4].some(q => G(i + q))) {
    // uçurumdan önce doğ
    let b = 0;
    while (G(i - b) || b < 28) b++;
    i -= b;
    const was = c.idx;
    if (f && i < 8) {
      i = f.a - 4;
      f = null;
    }
    c.idx = f ? wrapIndex(f.a + Math.round((i / f.n) * f.len)) : wrapIndex(i);
    c.prog += wrapIndex(c.idx - was + track.count / 2) - track.count / 2;
  }
  c.fk = f;
  c.fi = f ? i : 0;
  c.gap = false;
  c.lat = (o.lat > 0 ? -1 : 1) * (f ? 1.8 : 5);
  [c.x, c.z] = f ? forkAt(f, i, c.lat) : roadAt(c.idx, c.lat);
  {
    const t = f ? f.T[i] : track.tangents[c.idx];
    c.h = Math.atan2(t.x, t.z);
  }
  Object.assign(c, {
    dead: 0,
    hp: c.spec.hp,
    inv: 2.5,
    vx: Math.sin(c.h) * 30,
    vz: Math.cos(c.h) * 30,
    air: 3,
    vy: 0,
    tw: 0,
    tum: 0,
    st: 0,
    slow: 0,
    boost: 0,
    shield: 0,
    giant: 0,
    held: null,
    heldT: 0,
    camH: c.h
  });
  if (!menuState.solo && o.prog - c.prog > 5) c.boost = 1; // geride doğan turboyla başlar
  fixCar(c);
}

function fling(c, dx, dz, pow, up) {
  const d = Math.hypot(dx, dz) || 1,
    k = 1 / mass(c);
  c.vx += (dx / d) * pow * k;
  c.vz += (dz / d) * pow * k;
  if (!c.giant) {
    c.vy = Math.max(c.vy, up);
    c.air = Math.max(c.air, 0.05);
    if (up > 9) c.tum = Math.PI * 2;
    c.tw = (Math.random() - 0.5) * 7;
  }
}

function explode(x, z, r, dmg, by, safe) {
  const y = height(x, z) + 1;
  flash(x, y, z, r * 0.8, 0xff7a1a);
  spray(x, y, z, 26, [0xff5a10, 0xffc030, 0x444444], 18, 0.7);
  sfx('boom', null, 0.8);
  for (const c of race.cars) {
    const d = Math.hypot(c.x - x, c.z - z);
    if (c === safe || !alive(c) || c.shield || d > r || c.air > 6) continue;
    fling(c, c.x - x, c.z - z, 22, 13);
    hurt(c, dmg * (1 - (d / r) * 0.5), by, x - c.x, z - c.z);
  }
  for (const t of race.things)
    if (t.type === 'barrel' && !t.off && Math.hypot(t.x - x, t.z - z) < r) {
      t.off = 9;
      explode(t.x, t.z, 11, 35, by);
    }
}

// gökten inen zikzaklı şimşek
function lightning(x, z, color, top = 70) {
  let px = x,
    pz = z,
    y = top;
  const n = 9,
    h = top / n;
  for (let i = 0; i < n; i++) {
    const nx = i === n - 1 ? x : x + (Math.random() - 0.5) * 9,
      nz = i === n - 1 ? z : z + (Math.random() - 0.5) * 9,
      ny = y - h,
      len = Math.hypot(nx - px, ny - y, nz - pz);
    const m = new THREE.Mesh(cubeGeo, glowMat(color, 3));
    m.scale.set(0.5, len, 0.5);
    m.position.set((px + nx) / 2, (y + ny) / 2, (pz + nz) / 2);
    m.lookAt(nx, ny, nz);
    m.rotateX(Math.PI / 2);
    addPart(m, 0, 0, 0, 0.3 + Math.random() * 0.15);
    px = nx;
    pz = nz;
    y = ny;
  }
  flash(x, height(x, z) + 1, z, 7, color, 0.35);
}

// silah alınca ya da kullanılınca renkli ışık halkası
function lightRing(c, color) {
  const y = height(c.x, c.z) + 1 + c.air;
  flash(c.x, y, c.z, 5, color, 0.35);
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    spray(c.x + Math.cos(a) * 2.5, y, c.z + Math.sin(a) * 2.5, 1, [color], 7, 0.5, Math.cos(a) * 9, Math.sin(a) * 9);
  }
}

function newShot(type, c, mesh, dir = 1) {
  fxGroup.add(mesh);
  race.shots.push({
    type,
    by: c,
    mesh,
    x: c.x + Math.sin(c.h) * 4 * dir,
    z: c.z + Math.cos(c.h) * 4 * dir,
    h: dir > 0 ? c.h : c.h + Math.PI,
    dir,
    idx: c.idx,
    fk: c.fk,
    t: 0
  });
}

const AIMED = { missile: 1, mine: 1, bolt: 1 }; // yönü olan silahlar; diğerleri iki tuşla da aynı çalışır

const toShot = (c, s) => {
  const dx = s.x - c.x,
    dz = s.z - c.z;
  return [Math.hypot(dx, dz), dx * Math.sin(c.h) + dz * Math.cos(c.h) > 0 ? 1 : -1];
};

// üstüne gelen en yakın füze
const incomingMissile = c =>
  race.shots
    .filter(s => s.type === 'missile' && s.by !== c && Math.cos(s.h - Math.atan2(c.x - s.x, c.z - s.z)) > 0.3)
    .map(s => [s, ...toShot(c, s)])
    .sort((a, b) => a[1] - b[1])[0];

function killShot(s) {
  fxGroup.remove(s.mesh);
  const i = race.shots.indexOf(s);
  if (i >= 0) race.shots.splice(i, 1);
}

function useItem(c, dir = 1) {
  if (!c.item || c.dead) return;
  if (c.item === 'bolt') {
    // o yönde vuracak bir şey yoksa harcama
    const m = incomingMissile(c);
    if (!race.cars.some(o => o !== c && !o.dead && (o.prog - c.prog) * dir > 0) && !(m && m[2] === dir && m[1] < 90)) {
      say(c, dir > 0 ? 'ÖNDE RAKİP YOK' : 'ARKADA RAKİP YOK', 1.2);
      return;
    }
  }
  const it = c.item;
  c.item = null;
  beep(520, 0.12);
  if (ITEMCOLORS[it]) lightRing(c, ITEMCOLORS[it]);
  if (it === 'missile') {
    const m = new THREE.Group(),
      a = new THREE.Mesh(cylinder(0.35, 0.35, 2.4, 8), stdMat({ color: 0xffffff })),
      b = new THREE.Mesh(cone(0.45, 1), stdMat({ color: 0xff2a1a }));
    a.rotation.x = b.rotation.x = Math.PI / 2;
    b.position.z = 1.6;
    m.add(a, b);
    newShot('missile', c, m, dir);
    sfx('whoosh', c, 0.5, 1.3);
  } else if (it === 'shield') c.shield = 8;
  else if (it === 'giant') {
    c.giant = 8;
    say(c, 'DEV MOD: EZ GEÇ!');
  } else if (it === 'repair') {
    c.hp = c.spec.hp;
    c.boost = 3;
    fixCar(c);
  } else if (it === 'mine') {
    // arkana bırakılır, rakip üstüne gelince patlar
    const m = new THREE.Group(),
      d = new THREE.Mesh(cylinder(1.1, 1.3, 0.35, 14), stdMat({ color: 0x2a2d33, metalness: 0.6 })),
      l = new THREE.Mesh(cylinder(0.35, 0.35, 0.4, 10), glowMat(0xff8a00, 3));
    l.position.y = 0.3;
    m.add(d, l);
    newShot('mine', c, m, -1);
    const q = race.shots[race.shots.length - 1];
    if (dir < 0) {
      q.x = c.x - Math.sin(c.h) * 5;
      q.z = c.z - Math.cos(c.h) * 5;
      say(c, 'MAYIN BIRAKTIN!', 1.2);
    } else {
      // öne: yolun ilerisine havadan düşer
      const f = c.fk,
        n = Math.round(60 / track.spacing);
      let to;
      if (f && c.fi + n < f.n) {
        let i = c.fi + n;
        while (i < f.n && f.gaps[i]) i++;
        to = forkAt(f, i, Math.max(-f.half + 1, Math.min(f.half - 1, c.lat)));
      } else {
        let i = (f ? f.b - (f.n - c.fi) : c.idx) + n;
        while (track.gaps[wrapIndex(i)]) i++;
        to = roadAt(i, narrowOffset(i, Math.max(-track.halfWidth + 2, Math.min(track.halfWidth - 2, c.lat))));
      }
      q.from = [c.x, c.z];
      q.to = to;
      q.x = c.x;
      q.z = c.z;
      say(c, 'MAYIN ATTIN!', 1.2);
      sfx('whoosh', c, 0.4, 1.5);
    }
  } else if (it === 'shock') {
    // en yakın rakibin motorunu durdurur
    const t = foe(c);
    if (t && Math.hypot(t.x - c.x, t.z - c.z) < 140 && !t.shield && !t.giant) {
      t.stall = 2;
      t.boost = 0;
      t.od = false;
      lightning(t.x, t.z, 0x9a6bff, 40);
      say(t, 'ŞOKLANDIN!', 1.8);
      say(c, 'ŞOK!', 1);
      sfx('boom', t, 0.5, 1.6);
    } else {
      c.item = it;
      say(c, 'MENZİLDE RAKİP YOK', 1.2);
    }
  } else if (it === 'bolt') {
    // seçilen yöndeki rakipleri yavaşlatır, gelen füzeyi düşürür
    const ts = race.cars.filter(o => o !== c && !o.dead && (o.prog - c.prog) * dir > 0),
      m = incomingMissile(c);
    if (m && m[2] === dir && m[1] < 90) {
      lightning(m[0].x, m[0].z, 0xffe94a);
      flash(m[0].x, height(m[0].x, m[0].z) + 1.4, m[0].z, 5, 0xffa030);
      killShot(m[0]);
      say(c, 'FÜZEYİ VURDUN!', 1.5);
    }
    for (const t of ts) {
      lightning(t.x, t.z, 0xffe94a);
      if (!t.shield && !t.giant) {
        t.slow = 1.8;
        t.boost = 0;
        say(t, 'YILDIRIM!', 1.5);
      }
    }
    sfx('boom', null, 0.7, 1.4);
    c.shake = 0.6;
  } else if (it === 'barge') {
    // yan darbe: yakındaki rakibi yana fırlatır
    const t = foe(c),
      dx = t ? t.x - c.x : 0,
      dz = t ? t.z - c.z : 0;
    if (t && Math.hypot(dx, dz) < 18 && !t.shield) {
      fling(t, dx, dz, 38, 5);
      hurt(t, 14, c, -dx, -dz);
      say(c, 'YAN DARBE!', 1.2);
      sfx('clang', t, 0.9);
    } else {
      c.item = it;
      say(c, 'RAKİP YAKIN DEĞİL', 1.2);
    }
  }
}
