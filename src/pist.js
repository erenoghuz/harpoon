// ---------- Pistteki nesneler ----------
// ---- İz bırakan pist: kopan parça ve yağ yarış boyunca yolda kalır
function clearMarks() {
  race.marks.forEach(dropMark);
  race.marks = [];
}

function dropMark(m) {
  fxGroup.remove(m.mesh);
  m.mesh.traverse(o => {
    if (o.geometry) {
      o.geometry.dispose();
      o.material.dispose();
    }
  });
}

function addMark(c, type) {
  if (c.gap || c.fk || race.state !== 'race' || inGap(c.z)) return;
  const same = race.marks.filter(m => m.type === type);
  if (same.length >= (type === 'oil' ? 4 : 8)) {
    dropMark(same[0]);
    race.marks.splice(race.marks.indexOf(same[0]), 1);
  }
  const o = Math.max(-c.hw + 1.5, Math.min(c.hw - 1.5, c.lat + (Math.random() - 0.5) * 5)),
    [x, z] = roadAt(c.idx + Math.round((Math.random() - 0.3) * 5), o),
    g = new THREE.Group(),
    y = height(x, z);
  if (inGap(z)) return;
  if (type === 'oil') {
    const sh = new THREE.Shape(),
      k = Math.random() * 6;
    for (let q = 0; q < 22; q++) {
      const a = (q / 22) * Math.PI * 2,
        r1 = 2.3 + Math.sin(a * 3 + k) * 0.5 + Math.sin(a * 5 + k * 2) * 0.25;
      sh[q ? 'lineTo' : 'moveTo'](Math.cos(a) * r1, Math.sin(a) * r1);
    }
    const m = new THREE.Mesh(
      new THREE.ShapeGeometry(sh).rotateX(Math.PI / 2),
      stdMat({ color: 0x08070c, roughness: 0.06, metalness: 0.55, side: THREE.DoubleSide })
    );
    m.layers.set(1);
    m.receiveShadow = true;
    g.add(m);
    g.position.set(x, y + 0.33, z);
    orient(g, x, z, Math.random() * 6);
  } else {
    const add = (geo, col, px, py, pz, rx, ry) => {
      const m = new THREE.Mesh(geo, stdMat({ color: col, roughness: 0.5, metalness: 0.3 }));
      m.position.set(px, py, pz);
      m.rotation.set(rx, ry, 0);
      m.castShadow = true;
      g.add(m);
    };
    add(new THREE.BoxGeometry(1.5, 0.07, 0.9), COLORS[c.color][0], 0.1, 0.22, 0, 0.16, 1);
    add(new THREE.BoxGeometry(1.2, 0.2, 0.16), 0x15171a, -0.7, 0.16, 0.8, 0, 0.4);
    add(new THREE.TorusGeometry(0.36, 0.14, 8, 18), 0x121315, 0.9, 0.2, -0.8, Math.PI / 2, 0);
    add(new THREE.BoxGeometry(0.4, 0.16, 0.3), 0x8b939a, -0.9, 0.14, -0.6, 0, 0.9);
    g.position.set(x, y + 0.25, z);
    orient(g, x, z, Math.random() * 6);
  }
  fxGroup.add(g);
  race.marks.push({ type, x, z, mesh: g });
}

