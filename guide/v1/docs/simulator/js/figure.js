// ビルドガイドの図（figure.html?fig=<名前>・中身は figures.json・撮るのは tools/guide_shots.mjs）。
// 部品を名前つきで並べる図（lineup）と、付ける層を浮かせて矢印で示す 1 手ずつの図（step）に札を付ける。
import * as THREE from 'three';
import {loadAssets} from './assets.js';
import {Choice} from './state.js';
import {Stage} from './stage.js';
import {build, floorMaterial} from './model.js';
import {drawMark} from './engrave.js';
import {lineup, step} from './figure_scene.js';
import {drawNotes} from './figure_notes.js';
import {markReady} from './shot.js';

const $ = (s) => document.querySelector(s);
const DEFAULT_VIEW = [0, -0.6, 1];
const FIT_MARGIN = 1.1;
const NOTES_FRAME = 2;
const ACRYL_SHOWN = {opacity: 0.42};
const ACRYL_TINT = '#9fb4bd';

// 図の色（figures.json の colors）。 本体とカバーの 2 色を、左右の全部の部品に当てる
async function paint(halves, assets, colors) {
  const {catalog} = assets, choice = new Choice(catalog.halves, catalog.palette);
  for (const h of catalog.halves) {
    const sel = choice.sel[h];
    if (colors.body) Object.assign(sel, {tray: colors.body, bezel: colors.body, grid: {proc: 'cnc', color: colors.body}});
    if (colors.cover) Object.assign(sel, {cover_x: colors.cover, ball_plate: colors.cover});
    await drawMark(halves[h].markCanvas, h, sel.mark, catalog.xmark, assets.sampleMark[h]);
    halves[h].paint(sel, catalog.palette);
    Object.assign(halves[h].parts.acryl.material, ACRYL_SHOWN).color.set(ACRYL_TINT);   // 透明だと背景に消える
  }
}

// 寄る点（target・距離 distance）があればそこへ、無ければ見えている形が収まるように引く
function aim(stage, made, fig) {
  const dir = new THREE.Vector3(...(fig.view || DEFAULT_VIEW)).normalize();
  if (fig.target) {
    stage.lookAt(made.anchor(fig.target), dir.multiplyScalar(fig.distance));
    stage.jump();
    return;
  }
  const c = made.box.getCenter(new THREE.Vector3());
  stage.controls.target.copy(c);
  stage.camera.position.copy(c).addScaledVector(dir, 1000);
  stage.fitTo(made.box, fig.margin || FIT_MARGIN);
}

THREE.DefaultLoadingManager.onProgress = (_, done, total) => { $('#loading i').style.width = `${(done / total) * 100}%`; };
// ?assets=<場所> で素材を差し替える（ガイドの絵は設計の全部の形で撮る・tools/guide_shots.mjs）
const query = new URLSearchParams(location.search), name = query.get('fig');
const [assets, figures] = await Promise.all([loadAssets(query.get('assets') || undefined), fetch('figures.json').then((r) => r.json())]);
const fig = figures.figures[name];
if (!fig) throw new Error(`figures.json に ${name} が無い`);
const stage = new Stage($('#c'), {trace: false});
const halves = build(assets, stage.scene);
await paint(halves, assets, {...figures.colors, ...fig.colors});
const made = (fig.kind === 'lineup' ? lineup : step)(stage.scene, halves, assets, fig);
stage.finish(floorMaterial());
stage.resize(0);
aim(stage, made, fig);
$('#loading').remove();
let frames = 0;
stage.renderer.setAnimationLoop(() => {
  stage.frame();
  if (++frames === NOTES_FRAME) drawNotes($('#notes'), $('#lines'), stage.camera, made.notes);
  markReady(frames > NOTES_FRAME);
});
