// 素材（設計のリポジトリの task catalog が assets/ に書く）を読む。 形は全部 shapes.glb に、基板は pcb/ に meshopt で詰めてある。
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {float} from './shapes.js';

const CREASE = Math.PI / 7;

// 詰めた形を名前で引けるように、実数の座標に戻して置き場所の変換を当てる
function byName(scene) {
  scene.updateMatrixWorld(true);
  const out = {};
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const g = new THREE.BufferGeometry().setAttribute('position', float(o.geometry.attributes.position));
    g.setIndex(o.geometry.index);
    out[o.name] = toCreasedNormals(g.applyMatrix4(o.matrixWorld), CREASE);
  });
  return out;
}

// base は素材の置き場所。 ビルドガイドの図は、設計のリポジトリの全部の形（公開しない）を読む（`figure.js`）
export async function loadAssets(base = 'assets/') {
  const json = async (name) => (await fetch(base + name)).json();
  const [catalog, cad] = await Promise.all([json('catalog.json'), json('cad.json')]);
  const {halves} = catalog;
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tex = new THREE.TextureLoader();
  const scene = (name) => gltf.loadAsync(`${base}pcb/${name}.glb`).then((g) => g.scene);
  const [shapes, boards, diodes, marks] = await Promise.all([
    gltf.loadAsync(`${base}shapes.glb`).then((g) => byName(g.scene)),
    Promise.all(halves.map((h) => scene(h))),
    Promise.all(halves.map((h) => (catalog.diodes ? scene(`${h}_diodes`) : null))),
    Promise.all(halves.map((h) => tex.loadAsync(`${base}xmark_${h}.png`))),
  ]);
  const byHalf = (list) => Object.fromEntries(halves.map((h, i) => [h, list[i]]));
  return {catalog, cad, geo: shapes, parts: shapes, board: byHalf(boards), diodes: byHalf(diodes), sampleMark: byHalf(marks.map((m) => m.image))};
}
