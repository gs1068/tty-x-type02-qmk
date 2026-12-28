// 左右の半体を組み、選んだ内容で塗る。 色を変えても材質は差し替えず値だけ書き換える（パストレースが形を読み直さない）。
import * as THREE from 'three';
import {ACRYL_COLORS, BALL_COLORS, INKS, KEYCAP_COLORS, LED_COLORS, swatchOf} from './options.js';
import {ANODIZE_LOOK, EXTRA_LOOKS, FIXED, acrylic, anodized, ball, keycap, resin} from './materials.js';
import {boardPart, boxUV, mesh, placeBoard, screw} from './shapes.js';
import {markCanvas} from './engrave.js';

const GAP = 30;
const BEAD_TILE = 2.5;
const BALL_R = 9.5;
const MARK_LIFT = 0.02;   // 刻印の板を X の面から浮かせる（パストレースは位置の変化を読み直さないので一定）
const RESIN_LOOK = {metalness: 0, roughness: 0.62, clearcoat: 0};
const ACRYL_CODE_LOOK = {opacity: 0.45, roughness: 0.02};
const BALL_LOOK = {plain: {metalness: 0, roughness: 0.06, clearcoat: 1}, metal: {metalness: 1, roughness: 0.25, clearcoat: 0}};
const COLORED = ['tray', 'bezel', 'grid', 'cover_x', 'ball_plate'];
// 分解図で層を持ち上げる高さ（mm）。 X カバーとそのネジをいちばん上に、底のネジだけ下へ出す
const LIFT = {
  bottomScrew: -26, holderScrew: -26, tray: 0, holder: 22, ball: 40, board: 56, grid: 82, gridScrew: 98, bezel: 120,
  plate: 140, plateScrew: 156, acryl: 140, switch: 172, keycap: 200, cover: 232, coverScrew: 256,
};
const SCREW_PLATE_ABOVE_PCB = 4;
const LED_GLOW = 1.3;

// 横長の画面では左右に、縦長の画面では上下に並べる（左が上）
function place(group, half, outline, stacked) {
  const sign = half === 'L' ? -1 : 1;
  if (!stacked) {
    group.position.x = sign * (Math.max(...outline.map(([x]) => Math.abs(x))) + GAP / 2);
    return;
  }
  const ys = outline.map(([, y]) => y), mid = (Math.max(...ys) + Math.min(...ys)) / 2;
  group.position.y = -mid - sign * ((Math.max(...ys) - Math.min(...ys)) / 2 + GAP / 2);
}

// ネジの頭がどの層に付くか（下向きは底の縁かトラックボールケース・X の上面は X カバー・基板より十分上は
// ボールリング・ほかはプレート）
export function screwLayer(s, z, holderShaft) {
  if (!s.up) return s.shaft === holderShaft ? 'holderScrew' : 'bottomScrew';
  if (s.z >= z.x_top - 0.1) return 'coverScrew';
  return s.z >= z.pcb_top + SCREW_PLATE_ABOVE_PCB ? 'plateScrew' : 'gridScrew';
}

class Half {
  constructor(half, assets, stacked) {
    const {cad, catalog, geo, board, diodes, parts} = assets, d = cad[half];
    this.half = half;
    this.d = d;
    this.group = new THREE.Group();
    this.layers = {};
    this.parts = {};
    this.pickable = [];
    place(this.group, half, d.outline, stacked);
    for (const [p, layer] of [['tray', 'tray'], ['bezel', 'bezel'], ['grid', 'grid'], ['cover_x', 'cover']]) this.add(p, mesh(boxUV(geo[`${half}_${p}`], BEAD_TILE), anodized('888888')), layer);
    this.add('acryl', mesh(geo[`${half}_cover_acryl`], acrylic()), 'acryl').castShadow = false;
    const pcb = this.layer('board');
    pcb.add(placeBoard(board[half], d.sheet, cad.z.pcb_top));
    if (diodes?.[half]) this.layer('diode').add(placeBoard(diodes[half], d.sheet, cad.z.pcb_top));
    // ビルドガイドの図の素材だけにある、組み上がりの中の部品（センサー基板・FFC・ベアリングなど）
    for (const x of catalog.extras?.[half] || []) this.layer(x.layer).add(mesh(geo[x.name], EXTRA_LOOKS[x.look]));
    this.ledMaterial = FIXED.led.clone();
    for (const p of catalog.board_parts[half]) boardPart(pcb, parts[p.name], p.kind, d.sheet, cad.z.pcb_top - catalog.pcb_t, p.kind === 'led' ? this.ledMaterial : undefined);
    for (const s of catalog.screws[half]) screw(this.layer(screwLayer(s, cad.z, catalog.holder_screw)), s);
    this.keys(geo, d.keys);
    if (half === catalog.ball_half && d.ball) this.trackball(geo, d.ball, cad.z.ball_center);
    this.markPlane(catalog.xmark.size, d.strip, cad.z.x_top);
  }

