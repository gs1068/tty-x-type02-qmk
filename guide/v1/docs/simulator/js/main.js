// 色と刻印のシミュレーター。 単位 mm、z が上。 ?part=mark&side=L&view=below&explode=1 で始めの選択、
// ?pt=0・?spp=N は確かめるとき用、?shot=1&only=R&keep=… は撮影用（`shot.js`）。
import * as THREE from 'three';
import {loadAssets} from './assets.js';
import {Choice} from './state.js';
import {Stage} from './stage.js';
import {build, explodeAll, floorMaterial} from './model.js';
import {drawMark} from './engrave.js';
import {Dock, el} from './dock.js';
import {bindPick} from './pick.js';
import {bindSummary} from './summary.js';
import {bindShare} from './share.js';
import {applyShot, markReady, visibleBox} from './shot.js';

const $ = (s) => document.querySelector(s);
const DOCK_MARGIN = 24;
const VIEW = {
  all: new THREE.Vector3(0, -560, 520),
  stacked: new THREE.Vector3(0, -330, 470),
  exploded: new THREE.Vector3(-330, -820, 680),
  explodedStacked: new THREE.Vector3(-320, -640, 700),
  half: new THREE.Vector3(0, -300, 300),
  strip: new THREE.Vector3(40, -130, 150),
  ball: new THREE.Vector3(-30, -150, 160),
};
const NEAR_STRIP = new Set(['mark', 'cover_x', 'acryl', 'led']);
const BALL_PARTS = new Set(['ball_plate', 'ball']);
const EXPLODE_CENTER = 125;   // 分解したときに見る高さ（mm・層の真ん中あたり）
const EXPLODE_EASE = 0.08;
const EXPLODE_DONE = 0.002;

THREE.DefaultLoadingManager.onProgress = (_, done, total) => { $('#loading i').style.width = `${(done / total) * 100}%`; };
const assets = await loadAssets();
const {catalog, cad} = assets;
const query = new URLSearchParams(location.search);
// 指で触る端末（スマホ・タブレット）はパストレースが重いので、ふつうの描画だけにする（?pt=1 で入れる）
const lowPower = matchMedia('(pointer: coarse)').matches;
const stage = new Stage($('#c'), {trace: query.get('pt') === '1' || (query.get('pt') !== '0' && !lowPower), ...(query.get('spp') && {samples: Number(query.get('spp'))})});
const stacked = innerWidth < innerHeight;
const halves = build(assets, stage.scene, {stacked});
stage.finish(floorMaterial());
const choice = new Choice(catalog.halves, catalog.palette);
await choice.load(location.hash);
if (choice.partInfo(query.get('part'))) choice.part = query.get('part');
if (['both', ...catalog.halves].includes(query.get('side'))) choice.side = query.get('side');
if (catalog.halves.includes(query.get('only'))) choice.side = query.get('only');

const world = (half, x, y, z) => new THREE.Vector3(x, y, z).add(halves[half].group.position);
const focusHalf = () => (choice.partInfo().ballOnly ? catalog.ball_half : choice.side === 'both' ? null : choice.side);

function nearPart(h) {
  const {d, group} = halves[h];
  if (NEAR_STRIP.has(choice.part)) return [world(h, d.strip[0], d.strip[1], cad.z.x_top), VIEW.strip.clone().setX(VIEW.strip.x * (h === 'L' ? 1 : -1))];
  if (BALL_PARTS.has(choice.part)) return [world(h, d.ball[0], d.ball[1], cad.z.wall_top), VIEW.ball];
  return [new THREE.Box3().setFromObject(group).getCenter(new THREE.Vector3()), VIEW.half];
}

let fromBelow = false;
const explode = {t: 0, goal: 0};

// 縦長の画面で分解するときは、重なって見えないよう右（ボールのある方）だけを見せる
const shown = () => (stacked && explode.goal ? catalog.ball_half : null);

