// 描画・光・カメラ。 光と床は設計のリポジトリの完成予想図（`docs/concept/main.js`）と同じ。
// 操作中はラスタで描き、止まるとパストレースに切り替わって絵が磨かれていく。
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {RectAreaLightUniformsLib} from 'three/addons/lights/RectAreaLightUniformsLib.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {DenoiseMaterial, WebGLPathTracer} from 'three-gpu-pathtracer';

// 背景は明るい灰色。 環境は写真のスタジオ（上の大きなソフトボックス・手前の主の光・奥の細い帯）にして、
// 金属に光の帯を映し込ませる（背景とは別に持つので、映り込みを強くしても背景は明るくならない）
const EXPOSURE = 1.0;
const BACKGROUND = '#ecebe7';
const ENV_W = 1024;
const ENV_H = 512;
const ENV_FLOOR = 0.08;
const ENV_WALL = 0.7;
const SOFTBOXES = [
  {u: [0, 1], v: [0.86, 1], power: 2.0, tint: [1, 1, 1], sweep: true},
  {u: [0.18, 0.34], v: [0.6, 0.78], power: 4.8, tint: [1, 0.97, 0.92]},
  {u: [0.66, 0.84], v: [0.54, 0.59], power: 4.0, tint: [0.82, 0.9, 1]},
  {u: [0.45, 0.55], v: [0.64, 0.7], power: 2.4, tint: [1, 1, 1]},
];
const SAMPLES_MAX = 400;
const SAMPLES_SHOWN = 32;
const SAMPLES_PER_FRAME = 2;
const TRACE = {bounces: 6, filterGlossyFactor: 0.3, renderDelay: 300, fadeDuration: 600, minSamples: SAMPLES_SHOWN, dynamicLowRes: false, rasterizeScene: true};
const SHADOW_MAP = 2048;
const PIXEL_RATIO_MAX = 1.5;
// 共有の画像。 左右が横に並ぶときは 16:9、縦に並ぶときは 4:5
const SHOTS = {wide: {w: 1600, h: 900}, tall: {w: 1080, h: 1350}};
const SHOT_MARGIN = 0.08;
const SHADOW_SOFT = 6;
const FOV = {wide: 24, tall: 38};
const DAMPING = 0.12;
const FIT_MARGIN = 1.08;
// 回す・寄るの手応え（初期値の減衰 0.05 は止まるまでが長く、ホイールで寄るのも遅い）
const CONTROL = {dampingFactor: 0.18, zoomSpeed: 2.2, rotateSpeed: 0.9, panSpeed: 1.2, minDistance: 50, maxDistance: 1400};
const SETTLE = 0.5;

const inside = ([a, b], x) => x >= a && x <= b;
// 天井の光は向きで濃淡を付ける（広い天面に金属らしいグラデーションが映る）
const SWEEP_PEAK = 0.3;
const SWEEP_LOW = 0.25;

// 上半分は明るい壁、下半分は暗い床。 そこにソフトボックスを置く
function radiance(u, v) {
  const box = SOFTBOXES.find((b) => inside(b.u, u) && inside(b.v, v));
  const sweep = box?.sweep ? SWEEP_LOW + (1 - SWEEP_LOW) * Math.cos(Math.PI * 2 * (u - SWEEP_PEAK)) ** 2 : 1;
  if (box) return box.tint.map((t) => t * box.power * sweep);
  const e = v > 0.5 ? ENV_WALL : ENV_FLOOR + (ENV_WALL - ENV_FLOOR) * (v / 0.5) ** 2;
  return [e, e, e];
}

function environment() {
  const data = new Float32Array(ENV_W * ENV_H * 4);
  for (let j = 0; j < ENV_H; j++) {
    for (let i = 0; i < ENV_W; i++) data.set([...radiance(i / ENV_W, j / ENV_H), 1], (j * ENV_W + i) * 4);
  }
  const env = new THREE.DataTexture(data, ENV_W, ENV_H, THREE.RGBAFormat, THREE.FloatType);
  env.mapping = THREE.EquirectangularReflectionMapping;
  env.magFilter = env.minFilter = THREE.LinearFilter;
  env.needsUpdate = true;
  return env;
}

function lights(scene, center, size) {
  const at = (color, power, w, h, offset) => {
    const l = new THREE.RectAreaLight(color, power, w * size, h * size);
    l.position.copy(center).add(offset.multiplyScalar(size));
    l.lookAt(center);
    scene.add(l);
  };
  at('#fff4e8', 5.0, 0.8, 0.5, new THREE.Vector3(-0.5, -0.6, 0.9));
  at('#9cc2ff', 9.0, 1.2, 0.25, new THREE.Vector3(0.2, 0.9, 0.35));
  at('#ffffff', 1.6, 0.6, 0.6, new THREE.Vector3(0, 0, 1.2));
}

