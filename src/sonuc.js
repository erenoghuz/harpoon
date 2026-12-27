// ---------- Yarış sonu, rekorlar ----------
function finishSolo() {
  const c = race.cars[0],
    g = race.ghostRun,
    win = !g || c.ft < g.t,
    dif = g ? Math.abs(c.ft - g.t).toFixed(2) : 0;
  if (win) {
    race.ghosts[track.info.name] = { v: GHOSTVERSION, t: c.ft, m: c.model, c: c.color, d: race.tape };
    try {
      localStorage.setItem('yaris_hayalet', JSON.stringify(race.ghosts));
    } catch (e) {}
  }
  bigEl.innerHTML =
    `<h1 class="${win ? 'ok' : 'bad'}">${tr(!g ? 'HAYALETİN HAZIR!' : win ? 'HAYALETİ GEÇTİN!' : 'HAYALET KAZANDI')}</h1><ol><li>${tr('Süren')}<span>${formatTimeFine(c.ft)}</span></li>` +
    (g
      ? `<li>${tr('Hayalet')}, ${MODELS[g.m].name}<span>${formatTimeFine(g.t)}</span></li><li>${tr('Fark')}<span>${dif} ${tr('sn')} ${tr(win ? 'öndesin' : 'geridesin')}</span></li>`
      : '') +
    `<li>${tr('En iyi turun')}<span>${formatTimeFine(c.best)}</span></li></ol>` +
    `${win ? `<p>${tr('Bu yarış yeni hayaletin oldu.')}</p>` : ''}<div class="acts"><button data-a="go" class="go">${tr('TEKRAR')}</button><button data-a="menu">${tr('Menü')}</button></div>`;
}

const formatTimeFine = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(2).padStart(5, '0');
const formatTime = t => Math.floor(t / 60) + ':' + (t % 60).toFixed(1).padStart(4, '0');

function finish() {
  race.state = 'end';
  race.endedAt = performance.now();
  bigEl.className = 'panel end';
  const o = ranking(),
    res = c =>
      (c.won ? formatTime(c.ft) : Math.round((o[0].prog - c.prog) * track.spacing) + ' ' + tr('m geride')) +
      (c.kills ? ' · ' + plural(c.kills, 'parçalama', 'wreck', 'wrecks') : '');
  if (menuState.solo) finishSolo();
  else
    bigEl.innerHTML =
      `<h1>${nameOf(o[0]).toLocaleUpperCase(menuState.lang)} ${tr('KAZANDI')}</h1><div class="pod">` +
      [1, 0, 2]
        .filter(i => o[i])
        .map(
          i => `<div class="r${i + 1} p${o[i].id}"><b>${nameOf(o[i])}</b><span>${res(o[i])}</span><i>${i + 1}</i></div>`
        )
        .join('') +
      '</div>' +
      (o[3]
        ? `<ol>${o
            .slice(3)
            .map((c, i) => `<li class="p${c.id}">${i + 4}<b>${nameOf(c)}</b><span>${res(c)}</span></li>`)
            .join('')}</ol>`
        : '') +
      `<div class="acts"><button data-a="go" class="go">${tr('RÖVANŞ')}</button><button data-a="menu">${tr('Menü')}</button></div>`;
  [523, 659, 784, 1046].forEach((f, i) => setTimeout(beep, i * 130, f, 0.3));
}

// Tur rekorları tarayıcıda saklanır
try {
  menuState.records = JSON.parse(localStorage.getItem('yaris_rekor3')) || {};
} catch (e) {}

function lapDone(c) {
  const t = race.clock - c.lapStart,
    old = menuState.records[track.info.name];
  c.lapStart = race.clock;
  c.best = c.best ? Math.min(c.best, t) : t;
  if (!c.human || (old && old.t <= t)) return false;
  menuState.records[track.info.name] = { t, car: c.spec.name };
  try {
    localStorage.setItem('yaris_rekor3', JSON.stringify(menuState.records));
  } catch (e) {}
  return !!old;
}
