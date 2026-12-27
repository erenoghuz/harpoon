// ---------- Girdi ----------
addEventListener('keydown', e => {
  if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
  if (e.repeat) return;
  const code = (menuState.players === 1 && ALIAS[e.code]) || e.code,
    mine = race.humans.some(c => KEYS[keySet(c)].includes(code));
  menuState.keysDown[code] = true;
  audioInit();
  if (e.target.closest && e.target.closest('button') && (e.code === 'Space' || e.code === 'Enter')) return;
  if (race.state === 'count')
    race.humans.forEach(c => {
      if (code === KEYS[keySet(c)][0]) c.press = race.countdown;
    });
  if (race.state === 'race')
    race.humans.forEach(c => {
      const hit = l => l[keySet(c)].includes(e.code);
      if (hit(FIREKEYS)) useItem(c);
      else if (hit(BACKKEYS) && !menuState.solo) useItem(c, -1);
      else if (hit(HOOKKEYS) && !menuState.solo) fireHook(c);
    });
  if (e.code === 'KeyN') audio.musicOn = !audio.musicOn;
  else if (e.code === 'KeyM') audio.muted = !audio.muted;
  else if (e.code === 'Escape') {
    menuState.helpOn = false;
    menu();
  } else if (menuState.helpOn && race.state === 'menu') {
    if (e.code === 'Space' || e.code === 'Enter') {
      menuState.helpOn = false;
      menu();
    }
  } else if (/^Digit[1-3]$/.test(e.code) && (race.state === 'menu' || race.state === 'end')) {
    setMap(e.code.slice(-1) - 1);
    menu();
  } else if (race.state === 'menu') {
    if (e.code === 'Space' || e.code === 'Enter') start();
    else if (mine) race.humans.forEach(c => pick(c, KEYS[keySet(c)].indexOf(code)));
    else if (e.code === 'KeyP') setMode((menuState.players % 4) + 1, menuState.botsOn);
    else if (e.code === 'KeyB') setMode(menuState.players, !menuState.botsOn);
  } else if (
    e.code === 'KeyR' ||
    (race.state === 'end' && performance.now() - race.endedAt > 1200 && (e.code === 'Space' || e.code === 'Enter'))
  )
    start();
});

// klavyeyle odaklanıp basma
addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b && !e.detail) act(b.dataset.a);
});

addEventListener('keyup', e => {
  menuState.keysDown[(menuState.players === 1 && ALIAS[e.code]) || e.code] = false;
});

addEventListener('blur', () => {
  for (const k in menuState.keysDown) menuState.keysDown[k] = false;
});

addEventListener('pointerdown', e => {
  audioInit();
  const b = e.target.closest('button');
  if (b) act(b.dataset.a);
});

// k: yukarı, aşağı, sol, sağ
function pick(c, k) {
  if (k === 2 || k === 3) pickCar(c, k === 2 ? -1 : 1);
  else if (k >= 0) pickColor(c, c.color + (k ? 1 : -1), k ? 1 : -1);
}

// Oyun kolları: düğmesine ilk basılan kol 1, sonraki 2 olur; çıkan kolun numarası yeni takılana kalır. Hangi oyuncunun hangi kolu kullandığı menüden seçilir

roster.forEach(c => (c.padId = c.pad = null));

function pollPads() {
  const list = navigator.getGamepads
    ? [...navigator.getGamepads()].filter(p => p && p.connected && p.buttons.length > 7)
    : [];
  let news = false;
  const live = n => menuState.padIndex[n] !== null && list.some(p => p.index === menuState.padIndex[n]);
  for (const p of list)
    if (!menuState.padIndex.includes(p.index) && p.buttons.some(q => q.pressed)) {
      const n = [0, 1, 2, 3].find(n => !live(n));
      if (n !== undefined) menuState.padIndex[n] = p.index;
    }
  for (let n = 0; n < 4; n++)
    if (menuState.padConnected[n] !== live(n)) {
      menuState.padConnected[n] = !menuState.padConnected[n];
      news = true;
    }
  for (const c of roster) {
    const n = menuState.controls[c.id] - 2,
      id = c.id < menuState.players && n >= 0 && menuState.padConnected[n] ? menuState.padIndex[n] : null;
    if (c.padId !== id) {
      c.padId = id;
      c.pad = null;
      news = true;
    }
  }
  if (news && race.state === 'menu') menu();
  list.forEach(p => {
    const c = roster.find(q => q.padId === p.index);
    if (!c) return;
    const was = c.pad ? c.pad.on : null,
      b = (...n) => n.some(q => p.buttons[q] && (p.buttons[q].pressed || p.buttons[q].value > 0.35)),
      x = p.axes[0] || 0,
      y = p.axes[1] || 0;
    const on = {
        gas: b(7, 0),
        brake: b(6, 1),
        fire: b(2),
        back: b(4),
        hook: b(3, 5),
        go: b(9),
        esc: b(8),
        dirs: [b(12) || y < -0.6, b(13) || y > 0.6, b(14) || x < -0.6, b(15) || x > 0.6]
      },
      hit = k => was && on[k] && !was[k];
    c.pad = { on, gas: on.gas, brake: on.brake, steer: b(14) ? 1 : b(15) ? -1 : Math.abs(x) > 0.15 ? -x : 0 };
    if (!was) return;
    if (hit('esc') && race.state !== 'menu') {
      menu();
      return;
    }
    if (race.state === 'count' && hit('gas')) c.press = race.countdown;
    if (race.state === 'race') {
      if (hit('fire')) useItem(c);
      if (hit('back') && !menuState.solo) useItem(c, -1);
      if (hit('hook') && !menuState.solo) fireHook(c);
    } else if (menuState.helpOn && race.state === 'menu') {
      if (hit('go') || hit('gas') || hit('brake')) {
        menuState.helpOn = false;
        menu();
      }
    } else if (
      hit('go') &&
      (race.state === 'menu' || (race.state === 'end' && performance.now() - race.endedAt > 1200))
    )
      start();
    else if (race.state === 'menu') {
      const k = on.dirs.findIndex((v, q) => v && !was.dirs[q]);
      if (k >= 0) pick(c, k);
    }
  });
}

const gasOn = c => !!(menuState.keysDown[KEYS[keySet(c)][0]] || (c.pad && c.pad.gas));

function start() {
  menuState.helpOn = false;
  menuState.grid = true;
  updateAspects();
  if (menuState.solo) loadGhost();
  reset();
  race.state = 'count';
  race.countdown = 2.4;
  race.clock = 0;
  race.endAt = 0;
  race.lastBeep = 0;
  bigEl.className = '';
  document.body.classList.remove('menu');
}
