// ---------- Çizim ----------
const rankHtml = n => (menuState.lang === 'en' ? `${n}<small>${['st', 'nd', 'rd'][n - 1] || 'th'}</small>` : n + '.');

// yazı değişmediyse sayfaya dokunma
const writeHtml = (el, h) => {
  if (el.shown !== h) {
    el.shown = h;
    el.innerHTML = h;
  }
};

// Bir karenin çizimi: sahnedeki her şeyi yerine koyar, sonra her oyuncunun ekranını çizer
function draw(dt) {
  moveParts(dt);
  blinkBarriers();
  turnThings(dt);
  for (const c of race.cars) drawCar(c, dt);
  track.waterTextures.forEach(t => {
    const q = performance.now() / 1000;
    t.offset.set(q * 0.02, q * 0.035);
  });
  scene.updateMatrixWorld();
  views().forEach(drawView);
  present();
  drawStandings();
  drawMap();
}

// ---- Çizim: parçacıklar, barikatlar, kutular
function moveParts(dt) {
  for (const p of [...race.parts]) {
    const t = dt * (race.slowmo > 0 ? 0.3 : 1);
    p.life -= t;
    if (p.life <= 0) {
      killPart(p);
      race.parts.splice(race.parts.indexOf(p), 1);
      continue;
    }
    if (p.puff) movePuff(p, t);
    else if (p.grow) growPart(p);
    else moveDebris(p, t);
  }
}

function movePuff(p, t) {
  const m = p.mesh,
    k = 1 - p.life / p.max;
  m.scale.setScalar(p.grow * (0.4 + 0.9 * Math.sqrt(k)));
  m.material.opacity = p.puff * (1 - k);
  m.position.x += p.vx * t;
  m.position.y += p.vy * t;
  m.position.z += p.vz * t;
}

function growPart(p) {
  const k = 1 - p.life / p.max;
  p.mesh.scale.setScalar(0.2 + p.grow * Math.sqrt(k));
  p.mesh.material.opacity = 0.8 * (1 - k);
}

// Yere düşüp seken parçalar
function moveDebris(p, t) {
  const m = p.mesh;
  p.vy -= 30 * t;
  m.position.x += p.vx * t;
  m.position.y += p.vy * t;
  m.position.z += p.vz * t;
  m.rotation.x += p.a * t;
  m.rotation.y += p.b * t;
  const g = height(m.position.x, m.position.z) + 0.35;
  if (m.position.y < g) {
    m.position.y = g;
    if (m.userData.own && p.vy < -6 && !p.rang) {
      p.rang = 1;
      sfx('clang', null, 0.35, randBetween(1.2, 0.8));
    }
    p.vy *= -0.45;
    p.vx *= 0.7;
    p.vz *= 0.7;
    p.a *= 0.6;
    p.b *= 0.6;
  }
  if (p.life < 0.4) m.scale.copy(p.s).multiplyScalar(p.life / 0.4);
}

function blinkBarriers() {
  for (const f of track.forks) {
    f.bar.bits.forEach(m => (m.visible = !f.bar.off));
    f.bar.lamp.opacity = 1;
    f.bar.lamp.color.setHex(0xff9a1a).multiplyScalar(Math.floor(performance.now() / 350) % 2 ? 3 : 0.35);
  }
}

function turnThings(dt) {
  for (const t of race.things) {
    t.mesh.visible = !t.off;
    if (t.type === 'box') {
      t.mesh.rotation.y += dt * 2;
      for (const h of race.humans) t.pop[h.id] = t.got[h.id] ? 0 : Math.min(1, (t.pop[h.id] || 0) + dt * 3);
    }
  }
}

// ---- Çizim: araba
function drawCar(c, dt) {
  const gy = height(c.x, c.z); // arabanın altındaki zemin
  placeCar(c, dt, gy);
  drawShieldAndRope(c, gy);
  animateCar(c);
  if (dt && !c.ghost) skidMarks(c);
  aimBeam(c, gy);
  if (c.ghost && audio.engines) hush(audio.engines[1]);
  if (!c.human || c.ghost) return;
  followCamera(c, dt);
  if (race.state === 'menu') orbitCamera(c, dt);
  drawHud(c);
  if (audio.engines) engineTick(c, Math.max(dt, 0.001));
}

