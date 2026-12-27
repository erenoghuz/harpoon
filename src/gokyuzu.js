// ---------- Gökyüzü ----------
// Gökyüzü: hem görünen kubbe hem yansımaların kaynağı
const skyUniforms = {
  top: { value: new THREE.Color() },
  hor: { value: new THREE.Color() },
  gnd: { value: new THREE.Color() },
  sunC: { value: new THREE.Color() },
  dir: { value: sunDir },
  cloud: { value: 0.5 },
  night: { value: 0 },
  env: { value: 0 }
};

const skyMat = new THREE.ShaderMaterial({
  uniforms: skyUniforms,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader:
    'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 top, hor, gnd, sunC, dir; uniform float cloud, night, env;
  float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); }
  float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x), f.y); }
  float fb(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 7.1; a *= .5; } return s; }
  void main(){ vec3 v = normalize(d); float y = max(v.y, 0.), s = max(dot(v, normalize(dir)), 0.);
    vec3 c = mix(hor, top, 1. - exp(-y * 4.2)); c += sunC * (pow(s, 7.) * .13 + pow(s, 90.) * .35);
    if (y > .015 && cloud > 0.) { vec2 q = v.xz / (y + .12) * 1.5; float f = fb(q), g = fb(q + normalize(dir).xz * .22), m = smoothstep(1.02 - cloud, 1.32 - cloud, f + .22) * smoothstep(.015, .16, y); vec3 lit = mix(hor * 1.05 + sunC * .16, top * .5 + hor * .3, clamp((g - .35) * 1.6, 0., 1.)); c = mix(c, lit, m * .88); }
    if (env < .5) c += sunC * smoothstep(.99955, .9998, s) * (night > .5 ? 2.5 : 18.);
    if (v.y < 0.) c = mix(c, gnd, smoothstep(0., .06, -v.y));
    if (env > .5 && night > .5 && abs(v.y - .11) < .16) { vec2 q = vec2(atan(v.z, v.x) * 26., v.y * 46.); float r = h2(floor(q)); if (r > .62 && fract(q.x) > .3 && fract(q.y) > .35) c += (r > .87 ? vec3(1., .45, .75) : r > .76 ? vec3(.45, .8, 1.) : vec3(1., .75, .4)) * 2.6; }
    gl_FragColor = vec4(c, 1.);
    #include <encodings_fragment>
  }`
});

const skyDome = new THREE.Mesh(new THREE.SphereGeometry(820, 48, 32), skyMat);
skyDome.frustumCulled = false;
const skyScene = new THREE.Scene();
skyScene.add(skyDome);

const skyTarget = new THREE.WebGLCubeRenderTarget(1024, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    generateMipmaps: false
  }),
  skyCam = new THREE.CubeCamera(1, 900, skyTarget);

// Gökyüzü en son ve en uzağa çizilir: binaların, yolun arkasında kalan yeri boyanmaz
const skyBox = new THREE.Mesh(
  new THREE.BoxGeometry(2, 2, 2),
  new THREE.ShaderMaterial({
    uniforms: { t: { value: null } },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    vertexShader:
      'varying vec3 d; void main(){ d = position; gl_Position = (projectionMatrix * vec4(mat3(viewMatrix) * position, 1.)).xyww; }',
    fragmentShader:
      'uniform samplerCube t; varying vec3 d; void main(){ gl_FragColor = vec4(textureCube(t, d).rgb, 1.); }'
  })
);

skyBox.frustumCulled = false;
skyBox.renderOrder = 9;
scene.add(skyBox);
const pmrem = new THREE.PMREMGenerator(renderer);
// Ekran kartı tamponları: çizilen kare, gökyüzünün yansıması
const targets = { main: null, env: null, envLinear: null };

function setSky() {
  skyUniforms.top.value.set(track.info.zen);
  skyUniforms.hor.value.set(track.info.sky);
  skyUniforms.gnd.value.set(track.info.hemi[1]).multiplyScalar(0.5);
  skyUniforms.sunC.value.set(track.info.sun[0]).multiplyScalar(track.info.night ? 0.5 : 1.3);
  skyUniforms.cloud.value = track.info.cloud;
  skyUniforms.night.value = track.info.night ? 1 : 0;
  sunDir.set(...track.info.dir).normalize();
  skyUniforms.env.value = 1;
  const s = new THREE.Scene();
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), skyMat));
  if (targets.env) targets.env.dispose();
  targets.env = pmrem.fromScene(s, 0, 0.1, 100);
  skyUniforms.env.value = 0;
  if (!targets.envLinear) {
    targets.envLinear = new THREE.WebGLRenderTarget(targets.env.width, targets.env.height, {
      type: THREE.HalfFloatType,
      format: THREE.RGBAFormat,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false
    });
    targets.envLinear.texture.mapping = THREE.CubeUVReflectionMapping;
  }
  // sıkıştırılmış ışığı bir kez aç
  envPass.uniforms.t.value = targets.env.texture;
  runPass(envPass, targets.envLinear);
  renderer.setRenderTarget(null);
  scene.environment = targets.envLinear.texture;
  renderer.setScissorTest(false);
  skyCam.update(renderer, skyScene);
  renderer.setScissorTest(true);
  skyBox.material.uniforms.t.value = skyTarget.texture;
}
