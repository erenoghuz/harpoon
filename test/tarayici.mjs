// Chrome'u ayrı bir profille, başsız açar ve DevTools protokolüyle konuşur. npm paketi gerekmez.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import { ADLAR, ARABA_ALANLARI } from './adlar.mjs';

process.once('SIGINT', () => process.exit(130));

const SAYFA = fs.readFileSync(new URL('./sayfa.js', import.meta.url), 'utf8');

const YERLER = [
  process.env.CHROME,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium'
];

export const EN = 1280,
  BOY = 720;
export const bekle = ms => new Promise(r => setTimeout(r, ms));

export async function tarayiciAc({ gecici = os.tmpdir(), ek = [] } = {}) {
  const yer = YERLER.find(f => f && fs.existsSync(f));
  if (!yer) throw new Error('Chrome bulunamadı. Yerini CHROME ortam değişkeniyle ver.');
  fs.mkdirSync(gecici, { recursive: true });
  const profil = fs.mkdtempSync(path.join(gecici, 'harpoon-test-'));
  const surec = spawn(
    yer,
    [
      '--headless=new',
      '--remote-debugging-port=0',
      `--user-data-dir=${profil}`,
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-extensions',
      '--disable-background-networking',
      '--disable-component-update',
      '--mute-audio',
      '--use-angle=' + (process.platform === 'win32' ? 'd3d11' : 'default'),
      '--ignore-gpu-blocklist',
      '--force_high_performance_gpu',
      '--force-color-profile=srgb',
      '--hide-scrollbars',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
      `--window-size=${EN},${BOY}`,
      ...ek,
      'about:blank'
    ],
    { stdio: 'ignore' }
  );
  // test yarıda kesilse de Chrome açık kalmasın
  process.once('exit', () => {
    if (surec.exitCode === null) surec.kill();
  });
  const kapiDosyasi = path.join(profil, 'DevToolsActivePort');
  let kapi = null;
  for (let i = 0; i < 120 && !kapi; i++) {
    await bekle(100);
    try {
      kapi = fs.readFileSync(kapiDosyasi, 'utf8').split('\n');
      if (!kapi[1]) kapi = null;
    } catch {}
  }
  if (!kapi) {
    surec.kill();
    throw new Error('Chrome açılmadı');
  }
  const ws = new WebSocket(`ws://127.0.0.1:${kapi[0]}${kapi[1]}`);
  await new Promise((r, h) => {
    ws.onopen = r;
    ws.onerror = () => h(new Error('Chrome ile bağlantı kurulamadı'));
  });
  let no = 0;
  const sozler = new Map(),
    dinleyen = new Set();
  ws.onmessage = m => {
    const d = JSON.parse(m.data);
    if (d.id) {
      const s = sozler.get(d.id);
      sozler.delete(d.id);
      d.error ? s.h(new Error(d.error.message)) : s.r(d.result);
    } else for (const f of dinleyen) f(d);
  };
  const komut = (method, params = {}, sessionId) =>
    new Promise((r, h) => {
      const id = ++no;
      sozler.set(id, { r, h });
      ws.send(JSON.stringify({ id, method, params, sessionId }));
    });
  const { product } = await komut('Browser.getVersion');
  return {
    surum: product,
    pid: surec.pid,
    sayfaAc: ayar => sayfaAc(komut, dinleyen, ayar),
    async kapat() {
      const bitti = new Promise(r => surec.once('exit', r));
      komut('Browser.close').catch(() => {});
      await Promise.race([bitti, bekle(4000)]);
      if (surec.exitCode === null) surec.kill();
      ws.close();
      for (let i = 0; i < 20; i++) {
        try {
          fs.rmSync(profil, { recursive: true, force: true });
          break;
        } catch {
          await bekle(200);
        }
      }
    }
  };
}