// パストレーサーは three.js 0.160 に無い環境の回転を読むので足す（完成予想図と同じ）。 環境は z を上に回す
for (const key of ['backgroundRotation', 'environmentRotation']) {
  Object.defineProperty(THREE.Scene.prototype, key, {
    get() { return (this[`_${key}`] ??= new THREE.Euler()); },
    set(v) { this[`_${key}`] = v; },
    configurable: true,
  });
}

// 磨けるまでのラスタだけに使う影の光（パストレースは面の光で影ができるので、そちらでは消す）
function rasterSun(center, size) {
  const sun = new THREE.DirectionalLight('#ffffff', 0.6);
  sun.position.copy(center).add(new THREE.Vector3(-0.5, -0.6, 0.9).multiplyScalar(size));
  sun.target.position.copy(center);
  sun.castShadow = true;
  sun.shadow.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  Object.assign(sun.shadow, {radius: SHADOW_SOFT, bias: -0.0003});
  Object.assign(sun.shadow.camera, {left: -size / 2, right: size / 2, top: size / 2, bottom: -size / 2, near: 1, far: size * 3});
  sun.visible = false;
  return sun;
}

const corners = (box) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => new THREE.Vector3(
  i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z,
));

export class Stage {
  // trace: パストレースで磨くか・samples: 磨く回数の上限（確かめるときに軽くする）
  constructor(canvas, {trace = true, samples = SAMPLES_MAX} = {}) {
    this.trace = trace;
    this.samples = samples;
    RectAreaLightUniformsLib.init();
    // 背景は透明にしてページの色を透かす（背景の色はトーンマッピングを通さず、そのままの明るさで出す）
    this.renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, preserveDrawingBuffer: true});
    Object.assign(this.renderer, {outputColorSpace: THREE.SRGBColorSpace, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: EXPOSURE});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, PIXEL_RATIO_MAX));
    // 形は動かないので、影は最初に 1 回だけ描く
    Object.assign(this.renderer.shadowMap, {enabled: true, type: THREE.PCFSoftShadowMap, autoUpdate: false, needsUpdate: true});
    this.scene = new THREE.Scene();
    this.scene.background = null;
    this.scene.environment = environment();
    this.scene.environmentRotation = new THREE.Euler(Math.PI / 2, 0, 0);
    this.camera = new THREE.PerspectiveCamera(FOV.wide, 1, 5, 5000);
    this.camera.up.set(0, 0, 1);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, {enableDamping: true, ...CONTROL});
    this.goal = null;
    this.controls.addEventListener('start', () => { this.goal = null; });
    this.controls.addEventListener('change', () => this.tracer?.updateCamera());
  }

  // 形を並べ終えてから呼ぶ（光と床は形の大きさで置く・パストレースはここで形を読む）
  finish(floorMaterial) {
    const box = new THREE.Box3().setFromObject(this.scene);
    this.center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3()).length();
    lights(this.scene, this.center, size);
    this.sun = rasterSun(this.center, size);
    this.scene.add(this.sun, this.sun.target);
    // 床は表からだけ見える面。 下から見ると透けて、ケースの底が見える
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), floorMaterial);
    floor.position.z = -0.01;
    floor.receiveShadow = true;
    this.scene.add(floor);
    if (this.trace) this.startTracer();
  }

  // 磨けるまではラスタ（影の光を点ける）、磨けたらノイズを消した絵へ切り替える
  startTracer() {
    this.tracer = new WebGLPathTracer(this.renderer);
    Object.assign(this.tracer, TRACE, {minSamples: Math.min(SAMPLES_SHOWN, this.samples)});
    this.tracer.tiles.set(2, 2);
    this.tracer.setScene(this.scene, this.camera);
    this.tracer.rasterizeSceneCallback = (scene, camera) => this.raster(scene, camera);
    const denoise = new FullScreenQuad(new DenoiseMaterial({transparent: true}));
    this.tracer.renderToCanvasCallback = (target, renderer, quad) => {
      const {uniforms} = denoise.material, opacity = quad.material.opacity;
      uniforms.map.value = target.texture;
      uniforms.opacity.value = opacity;
      denoise.material.blending = opacity < 1 ? THREE.NormalBlending : THREE.NoBlending;
      const clear = renderer.autoClear;
      renderer.autoClear = false;
      denoise.render(renderer);
      renderer.autoClear = clear;
    };
  }

  raster(scene, camera) {
    this.sun.visible = true;
    this.renderer.render(scene, camera);
    this.sun.visible = false;
  }

  // 色や刻印を変えたら呼ぶ（絵を磨き直す）
  refresh() { this.tracer?.updateMaterials(); }

  // 形を動かしている間はラスタだけで描き、止まったらパストレースに形を読み直させる
  hold() { this.held = true; }

  release() {
    this.held = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.tracer?.setScene(this.scene, this.camera);
  }

  lookAt(target, offset) {
    this.goal = {target: target.clone(), position: target.clone().add(offset)};
  }

  // 今の向きのまま、box がちょうど収まる距離へカメラを置く（撮影用）
  fitTo(box, margin = FIT_MARGIN) {
    const center = box.getCenter(new THREE.Vector3()), dir = this.camera.position.clone().sub(this.controls.target).normalize();
    const view = new THREE.Matrix4().lookAt(dir, new THREE.Vector3(), this.camera.up);
    const right = new THREE.Vector3().setFromMatrixColumn(view, 0), up = new THREE.Vector3().setFromMatrixColumn(view, 1);
    const tanV = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2), tanH = tanV * this.camera.aspect;
    let distance = 0;
    for (const c of corners(box)) {
      const v = c.sub(center), toward = v.dot(dir);   // 角がカメラの側へ出ている分だけ遠ざける
      distance = Math.max(distance, (Math.abs(v.dot(right)) * margin) / tanH + toward, (Math.abs(v.dot(up)) * margin) / tanV + toward);
    }
    this.goal = {target: center, position: center.clone().addScaledVector(dir, distance)};
    this.jump();
  }

  jump() {
    if (!this.goal) return;
    this.controls.target.copy(this.goal.target);
    this.camera.position.copy(this.goal.position);
    this.goal = null;
    this.tracer?.updateCamera();
  }

  // 絵の中心を、下のパネルの分だけ上へずらす（寄ったときに部品がパネルに隠れない）
  resize(lift) {
    const w = innerWidth, h = innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w < h ? FOV.tall : FOV.wide;
    this.camera.setViewOffset(w, h, 0, lift, w, h);
    this.camera.updateProjectionMatrix();
    this.tracer?.updateCamera();
  }

  frame() {
    if (this.goal) {
      this.controls.target.lerp(this.goal.target, DAMPING);
      this.camera.position.lerp(this.goal.position, DAMPING);
      if (this.camera.position.distanceTo(this.goal.position) < SETTLE) this.goal = null;
    }
    this.controls.update();
    if (this.held) this.renderer.shadowMap.needsUpdate = true;
    if (!this.tracer || this.held) this.raster(this.scene, this.camera);
    else if (this.tracer.samples < this.samples || this.goal) this.trace1();
  }

  // 磨けるまではラスタも描くので 1 回、磨けたら 1 フレームに何回か磨く
  trace1() {
    const n = this.tracer.samples < SAMPLES_SHOWN ? 1 : SAMPLES_PER_FRAME;
    for (let i = 0; i < n; i++) this.tracer.renderSample();
  }

  // 画面に写った box（形の外接箱）の範囲を、余白を付けて横長に切り出す（共有の画像）
  snapshot(box) {
    const src = this.renderer.domElement, {x0, x1, y0, y1} = this.screenBounds(box, src);
    const shot = y1 - y0 > x1 - x0 ? SHOTS.tall : SHOTS.wide, ratio = shot.h / shot.w;
    const w = Math.max(x1 - x0, (y1 - y0) / ratio) * (1 + SHOT_MARGIN * 2), h = w * ratio;
    const out = Object.assign(document.createElement('canvas'), {width: shot.w, height: shot.h});
    const ctx = out.getContext('2d');
    ctx.fillStyle = BACKGROUND;
    ctx.fillRect(0, 0, shot.w, shot.h);
    ctx.drawImage(src, (x0 + x1 - w) / 2, (y0 + y1 - h) / 2, w, h, 0, 0, shot.w, shot.h);
    return new Promise((done) => out.toBlob(done, 'image/png'));
  }

  // 形の外接箱の 8 つの角を、画面の画素へ写した範囲
  screenBounds(box, canvas) {
    const xs = [], ys = [];
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) {
      const p = new THREE.Vector3(x, y, z).project(this.camera);
      xs.push(((p.x + 1) / 2) * canvas.width);
      ys.push(((1 - p.y) / 2) * canvas.height);
    }
    return {x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys)};
  }
}
