// Testin oyunun iç adlarını bildiği TEK yer. Oyunda bir ad değişirse yalnızca burası güncellenir;
// denetimler, paylar ve ilk sonuçlar değişmez.
// Her satır: testteki ad -> oyundaki karşılıkları. Sırayla denenir, sayfada ilk bulunan kullanılır;
// böylece aynı test hem eski (2026-12-24 sürümü) hem yeni oyunda çalışır.
export const ADLAR = {
  durum: ['state', 'race.state'], // 'menu' | 'count' | 'race' | 'end'
  saat: ['clock', 'race.clock'], // yarış saati, saniye
  geriSayim: ['count', 'race.countdown'],
  agirCekim: ['slowmo', 'race.slowmo'],
  arabalar: ['cars', 'race.cars'], // pisttekiler
  oyuncular: ['humans', 'race.humans'],
  kadro: ['roster'], // bütün arabalar
  atislar: ['shots', 'race.shots'], // füzeler, mayınlar
  esyalar: ['things', 'race.things'], // kutu, varil, rampa
  parcaciklar: ['parts', 'race.parts'],
  izler: ['marks', 'race.marks'], // yağ, kopan parça
  buhar: ['clouds', 'race.steamClouds'],
  halat: ['tug', 'race.tug'],
  harita: ['M', 'track.info'], // name, laps
  noktalar: ['P', 'track.points'], // pist noktaları
  saglar: ['R', 'track.rights'], // her noktada sağ yön
  noktaSayisi: ['N', 'track.count'],
  ayrimlar: ['forks', 'track.forks'], // kısa yollar ve yan yol
  sesler: ['SND', 'audio.sounds'], // ses adı -> kayıtlar
  sahne: ['scene'],
  cizici: ['renderer']
};

// Araba nesnesinin izlenen alanları (araba.x, araba.hp ...). Sürücü (sayfa.js, pilot) da bunları kullanır.
export const ARABA_ALANLARI = {
  sayi: (
    'x z h vx vz st idx prog lat boost slow draft spin fs ls wrong fi pf hw lap lapStart best shake ft lane base hp press won seen ' +
    'charge hold kills dead inv shield giant cd heldT heat stall steam tapT brakeAt yet ram dash vanish slick bump fog air vy tw tum noteT ' +
    'model color show camH guide rub'
  ).split(' '),
  evet: 'gap brake gas od gasWas brakeWas ghost on'.split(' '),
  yazi: 'item note'.split(' ')
};