// Her araba için yerdeki izler ve buhar
function ground(c, dt) {
  if (c.air < 0.6 && !c.vanish) {
    for (const m of race.marks)
      if ((m.x - c.x) ** 2 + (m.z - c.z) ** 2 < (m.type === 'oil' ? 6.8 : 3.6)) {
        if (c.giant) continue;
        if (m.type === 'oil') {
          if (!c.slick && Math.abs(c.fs) > 14) {
            c.tw += (Math.random() < 0.5 ? -1 : 1) * 1.1;
            say(c, 'YAĞ!', 0.7);
          }
          c.slick = 0.7;
        } else if (!c.bump && Math.abs(c.fs) > 10) {
          c.bump = 0.7;
          c.vx *= 0.92;
          c.vz *= 0.92;
          c.vy = 3.4;
          c.air = 0.05;
          c.shake = Math.max(c.shake, 0.6);
          sfx('clang', c, 0.5);
          hurt(c, 3, null, Math.sin(c.h), Math.cos(c.h));
          m.mesh.rotation.y += 1;
        }
      }
  }
  if (c.steam && Math.random() < dt * 16) {
    const sn = Math.sin(c.h),
      cs = Math.cos(c.h),
      x = c.x - sn * 13,
      z = c.z - cs * 13;
    race.steamClouds.push({ x, z, t: 2, by: c });
    puff(c.x - sn * 2.6, height(c.x, c.z) + 0.8 + c.air, c.z - cs * 2.6, 0xe8eef2, 1.6, 0.35, 0.5);
    puff(x, height(x, z) + 1.6, z, track.info.night ? 0xffffff : 0xf4f8fa, 7, 1.9, 0.85, c.vx * 0.12, c.vz * 0.12);
    if (track.info.night) race.parts[race.parts.length - 1].mesh.material.color.setScalar(0.55);
  }
  const inFog = !c.steam && race.steamClouds.some(q => q.by !== c && (q.x - c.x) ** 2 + (q.z - c.z) ** 2 < 64);
  c.fog = Math.max(0, Math.min(1, c.fog + (inFog ? 5 : -0.9) * dt));
}