function placeCar(c, dt, gy) {
  const root = c.m.root,
    scale = root.scale.x + (size(c) - root.scale.x) * Math.min(1, dt * 8);
  root.scale.setScalar(scale);
  root.visible = !c.dead && !(c.ghost && !c.on) && !(c.inv && Math.floor(c.inv * 10) % 2);
  root.position.set(c.x, gy + 0.2 + c.air, c.z);
  orient(root, c.x, c.z, c.h);
  const shadow = root.children[root.children.length - 1];
  shadow.position.y = 0.13 - c.air / scale;
  shadow.visible = !c.gap && !c.ghost && !c.vanish;
}

const ropeFrom = vec3(),
  ropeTo = vec3();

function drawShieldAndRope(c, gy) {
  c.bubble.visible = c.shield > 0 && !c.dead;
  c.bubble.position.set(c.x, gy + 1 + c.air, c.z);
  const hk = c.hook;
  c.rope.visible = c.tip.visible = !!hk;
  c.rope.material.color.setHex(hk && hk.tug ? 0xffe14a : ROPECOLORS[c.id % 4]);
  if (!hk) return;
  ropeFrom.set(c.x, gy + 1.4 + c.air, c.z);
  ropeTo.set(hk.x, hk.y, hk.z);
  c.rope.position.copy(ropeFrom).add(ropeTo).multiplyScalar(0.5);
  c.rope.lookAt(ropeTo);
  c.rope.scale.z = Math.max(0.1, ropeFrom.distanceTo(ropeTo));
  c.tip.position.copy(ropeTo);
  c.tip.quaternion.copy(c.rope.quaternion);
}

// Gövde yatması, tekerlekler, egzoz alevi, farlar
function animateCar(c) {
  const { body, wheels, flames, lights, lamps } = c.m,
    night = track.info.night;
  body.rotation.z = c.st * Math.min(1, c.fs / 40) * 0.07;
  body.rotation.x = -c.tum + (c.brake ? 0.03 : 0);
  body.position.y = Math.sin(c.tum / 2) * 1.2;
  wheels.forEach((w, i) => {
    w.w.rotation.x = c.spin;
    if (i < 2) w.piv.rotation.y = c.st * 0.4;
  });
  flames.forEach(f => {
    f.visible = (c.boost > 0 || c.od || c.ram > 0) && !c.dead && !c.vanish;
    f.scale.y = 0.7 + Math.random() * 0.7;
  });
  lights.forEach(l => {
    l.material.color.setHex(0x8a0606);
    l.material.emissive.setHex(0xff1a0c);
    l.material.emissiveIntensity = l.userData.off ? 0 : c.brake ? 5 : night ? 1.6 : 0.25;
  });
  lamps.forEach(l => {
    l.material.emissiveIntensity = l.userData.off ? 0 : night ? 1.3 : 0.35;
  });
  c.m.eng.visible = !c.m.hood.visible;
}

function aimBeam(c, gy) {
  const b = beams[c.id];
  if (!b) return;
  const sn = Math.sin(c.h),
    cs = Math.cos(c.h);
  b.intensity = c.dead || c.ghost ? 0 : 2.6;
  b.position.set(c.x + sn * 1.5, gy + 1.3 + c.air, c.z + cs * 1.5);
  b.target.position.set(c.x + sn * 22, gy + 0.1, c.z + cs * 22);
  b.target.updateMatrixWorld();
}

