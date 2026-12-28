// ビルドガイドの図の形。 lineup は部品を行ごとに並べ、step は 1 つの半体の層を選んで浮かせ、矢印を足す。
import * as THREE from 'three';
import {screw} from './shapes.js';
import {FIXED} from './materials.js';
import {visibleBox} from './shot.js';
import {anchorOf, screwsOf} from './figure_notes.js';

const GAP = 24;           // 並べる部品のあいだ（mm）
const ROW_GAP = 38;       // 行のあいだ（下に名前が入る）
const CAPTION_ROOM = 16;  // 下の行の名前のぶん、引く範囲を広げる
const SCREW_PITCH = 7;
const BEARING = {d: 4, w: 2, bore: 1.4, pitch: 8};
const ACCENT = new THREE.MeshBasicMaterial({color: '#e8590c'});
const ARROW = {r: 0.35, head: 2.4, headR: 1};
const ARROW_GAP = 1.5;    // 浮かせた部品の面から矢印の根元まで
const ARROW_REACH = 0.3;  // 矢印の先を、入る所から浮かせた高さのこの割合だけ手前で止める

// ネジ count 本を立てて横に並べる（形は組み上がりの同じ長さのネジ）
function screwRow(len, count, catalog) {
  const t = Object.values(catalog.screws).flat().find((s) => s.shaft === len);
  if (!t) throw new Error(`長さ ${len} のネジが組み上がりに無い`);
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) screw(g, {...t, x: i * SCREW_PITCH, y: 0, z: t.shaft, up: true});
  return g;
}

// ベアリング（外径 4・幅 2）を count 個。 穴は暗い円で描く
function bearings(count) {
  const g = new THREE.Group();
  for (let i = 0; i < count; i++) {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(BEARING.d / 2, BEARING.d / 2, BEARING.w, 48), FIXED.screw);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(BEARING.bore / 2, BEARING.bore / 2, BEARING.w + 0.02, 24), FIXED.recess);
    for (const m of [outer, bore]) {
      m.rotation.x = Math.PI / 2;
      m.position.set(i * BEARING.pitch, 0, BEARING.w / 2);
      g.add(m);
    }
  }
  return g;
}

// ネジ 1 本を横に寝かせる（長さの違いが分かる）
function lyingScrew(len, catalog) {
  const g = screwRow(len, 1, catalog), wrap = new THREE.Group();
  g.rotation.y = Math.PI / 2;
  wrap.add(g);
  return wrap;
}

function itemObject(it, halves, assets) {
  if (it.screw && it.lying) return lyingScrew(it.screw, assets.catalog);
  if (it.screw) return screwRow(it.screw, it.count, assets.catalog);
  if (it.bearing) return bearings(it.bearing);
  const half = halves[it.half];
  return (it.part ? half.parts[it.part] : half.layers[it.layer]).clone();
}

// 1 行ぶん。 部品の外接の中心を行の中心の高さにそろえ、床に置く。 名前は部品の手前の縁の下
function placeRow(root, items, y, notes, gap) {
  const boxes = items.map(({obj}) => new THREE.Box3().setFromObject(obj));
  const width = boxes.reduce((w, b) => w + b.max.x - b.min.x, 0) + gap * (items.length - 1);
  const depth = Math.max(...boxes.map((b) => b.max.y - b.min.y));
  let x = -width / 2;
  items.forEach(({it, obj}, i) => {
    const b = boxes[i], w = b.max.x - b.min.x, d = b.max.y - b.min.y, wrap = new THREE.Group();
    wrap.add(obj);
    wrap.position.set(x - b.min.x, y - depth / 2 - (b.min.y + b.max.y) / 2, -b.min.z);
    root.add(wrap);
    notes.push({kind: 'caption', at: new THREE.Vector3(x + w / 2, y - depth / 2 - d / 2, 0), text: it.label, sub: it.sub});
    x += w + gap;
  });
  return depth;
}

export function lineup(scene, halves, assets, fig) {
  for (const h of Object.values(halves)) scene.remove(h.group);
  const root = new THREE.Group(), notes = [];
  let y = 0;
  for (const row of fig.rows) y -= placeRow(root, row.map((it) => ({it, obj: itemObject(it, halves, assets)})), y, notes, fig.gap || GAP) + ROW_GAP;
  scene.add(root);
  const box = new THREE.Box3().setFromObject(root);
  box.min.y -= CAPTION_ROOM;
  return {box, notes, anchor: () => null};
}

// a から b へ向かう z の向きの矢印（x, y は同じ）
function arrow(group, x, y, from, to, size) {
  const len = Math.abs(to - from), dir = Math.sign(to - from);
  if (len <= size.head) return;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(size.r, size.r, len - size.head, 16), ACCENT);
  shaft.rotation.x = Math.PI / 2;
  shaft.position.set(x, y, from + (dir * (len - size.head)) / 2);
  const head = new THREE.Mesh(new THREE.ConeGeometry(size.headR, size.head, 24), ACCENT);
  head.rotation.x = (dir * Math.PI) / 2;
  head.position.set(x, y, to - (dir * size.head) / 2);
  group.add(shaft, head);
}

// 浮かせたネジから入る穴へ向かう矢印（1 本ずつ・先から）
function addArrows(group, half, name, dz, assets) {
  const reach = (z) => z - dz * ARROW_REACH;
  if (!name.endsWith('Screw')) return;
  for (const s of screwsOf(half, assets, name)) {
    const tip = (s.up ? s.z - s.shaft : s.z + s.shaft) + dz, step = Math.sign(dz) * ARROW_GAP;
    arrow(group, s.x, s.y, tip - step, reach(tip), ARROW);
  }
  // 部品は浮かせた高さで向きが分かるので矢印を付けない（縁の外に立てると宙に浮いて見える）
}

// 層を選んで浮かせる。 half を書かない図は、左右を並べたまま（表紙など）
function showLayers(h, show, lift) {
  for (const [name, g] of Object.entries(h.layers)) {
    g.visible = show.has(name);
    g.position.z = lift[name] || 0;
  }
  h.group.updateMatrixWorld(true);
}

export function step(scene, halves, assets, fig) {
  const lift = fig.lift || {}, show = new Set([...fig.show, ...Object.keys(lift)]);
  const shown = fig.half ? {[fig.half]: halves[fig.half]} : halves;
  for (const [k, h] of Object.entries(halves)) {
    if (!shown[k]) scene.remove(h.group);
    else if (fig.half) h.group.position.set(0, 0, 0);
  }
  for (const h of Object.values(shown)) showLayers(h, show, lift);
  const half = halves[fig.half || assets.catalog.ball_half];
  const arrows = new THREE.Group();
  for (const [name, dz] of Object.entries(lift)) addArrows(arrows, half, name, dz, assets);
  scene.add(arrows);
  const ctx = {half, assets, lift};
  const box = visibleBox(shown).union(new THREE.Box3().setFromObject(arrows));
  const notes = (fig.notes || []).map((n) => ({...n, at: anchorOf(n.at, ctx)}));
  return {box, notes, anchor: (a) => anchorOf(a, ctx)};
}