function stepWorld(dt) {
  for (const q of race.steamClouds) q.t -= dt;
  race.steamClouds = race.steamClouds.filter(q => q.t > 0);
  if (race.tug) stepTug(dt);
  for (const f of track.forks)
    if (f.bar.off) {
      f.bar.off = Math.max(0, f.bar.off - dt);
      if (!f.bar.off && race.cars.some(c => c.fk === f && Math.abs(c.fi - f.bar.i) < 12)) f.bar.off = 0.5;
    }
  for (const s of [...race.shots]) {
    if (!race.shots.includes(s)) continue;
    s.t += dt;
    let dead = s.t > (s.type === 'mine' ? 40 : 5);
    if (s.type === 'missile') {
      {
        let b = 1e9,
          bi = s.idx,
          f = s.fk;
        for (let q = -8; q <= 8; q++) {
          const p = track.points[wrapIndex(s.idx + q)],
            d = (p.x - s.x) ** 2 + (p.z - s.z) ** 2;
          if (d < b) {
            b = d;
            bi = wrapIndex(s.idx + q);
          }
        }
        s.idx = bi;
        // yalnızca atıldığı yöndekini görür
        const seen = (x, z, i) => {
          const k = (wrapIndex(i - s.idx + track.count / 2) - track.count / 2) * s.dir;
          return k > -4 && Math.hypot(x - s.x, z - s.z) < 60 && Math.cos(Math.atan2(x - s.x, z - s.z) - s.h) > 0;
        };
        const foeShot = race.shots.find(
            q =>
              q !== s &&
              q.type === 'missile' &&
              q.by !== s.by &&
              Math.hypot(q.x - s.x, q.z - s.z) < 90 &&
              Math.cos(Math.atan2(q.x - s.x, q.z - s.z) - s.h) > 0.3
          ),
          o = race.cars
            .filter(q => q !== s.by && !q.dead && !q.ghost && !q.vanish && seen(q.x, q.z, q.idx))
            .sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z))[0];
        const e = !f && foe(s.by),
          g = e && e.fk;
        if (g && (s.dir > 0 ? wrapIndex(s.idx - g.a + 5) < 12 : wrapIndex(g.b - s.idx + 5) < 12)) f = s.fk = g; // rakip kestirmedeyse oraya sap
        let tx, tz;
        if (foeShot) {
          tx = foeShot.x;
          tz = foeShot.z;
        } else if (o) {
          tx = o.x;
          tz = o.z;
        } else if (f) {
          let j = 0,
            m = 1e9;
          f.P.forEach((p, i) => {
            const d = (p.x - s.x) ** 2 + (p.z - s.z) ** 2;
            if (d < m) {
              m = d;
              j = i;
            }
          });
          if (s.dir > 0 ? j > f.n - 6 : j < 6) {
            s.fk = null;
            s.idx = s.dir > 0 ? f.b : f.a;
          }
          [tx, tz] = forkAt(f, j + 7 * s.dir, 0);
        } else [tx, tz] = roadAt(bi + 7 * s.dir, 0);
        const w = Math.atan2(tx - s.x, tz - s.z),
          d = Math.atan2(Math.sin(w - s.h), Math.cos(w - s.h));
        s.h += Math.max(-4 * dt, Math.min(4 * dt, d));
      }
      s.x += Math.sin(s.h) * 105 * dt;
      s.z += Math.cos(s.h) * 105 * dt;
      if (Math.random() < dt * 50) spray(s.x, height(s.x, s.z) + 1.4, s.z, 1, [0xffa030, 0x999999], 2, 0.6);
      // havada çarpışan füzeler, füzeye denk gelen mayın
      const hit = race.shots.find(
        q =>
          q !== s &&
          q.by !== s.by &&
          (q.type === 'missile' || q.type === 'mine') &&
          Math.hypot(q.x - s.x, q.z - s.z) < 5
      );
      if (hit) {
        flash(s.x, height(s.x, s.z) + 1.4, s.z, 6, 0xffa030);
        spray(s.x, height(s.x, s.z) + 1.4, s.z, 16, [0xff5a10, 0xffc030], 14, 0.5);
        sfx('boom', null, 0.5, 1.4);
        say(hit.t < s.t ? hit.by : s.by, 'FÜZEYİ VURDUN!', 1.5);
        killShot(hit);
        killShot(s);
        continue;
      }
    } else if (s.to) {
      const k = Math.min(1, s.t / 0.6);
      s.x = s.from[0] + (s.to[0] - s.from[0]) * k;
      s.z = s.from[1] + (s.to[1] - s.from[1]) * k;
      s.up = 14 * k * (1 - k) * 2;
      if (k === 1) {
        s.to = null;
        s.up = 0;
        sfx('clang', null, 0.35);
      }
    }
    for (const c of race.cars)
      if (
        !dead &&
        alive(c) &&
        (c !== s.by || (s.type === 'mine' && s.t > 3)) &&
        (s.type !== 'mine' || (s.t > 0.8 && !s.to)) &&
        c.air < 2.5 &&
        Math.hypot(c.x - s.x, c.z - s.z) < 3.2 * size(c)
      ) {
        dead = true;
        if (c.shield) flash(s.x, height(s.x, s.z) + 1, s.z, 4, 0x66ddff);
        else explode(s.x, s.z, 10, s.type === 'mine' ? 55 : 75, s.by);
      }
    if (dead) {
      fxGroup.remove(s.mesh);
      race.shots.splice(race.shots.indexOf(s), 1);
      continue;
    }
    s.mesh.position.set(s.x, height(s.x, s.z) + (s.type === 'mine' ? 0.4 + (s.up || 0) : 1.4), s.z);
    s.mesh.rotation.y = s.type === 'mine' ? s.t * 2 : s.h;
  }
  for (const t of race.things) {
    if (t.off) {
      t.off = Math.max(0, t.off - dt);
      continue;
    }
    for (const id in t.got) t.got[id] = Math.max(0, t.got[id] - dt);
    for (const c of race.cars) {
      if (
        t.off ||
        t.got[c.id] ||
        c.dead ||
        c.ghost ||
        c.air > (t.type === 'jump' ? 0.6 : 2.2) ||
        Math.hypot(c.x - t.x, c.z - t.z) > t.r * size(c)
      )
        continue;
      const y = height(t.x, t.z) + 1;
      if (t.type === 'jump') {
        c.vy = 11 + Math.min(6, Math.abs(c.fs) * 0.1);
        c.air = 0.05;
        if (c.human) beep(600, 0.15);
      } else if (t.type === 'box') {
        t.got[c.id] = 4; // kutu yalnızca alan için kaybolur, rakip de alabilir
        spray(t.x, y, t.z, 8, [0xffffff, 0x19e3ff], 8, 0.4);
        const lag = Math.max(...race.cars.map(h => h.prog)) - c.prog;
        // geridekine hücum, öndekine savunma
        const k = (
          lag > 60
            ? ['repair', 'giant', 'bolt']
            : lag > 5
              ? ['missile', 'repair', 'giant', 'bolt', 'shock', 'barge']
              : ['shield', 'missile', 'mine', 'shock', 'barge']
        ).filter(q => q !== c.item);
        if (menuState.solo) k.splice(0, 9, 'repair');
        c.item = k[Math.floor(Math.random() * k.length)];
        if (c.human) beep(760, 0.12);
        lightRing(c, ITEMCOLORS[c.item] || 0x19e3ff);
      } else {
        t.off = 9;
        explode(t.x, t.z, 11, 35, c.held);
      }
    }
  }
}