// ---- Çizim: kamera
// Arkadan takip kamerası
function followCamera(c, dt) {
  const k = 1 - Math.exp(-7 * dt);
  c.camH += Math.atan2(Math.sin(c.h - c.camH), Math.cos(c.h - c.camH)) * k;
  const big = 1 + (c.m.root.scale.x - 1) * 0.6; // dev modda kamera uzaklaşır
  const sp = Math.max(0, c.fs) / MAXSPEED,
    dist = (9.5 + sp * 1.5) * big,
    sx = Math.sin(c.camH),
    sz = Math.cos(c.camH);
  const cx = c.x - sx * dist,
    cz = c.z - sz * dist,
    j = c.shake * 0.35,
    y = height(c.x, c.z) + c.air * 0.6;
  c.cam.position.set(
    cx + (Math.random() - 0.5) * j,
    Math.max(y + 4.6 * big, height(cx, cz) + 2.5) + (Math.random() - 0.5) * j,
    cz
  );
  const lx = c.x + sx * 9,
    lz = c.z + sz * 9;
  c.cam.lookAt(lx, (y + height(lx, lz)) / 2 + 1.5, lz);
  c.cam.fov += ((menuState.players === 2 ? 66 : 58) + sp * 16 + (c.boost ? 8 : 0) - c.cam.fov) * Math.min(1, dt * 5);
  c.cam.updateProjectionMatrix();
}

// seçim ekranı: arabanın etrafında dön
function orbitCamera(c, dt) {
  c.show += dt;
  const n = menuState.players,
    y = height(c.x, c.z) + c.air * 0.6,
    a = c.h + 0.65 + c.show * 0.45,
    f = n > 2 ? 64 : 40,
    d =
      n === 1
        ? 15
        : Math.max(8.5 + Math.max(0, c.cam.aspect - 0.6) * 9, 5.6 / (2 * Math.tan((f * Math.PI) / 360) * c.cam.aspect));
  c.cam.fov = f;
  c.cam.position.set(c.x + Math.sin(a) * d, y + 2.7, c.z + Math.cos(a) * d);
  c.cam.lookAt(c.x, y - 1.15, c.z);
  c.cam.updateProjectionMatrix();
}

// ---- Çizim: gösterge
function drawHud(c) {
  drawRank(c);
  drawHealth(c);
  drawGear(c);
  drawHeat(c);
  showGuide(c);
  pointToFoe(c);
  writeHtml(c.spdEl, Math.round(Math.abs(c.fs) * 3.4) + ' <small>km/s</small>');
  drawMessage(c, missileWarning(c));
}

// Sıra ya da hayaletle fark, tur ve süre
function drawRank(c) {
  const gap = race.ghostGap;
  writeHtml(
    c.posEl,
    !menuState.solo
      ? rankHtml(ranking().indexOf(c) + 1)
      : gap === null || race.state !== 'race'
        ? ''
        : `<span class="${gap <= 0 ? 'ok' : 'bad'}">${gap <= 0 ? '−' : '+'}${Math.abs(gap).toFixed(1)}</span><small> ${tr('sn')}</small>`
  );
  writeHtml(
    c.lapEl,
    `${tr('Tur')} ${Math.min(c.lap, track.info.laps)}/${track.info.laps}<span>${formatTime(race.clock)}</span>`
  );
}

function drawHealth(c) {
  const s = c.hpEl.firstChild.style;
  s.width = Math.max(0, (c.hp / c.spec.hp) * 100) + '%';
  s.background = c.hp > 0.6 * c.spec.hp ? '#4fd866' : c.hp > 0.3 * c.spec.hp ? '#ffc02e' : '#ff4030';
}

// Silah ve zıpkın satırları; yalnızca elde olan gösterilir
function drawGear(c) {
  const line = (on, keys, text) =>
      `<div class="${on ? 'rdy' : ''}">${keys.map(k => `<kbd>${tr(k)}</kbd>`).join('')} ${text}</div>`,
    L = keyLabels(c),
    solo = menuState.solo;
  const item = c.item
    ? line(
        true,
        !solo && AIMED[c.item] ? [L.fire + ' ▲', L.back + ' ▼'] : [L.fire],
        `<span class="it" style="background:${hexColor(ITEMCOLORS[c.item])}">${tr(ITEMS[c.item])}</span>`
      )
    : c.giant
      ? line(true, [], tr('Dev') + ' ' + c.giant.toFixed(1))
      : c.shield
        ? line(true, [], tr('Kalkan') + ' ' + c.shield.toFixed(1))
        : '';
  writeHtml(c.gearEl, item + (solo ? '' : line(!c.cd, [L.hook], tr('Zıpkın') + (c.cd ? ' ' + c.cd.toFixed(1) : ''))));
}

