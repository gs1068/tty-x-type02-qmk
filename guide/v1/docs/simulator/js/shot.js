// 撮影の指定（ビルドガイドの絵と共有のカードを `tools/guide_shots.mjs` が撮る）。
// ?shot=1 で画面の部品を隠し、?keep=board,holder で残す層だけ、?hide=keycap で隠す層を選ぶ。
import * as THREE from 'three';

const READY_FRAMES = 30;

const list = (q, key) => (q.get(key) ? q.get(key).split(',') : null);

export function applyShot(query, halves) {
  if (query.get('shot') === '1') document.body.classList.add('shot');
  const keep = list(query, 'keep'), hide = list(query, 'hide') || [];
  for (const h of Object.values(halves)) {
    for (const [name, g] of Object.entries(h.layers)) g.visible = (!keep || keep.includes(name)) && !hide.includes(name);
  }
}

// 見えている形の外接箱（床は除く）
export function visibleBox(halves) {
  const box = new THREE.Box3();
  for (const h of Object.values(halves)) {
    h.group.updateMatrixWorld(true);
    h.group.traverseVisible((o) => { if (o.isMesh) box.expandByObject(o); });
  }
  return box;
}

// 動きが止まってしばらくしたら、撮ってよい印を付ける（撮る道具が待つ）
let frames = 0;
export function markReady(still) {
  frames = still ? frames + 1 : 0;
  if (frames === READY_FRAMES) document.body.dataset.ready = '1';
}
