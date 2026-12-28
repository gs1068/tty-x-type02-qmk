// 素材に形の無い小物（ネジの頭・コネクタ・LED）と、実の基板の置き方。 単位 mm、z が上。
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {FIXED, pcbFinish} from './materials.js';

const SEGMENTS = 64;
const LOBES = 6;
const LOBE_STEPS = 96;
const LOBE_R = 0.62;
const LOBE_DEPTH = 0.16;
const LOBE_SHARPNESS = 0.6;
const RECESS = 0.21;
const RECESS_TOP = 0.2;
const MM_PER_M = 1000;
const PCB_T = 1.6;
const PART_FINISH = {usb: FIXED.shell, trrs: FIXED.plastic, led: FIXED.led};

// 面の向きで投げる UV（STL には UV が無い・梨地の模様を貼るため）。 tile は模様 1 枚の大きさ（mm）
export function boxUV(geometry, tile) {
  if (geometry.attributes.uv) return geometry;
  const p = geometry.attributes.position, n = geometry.attributes.normal, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const [a, b] = az >= ax && az >= ay ? [p.getX(i), p.getY(i)] : ax >= ay ? [p.getY(i), p.getZ(i)] : [p.getX(i), p.getZ(i)];
    uv.set([a / tile, b / tile], i * 2);
  }
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}

export function mesh(geometry, material) {
  const m = new THREE.Mesh(geometry, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

function prism(points, z0, height, material) {
  const g = new THREE.ExtrudeGeometry(new THREE.Shape(points), {depth: height, bevelEnabled: false, curveSegments: 32});
  g.translate(0, 0, z0);
  return mesh(g, material);
}

function ring(cx, cy, radius) {
  return Array.from({length: SEGMENTS}, (_, i) => {
    const t = (2 * Math.PI * i) / SEGMENTS;
    return new THREE.Vector2(cx + radius * Math.cos(t), cy + radius * Math.sin(t));
  });
}

function lobes(cx, cy) {
  return Array.from({length: LOBE_STEPS}, (_, i) => {
    const t = (2 * Math.PI * i) / LOBE_STEPS, c = Math.cos(LOBES * t);
    const radius = LOBE_R + LOBE_DEPTH * Math.sign(c) * Math.abs(c) ** LOBE_SHARPNESS;
    return new THREE.Vector2(cx + radius * Math.cos(t), cy + radius * Math.sin(t));
  });
}

// 超極低頭 M2 のヘクサロビュラ穴付き（素材の screws: 頭の中心・向き・頭の径 d と高さ k・軸の径と長さ）。
// 頭は z から頭の向きへ、軸は z から反対へ伸びる
export function screw(group, {x, y, z, up, d, k, shaft_d: shaftD, shaft}) {
  const z0 = up ? z : z - k, s = up ? -1 : 1;
  group.add(prism(ring(x, y, d / 2), z0, k, FIXED.screw));
  group.add(prism(lobes(x, y), up ? z0 + k - RECESS_TOP : z0 - 0.01, RECESS, FIXED.recess));
  const body = mesh(new THREE.CylinderGeometry(shaftD / 2, shaftD / 2, shaft, SEGMENTS / 2), FIXED.screw);
  body.rotation.x = Math.PI / 2;
  body.position.set(x, y, z + (s * shaft) / 2);
  group.add(body);
}

// KiCad に 3D の無い表の部品（USB-C・TRRS・LED）。 STL は KiCad の STEP の座標で、基板と同じずらしで置く
export function boardPart(group, geometry, kind, sheet, lift, material = PART_FINISH[kind]) {
  const m = mesh(geometry, material);
  m.position.set(-sheet[0], sheet[1], lift);
  group.add(m);
}

// 詰めた形（整数に詰めた座標）を実数に戻す
export function float(attr) {
  const out = new Float32Array(attr.count * attr.itemSize), get = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < attr.count; i++) for (let c = 0; c < attr.itemSize; c++) out[i * attr.itemSize + c] = attr[get[c]](i);
  return new THREE.BufferAttribute(out, attr.itemSize);
}

// 位置と法線だけを持つ、番号の無い実数の形にそろえる（まとめられる形にする）
function plain(geometry, matrix) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
  for (const name of Object.keys(g.attributes)) {
    if (name === 'position' || name === 'normal') g.setAttribute(name, float(g.attributes[name]));
    else g.deleteAttribute(name);
  }
  g.applyMatrix4(matrix);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

// KiCad の GLB（m で y が上）をケースの座標へ: x − sheet[0]・sheet[1] − y、板の上面を pcbTop に。
// 部品ごとの数千の塊を、発注の仕上げの材質ごとに 1 つへまとめる（描く命令を減らす）
export function placeBoard(scene, sheet, pcbTop) {
  scene.scale.setScalar(MM_PER_M);
  scene.rotation.x = Math.PI / 2;
  scene.position.set(-sheet[0], sheet[1], pcbTop - PCB_T);
  scene.updateMatrixWorld(true);
  const byMaterial = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const material = (o.material?.color && pcbFinish(o.material.color)) || o.material;
    if (!byMaterial.has(material)) byMaterial.set(material, []);
    byMaterial.get(material).push(plain(o.geometry, o.matrixWorld));
  });
  const board = new THREE.Group();
  for (const [material, parts] of byMaterial) board.add(mesh(mergeGeometries(parts), material));
  return board;
}