// Motor ısısı ve buhar
function drawHeat(c) {
  const s = c.htEl.firstChild.style;
  s.width = c.heat * 100 + '%';
  s.background = c.heat > 0.75 ? '#ff4030' : c.heat > 0.5 ? '#ff9d1a' : '#ffe14a';
  c.htEl.className = 'ht' + (c.heat > 0.75 || c.stall ? ' hot' : '');
  c.htEl.style.opacity = c.heat > 0.02 ? '' : 0;
  c.fogEl.style.opacity = c.fog * 0.8;
}

function pointToFoe(c) {
  const en = foe(c) || c,
    ed = Math.hypot(en.x - c.x, en.z - c.z),
    ea = Math.atan2(en.x - c.x, en.z - c.z) - c.camH;
  c.arrEl.style.opacity = !menuState.solo && race.state === 'race' && en !== c && !c.dead && ed < HOOKRANGE ? 1 : 0; // ok yalnızca rakip zıpkın menzilindeyken görünür
  c.arrEl.firstChild.style.transform = `rotate(${-ea}rad)`;
}

// Üstüne füze geliyorsa uyarı yazısı; yaklaştıkça sıklaşan bip
function missileWarning(c) {
  const mis = race.state === 'race' && !menuState.solo && !c.dead && incomingMissile(c),
    warn =
      mis && mis[1] < 150 ? tr(mis[2] < 0 ? 'FÜZE ARKANDA!' : 'FÜZE KARŞIDAN!') + ' ' + Math.round(mis[1]) + ' m' : '';
  if (warn && performance.now() - (c.warnAt || 0) > 90 + mis[1] * 3) {
    c.warnAt = performance.now();
    beep(1250, 0.05, 0.05);
  }
  c.msgEl.style.color = warn ? '#ff5a4a' : '';
  return warn;
}

// Ekranın ortasındaki yazı: aynı anda birkaçı varsa önemli olan yazılır
function drawMessage(c, warn) {
  if (race.state === 'race' && inTug(c))
    writeHtml(
      c.msgEl,
      `${tr('GAZA BAS BAS BAS!')}<span class="bar"><i style="width:${50 + (((race.tug.a === c ? 1 : -1) * race.tug.bal) / 14) * 100}%"></i></span>`
    );
  else
    writeHtml(
      c.msgEl,
      usesPad(c) && c.padId === null
        ? tr('OYUN KOLU BAĞLI DEĞİL')
        : race.state !== 'race'
          ? ''
          : warn
            ? warn
            : c.noteT
              ? c.note
              : c.wrong > 0.7
                ? tr('TERS YÖN!')
                : c.slow
                  ? tr(track.info.slowName)
                  : c.od && c.heat > 0.75
                    ? tr('MOTOR KIZIYOR!')
                    : ''
    );
}

// Üç kişide boş kalan dördüncü köşe: sıralama
function drawStandings() {
  if (menuState.players !== 3 || race.state === 'menu') return;
  const h = `<ol>${ranking()
    .map((c, i) => `<li class="p${c.id}"><b>${i + 1}</b>${nameOf(c)}</li>`)
    .join('')}</ol>`;
  if (h !== menuState.standingsHtml) standingsEl.innerHTML = menuState.standingsHtml = h;
}

