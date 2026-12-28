// 材質。 アルマイトはビードブラストの梨地、基板は発注の仕上げ（黒のレジスト・ENIG の金）。
import * as THREE from 'three';

const physical = (params) => new THREE.MeshPhysicalMaterial(params);

const BEAD_PX = 256;
const BEAD_STRENGTH = 0.35;

const ROUGH_SPREAD = 0.2;
const BEAD_NORMAL = 0.12;

// ビードブラストの梨地: 細かい粒の凹凸（法線マップ）と、粒ごとの粗さのむら（粗さマップ・細かいきらめき）。
// 決まった種で毎回同じ模様
function beadBlast() {
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const h = Float32Array.from({length: BEAD_PX * BEAD_PX}, rand);
  const at = (x, y) => h[((y + BEAD_PX) % BEAD_PX) * BEAD_PX + ((x + BEAD_PX) % BEAD_PX)];
  const img = new ImageData(BEAD_PX, BEAD_PX);
  for (let y = 0; y < BEAD_PX; y++) {
    for (let x = 0; x < BEAD_PX; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * BEAD_STRENGTH, dy = (at(x, y + 1) - at(x, y - 1)) * BEAD_STRENGTH;
      const l = Math.hypot(dx, dy, 1), k = (y * BEAD_PX + x) * 4;
      img.data.set([(-dx / l + 1) * 127.5, (-dy / l + 1) * 127.5, (1 / l + 1) * 127.5, 255], k);
    }
  }
  const rough = new ImageData(BEAD_PX, BEAD_PX);
  h.forEach((v, i) => rough.data.set(Array(3).fill((1 - ROUGH_SPREAD + ROUGH_SPREAD * v) * 255).concat(255), i * 4));
  return {normal: texture(img), rough: texture(rough)};
}

function texture(img) {
  const c = Object.assign(document.createElement('canvas'), {width: img.width, height: img.height});
  c.getContext('2d').putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

const BEAD = beadBlast();

// アルマイトは金属の上に色が乗ったもの。 映り込みに色が付き、梨地で光がにじむ
// ビーズブラストの梨地は、映り込みがぼやけて広がるつや消しの金属（ハイライトは柔らかく、全体が少し白っぽい）
export const ANODIZE_LOOK = {metalness: 0.85, roughness: 0.52, clearcoat: 0};
export const anodized = (hex) => physical({
  color: `#${hex}`, ...ANODIZE_LOOK,
  normalMap: BEAD.normal, normalScale: new THREE.Vector2(BEAD_NORMAL, BEAD_NORMAL), roughnessMap: BEAD.rough,
});
export const resin = (hex) => physical({color: `#${hex}`, metalness: 0, roughness: 0.62});
export const keycap = (hex) => physical({color: `#${hex}`, roughness: 0.7});
export const ball = (hex, metal) => (metal
  ? physical({color: `#${hex}`, metalness: 1, roughness: 0.25})
  : physical({color: `#${hex}`, roughness: 0.06, clearcoat: 1}));

export const acrylic = () => physical({color: '#dfe7ea', roughness: 0.02, transparent: true, opacity: 0.12, depthWrite: false});

export const FIXED = {
  switch: physical({color: '#2a2a2d', roughness: 0.5}),
  holder: physical({color: '#1d1d20', roughness: 0.6}),
  screw: physical({color: '#cfd0d4', metalness: 1, roughness: 0.28}),
  recess: physical({color: '#0b0b0c', roughness: 0.6}),
  shell: physical({color: '#d4d4d8', metalness: 1, roughness: 0.22}),
  plastic: physical({color: '#0a0a0a', roughness: 0.35}),
  mask: physical({color: '#101012', roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.45, side: THREE.DoubleSide}),
  gold: physical({color: '#c08a26', metalness: 1, roughness: 0.35, side: THREE.DoubleSide}),
  copper: physical({color: '#1c1c1e', metalness: 0.2, roughness: 0.5, side: THREE.DoubleSide}),
  package: physical({color: '#2c2d31', roughness: 0.6, side: THREE.DoubleSide}),
  led: physical({color: '#ece9df', roughness: 0.45}),
};

// ビルドガイドの図だけが足す部品（組み上がりの中・catalog.json の extras の look）
export const EXTRA_LOOKS = {
  socket: physical({color: '#e9e6dc', roughness: 0.55}),
  connector: physical({color: '#f1ede2', roughness: 0.5}),
  pcb: FIXED.mask,
  parts: FIXED.package,
  ffc: physical({color: '#c9a45a', roughness: 0.4, metalness: 0.2, side: THREE.DoubleSide}),
  metal: FIXED.screw,
};

const GREEN_OVER_RED = 1.15;
const GREEN_OVER_BLUE = 1.05;
const COPPER_GREEN_MIN = 0.1;
const BLACK_MAX = 0.03;
const GRAY_MIN = 0.15;
const GRAY_MAX = 0.6;
const GRAY_SPREAD = 0.005;
const SUBSTRATE_MIN = 0.3;
const SUBSTRATE_OVER_BLUE = 1.3;

const isMask = ({r, g, b}) => g > r * GREEN_OVER_RED && g > b * GREEN_OVER_BLUE;
// 基材（FR4・黄土色）も黒にする（実物はレジストに覆われて黒く見え、裏から見ても灰色の板にならない）
const isBoard = ({r, g, b}) => g > r && r > SUBSTRATE_MIN && g > b * SUBSTRATE_OVER_BLUE;
const isCopper = ({r, g, b}) => r > g && g > COPPER_GREEN_MIN && b === 0;
const isBlack = ({r, g, b}) => Math.max(r, g, b) < BLACK_MAX;
const isPad = ({r, g, b}) => Math.max(Math.abs(r - g), Math.abs(g - b)) < GRAY_SPREAD && r > GRAY_MIN && r < GRAY_MAX;
const FINISHES = [[isMask, FIXED.mask], [isBoard, FIXED.mask], [isCopper, FIXED.copper], [isBlack, FIXED.package], [isPad, FIXED.gold]];

// KiCad の GLB の色（レジストは緑・銅は黄・部品は黒・パッドは灰）から、発注の仕上げの材質を選ぶ
export const pcbFinish = (color) => FINISHES.find(([test]) => test(color))?.[1] ?? null;