const boxTex = (() => {
  const k = document.createElement('canvas');
  k.width = k.height = 64;
  const g = k.getContext('2d');
  g.fillStyle = '#ffb800';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#fff';
  g.lineWidth = 6;
  g.strokeRect(3, 3, 58, 58);
  g.fillStyle = '#fff';
  g.font = 'bold 50px Arial';
  g.textAlign = 'center';
  g.fillText('?', 32, 50);
  return canvasTex(k);
})();

function placeThings() {
  const L = {
    box: [...track.info.put.box, ...track.forks.flatMap(q => (q.box || []).map(w => [...w, q]))],
    barrel: [...track.info.put.barrel, ...track.forks.flatMap(q => q.barrel.map(w => [...w, q]))],
    jump: track.info.put.jump
  };
  const lam = o => stdMat(o);
  race.things = [];
  for (const type in L)
    for (const [f, o, fk] of L[type]) {
      const [x, z] = fk ? forkAt(fk, Math.round(f * fk.n), o) : roadAt(safeIndex(f), o);
      let m, up, r;
      if (type === 'box') {
        m = new THREE.Mesh(new THREE.BoxGeometry(2.1, 2.1, 2.1), lam({ map: boxTex, emissive: 0x553300 }));
        up = 2.2;
        r = 3.4;
        m.scale.setScalar(1.35);
        // uzaktan görünen ışık
        const b = new THREE.Mesh(
          cylinder(1, 1, 40, 12),
          new THREE.MeshBasicMaterial({ color: 0xffd84a, transparent: true, opacity: 0.15, depthWrite: false })
        );
        b.position.y = 18;
        m.add(b);
      } else if (type === 'barrel') {
        m = new THREE.Mesh(cylinder(1, 1, 2.6, 12), lam({ color: 0xe02a1a, emissive: 0x400800 }));
        const b = new THREE.Mesh(cylinder(1.06, 1.06, 0.6, 12), lam({ color: 0xffd21f }));
        m.add(b);
        up = 1.4;
        r = 2.6;
      } else {
        m = new THREE.Mesh(cylinder(3, 3.4, 0.5, 20), lam({ color: 0xff3fa4, emissive: 0x60103a }));
        const b = new THREE.Mesh(cylinder(1.7, 1.7, 0.6, 20), lam({ color: 0xffffff }));
        m.add(b);
        up = 0.35;
        r = 3.4;
      }
      m.position.set(x, height(x, z) + up, z);
      if (type === 'jump') orient(m, x, z, 0);
      track.world.add(m);
      race.things.push({ type, x, z, r, mesh: m, off: 0, got: {}, pop: {} });
    }
}
