// ---------- Kadro: arabalar, kontroller, başlangıç dizilişi ----------
function setCar(c, model, color) {
  if (c.m) {
    scene.remove(c.m.root);
    c.m.root.traverse(o => {
      if (o.material) {
        if (o.material.map) o.material.map.dispose();
        o.material.dispose();
        o.geometry.dispose();
      }
    });
  }
  c.model = (model + MODELS.length) % MODELS.length;
  c.spec = MODELS[c.model];
  c.color = (color + COLORS.length) % COLORS.length;
  c.m = makeCar(c.spec, COLORS[c.color][0]);
  document.body.style.setProperty('--c' + c.id, COLORS[c.color][1]);
}

const KEYS = [['KeyW', 'KeyS', 'KeyA', 'KeyD'], ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'], []]; // klavye takımları: WASD, yön tuşları; sonuncusu oyun kolu (klavye tuşu yok)
const ALIAS = { ArrowUp: 'KeyW', ArrowDown: 'KeyS', ArrowLeft: 'KeyA', ArrowRight: 'KeyD' }; // tek kişide oklar da çalışır
// silahı arkaya atma tuşu
const BACKKEYS = [['KeyQ'], ['KeyJ', 'Numpad3'], []],
  ABILITYWAIT = 14;
const HOOKKEYS = [['Space'], ['KeyL', 'Numpad1'], []],
  FIREKEYS = [['KeyE'], ['KeyK', 'Numpad2'], []];

// ekranda gösterilen tuş adları
const KEYLABELS = [
  { fire: 'E', back: 'Q', hook: 'Boşluk' },
  { fire: 'K', back: 'J', hook: 'L' },
  { fire: 'X', back: 'LB', hook: 'Y' }
];

// Kontrol seçimi: 0 WASD, 1 yön tuşları, 2-5 oyun kolu 1-4. Her kontrol tek oyuncudadır; seçim tarayıcıda saklanır
const CONTROLNAMES = ['WASD', 'Yön tuşları', 'Oyun kolu 1', 'Oyun kolu 2', 'Oyun kolu 3', 'Oyun kolu 4'];

try {
  const v = JSON.parse(localStorage.getItem('yaris_kontrol'));
  if (Array.isArray(v) && v.length === 4 && new Set(v).size === 4 && v.every(q => CONTROLNAMES[q]))
    menuState.controls = v;
} catch (e) {}

const usesPad = c => menuState.controls[c.id] > 1,
  keySet = c => (usesPad(c) ? 2 : menuState.players === 1 ? 0 : menuState.controls[c.id]),
  keyLabels = c => KEYLABELS[keySet(c)];

// başkasındaki kontrol seçilirse iki oyuncu değiş tokuş yapar
function setCtl(i, v) {
  if (menuState.players === 1 && v < 2 && menuState.controls[i] < 2) return;
  const o = menuState.controls.indexOf(v);
  if (o >= 0) menuState.controls[o] = menuState.controls[i];
  menuState.controls[i] = v;
  try {
    localStorage.setItem('yaris_kontrol', JSON.stringify(menuState.controls));
  } catch (e) {}
  for (const k in menuState.keysDown) menuState.keysDown[k] = false;
  beep(520, 0.06);
  menu();
}

const COLORNAMES = ['Kırmızı', 'Mavi', 'Beyaz', 'Sarı', 'Yeşil', 'Turuncu', 'Lacivert', 'Siyah'];

const nameOf = c =>
  c.human
    ? menuState.lang === 'en'
      ? 'Player ' + (c.id + 1)
      : c.id + 1 + '. Oyuncu'
    : tr(COLORNAMES[c.color]) + ' bot';

// Kadro sabittir (4 oyuncu + botlar); lineup() moda göre piste çıkanları seçer
const roster = [0, 1, 3, 2, 4, 5, 6, 7].slice(0, 4 + MAXBOTS).map((k, i) => {
  const c = { id: i, human: i < 4, show: 0 };
  setCar(c, i % 4, k); // araba sayısını aşan sıra başa döner
  return c;
});

// gece farları
const beams = roster.slice(0, 4).map(() => {
  const b = new THREE.SpotLight(0xfff0d0, 2.6, 75, 0.5, 0.7, 1.2);
  scene.add(b, b.target);
  return b;
});

function syncBeams() {
  beams.forEach((b, i) => (b.visible = !!track.info.night && i < menuState.players));
}

race.humans = roster.slice(0, 4);
race.cars = roster;

const rival = c => (c.human ? race.humans.filter(o => o !== c).sort((a, b) => b.prog - a.prog)[0] || c : c); // öndeki diğer oyuncu

race.humans.forEach(c => {
  c.cam = cameras[c.id];
  c.hud = document.getElementById('h' + c.id);
  c.hud.classList.add('p' + c.id);
  ['pos', 'lap', 'msg', 'spd', 'hp', 'gear', 'arr', 'dir', 'ht', 'fog'].forEach(
    k => (c[k + 'El'] = c.hud.querySelector('.' + k))
  );
});

const ROPECOLORS = [0xffc0b0, 0x9be0ff, 0xffe9a0, 0xf0f4f8];

for (const c of roster) {
  // kalkan küresi ve zıpkın ipi
  c.bubble = new THREE.Mesh(
    new THREE.SphereGeometry(3.6, 40, 28),
    stdMat({
      color: 0x2aa8e0,
      emissive: 0x1580c0,
      emissiveIntensity: 0.35,
      roughness: 0.05,
      metalness: 0.3,
      transparent: true,
      opacity: 0.26,
      depthWrite: false
    })
  );
  c.rope = new THREE.Mesh(
    new THREE.BoxGeometry(0.22, 0.22, 1),
    new THREE.MeshBasicMaterial({ color: ROPECOLORS[c.id % 4] })
  );
  c.tip = new THREE.Mesh(new THREE.ConeGeometry(0.6, 1.8, 6).rotateX(Math.PI / 2), stdMat({ color: 0xe8eef2 }));
  c.rope.frustumCulled = false;
  scene.add(c.bubble, c.rope, c.tip);
}

function lineup() {
  race.humans = roster.slice(0, menuState.players);
  race.bots = menuState.botsOn ? roster.slice(4, 4 + Math.min(MAXBOTS, MAXCARS - menuState.players)) : [];
  roster[1].ghost = menuState.solo;
  race.cars = menuState.solo ? roster.slice(0, 2) : [...race.humans, ...race.bots];
  // renkler çakışmasın
  const used = [];
  if (!menuState.solo)
    for (const c of race.cars) {
      let k = c.color;
      while (used.includes(k)) k = (k + 1) % COLORS.length;
      used.push(k);
      if (k !== c.color) setCar(c, c.model, k);
    }
  for (const c of roster)
    if (!race.cars.includes(c)) {
      c.m.root.visible = c.bubble.visible = c.rope.visible = c.tip.visible = false;
      c.hook = null;
    }
  syncBeams();
  if (audio.engines)
    audio.engines.forEach((e, i) => {
      if (i >= menuState.players) hush(e);
    });
  document.body.classList.remove('n1', 'n2', 'n3', 'n4');
  document.body.classList.add('n' + menuState.players);
  document.body.style.setProperty('--n', menuState.players);
}

const ranking = () => [...race.cars].sort((a, b) => b.won - a.won || b.prog - a.prog);

// Yarışı başa alır. Arabanın alanları:
//   x, z, h (baktığı yön), vx, vz, fs (ileri hız), ls (yana kayma), st (direksiyon), air, vy (yükseklik), tw (savrulma), tum (takla)
//   idx (en yakın pist noktası), prog (baştan beri geçtiği nokta sayısı), lat (yolun ortasından uzaklık), hw (oradaki asfaltın yarısı)
//   fk, fi (içinde olduğu ayrım ve oradaki noktası), pf (bir önceki fi), lap, seen (sayılmış tur), ft (bitiş süresi)
//   boost, slow, stall, shield, giant, inv ... : kalan saniye, TIMERS her adımda azaltır; dead: geri dönmesine kalan; cd: zıpkının dolmasına kalan
//   od (motoru zorluyor), heat (motor ısısı), charge (dolan drift turbosu), held (onu çeken araba), hook (attığı zıpkın)
//   lane, base (botun tuttuğu şerit), note (ekrandaki yazısı), camH (kameranın yönü)
function reset() {
  track.forks.forEach(f => (f.bar.off = 0));
  race.parts.forEach(killPart);
  race.shots.forEach(s => fxGroup.remove(s.mesh));
  race.parts = [];
  race.shots = [];
  race.things.forEach(t => {
    t.off = 0;
    t.got = {};
    t.pop = {};
  });
  race.slowmo = 0;
  clearMarks();
  race.tug = null;
  race.steamClouds = [];
  race.cars.forEach((c, i) => {
    // Botlar önde, oyuncular yan yana arka sırada başlar
    const g = c.human ? race.bots.length + i : i - race.humans.length,
      back = 5 + (g >> 1) * 4,
      s = track.count - back,
      o = g % 2 ? 4.5 : -4.5,
      [x, z] = roadAt(s, o);
    Object.assign(c, {
      x,
      z,
      h: Math.atan2(track.tangents[s].x, track.tangents[s].z),
      vx: 0,
      vz: 0,
      st: 0,
      idx: s,
      prog: -back,
      lat: o,
      boost: 0,
      slow: 0,
      draft: 0,
      spin: 0,
      fs: 0,
      ls: 0,
      wrong: 0,
      fk: null,
      fi: 0,
      pf: undefined,
      guide: -2,
      gap: false,
      hw: track.halfWidth,
      lap: 1,
      lapStart: 0,
      best: 0,
      shake: 0,
      ft: 0,
      brake: false,
      lane: o,
      base: o,
      hp: c.spec.hp,
      press: 0,
      won: 0,
      seen: 1,
      charge: 0,
      hold: 0,
      kills: 0,
      dead: 0,
      inv: 0,
      shield: 0,
      giant: 0,
      cd: 0,
      hook: null,
      held: null,
      heldT: 0,
      item: null,
      od: false,
      heat: 0,
      stall: 0,
      steam: 0,
      tapT: -9,
      gasWas: true,
      brakeWas: false,
      brakeAt: -9,
      yet: 5,
      ram: 0,
      dash: 0,
      vanish: 0,
      slick: 0,
      bump: 0,
      fog: 0,
      air: 0,
      vy: 0,
      tw: 0,
      tum: 0,
      note: '',
      noteT: 0
    });
    fixCar(c);
    c.camH = c.h;
  });
}
