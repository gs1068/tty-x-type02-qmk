// 素材（設計のリポジトリの task catalog が assets/ に書く）を読む。 形は全部 shapes.glb に、基板は pcb/ に meshopt で詰めてある。
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {toCreasedNormals} from 'three/addons/utils/BufferGeometryUtils.js';
import {float} from './shapes.js';

const BASE = 'assets/';
const CREASE = Math.PI / 7;

const json = async (name) => (await fetch(BASE + name)).json();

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

export async function loadAssets() {
  const [catalog, cad] = await Promise.all([json('catalog.json'), json('cad.json')]);
  const {halves} = catalog;
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), tex = new THREE.TextureLoader();
  const [shapes, boards, marks] = await Promise.all([
    gltf.loadAsync(`${BASE}shapes.glb`).then((g) => byName(g.scene)),
    Promise.all(halves.map((h) => gltf.loadAsync(`${BASE}pcb/${h}.glb`).then((g) => g.scene))),
    Promise.all(halves.map((h) => tex.loadAsync(`${BASE}xmark_${h}.png`))),
  ]);
  return {
    catalog, cad, geo: shapes, parts: shapes,
    board: Object.fromEntries(halves.map((h, i) => [h, boards[i]])),
    sampleMark: Object.fromEntries(halves.map((h, i) => [h, marks[i].image])),
  };
}
