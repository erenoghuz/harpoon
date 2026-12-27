// ---------- Görüntü motoru ----------
// Renkler doğrusal uzayda hesaplanır: verilen tüm renkler sRGB kabul edilip çevrilir
for (const fn of ['setHex', 'setHSL']) {
  const f = THREE.Color.prototype[fn];
  THREE.Color.prototype[fn] = function (...a) {
    f.apply(this, a);
    return this.convertSRGBToLinear();
  };
}

// Aynı görüntü, daha az doku okuması: ortam ışığı 4 okuma yerine donanım süzmesiyle 1, gölge kenar dışında 17 yerine 5 okuma
{
  const C = THREE.ShaderChunk,
    a = 'vec3 tl = envMapTexelToLinear',
    e = C.cube_uv_reflection_fragment,
    i = e.indexOf(a),
    end = 'return mix( tm, bm, f.y );',
    j = e.indexOf(end) + end.length;
  if (i > 0)
    C.cube_uv_reflection_fragment =
      e.slice(0, i) +
      '\n#ifdef STANDARD\nreturn texture2D( envMap, uv + f * texelSize ).rgb;\n#else\n' +
      e.slice(i, j) +
      '\n#endif\n' +
      e.slice(j);
  const cmp = o => `texture2DCompare( shadowMap, shadowCoord.xy + vec2( ${o} ), shadowCoord.z )`;
  C.shadowmap_pars_fragment = C.shadowmap_pars_fragment.replace(
    /shadow = \(\s*texture2DCompare\( shadowMap, shadowCoord\.xy \+ vec2\( dx0, dy0 \)[\s\S]*?1\.0 \/ 17\.0 \);/,
    m =>
      `shadow = ( ${['dx0, dy0', 'dx1, dy0', 'dx0, dy1', 'dx1, dy1', '0.0, 0.0'].map(cmp).join(' + ')} ) * .2;\nif ( shadow > .1 && shadow < .9 ) { ${m} }`
  );
}

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setScissorTest(true);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
document.body.prepend(renderer.domElement);
const ANISOTROPY = Math.min(4, renderer.capabilities.getMaxAnisotropy());
const scene = new THREE.Scene();
scene.autoUpdate = scene.matrixAutoUpdate = false; // konumlar karede bir kez, draw() içinde güncellenir
const hemi = new THREE.HemisphereLight();
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff0d0, 1);
sun.castShadow = true;
scene.add(sun, sun.target);
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 420 });
sun.shadow.bias = -0.001;
sun.shadow.normalBias = 0.1;
const sunDir = vec3(0.4, 0.7, -0.3);

const cameras = [0, 1, 2, 3].map(() => {
  const c = new THREE.PerspectiveCamera(70, 1, 0.5, 900);
  c.layers.enable(1);
  return c;
});

const stdMat = o => new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0, ...o });
