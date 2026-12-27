// ---------- Menü ----------
// Harita kartlarındaki küçük pist çizimleri (yarıştaki küçük haritayla aynı yönde)
const MAPSHAPES = MAPS.map(m => {
  const [kx, kz] = m.xf || [1, 1],
    q = m.pts.map(p => [-p[0] * kx, -p[1] * kz]),
    lo = [0, 1].map(a => Math.min(...q.map(p => p[a]))),
    hi = [0, 1].map(a => Math.max(...q.map(p => p[a]))),
    k = 88 / Math.max(hi[0] - lo[0], hi[1] - lo[1]);
  return `<svg viewBox="0 0 100 100"><polygon points="${q.map(p => [0, 1].map(a => (50 + (p[a] - (lo[a] + hi[a]) / 2) * k).toFixed(1)).join()).join(' ')}"/></svg>`;
});

function helpPanel() {
  const k = (...a) => a.map(q => `<kbd>${tr(q)}</kbd>`).join(' '),
    two = menuState.players > 1,
    row = (n, a, b, p) => `<tr><th>${tr(n)}</th><td>${a}</td>${two ? `<td>${b}</td>` : ''}<td>${p}</td></tr>`;
  return (
    `<div class="help"><h2>${tr('Kontroller')}</h2><table><tr><th></th><th>${tr(two ? 'WASD' : 'Klavye')}</th>${two ? `<th>${tr('Yön tuşları')}</th>` : ''}<th>${tr('Oyun kolu')}</th></tr>` +
    row(
      'Sür',
      k('W', 'A', 'S', 'D') + (two ? '' : ` ${tr('ya da')} ` + k('◀ ▲ ▼ ▶')),
      k('◀ ▲ ▼ ▶'),
      k('Sol çubuk') + ` ${tr('gaz')} ` + k('A') + ` ${tr('fren')} ` + k('B')
    ) +
    row(menuState.solo ? 'Turbo' : 'Silah', k('E'), k('K'), k('X')) +
    (menuState.solo
      ? ''
      : row('Silahı arkaya at', k('Q'), k('J'), k('LB')) + row('Zıpkın', k('Boşluk'), k('L'), k('Y'))) +
    row('Başlat / menü', k('Boşluk', 'Esc'), k('Enter', 'Esc'), k('Start', 'Back')) +
    `</table><ul><li>${tr('Gaza iki kez basıp tut: motor zorlanır, gazı bırakınca soğur.')}</li><li>${tr('Virajda fren + yön ile kay.')}</li>${menuState.solo ? '' : `<li>${tr('Zıpkın yersen hemen frene bas, ip kopar.')}</li>`}<li>${tr('Oyun kolunu tak, bir düğmesine bas ve menüden seç: ilk basılan 1, sonraki 2 olur. Menüde sol çubuk araba ve renk seçer.')}</li><li>${k('M')} ${tr('ses')} &nbsp; ${k('N')} ${tr('müzik')} &nbsp; ${k('P')} ${tr('oyuncu sayısı')} &nbsp; ${k('B')} ${tr('botlar')} &nbsp; ${k('1', '2', '3')} ${tr('harita')}</li></ul><div class="acts"><button data-a="help" class="go">${tr('TAMAM')}</button></div></div>`
  );
}

