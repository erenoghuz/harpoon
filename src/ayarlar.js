// ---------- Ayarlar ----------
// en çok bot ve pistteki toplam araba
const MAXBOTS = 4,
  MAXCARS = 6;

// her oyuncunun göstergesi
for (const i of [1, 2, 3]) {
  const h = document.getElementById('h0').cloneNode(true);
  h.id = 'h' + i;
  document.getElementById('q4').before(h);
}

const MAXSPEED = 64,
  EDGE = 0.4; // EDGE: arabanın ortası asfaltı bu kadar geçince yol dışı sayılır

const vec3 = (x, y, z) => new THREE.Vector3(x, y, z);
