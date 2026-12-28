// ビルドガイドの図の書き込み。 点（anchor）を画面に写し、札と引き出し線・部品の名前・丸の印を置く。
import * as THREE from 'three';
import {el} from './dock.js';
import {screwLayer} from './model.js';

const SVG = 'http://www.w3.org/2000/svg';
const DOT = 4;
const CAPTION_DROP = 10;

// 名前の点 → 位置（mm・図の座標）。 lift は層を浮かせた高さ
export function anchorOf(a, {half, assets, lift}) {
  if (Array.isArray(a)) return new THREE.Vector3(...a);
  const {cad, catalog} = assets, d = cad[half.half], z = cad.z;
  const under = z.pcb_top - catalog.pcb_t + (lift.board || 0);
  const [kind, arg] = a.split(':');
  const box = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
  const at = {
    ffc: () => [...box(d.back.ffc), under],
    diode: () => [...d.back.diodes[Number(arg)], under],
    socket: () => [...d.back.sockets[Number(arg)], under],
    usb: () => [...box(d.connectors.find(([r]) => r === 'J1')[1]), z.usb + (lift.board || 0)],
    trrs: () => [...box(d.connectors.find(([r]) => r === 'J3')[1]), z.trrs + (lift.board || 0)],
    ball: () => [...d.ball, z.ball_center + (lift.ball || 0)],
    screw: () => {
      const [layer, i] = arg.split('.'), s = screwsOf(half, assets, layer)[Number(i)];
      return [s.x, s.y, s.z + (lift[layer] || 0)];
    },
    layer: () => {
      const b = new THREE.Box3().setFromObject(half.layers[arg]), c = b.getCenter(new THREE.Vector3());
      return [c.x, c.y, b.max.z];
    },
  }[kind];
  if (!at) throw new Error(`図の点 ${a} が分からない`);
  return new THREE.Vector3(...at());
}

// 層 layer に入るネジ（組み上がりの位置）
export const screwsOf = (half, {catalog, cad}, layer) => catalog.screws[half.half].filter((s) => screwLayer(s, cad.z, catalog.holder_screw) === layer);

const toScreen = (p, camera) => {
  const v = p.clone().project(camera);
  return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
};

function svg(tag, attrs) {
  const node = document.createElementNS(SVG, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

const label = (className, text, sub) => el('div', {className}, text, ...(sub ? [el('small', {}, sub)] : []));

// 札（note）は点から dx・dy（px）離して置き、線で点とつなぐ。 部品の名前（caption）は点の真下
export function drawNotes(box, lines, camera, notes) {
  box.replaceChildren();
  lines.replaceChildren();
  for (const n of notes) {
    const [x, y] = toScreen(n.at, camera);
    if (n.ring) lines.append(svg('circle', {cx: x, cy: y, r: n.ring, class: 'ring'}));
    if (n.kind === 'caption') {
      const c = label('caption', n.text, n.sub);
      Object.assign(c.style, {left: `${x}px`, top: `${y + CAPTION_DROP}px`});
      box.append(c);
      continue;
    }
    if (!n.text) continue;
    const lx = x + (n.dx || 0), ly = y + (n.dy || 0), tag = label('note', n.text, n.sub);
    Object.assign(tag.style, {left: `${lx}px`, top: `${ly}px`});
    lines.append(svg('line', {x1: x, y1: y, x2: lx, y2: ly}));
    if (!n.ring) lines.append(svg('circle', {cx: x, cy: y, r: DOT}));
    box.append(tag);
  }
}
