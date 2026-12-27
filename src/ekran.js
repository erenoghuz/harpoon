// ---------- Ekran: oyuncuların payı, son işlem ----------
const views = () => race.humans;

// Oyuncunun ekran payı [sol, alt, en, boy], 0-1: menüde yan yana sütunlar, yarışta 3-4 kişide dört köşe
const viewRect = i =>
  menuState.players === 1
    ? [0, 0, 1, 1]
    : menuState.players === 2 || !menuState.grid
      ? [i / menuState.players, 0, 1 / menuState.players, 1]
      : [(i % 2) * 0.5, i < 2 ? 0.5 : 0, 0.5, 0.5];

function updateAspects() {
  cameras.forEach((c, i) => {
    const [, , w, h] = viewRect(i);
    c.aspect = (innerWidth * w) / (innerHeight * h);
    c.updateProjectionMatrix();
  });
}

// Son işlem: hız bulanıklığı, film tonu
const quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1),
  quadMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)),
  quadScene = new THREE.Scene();

quadMesh.frustumCulled = false;
quadScene.add(quadMesh);

const makePass = (uniforms, fragmentShader) =>
  new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 u;\n' + fragmentShader
  });

const envPass = makePass(
  { t: { value: null } },
  'uniform sampler2D t; void main(){ vec4 c = texture2D(t, u); gl_FragColor = vec4(c.rgb * exp2(c.a * 255. - 128.), 1.); }'
);

const finalPass = makePass(
  { t: { value: null }, r0: { value: new THREE.Vector4(0, 0, 1, 1) }, spd: { value: 0 }, ex: { value: 1 } },
  `uniform sampler2D t; uniform float spd, ex; uniform vec4 r0;
  vec2 S(vec2 p){ return r0.xy + clamp(p, .001, .999) * r0.zw; }
  void main(){ vec2 q = u - vec2(.5, .48); float r = dot(q, q); vec3 c = texture2D(t, S(u)).rgb;
    if (spd > .02) { vec2 st = q * smoothstep(.06, .4, r) * spd * .015; for (int i = 1; i < 5; i++) c += texture2D(t, S(u - st * float(i))).rgb; c /= 5.; }
    c *= ex * (1. - r * .75); c = clamp(c * (2.51 * c + .03) / (c * (2.43 * c + .59) + .14), 0., 1.);
    c = mix(vec3(dot(c, vec3(.21, .72, .07))), c, 1.1); c = mix(c * 12.92, 1.055 * pow(max(c, .0001), vec3(1. / 2.4)) - .055, step(.0031308, c));
    c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9, 78.2))) * 43758.5) - .5) / 255.; gl_FragColor = vec4(c, 1.); }`
);

function runPass(m, rt) {
  quadMesh.material = m;
  renderer.setRenderTarget(rt);
  renderer.render(quadScene, quadCam);
}

function resize() {
  const ratio = Math.min(0.75, Math.sqrt(1.2e6 / (innerWidth * innerHeight))); // en çok ~1,2 milyon piksel: büyük ekranda da hızlı kalır
  renderer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight);
  updateAspects();
  if (targets.main) targets.main.dispose();
  targets.main = new THREE.WebGLRenderTarget(
    Math.max(4, Math.floor(innerWidth * ratio)),
    Math.max(4, Math.floor(innerHeight * ratio)),
    {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter
    }
  );
  targets.main.scissorTest = true;
}

addEventListener('resize', resize);
resize();

function renderView(c, i) {
  const q = viewRect(i),
    W = targets.main.width,
    H = targets.main.height,
    box = [q[0] * W, q[1] * H, q[2] * W, q[3] * H],
    cam = c.cam,
    f = 30;
  for (const g of track.grassTiles)
    g.visible = Math.hypot(g.userData.x - cam.position.x, g.userData.z - cam.position.z) < 150;
  const S0 = 96 / 1024,
    px = race.state === 'menu' ? c.x : c.x + Math.sin(c.camH) * f,
    pz = race.state === 'menu' ? c.z : c.z + Math.cos(c.camH) * f;
  sun.target.position.set(Math.round(px / S0 / 8) * S0 * 8, height(c.x, c.z), Math.round(pz / S0 / 8) * S0 * 8);
  sun.position.copy(sun.target.position).addScaledVector(sunDir, 200);
  sun.updateMatrixWorld();
  sun.target.updateMatrixWorld();
  cam.updateMatrixWorld();
  renderer.shadowMap.needsUpdate = !track.info.night;
  // kendi farı ve en yakın rakibinki
  if (track.info.night && menuState.players > 2) {
    const near = race.humans
      .filter(o => o !== c)
      .sort((a, b) => Math.hypot(a.x - c.x, a.z - c.z) - Math.hypot(b.x - c.x, b.z - c.z))[0];
    beams.forEach((b, k) => (b.visible = k === c.id || k === near.id));
  }
  targets.main.viewport.set(...box);
  targets.main.scissor.set(...box);
  renderer.setRenderTarget(targets.main);
  renderer.render(scene, cam);
}

function present() {
  const U = finalPass.uniforms;
  U.t.value = targets.main.texture;
  U.ex.value = track.info.exp;
  views().forEach((c, i) => {
    const q = viewRect(i),
      box = [q[0] * innerWidth, q[1] * innerHeight, q[2] * innerWidth, q[3] * innerHeight];
    U.r0.value.set(...q);
    U.spd.value = race.state === 'race' ? Math.max(0, c.fs / MAXSPEED - 0.45) * 1.5 + (c.boost ? 0.5 : 0) : 0;
    renderer.setRenderTarget(null);
    renderer.setViewport(...box);
    renderer.setScissor(...box);
    runPass(finalPass, null);
  });
}
