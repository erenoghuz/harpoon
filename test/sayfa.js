// Sayfada, oyunun kodundan ÖNCE çalışır (yalnızca testte; oyunun içinde yoktur).
// Rastgeleliği, saati, zamanlayıcıları, ses aygıtını ve oyun kollarını sabitler; oyunun kendi kare döngüsünü elle ilerletir
// ve olan her şeyin parmak izini çıkarır. AYAR'ı ve ADLAR'ı tarayici.mjs doldurur.
(function (AYAR, ADLAR, ALAN) {
  'use strict';
  if (window.top !== window) return;
  const G = (window.__test = { hatalar: [] });
  const gercek = { simdi: performance.now.bind(performance) };
  addEventListener('error', e =>
    G.hatalar.push('hata: ' + (e.message || 'yüklenemedi: ' + (e.target && e.target.src)))
  );
  addEventListener('unhandledrejection', e => G.hatalar.push('söz hatası: ' + e.reason));

  // Pencere boyu olayı tarayıcıdan bir ya da iki kez, belirsiz bir anda gelir; oyuna yalnızca testin gönderdiği tek olay ulaşır
  G.boyDegisti = () => {
    const e = new Event('resize');
    e.testten = true;
    dispatchEvent(e);
  };
  addEventListener(
    'resize',
    e => {
      if (!e.testten) e.stopImmediatePropagation();
    },
    true
  );

  // ---- Tarayıcı deposu: her senaryo kendi başlangıcıyla açılır
  if (AYAR.depo && !sessionStorage.getItem('__depo')) {
    sessionStorage.setItem('__depo', 1);
    localStorage.clear();
    for (const k in AYAR.depo) localStorage.setItem(k, AYAR.depo[k]);
  }

  if (AYAR.kisitli) {
    // depo ve ses kapalı tarayıcı: oyun yine çalışmalı
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('depo kapalı');
      }
    });
  }

  // ---- Özet (parmak izi): art arda gelen değerlerin sırasına da duyarlı 64 bitlik toplam
  const f64 = new Float64Array(1),
    u32 = new Uint32Array(f64.buffer);
  class Ozet {
    constructor() {
      this.a = 0x9e3779b9 | 0;
      this.b = 0x41c6ce57 | 0;
    }
    kat(u) {
      this.a = Math.imul(this.a ^ u, 0x9e3779b1);
      this.a ^= this.a >>> 15;
      this.b = (Math.imul((this.b << 13) | (this.b >>> 19), 5) + (this.a ^ u)) | 0;
    }
    sayi(v) {
      f64[0] = v;
      this.kat(u32[0]);
      this.kat(u32[1]);
    }
    yazi(s) {
      this.kat(s.length);
      for (let i = 0; i < s.length; i++) this.kat(s.charCodeAt(i));
    }
    dizi(d) {
      this.kat(d.length);
      if (d.BYTES_PER_ELEMENT === 4) {
        const u = new Uint32Array(d.buffer, d.byteOffset, d.length);
        for (let i = 0; i < u.length; i++) this.kat(u[i]);
      } else for (let i = 0; i < d.length; i++) this.sayi(d[i]);
    }
    her(v) {
      if (typeof v === 'number') this.sayi(v);
      else if (typeof v === 'string') this.yazi(v);
      else if (v === undefined || v === null || typeof v === 'boolean') this.yazi(String(v));
      else if (ArrayBuffer.isView(v)) this.dizi(v);
      else if (Array.isArray(v)) {
        this.kat(v.length);
        v.forEach(q => this.her(q));
      } else this.kat(kimlik(v));
    }
    al() {
      return (this.a >>> 0).toString(16).padStart(8, '0') + (this.b >>> 0).toString(16).padStart(8, '0');
    }
  }
  const kimlikler = new WeakMap();
  let kimlikNo = 0;
  // nesne yerine ilk görülme sırası
  const kimlik = o => {
    let n = kimlikler.get(o);
    if (!n) kimlikler.set(o, (n = ++kimlikNo));
    return n;
  };

  // ---- Rastgelelik: tohumlu (mulberry32), kaç kez çağrıldığı da izlenir
  let tohum = AYAR.tohum >>> 0,
    cekilen = 0;
  Math.random = function () {
    cekilen++;
    tohum = (tohum + 0x6d2b79f5) | 0;
    let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---- Saat, zamanlayıcılar, kare isteği
  let simdi = 1000,
    sayac = 0,
    bekleyen = [],
    kareler = [];
  // Çok uzun sürmesin diye ekran kartı her dört karenin birinde çalışır; oyunun kendisi (fizik, botlar, kamera, yazılar) her karede tam işler
  const seyrek = AYAR.seyrek || 4;
  let atla = false,
    cizilen = 0;
  performance.now = () => simdi;
  const kur = (f, ms, args, tekrar) => {
    const id = ++sayac;
    bekleyen.push({ id, t: simdi + Math.max(0, +ms || 0), f, args, tekrar: tekrar ? Math.max(1, +ms || 0) : 0 });
    return id;
  };
  window.setTimeout = (f, ms, ...args) => kur(f, ms, args, false);
  window.setInterval = (f, ms, ...args) => kur(f, ms, args, true);
  window.clearTimeout = window.clearInterval = id => {
    bekleyen = bekleyen.filter(q => q.id !== id);
  };
  window.requestAnimationFrame = f => {
    kareler.push(f);
    return ++sayac;
  };
  window.cancelAnimationFrame = () => {};
  function kare(ms) {
    const hedef = simdi + ms;
    for (;;) {
      let e = null;
      for (const q of bekleyen) if (q.t <= hedef && (!e || q.t < e.t || (q.t === e.t && q.id < e.id))) e = q;
      if (!e) break;
      simdi = Math.max(simdi, e.t);
      if (e.tekrar) e.t += e.tekrar;
      else bekleyen.splice(bekleyen.indexOf(e), 1);
      e.f(...e.args);
    }
    simdi = hedef;
    const l = kareler;
    kareler = [];
    atla = seyrek > 1 && !gl.acik && ++cizilen % seyrek !== 0;
    for (const f of l) f(simdi);
    atla = false;
  }

  // ---- Ses: gerçek ses aygıtı yerine her çağrıyı yazan bir taklit. Ne çalındığı, hangi değerle çalındığı izlenir
  const ses = { ozet: new Ozet(), olay: [], n: 0, tampon: new WeakMap() };
  const sesYaz = (id, ad, ...v) => {
    ses.n++;
    ses.ozet.kat(id);
    ses.ozet.yazi(ad);
    for (const q of v) ses.ozet.her(q);
  };
  const sayiMi = (...v) => {
    for (const q of v)
      if (typeof q !== 'number' || !isFinite(q)) throw new TypeError('ses değeri sonlu bir sayı değil: ' + q);
  };
  let dugumNo = 0;
  class Deger {
    constructor(d, ad, v) {
      this.d = d;
      this.ad = ad;
      this.v = v;
    }
    get value() {
      return this.v;
    }
    set value(v) {
      sayiMi(v);
      this.v = v;
      sesYaz(this.d.no, this.ad + '=', v);
    }
    olay(ad, v, ...t) {
      sayiMi(v, ...t);
      if (ad === 'ustel' && v <= 0) throw new RangeError('üstel geçiş sıfıra inemez');
      this.v = v;
      sesYaz(this.d.no, this.ad + '.' + ad, v, ...t);
      return this;
    }
    setValueAtTime(v, t) {
      return this.olay('ani', v, t);
    }
    setTargetAtTime(v, t, k) {
      return this.olay('hedef', v, t, k);
    }
    linearRampToValueAtTime(v, t) {
      return this.olay('dogrusal', v, t);
    }
    exponentialRampToValueAtTime(v, t) {
      return this.olay('ustel', v, t);
    }
  }
  class Dugum {
    constructor(ac, tur, degerler = {}) {
      this.context = ac;
      this.tur = tur;
      this.no = ++dugumNo;
      this.cikis = [];
      for (const k in degerler) this[k] = new Deger(this, k, degerler[k]);
      sesYaz(this.no, 'yeni ' + tur);
    }
    connect(o) {
      this.cikis.push(o);
      if (o instanceof Deger) sesYaz(this.no, 'bagla.' + o.ad, o.d.no);
      else sesYaz(this.no, 'bagla', o.no);
      return o;
    }
    disconnect() {
      this.cikis = [];
      sesYaz(this.no, 'ayir');
    }
    set type(v) {
      this._type = v;
      sesYaz(this.no, 'type', v);
    }
    get type() {
      return this._type;
    }
    set loop(v) {
      this._loop = v;
      sesYaz(this.no, 'loop', v);
    }
    get loop() {
      return this._loop;
    }
    set curve(v) {
      this._curve = v;
      sesYaz(this.no, 'curve', v);
    }
    get curve() {
      return this._curve;
    }
    set buffer(b) {
      this._buffer = b;
      sesYaz(this.no, 'buffer', b ? b.ozet() : 'yok');
    }
    get buffer() {
      return this._buffer;
    }
    start(...v) {
      sayiMi(...v);
      sesYaz(this.no, 'basla', ...v);
      if (this.tur === 'kayit' || this.tur === 'osilator') G.sesBasladi(this, v[0]);
    }
    stop(...v) {
      sayiMi(...v);
      sesYaz(this.no, 'bitir', ...v);
    }
  }
  class Tampon {
    constructor(k, n, hiz) {
      this.numberOfChannels = k;
      this.length = Math.floor(n);
      this.sampleRate = hiz;
      this.d = Array.from({ length: k }, () => new Float32Array(this.length));
    }
    getChannelData(i) {
      this.o = null;
      return this.d[i];
    }
    copyToChannel(d, i) {
      this.o = null;
      this.d[i].set(d.subarray(0, this.length));
    }
    ozet() {
      if (!this.o) {
        const o = new Ozet();
        this.d.forEach(q => o.dizi(q));
        this.o = o.al();
      }
      return this.o;
    }
  }
  if (AYAR.sahteSes) {
    window.AudioContext = class {
      constructor() {
        if (AYAR.kisitli) throw new Error('ses kapalı');
        this.t0 = simdi;
        this.sampleRate = 48000;
        this.destination = new Dugum(this, 'hoparlor');
        this.state = 'running';
      }
      get currentTime() {
        return (simdi - this.t0) / 1000;
      }
      createBuffer(k, n, hiz) {
        return new Tampon(k, n, hiz);
      }
      createGain() {
        return new Dugum(this, 'kazanc', { gain: 1 });
      }
      createDynamicsCompressor() {
        return new Dugum(this, 'sikistirici', { threshold: -24, knee: 30, ratio: 12, attack: 0.003, release: 0.25 });
      }
      createConvolver() {
        return new Dugum(this, 'yanki');
      }
      createBufferSource() {
        return new Dugum(this, 'kayit', { playbackRate: 1, detune: 0 });
      }
      createStereoPanner() {
        return new Dugum(this, 'yon', { pan: 0 });
      }
      createBiquadFilter() {
        return new Dugum(this, 'suzgec', { frequency: 350, detune: 0, Q: 1, gain: 0 });
      }
      createOscillator() {
        return new Dugum(this, 'osilator', { frequency: 440, detune: 0 });
      }
      createWaveShaper() {
        return new Dugum(this, 'bozucu');
      }
    };
    window.Audio = class extends EventTarget {
      // muzik.mp3
      constructor() {
        super();
        this.paused = true;
        this.readyState = 0;
        this._t = 0;
      }
      set src(v) {
        this._src = v;
        setTimeout(() => {
          if (AYAR.muzik) this.readyState = 4;
          this.dispatchEvent(new Event(AYAR.muzik ? 'canplay' : 'error'));
        }, 50);
      }
      set currentTime(v) {
        this._t = v;
        ses.olay.push(`${zaman()} muzik.mp3 konum ${v}`);
      }
      get currentTime() {
        return this._t;
      }
      play() {
        this.paused = false;
        ses.olay.push(`${zaman()} muzik.mp3 çal (ses ${this.volume}, döngü ${this.loop})`);
        return AYAR.kisitli ? Promise.reject(new Error('çalınamadı')) : Promise.resolve();
      }
      pause() {
        this.paused = true;
        ses.olay.push(`${zaman()} muzik.mp3 dur`);
      }
    };
  }
  const yuvarla = v => +v.toFixed(4),
    zaman = () => ((simdi - 1000) / 1000).toFixed(3);
  // Kaydın adı oyunun ses tablosundan bulunur; ses düzeyi ve yön, bağlı olduğu düğümlerden okunur
  G.sesBasladi = (d, t) => {
    if (d.loop) return;
    const zincir = [];
    for (let q = d; q && zincir.length < 6; q = q.cikis[0])
      if (q instanceof Dugum) zincir.push(q);
      else break;
    const kazanc = zincir.find(q => q.tur === 'kazanc'),
      yon = zincir.find(q => q.tur === 'yon');
    if (d.tur === 'kayit') {
      const S = O.sesler;
      let ad = null;
      for (const k in S)
        if (Array.isArray(S[k]) ? S[k].includes(d.buffer) : S[k] === d.buffer)
          ad = k + (Array.isArray(S[k]) ? '#' + S[k].indexOf(d.buffer) : '');
      if (ad)
        ses.olay.push(
          `${zaman()} ${ad} perde ${yuvarla(d.playbackRate.value)} ses ${yuvarla(kazanc.gain.value)} yön ${yon ? yon.pan.value : '-'}`
        );
    } else if (d.type === 'triangle') ses.olay.push(`${zaman()} bip ${d.frequency.value}`);
  };

  // ---- Oyun kolları: AYAR.kol kadar sahte kol; düğmelerini sürücü basar
  const kollar = Array.from({ length: AYAR.kol || 0 }, (_, i) => ({
    index: i,
    connected: true,
    id: 'test kolu ' + i,
    axes: [0, 0, 0, 0],
    buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 }))
  }));
  navigator.getGamepads = () => kollar.filter(k => k.connected);
  G.kollar = kollar;
  G.dugme = (k, n, bas) => {
    kollar[k].buttons[n].pressed = !!bas;
    kollar[k].buttons[n].value = bas ? 1 : 0;
  };

  // ---- Ekran kartına giden çağrılar: yalnızca istenen karede yazılır. Çizim sırası, malzemeler, ışıklar, kamera buradan yakalanır
  const gl = { acik: false, ozet: null, n: 0, cizim: 0 };
  if (AYAR.gl)
    for (const T of [window.WebGL2RenderingContext, window.WebGLRenderingContext])
      for (const ad of Object.getOwnPropertyNames(T.prototype)) {
        const d = Object.getOwnPropertyDescriptor(T.prototype, ad);
        if (typeof d.value !== 'function' || ad === 'constructor' || /^(get|is|check|readPixels)/.test(ad)) continue;
        const eski = d.value;
        T.prototype[ad] = function (...a) {
          if (gl.acik) {
            gl.n++;
            if (/^draw(Arrays|Elements)/.test(ad)) gl.cizim++;
            gl.ozet.yazi(ad);
            for (const q of a) gl.ozet.her(q);
          }
          return eski.apply(this, a);
        };
      }

  // ---- Oyunun iç değerleri: adlar yalnızca adlar.mjs'ten gelir
  const O = (G.oyun = {});
  G.bagla = () => {
    const yok = [];
    for (const ad in ADLAR) {
      let oku = null;
      for (const ifade of ADLAR[ad]) {
        try {
          const f = (0, eval)('() => (' + ifade + ')');
          if (f() !== undefined) {
            oku = f;
            break;
          }
        } catch (e) {}
      }
      if (oku) Object.defineProperty(O, ad, { get: oku, configurable: true });
      else yok.push(ad);
    }
    if (!yok.length && seyrek > 1) {
      const c = O.cizici,
        ciz = c.render;
      c.render = function (...a) {
        if (!atla) ciz.apply(this, a);
      };
    }
    return yok;
  };

  // ---- Parmak izi kanalları
  const KANAL = ['araba', 'dunya', 'kamera', 'rastgele', 'ses', 'ekran', 'sahne', 'cizim'];
  let iz, ozet, onceki, olay, konum, yarislar, yaris, kareNo, yarisBasi;
  G.basla = () => {
    iz = {};
    ozet = {};
    for (const k of KANAL) {
      iz[k] = [];
      ozet[k] = new Ozet();
    }
    olay = [];
    konum = [];
    yarislar = [];
    yaris = null;
    kareNo = 0;
    yarisBasi = null;
    onceki = null;
    ses.olay = [];
  };
  function arabaIzi(o, c) {
    for (const k of ALAN.sayi) {
      const v = c[k];
      if (v === undefined || v === null) o.kat(7);
      else o.sayi(+v);
    }
    for (const k of ALAN.evet) o.kat(c[k] ? 1 : 0);
    for (const k of ALAN.yazi) o.yazi(String(c[k]));
    o.kat(c.held ? c.held.id : 99);
    o.kat(c.fk ? O.ayrimlar.indexOf(c.fk) : 99);
    const h = c.hook;
    if (h) {
      o.sayi(h.t);
      o.sayi(h.x);
      o.sayi(h.y);
      o.sayi(h.z);
      o.kat(h.on ? 1 : 0);
      o.kat(h.target ? h.target.id : 99);
      o.kat(h.tug ? 1 : 0);
    } else o.kat(98);
  }
  function dunyaIzi(o) {
    o.yazi(O.durum);
    o.sayi(O.saat);
    o.sayi(O.geriSayim);
    o.sayi(O.agirCekim);
    for (const s of O.atislar) {
      o.yazi(s.type);
      o.kat(s.by.id);
      o.sayi(s.x);
      o.sayi(s.z);
      o.sayi(s.h);
      o.sayi(s.t);
    }
    for (const t of O.esyalar) {
      o.sayi(t.off);
      for (const k in t.got) o.sayi(t.got[k]);
    }
    for (const p of O.parcaciklar) {
      const q = p.mesh.position;
      o.sayi(p.life);
      o.sayi(q.x);
      o.sayi(q.y);
      o.sayi(q.z);
    }
    for (const m of O.izler) {
      o.yazi(m.type);
      o.sayi(m.x);
      o.sayi(m.z);
    }
    for (const q of O.buhar) {
      o.sayi(q.x);
      o.sayi(q.z);
      o.sayi(q.t);
    }
    for (const f of O.ayrimlar) o.sayi(f.bar.off);
    if (O.halat) {
      o.sayi(O.halat.bal);
      o.sayi(O.halat.t);
    }
  }
  // Sahnedeki her nesne: tür, sıra, görünürlük, katman, gölge, konum, malzeme (derin: köşe verisi ve dokuların kimliği de)
  function sahneIzi(o, derin) {
    let n = 0;
    O.sahne.traverse(q => {
      n++;
      o.yazi(q.type);
      o.kat(q.visible ? 1 : 0);
      o.kat(q.layers.mask);
      o.kat((q.castShadow ? 1 : 0) + (q.receiveShadow ? 2 : 0) + (q.frustumCulled ? 4 : 0));
      o.kat(q.children.length);
      o.dizi(new Float64Array(q.matrixWorld.elements));
      if (q.isLight) {
        o.sayi(q.intensity);
        o.sayi(q.color.r);
        o.sayi(q.color.g);
        o.sayi(q.color.b);
      }
      if (q.material)
        for (const m of [].concat(q.material)) {
          o.yazi(m.type);
          if (m.color) {
            o.sayi(m.color.r);
            o.sayi(m.color.g);
            o.sayi(m.color.b);
          }
          o.sayi(m.opacity);
          o.kat(m.transparent ? 1 : 0);
          if (m.emissive) {
            o.sayi(m.emissive.r);
            o.sayi(m.emissiveIntensity);
          }
          if (derin)
            for (const k of [
              'roughness',
              'metalness',
              'side',
              'depthWrite',
              'polygonOffsetFactor',
              'alphaTest',
              'blending'
            ])
              o.her(m[k]);
        }
      if (derin && q.geometry) {
        const g = q.geometry;
        for (const k in g.attributes) {
          o.yazi(k);
          o.dizi(g.attributes[k].array);
        }
        if (g.index) o.dizi(g.index.array);
        if (q.instanceMatrix) o.dizi(q.instanceMatrix.array);
        if (q.instanceColor) o.dizi(q.instanceColor.array);
      }
    });
    return n;
  }
  G.sahne = () => {
    const o = new Ozet(),
      n = sahneIzi(o, true);
    return `${n} nesne, ${o.al()}`;
  };
  function ekranIzi(o) {
    for (let i = 0; i < 4; i++) o.yazi(document.getElementById('h' + i).outerHTML);
    for (const k of ['big', 'q4']) {
      const e = document.getElementById(k);
      o.yazi(e.className);
      o.yazi(e.innerHTML);
    }
    o.yazi(document.body.className);
    o.yazi(document.body.style.cssText);
  }

  // Okunur olay listesi: silahlar, zıpkın, hasar, yazılar
  function olaylar() {
    const s = O.saat.toFixed(2),
      y = (...a) => olay.push(s + ' ' + a.join(' ')),
      simdiki = { atis: [...O.atislar], c: {} };
    for (const c of O.arabalar)
      simdiki.c[c.id] = {
        item: c.item,
        hp: c.hp,
        kanca: c.hook ? (c.hook.tug ? 'halat' : c.hook.on ? 'saplandı' : 'atıldı') : null,
        dead: !!c.dead,
        note: c.note,
        noteT: c.noteT,
        kills: c.kills,
        fk: c.fk ? O.ayrimlar.indexOf(c.fk) : -1,
        boost: c.boost > 0,
        od: !!c.od
      };
    if (onceki && O.durum !== 'menu') {
      for (const a of simdiki.atis)
        if (!onceki.atis.includes(a)) y(a.type, 'atan', a.by.id, a.dir > 0 ? 'öne' : 'arkaya');
      for (const a of onceki.atis) if (!simdiki.atis.includes(a)) y(a.type, 'bitti', a.x.toFixed(3), a.z.toFixed(3));
      for (const id in simdiki.c) {
        const a = onceki.c[id],
          b = simdiki.c[id];
        if (!a) continue;
        if (a.item !== b.item) y('araba', id, b.item ? 'silah aldı: ' + b.item : 'silah bitti: ' + a.item);
        if (a.kanca !== b.kanca) y('araba', id, 'zıpkın', b.kanca || 'yok');
        if (b.hp < a.hp) y('araba', id, 'hasar', (a.hp - b.hp).toFixed(4));
        if (a.dead !== b.dead) y('araba', id, b.dead ? 'dağıldı/düştü' : 'geri döndü');
        if (b.kills > a.kills) y('araba', id, 'parçalama', b.kills);
        if (b.note && (a.note !== b.note || b.noteT > a.noteT)) y('araba', id, 'yazı:', b.note);
        if (a.fk !== b.fk) y('araba', id, b.fk >= 0 ? 'ayrıma girdi ' + b.fk : 'ayrımdan çıktı');
        if (a.boost !== b.boost && b.boost) y('araba', id, 'turbo');
        if (a.od !== b.od && b.od) y('araba', id, 'motoru zorluyor');
      }
    }
    onceki = simdiki;
  }
  function izle() {
    kareNo++;
    const A = ozet.araba;
    A.kat(O.arabalar.length);
    for (const c of O.kadro) arabaIzi(A, c);
    dunyaIzi(ozet.dunya);
    for (const c of O.oyuncular) {
      const k = c.cam,
        o = ozet.kamera;
      o.sayi(k.position.x);
      o.sayi(k.position.y);
      o.sayi(k.position.z);
      o.sayi(k.quaternion.x);
      o.sayi(k.quaternion.y);
      o.sayi(k.quaternion.w);
      o.sayi(k.fov);
      o.sayi(k.aspect);
    }
    ozet.rastgele.sayi(cekilen);
    ozet.rastgele.kat(tohum);
    olaylar();
    // Her yarış: kim kaçıncı saniyede bitirdi (yarış sonu ekranından sonra da izlenir), yarış bittiği andaki sıralama
    if (O.durum === 'menu' || O.durum === 'count') yaris = null;
    else if (!yaris) {
      yarisBasi = simdi;
      yarislar.push((yaris = { harita: O.harita.name, bitis: {}, kazanan: null, sure: null, siralama: null }));
    }
    if (yaris) {
      for (const c of O.arabalar)
        if (!c.ghost && !(c.id in yaris.bitis) && c.prog >= O.harita.laps * O.noktaSayisi)
          yaris.bitis[c.id] = yuvarla((simdi - yarisBasi) / 1000);
      if (O.durum === 'end' && !yaris.siralama) {
        const w = O.arabalar.find(c => c.won);
        yaris.kazanan = w.id;
        yaris.sure = w.ft;
        yaris.siralama = O.arabalar
          .filter(c => !c.ghost)
          .sort((a, b) => b.won - a.won || b.prog - a.prog)
          .map(c => c.id);
      }
    }
    if (kareNo % 6 === 0) ekranIzi(ozet.ekran);
    if (kareNo % 30 === 0) sahneIzi(ozet.sahne, false);
    if (kareNo % 30 === 0) for (const k of KANAL) iz[k].push((k === 'ses' ? ses.ozet : ozet[k]).al().slice(0, 8));
    if (kareNo % 60 === 0)
      // göz için; tam değerler izlerde
      konum.push(
        [O.saat, ...O.arabalar.flatMap(c => [c.x, c.z, Math.hypot(c.vx, c.vz), c.hp, c.prog])].map(v => +v.toFixed(2))
      );
  }
  G.bitir = () => ({
    kare: kareNo,
    saat: O.saat,
    durum: O.durum,
    yarislar,
    konum,
    olay,
    ses: ses.olay,
    sesCagrisi: ses.n,
    rastgeleCagri: cekilen,
    iz
  });

  // ---- Girdi ve sürücü
  const basili = new Set();
  const tus = (kod, bas) => {
    if (bas === basili.has(kod)) return;
    bas ? basili.add(kod) : basili.delete(kod);
    document.body.dispatchEvent(
      new KeyboardEvent(bas ? 'keydown' : 'keyup', { code: kod, bubbles: true, cancelable: true })
    );
  };
  G.tus = kod => {
    tus(kod, true);
    tus(kod, false);
  };
  G.tikla = a => {
    const b = document.querySelector(`[data-a="${a}"]`);
    if (!b) throw new Error('düğme yok: ' + a);
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
  };
  const TAKIM = {
    wasd: { gaz: 'KeyW', fren: 'KeyS', sol: 'KeyA', sag: 'KeyD', at: 'KeyE', arkaya: 'KeyQ', kanca: 'Space' },
    ok: {
      gaz: 'ArrowUp',
      fren: 'ArrowDown',
      sol: 'ArrowLeft',
      sag: 'ArrowRight',
      at: 'KeyK',
      arkaya: 'KeyJ',
      kanca: 'KeyL'
    },
    kol: { gaz: 7, fren: 6, sol: 14, sag: 15, at: 2, arkaya: 4, kanca: 3 }
  };
  const m = i => ((i % O.noktaSayisi) + O.noktaSayisi) % O.noktaSayisi;
  // Oyuncu yerine süren basit pilot. p: { ile: 'wasd'|'ok'|'kol', kol: no, serit, sap: [ayrım no], silah, kanca, keser, drift, zorla, dur }
  function pilot(c, p) {
    const bas = (ad, v) => {
      const k = TAKIM[p.ile][ad];
      if (p.ile === 'kol') G.dugme(p.kol, k, v);
      else tus(k, !!v);
    };
    const h = (p.h = p.h || { tik: 0 });
    h.tik++;
    for (const k of ['at', 'arkaya', 'kanca']) bas(k, false);
    if (O.durum === 'count') {
      bas('gaz', O.geriSayim < (p.roket || 0.3));
      return;
    }
    if (O.durum !== 'race') {
      for (const k in TAKIM[p.ile]) bas(k, false);
      return;
    }
    if (p.dur) {
      for (const k in TAKIM[p.ile]) bas(k, false);
      return;
    }
    const ileri = Math.round(6 + Math.max(0, c.fs) * 0.12);
    let x, z;
    const f =
      c.fk || (p.sap || []).map(i => O.ayrimlar[i]).find(f => f && (m(f.a - c.idx) <= ileri || m(c.idx - f.a) < 8));
    if (f) {
      const i = Math.max(
        1,
        Math.min(f.n, c.fk ? c.fi + ileri : ileri - (m(f.a - c.idx) <= ileri ? m(f.a - c.idx) : -m(c.idx - f.a)))
      );
      x = f.P[i].x;
      z = f.P[i].z;
    } else {
      const i = m(c.idx + ileri),
        s = p.serit || 0;
      x = O.noktalar[i].x + O.saglar[i].x * s;
      z = O.noktalar[i].z + O.saglar[i].z * s;
    }
    const w = Math.atan2(x - c.x, z - c.z) - c.h,
      d = Math.atan2(Math.sin(w), Math.cos(w)),
      halat = O.halat && (O.halat.a === c || O.halat.b === c);
    let gaz = Math.abs(d) < 0.7 || c.fs < 28,
      fren = p.drift && Math.abs(d) > 0.16 && c.fs > 30;
    if (halat) gaz = h.tik % (p.hizliBas || 6) < 3;
    else if (p.zorla) {
      // iki kez bas ve basılı tut
      const q = h.tik % p.zorla;
      if (q < 4 || (q >= 8 && q < 12)) gaz = false;
    }
    if (p.keser && O.arabalar.some(o => o.hook && o.hook.on && o.hook.target === c && o.hook.t < 0.4)) fren = true;
    bas('gaz', gaz);
    bas('fren', fren);
    if (p.ile === 'kol') {
      G.dugme(p.kol, 14, false);
      G.dugme(p.kol, 15, false);
      kollar[p.kol].axes[0] = Math.abs(d) < 0.03 ? 0 : Math.max(-1, Math.min(1, -d * 4));
    } else {
      bas('sol', d > 0.035);
      bas('sag', d < -0.035);
    }
    if (c.item) {
      h.bekle = (h.bekle || 0) + 1;
      if (p.silah && h.bekle > p.silah) {
        h.bekle = 0;
        h.yon = !h.yon;
        bas(h.yon ? 'at' : 'arkaya', true);
      }
    }
    if (p.kanca && !c.cd && h.tik % p.kanca === 0) {
      const e = O.arabalar.find(o => o !== c && !o.dead && Math.hypot(o.x - c.x, o.z - c.z) < 60);
      if (e) bas('kanca', true);
    }
  }
  // n kare ilerlet. ms: kare süresi. dur: 'bitti' ise herkes çizgiyi geçince, 'son' ise yarış sonu ekranı gelince erken durur
  G.kos = (n, ms, pilotlar, dur) => {
    for (let i = 0; i < n; i++) {
      if (dur === 'bitti' && O.durum === 'end' && O.arabalar.every(c => c.ghost || c.id in yaris.bitis)) return i;
      if (dur === 'son' && O.durum === 'end') return i;
      if (pilotlar) O.oyuncular.forEach((c, k) => pilotlar[k] && pilot(c, pilotlar[k]));
      kare(ms);
      izle();
    }
    return n;
  };
  G.pilotlar = l => (G.p = l);
  // Bir kareyi ekran kartı çağrılarını yazarak ilerlet
  G.cizimKaresi = ms => {
    gl.ozet = new Ozet();
    gl.n = gl.cizim = 0;
    gl.acik = true;
    if (G.p) O.oyuncular.forEach((c, k) => G.p[k] && pilot(c, G.p[k]));
    kare(ms);
    gl.acik = false;
    izle();
    ozet.cizim.yazi(gl.ozet.al());
    return { cagri: gl.n, cizim: gl.cizim, ozet: gl.ozet.al() };
  };
  // Resim çekmeden önce CSS canlandırmalarını sabit bir ana getir
  G.dondur = () => {
    for (const a of document.getAnimations()) {
      if (a instanceof CSSTransition) a.finish();
      else {
        a.pause();
        a.currentTime = 100;
      }
    }
    return document.getAnimations().length;
  };
  G.coz = () => {
    for (const a of document.getAnimations()) if (a.playState === 'paused') a.play();
  };
  // Hız ölçümü: oyunun kare işlevinin gerçek süresi. bitirme: ekran kartının da işini bitirmesini bekle
  G.olc = (n, ms, bitirme) => {
    const c = O.sahne && document.querySelector('canvas'),
      g = c.getContext('webgl2') || c.getContext('webgl'),
      px = new Uint8Array(4),
      t = [];
    for (let i = 0; i < n; i++) {
      if (G.p) O.oyuncular.forEach((c, k) => G.p[k] && pilot(c, G.p[k]));
      const a = gercek.simdi();
      kare(ms);
      if (bitirme) g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px);
      t.push(gercek.simdi() - a);
    }
    return t;
  };
  // Ekran kartı çağrılarını boşa çıkar: geriye yalnızca oyunun ve three.js'in kendi işlem süresi kalır (kart sürücüsünün oynaklığı ölçüme karışmaz)
  G.glSustur = () => {
    const c = document.querySelector('canvas'),
      g = c.getContext('webgl2') || c.getContext('webgl');
    for (const ad of Object.getOwnPropertyNames(Object.getPrototypeOf(g)))
      if (
        typeof Object.getOwnPropertyDescriptor(Object.getPrototypeOf(g), ad).value === 'function' &&
        !/^(constructor|get|is|check|create|readPixels|fenceSync|clientWait)/.test(ad)
      )
        g[ad] = () => {};
  };
  G.glHatasi = () => {
    const c = document.querySelector('canvas'),
      g = c.getContext('webgl2') || c.getContext('webgl');
    return g.getError();
  };
})(/*AYAR*/);
