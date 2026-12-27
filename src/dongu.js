// ---------- Ana döngü ----------
function step(dt) {
  if (race.state === 'menu') return;
  if (race.state === 'count') {
    race.countdown -= dt;
    const n = Math.ceil(race.countdown / 0.8);
    if (n !== race.lastBeep) {
      race.lastBeep = n;
      beep(n > 0 ? 440 : 880, n > 0 ? 0.15 : 0.4);
      bigEl.innerHTML = `<h1>${n > 0 ? n : tr('BAS!')}</h1>`;
    }
    if (race.countdown <= 0) {
      race.state = 'race';
      race.humans.forEach((c, i) => {
        if (c.press > 0 && c.press < 0.45 && gasOn(c)) {
          c.boost = 0.9;
          say(c, 'ROKET KALKIŞ!');
          sfx('whoosh', c, 0.6);
        }
      });
    }
    return;
  }
  if (race.state === 'race') {
    race.clock += dt;
    if (race.clock > 0.8 && bigEl.innerHTML) bigEl.innerHTML = '';
    if (race.endAt && race.clock > race.endAt) finish();
  }
  race.cars.forEach(c => (c.ghost ? stepGhost(c) : stepCar(c, dt, rival(c))));
  if (menuState.solo) record(race.cars[0]);
  for (let i = 0; i < race.cars.length; i++)
    for (let j = i + 1; j < race.cars.length; j++) collide(race.cars[i], race.cars[j]);
  stepWorld(dt);
}

function frame(now) {
  const dt = Math.min(0.1, (now - race.lastFrameAt) / 1000);
  race.lastFrameAt = now;
  pollPads();
  race.pendingTime += dt * (race.slowmo > 0 ? 0.3 : 1);
  race.slowmo -= dt;
  while (race.pendingTime >= 1 / 120) {
    step(1 / 120);
    race.pendingTime -= 1 / 120;
  }
  draw(dt);
  requestAnimationFrame(frame);
}

// Oyun burada başlar
setMap(0);
lineup();
menu();
race.lastFrameAt = performance.now();
requestAnimationFrame(frame);