function overview() {
  if (!explode.goal) return [stage.center, stacked ? VIEW.stacked : VIEW.all];
  const only = shown() || (choice.side !== 'both' ? choice.side : null), base = only ? new THREE.Box3().setFromObject(halves[only].group).getCenter(new THREE.Vector3()) : stage.center.clone();
  return [base.setZ(EXPLODE_CENTER), stacked ? VIEW.explodedStacked : VIEW.exploded];
}

// 分解図へ広げる・組み直す。 動いている間はラスタで描く
function stepExplode() {
  if (explode.t === explode.goal) return;
  explode.t += (explode.goal - explode.t) * EXPLODE_EASE;
  if (Math.abs(explode.goal - explode.t) < EXPLODE_DONE) explode.t = explode.goal;
  explodeAll(halves, explode.t);
  if (explode.t === explode.goal) stage.release();
}

// ボタンの文字は、広い画面では長く、狭い画面では短く（CSS が片方を隠す）
const label = (button, long, short) => button.replaceChildren(el('span', {className: 'long'}, long), el('span', {className: 'short'}, short));

$('#explode').onclick = () => {
  explode.goal = explode.goal ? 0 : 1;
  label($('#explode'), explode.goal ? '組み立てる' : '分解', explode.goal ? '組む' : '分解');
  for (const h of catalog.halves) halves[h].group.visible = !shown() || h === shown();
  stage.hold();
  focus();
};

// 選んだ部品へ寄る。 左右の両方なら全体。 裏から見るときは下から
function focus() {
  const h = focusHalf();
  const [target, offset] = h && !explode.goal ? nearPart(h) : overview();
  stage.lookAt(target, fromBelow ? offset.clone().setZ(-offset.z) : offset);
}

const flip = (below) => {
  fromBelow = below;
  label($('#flip'), below ? '表から見る' : '裏から見る', below ? '表' : '裏');
};
$('#flip').onclick = () => { flip(!fromBelow); focus(); };
flip(query.get('view') === 'below');
if (query.get('explode') === '1') $('#explode').click();
for (const h of catalog.halves) if (catalog.halves.includes(query.get('only')) && h !== query.get('only')) halves[h].group.visible = false;
applyShot(query, halves);

async function paint() {
  const warns = await Promise.all(catalog.halves.map(async (h) => {
    const half = halves[h];
    const w = await drawMark(half.markCanvas, h, choice.sel[h].mark, catalog.xmark, assets.sampleMark[h]);
    half.paint(choice.sel[h], catalog.palette);
    return w;
  }));
  stage.refresh();
  return warns.flat();
}

const dock = new Dock($('#dock'), choice, catalog, async ({paint: repaint, focus: refocus, keepPanel}) => {
  const warns = repaint ? await paint() : [];
  if (!keepPanel) dock.render(warns);
  else $('#dock .warn').textContent = warns.join('・');
  if (refocus) focus();
});

const resize = () => stage.resize(Math.round(($('#dock').offsetHeight + DOCK_MARGIN) / 2));
new ResizeObserver(resize).observe($('#dock'));
addEventListener('resize', resize);
bindPick($('#c'), $('#tip'), {camera: stage.camera, pickable: Object.values(halves).flatMap((h) => h.pickable), onPick: (part, half) => dock.choose(part, half)});
bindSummary(document, {choice, catalog, halves});
const keyboard = Object.values(halves).reduce((box, h) => box.union(new THREE.Box3().setFromObject(h.group)), new THREE.Box3());
bindShare(document, {choice, snapshot: () => stage.snapshot(keyboard)});

dock.render(await paint());
resize();
focus();
stage.jump();
$('#loading').style.opacity = 0;
setTimeout(() => $('#loading').remove(), 400);
let fitted = query.get('fit') !== '1';
stage.renderer.setAnimationLoop(() => {
  stepExplode();
  const still = explode.t === explode.goal && !stage.goal;
  if (still && !fitted) { stage.fitTo(visibleBox(halves)); fitted = true; }   // ?fit=1: 撮る前に見えている形へ寄る
  stage.frame();
  markReady(still && fitted);
});
