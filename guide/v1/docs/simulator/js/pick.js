// 3D の部品を触って選ぶ。 回したとき（指が動いたとき）は選ばない。
import * as THREE from 'three';
import {PARTS, SIDE_JA} from './options.js';

const DRAG = 5;

// 隠した半体（縦長の画面の分解図）の部品は触れない
function shown(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return false;
  return true;
}

export function bindPick(canvas, tip, {camera, pickable, onPick}) {
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  // ビューのずらしは投影に入っているので、画面の座標のまま当てる
  const hit = (e) => {
    ndc.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.intersectObjects(pickable, false).find((i) => shown(i.object))?.object || null;
  };
  canvas.addEventListener('pointermove', (e) => {
    const o = e.pointerType === 'mouse' ? hit(e) : null;
    canvas.style.cursor = o ? 'pointer' : '';
    tip.hidden = !o;
    if (!o) return;
    tip.textContent = `${SIDE_JA[o.userData.half]}の${PARTS.find((p) => p.key === o.userData.part).ja}`;
    Object.assign(tip.style, {left: `${e.clientX}px`, top: `${e.clientY}px`});
  });
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
  canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > DRAG) return;
    const o = hit(e);
    if (o) onPick(o.userData.part, o.userData.half);
  });
}