// ayar: oyun (dosya yolu), dil, tohum, kol, depo, muzik, sahteSes, gl; canli: hiçbir şeyi sabitleme
// Her sayfa kendi boş deposuyla (gizli pencere gibi) açılır; aynı tarayıcıdaki sayfalar birbirini görmez
async function sayfaAc(komut, dinleyen, ayar) {
  const { browserContextId } = await komut('Target.createBrowserContext'),
    { targetId } = await komut('Target.createTarget', { url: 'about:blank', browserContextId }),
    { sessionId } = await komut('Target.attachToTarget', { targetId, flatten: true });
  const k = (m, p) => komut(m, p, sessionId),
    hatalar = [],
    uyarilar = [],
    ag = [];
  const dinle = d => {
    if (d.sessionId !== sessionId) return;
    const p = d.params;
    if (d.method === 'Runtime.exceptionThrown')
      hatalar.push('yakalanmamış hata: ' + (p.exceptionDetails.exception?.description || p.exceptionDetails.text));
    else if (d.method === 'Runtime.consoleAPICalled') {
      const s =
        p.type +
        ': ' +
        p.args
          .map(a => a.value ?? a.description)
          .join(' ')
          .slice(0, 400);
      (p.type === 'error' || p.type === 'assert' ? hatalar : uyarilar).push(s);
    } else if (d.method === 'Log.entryAdded') {
      // muzik.mp3 isteğe bağlıdır, yokluğu hata değil
      const e = p.entry;
      if (e.level === 'error' && !(e.url || '').endsWith('/muzik.mp3'))
        hatalar.push('tarayıcı kaydı: ' + e.text + ' ' + (e.url || ''));
    } else if (d.method === 'Network.requestWillBeSent' && !/^(data|blob|about):/.test(p.request.url))
      ag.push(p.request.url);
  };
  dinleyen.add(dinle);
  await Promise.all([k('Page.enable'), k('Runtime.enable'), k('Log.enable'), k('Network.enable')]);
  await k('Emulation.setDeviceMetricsOverride', { width: EN, height: BOY, deviceScaleFactor: 1, mobile: false });
  await k('Emulation.setFocusEmulationEnabled', { enabled: true });
  const ua = await k('Runtime.evaluate', { expression: 'navigator.userAgent', returnByValue: true });
  await k('Emulation.setUserAgentOverride', { userAgent: ua.result.value, acceptLanguage: ayar.dil || 'tr-TR' });
  if (!ayar.canli)
    await k('Page.addScriptToEvaluateOnNewDocument', {
      source: SAYFA.replace('/*AYAR*/', () =>
        [{ tohum: 7, sahteSes: true, gl: true, depo: {}, ...ayar }, ADLAR, ARABA_ALANLARI]
          .map(q => JSON.stringify(q))
          .join(', ')
      )
    });
  const de = async (ifade, bekleSoz = false) => {
    const r = await k('Runtime.evaluate', { expression: ifade, returnByValue: true, awaitPromise: bekleSoz });
    if (r.exceptionDetails)
      throw new Error(
        (r.exceptionDetails.exception?.description || r.exceptionDetails.text) + '\n  ifade: ' + ifade.slice(0, 200)
      );
    return r.result.value;
  };
  const s = {
    k,
    de,
    hatalar,
    uyarilar,
    ag,
    async git() {
      const yuklendi = new Promise(r => {
        const f = d => {
          if (d.sessionId === sessionId && d.method === 'Page.loadEventFired') {
            dinleyen.delete(f);
            r();
          }
        };
        dinleyen.add(f);
      });
      await k('Page.navigate', { url: pathToFileURL(path.resolve(ayar.oyun)).href });
      await yuklendi;
      if (!ayar.canli) {
        const yok = await de('__test.bagla()');
        if (yok.length) throw new Error('test/adlar.mjs bu oyunda şu adların karşılığını bulamadı: ' + yok.join(', '));
        await de('__test.basla()');
      }
    },
    async ekranBoyu(w, h) {
      await k('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      for (let i = 0; i < 100 && !(await de(`innerWidth === ${w} && innerHeight === ${h}`)); i++) await bekle(20);
      await de('__test.boyDegisti()');
    },
    async resim() {
      await de('__test.dondur()');
      const r = await k('Page.captureScreenshot', { format: 'png' });
      await de('__test.coz()');
      return pngOku(Buffer.from(r.data, 'base64'));
    },
    async kapat() {
      dinleyen.delete(dinle);
      await komut('Target.disposeBrowserContext', { browserContextId });
    }
  };
  return s;
}

// ---- PNG: ekran görüntüsünü piksele çevir, küçült, sakla
export function pngOku(b) {
  let i = 8,
    en,
    boy,
    kanal;
  const v = [];
  while (i < b.length) {
    const n = b.readUInt32BE(i),
      t = b.toString('latin1', i + 4, i + 8),
      d = b.subarray(i + 8, i + 8 + n);
    if (t === 'IHDR') {
      en = d.readUInt32BE(0);
      boy = d.readUInt32BE(4);
      kanal = d[9] === 6 ? 4 : 3;
      if (d[8] !== 8 || (d[9] !== 6 && d[9] !== 2) || d[12]) throw new Error('beklenmeyen PNG türü');
    } else if (t === 'IDAT') v.push(d);
    i += n + 12;
  }
  const h = zlib.inflateSync(Buffer.concat(v)),
    w = en * kanal,
    o = Buffer.alloc(w * boy),
    rgb = Buffer.alloc(en * boy * 3);
  for (let y = 0; y < boy; y++) {
    const f = h[y * (w + 1)];
    for (let x = 0; x < w; x++) {
      const a = x >= kanal ? o[y * w + x - kanal] : 0,
        u = y ? o[(y - 1) * w + x] : 0,
        c = x >= kanal && y ? o[(y - 1) * w + x - kanal] : 0;
      let p = 0;
      if (f === 1) p = a;
      else if (f === 2) p = u;
      else if (f === 3) p = (a + u) >> 1;
      else if (f === 4) {
        const q = a + u - c,
          pa = Math.abs(q - a),
          pb = Math.abs(q - u),
          pc = Math.abs(q - c);
        p = pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      o[y * w + x] = (h[y * (w + 1) + 1 + x] + p) & 255;
    }
  }
  for (let q = 0, n = en * boy; q < n; q++) {
    rgb[q * 3] = o[q * kanal];
    rgb[q * 3 + 1] = o[q * kanal + 1];
    rgb[q * 3 + 2] = o[q * kanal + 2];
  }
  return { en, boy, rgb };
}

export function kucult({ en, boy, rgb }, k = 4) {
  const w = Math.floor(en / k),
    h = Math.floor(boy / k),
    o = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++) {
        let t = 0;
        for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) t += rgb[((y * k + j) * en + x * k + i) * 3 + c];
        o[(y * w + x) * 3 + c] = Math.round(t / (k * k));
      }
  return { en: w, boy: h, rgb: o };
}

const CRC = Array.from({ length: 256 }, (_, n) => {
  for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
  return n >>> 0;
});

export function pngYaz({ en, boy, rgb }) {
  const parca = (t, d) => {
    const b = Buffer.alloc(d.length + 12);
    b.writeUInt32BE(d.length, 0);
    b.write(t, 4, 'latin1');
    d.copy(b, 8);
    let c = 0xffffffff;
    for (let i = 4; i < d.length + 8; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8);
    b.writeUInt32BE((c ^ 0xffffffff) >>> 0, d.length + 8);
    return b;
  };
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(en, 0);
  ih.writeUInt32BE(boy, 4);
  ih[8] = 8;
  ih[9] = 2;
  const s = en * 3,
    h = Buffer.alloc((s + 1) * boy);
  for (let y = 0; y < boy; y++) {
    h[y * (s + 1)] = 1;
    for (let x = 0; x < s; x++) h[y * (s + 1) + 1 + x] = (rgb[y * s + x] - (x >= 3 ? rgb[y * s + x - 3] : 0)) & 255;
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    parca('IHDR', ih),
    parca('IDAT', zlib.deflateSync(h, { level: 9 })),
    parca('IEND', Buffer.alloc(0))
  ]);
}