function menu() {
  race.state = 'menu';
  race.clock = 0;
  menuState.grid = false;
  updateAspects();
  if (menuState.solo) loadGhost();
  reset();
  bigEl.className = 'sel';
  document.body.classList.add('menu');
  const rec = menuState.records[track.info.name],
    BAR = ['Son hız', 'Viraj', 'Hızlanma', 'Dayanıklılık'],
    on = v => (v ? ' class="on" aria-pressed="true"' : ' aria-pressed="false"');
  // Kontrol düğmeleri: 3. ve 4. kol yalnızca takılıysa ya da seçiliyse görünür; başka oyuncudaki soluk durur
  const taken = v => menuState.controls.indexOf(v) >= 0 && menuState.controls.indexOf(v) < menuState.players,
    keys = c =>
      `<div class="ctl">${CONTROLNAMES.map((n, v) => {
        if (menuState.players === 1 ? v === 1 : v > 3 && !menuState.padConnected[v - 2] && !taken(v)) return '';
        if (menuState.players === 1 && v > 3 && !menuState.padConnected[v - 2] && menuState.controls[0] !== v)
          return '';
        const me = menuState.players === 1 && !v ? menuState.controls[0] < 2 : menuState.controls[c.id] === v;
        return `<button data-a="ctl,${c.id},${v}"${on(me)}${!me && taken(v) ? ` data-t title="${tr('Seçersen o oyuncuyla değişirsiniz')}"` : ''}>${tr(menuState.players === 1 && !v ? 'Klavye' : n)}${v > 1 && menuState.padConnected[v - 2] ? '<i></i>' : ''}</button>`;
      }).join('')}</div>`;
  const idle = menuState.padConnected.findIndex((u, n) => u && !taken(n + 2));
  bigEl.innerHTML =
    `<header><h1>HARPOON</h1><div class="lang">${['tr', 'en'].map(l => `<button data-a="lang,${l}" aria-label="${l === 'tr' ? 'Türkçe' : 'English'}"${on(l === menuState.lang)}>${l.toUpperCase()}</button>`).join('')}</div><div class="maps">${MAPS.map((m, i) => `<button data-a="map,${i}"${on(i === track.no)}>${MAPSHAPES[i]}${tr(m.name)}</button>`).join('')}</div>
<div class="mode">${[1, 2, 3, 4].map(n => `<button data-a="mode,${n}"${on(n === menuState.players)}>${plural(n, 'kişi', 'player', 'players')}</button>`).join('')}<i></i><button data-a="bots"${on(menuState.botsOn)}>${tr(menuState.botsOn ? 'Botlar açık' : 'Botlar kapalı')}</button></div></header><div class="two">` +
    views()
      .map(
        c => `<section class="p${c.id}"><h2><span>${menuState.players === 1 ? tr('Araban') : nameOf(c)}</span></h2>${keys(c)}
<div class="pick"><button data-a="car,${c.id},-1" aria-label="${tr('Önceki araba')}">◀</button><strong title="${tr(c.spec.pro)}. ${tr(c.spec.con)}.">${c.spec.name}</strong><button data-a="car,${c.id},1" aria-label="${tr('Sonraki araba')}">▶</button></div>
<div class="cols">${COLORS.map((k, i) => `<button data-a="col,${c.id},${i}" aria-label="${tr(COLORNAMES[i])}"${on(i === c.color)} style="background:#${k[0].toString(16).padStart(6, '0')}"></button>`).join('')}</div>
<dl>${BAR.map((b, i) => `<dt>${tr(b)}</dt><dd>${[1, 2, 3, 4, 5].map(n => `<i class="${n <= c.spec.bars[i] ? 'f' : ''}"></i>`).join('')}</dd>`).join('')}</dl>${usesPad(c) && c.padId === null ? `<div class="wait">${tr('Oyun kolunu tak, bir düğmesine bas')}</div>` : ''}</section>`
      )
      .join('') +
    `</div><footer><div class="acts"><button data-a="go" class="go">${tr('BAŞLA')}</button><button data-a="help">${tr('Kontroller')}</button></div><p>${[plural(track.info.laps, 'tur', 'lap', 'laps'), !menuState.solo ? '' : race.ghostRun ? `${tr('Hayaletin')} ${formatTimeFine(race.ghostRun.t)}` : tr('Bu yarış hayaletin olacak'), rec ? `${tr('Tur rekoru')} ${formatTime(rec.t)}` : '', idle >= 0 ? `<span class="ok">${tr(CONTROLNAMES[idle + 2])} ${tr('bağlı, bir oyuncu için seç')}</span>` : ''].filter(Boolean).join(' &nbsp;·&nbsp; ')}</p></footer><small id="ver">${tr('Sürüm')}: ${tr('24 Aralık')}, 23:40</small>${menuState.helpOn ? helpPanel() : ''}`;
}

function pickCar(c, dir) {
  setCar(c, c.model + dir, c.color);
  beep(420, 0.06);
  menu();
}

function pickColor(c, i, dir = 0) {
  const n = COLORS.length;
  i = (i + n) % n;
  // iki oyuncu aynı renk olmasın
  if (!menuState.solo) {
    if (!dir && race.humans.some(o => o !== c && o.color === i)) return;
    while (race.humans.some(o => o !== c && o.color === i)) i = (i + (dir || 1) + n) % n;
  }
  setCar(c, c.model, i);
  if (!menuState.solo) lineup();
  beep(520, 0.06);
  menu();
}

function act(a) {
  const [k, i, v] = a.split(',');
  if (k === 'mode') setMode(+i, menuState.botsOn);
  else if (k === 'bots') setMode(menuState.players, !menuState.botsOn);
  else if (k === 'map') {
    setMap(+i);
    menu();
  } else if (k === 'car') pickCar(race.humans[i], +v);
  else if (k === 'col') pickColor(race.humans[i], +v);
  else if (k === 'ctl') setCtl(+i, +v);
  else if (k === 'lang') setLang(i);
  else if (k === 'menu') menu();
  else if (k === 'help') {
    menuState.helpOn = !menuState.helpOn;
    menu();
  } else start();
}

function setMode(n, b) {
  if (n === menuState.players && b === menuState.botsOn) return;
  const c = roster[1],
    was = menuState.solo;
  menuState.players = n;
  menuState.botsOn = b;
  menuState.solo = n === 1 && !b;
  if (menuState.solo && !was) menuState.savedCar = [c.model, c.color];
  else if (was && !menuState.solo) {
    c.pale = false;
    setCar(c, ...menuState.savedCar);
  }
  lineup();
  resize();
  beep(520, 0.06);
  menu();
}