// ---- Çizim: bir oyuncunun ekranı
function drawView(c, i) {
  fadeCars(c);
  showBoxes(i);
  const hid = race.state === 'menu' ? race.cars.filter(o => o !== c && o.m.root.visible) : [];
  hid.forEach(o => (o.m.root.visible = false));
  // 70 m'den uzakta seçilemeyen ufak parçalar
  const tiny = race.cars
    .filter(o => o !== c && Math.hypot(o.x - c.x, o.z - c.z) > 70)
    .flatMap(o => o.m.tiny.filter(m => m.visible));
  tiny.forEach(m => (m.visible = false));
  renderView(c, i);
  hid.forEach(o => (o.m.root.visible = true));
  tiny.forEach(m => (m.visible = true));
}

// Kameranın önünü kapatan arabaları saydamlaştır
function fadeCars(c) {
  for (const o of race.cars) {
    const dx = o.x - c.x,
      dz = o.z - c.z,
      back = -(dx * Math.sin(c.camH) + dz * Math.cos(c.camH));
    const ghost =
      (o !== c && back > 2 && back < 16 && Math.abs(dx * Math.cos(c.camH) - dz * Math.sin(c.camH)) < 4
        ? 0.22
        : o.ghost
          ? 0.34
          : 1) * (o.vanish ? (o === c ? 0.4 : 0.03) : 1);
    o.m.mats.forEach(([m, a, t]) => {
      m.opacity = a * ghost;
      m.transparent = t || ghost < 1;
    });
  }
}

// Kutuyu alan oyuncu onu bir süre görmez, ötekiler görür
function showBoxes(i) {
  for (const t of race.things)
    if (t.type === 'box') {
      const q = t.pop[i] || 0;
      t.mesh.visible = q > 0;
      t.mesh.scale.setScalar(1.35 * Math.max(0.01, q * (1 + Math.sin(q * Math.PI) * 0.4)));
      t.mesh.updateMatrixWorld();
    }
}

const standingsEl = document.getElementById('q4');

const minimapCtx = document.getElementById('map').getContext('2d');
const minimapX = x => 170 - (x - track.minimapFit.x) * track.minimapFit.s,
  minimapY = z => 170 - (z - track.minimapFit.z) * track.minimapFit.s;

function drawMap() {
  minimapCtx.clearRect(0, 0, 340, 340);
  minimapCtx.lineJoin = 'round';
  for (const f of track.forks) {
    minimapCtx.beginPath();
    f.P.forEach((p, i) =>
      i ? minimapCtx.lineTo(minimapX(p.x), minimapY(p.z)) : minimapCtx.moveTo(minimapX(p.x), minimapY(p.z))
    );
    minimapCtx.lineWidth = 14;
    minimapCtx.strokeStyle = '#14202bb0';
    minimapCtx.stroke();
    minimapCtx.lineWidth = 6;
    minimapCtx.strokeStyle = '#ffc21a';
    minimapCtx.stroke();
  }
  minimapCtx.beginPath();
  track.points.forEach((p, i) =>
    i ? minimapCtx.lineTo(minimapX(p.x), minimapY(p.z)) : minimapCtx.moveTo(minimapX(p.x), minimapY(p.z))
  );
  minimapCtx.closePath();
  minimapCtx.lineWidth = 18;
  minimapCtx.strokeStyle = '#14202bb0';
  minimapCtx.stroke();
  minimapCtx.lineWidth = 9;
  minimapCtx.strokeStyle = '#ffffff';
  minimapCtx.stroke();
  [...race.cars].reverse().forEach(c => {
    if (c.vanish || (c.ghost && (!c.on || c.dead))) return;
    minimapCtx.globalAlpha = c.ghost ? 0.5 : 1;
    minimapCtx.beginPath();
    minimapCtx.arc(minimapX(c.x), minimapY(c.z), c.human ? 13 : 8, 0, 7);
    minimapCtx.fillStyle = COLORS[c.color][1];
    minimapCtx.fill();
    minimapCtx.lineWidth = 4;
    minimapCtx.strokeStyle = '#14202b';
    minimapCtx.stroke();
    minimapCtx.globalAlpha = 1;
  });
}