  layer(name) {
    if (!this.layers[name]) this.group.add((this.layers[name] = new THREE.Group()));
    return this.layers[name];
  }

  add(key, m, layer) {
    m.userData = {half: this.half, part: key};
    this.parts[key] = m;
    this.pickable.push(m);
    this.layer(layer).add(m);
    return m;
  }

  // 分解図: t = 0 で組んだ形、1 で層を LIFT だけ持ち上げた形
  explode(t) {
    for (const [name, g] of Object.entries(this.layers)) g.position.z = (LIFT[name] || 0) * t;
  }

  keys(geo, at) {
    this.capMaterial = keycap(KEYCAP_COLORS[0].hex);
    for (const [x, y] of at) {
      const sw = mesh(geo.switch, FIXED.switch), cap = mesh(geo.keycap, this.capMaterial);
      sw.position.set(x, y, 0);
      cap.position.set(x, y, 0);
      cap.userData = {half: this.half, part: 'keycap'};
      this.pickable.push(cap);
      this.layer('switch').add(sw);
      this.layer('keycap').add(cap);
    }
  }

  trackball(geo, [x, y], z) {
    this.add('ball_plate', mesh(boxUV(geo[`${this.half}_ball_plate`], BEAD_TILE), anodized('888888')), 'plate').position.set(x, y, 0);
    const holder = mesh(geo[`${this.half}_holder`], FIXED.holder);
    holder.position.set(x, y, 0);
    this.layer('holder').add(holder);
    this.add('ball', mesh(new THREE.SphereGeometry(BALL_R, 96, 64), ball(BALL_COLORS[0].hex)), 'ball').position.set(x, y, z);
  }

  markPlane([w, h], [x, y], z) {
    this.markCanvas = markCanvas([w, h]);
    this.markTexture = new THREE.CanvasTexture(this.markCanvas);
    this.markMaterial = new THREE.MeshPhysicalMaterial({alphaMap: this.markTexture, transparent: true, alphaTest: 0.5});
    this.mark = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.markMaterial);
    this.mark.position.set(x, y, z + MARK_LIFT);
    this.layer('cover').add(this.mark);
  }

  paint(sel, palette) {
    for (const key of COLORED) {
      const m = this.parts[key]?.material;
      if (!m) continue;
      const cnc = key !== 'grid' || sel.grid.proc === 'cnc';
      const name = key === 'grid' ? sel.grid.color : sel[key];
      m.color.set(`#${swatchOf(cnc ? palette.anodize : palette.resin, name).hex}`);
      Object.assign(m, cnc ? ANODIZE_LOOK : RESIN_LOOK);
    }
    const ac = {...ACRYL_CODE_LOOK, ...swatchOf(ACRYL_COLORS, sel.acryl)};
    Object.assign(this.parts.acryl.material, {opacity: ac.opacity, roughness: ac.roughness}).color.set(`#${ac.hex}`);
    this.capMaterial.color.set(`#${sel.keycap}`);
    const b = this.parts.ball?.material;
    if (b) Object.assign(b, BALL_COLORS.find((c) => c.hex === sel.ball)?.metal ? BALL_LOOK.metal : BALL_LOOK.plain).color.set(`#${sel.ball}`);
    this.paintLed(sel.led);
    const ink = INKS[sel.mark.ink];
    Object.assign(this.markMaterial, {metalness: ink.metalness, roughness: ink.roughness}).color.set(ink.color);
    this.markTexture.needsUpdate = true;
  }
}

// 消灯は白い樹脂、点灯はその色で光る（パストレースでは周りを照らす）
Half.prototype.paintLed = function paintLed(value) {
  const on = value !== 'off', hex = swatchOf(LED_COLORS, value).hex;
  this.ledMaterial.color.set(on ? `#${hex}` : `#${LED_COLORS[0].hex}`);
  this.ledMaterial.emissive.set(on ? `#${hex}` : '#000000');
  this.ledMaterial.emissiveIntensity = on ? LED_GLOW : 0;
};

export const explodeAll = (halves, t) => Object.values(halves).forEach((h) => h.explode(t));

export function build(assets, scene, {stacked = false} = {}) {
  const halves = Object.fromEntries(assets.catalog.halves.map((h) => [h, new Half(h, assets, stacked)]));
  for (const h of Object.values(halves)) scene.add(h.group);
  return halves;
}

export const floorMaterial = () => resin('fffefa');
