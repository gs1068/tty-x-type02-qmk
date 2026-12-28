// シミュレーターの共有の符号（guide/v1/docs/simulator/js/codec.js）が、選んだ内容を短く書いて元に戻せるか。
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {decode, encode, pack, unpack} from '../../guide/v1/docs/simulator/js/codec.js';
import {freshHalf} from '../../guide/v1/docs/simulator/js/state.js';

const PALETTE = {
  anodize: ['Natural', 'Black', 'Dark Gray', 'Red', 'Pink', 'Sky Blue', 'Dark Green', 'Champagne', 'Cobalt blue'].map((name) => ({name})),
  resin: [{name: 'Black Resin'}, {name: 'Grey Resin'}],
  default: {body: 'Black', cover: 'Black'},
};
const base = freshHalf(PALETTE);
const fresh = () => ({L: freshHalf(PALETTE), R: freshHalf(PALETTE)});

function roundTrip(sel) {
  const code = encode(sel, base, PALETTE), back = fresh(), v = decode(code, PALETTE);
  for (const h of ['L', 'R']) Object.assign(back[h], v[h]);
  assert.deepEqual(back, sel, code);
  return code;
}

test('初期値のままなら何も書かない', () => {
  assert.equal(roundTrip(fresh()), '');
});

test('左右で同じ欄は 1 回だけ書く', () => {
  const s = fresh();
  s.L.bezel = s.R.bezel = 'Cobalt blue';
  s.R.cover_x = 'Red';
  assert.equal(roundTrip(s), '1B.b8_R.x3');
});

test('色コードと好きな色を戻せる', () => {
  const s = fresh();
  Object.assign(s.L, {bezel: '#2f6fd0', keycap: 'ecebe6'});
  Object.assign(s.R, {acryl: '#ff8800', ball: 'd8a520'});
  s.L.grid = {proc: 'print', color: 'Grey Resin'};
  s.R.grid = {proc: 'cnc', color: '#123abc'};
  roundTrip(s);
});

test('刻印の文字は区切りの記号や漢字を含んでも戻せる', () => {
  const s = fresh();
  s.L.mark = {mode: 'text', ink: 'uv', font: 'stencil', dir: 'down', writing: 'yoko', legs: {ot: 'TTY-X', it: 'a.b_c~d', ob: '天地無用', ib: '50% & #1'}};
  roundTrip(s);
});

test('壊れた欄は飛ばして初期値のまま', () => {
  const v = decode('1B.b99.zz.x3_Q.b1', PALETTE);
  assert.deepEqual(v, {L: {cover_x: 'Red'}, R: {cover_x: 'Red'}});
});

test('版の違う URL は読まずに初期値のまま', () => {
  assert.deepEqual(decode('0B.b8', PALETTE), {L: {}, R: {}});
  assert.deepEqual(decode('B.b8', PALETTE), {L: {}, R: {}});
});

const fullMark = () => {
  const s = fresh(), text = '入力出力表示待機制御装置端末通信回線接続確認試験運転開始終了'.slice(0, 20);
  for (const h of ['L', 'R']) s[h].mark = {...s[h].mark, mode: 'text', legs: {ot: text, it: 'TTY.X_02~', ob: text, ib: '端末'}};
  return s;
};

test('刻印を入れた長い符号は縮めた形（z）で書き、元に戻せる', async () => {
  const s = fullMark(), code = await pack(s, base, PALETTE);
  assert.ok(code.startsWith('z'), code);
  assert.ok(code.length < encode(s, base, PALETTE).length / 2, `${code.length}`);
  const back = fresh(), v = await unpack(code, PALETTE);
  for (const h of ['L', 'R']) Object.assign(back[h], v[h]);
  assert.deepEqual(back, s);
});

test('短い符号はそのままの形で書き、どちらの形も読める', async () => {
  const s = fresh();
  s.R.cover_x = 'Red';
  assert.equal(await pack(s, base, PALETTE), '1R.x3');
  assert.deepEqual(await unpack('1R.x3', PALETTE), decode('1R.x3', PALETTE));
});

test('壊れた縮めた符号は初期値で開く', async () => {
  assert.deepEqual(await unpack('z!!!', PALETTE), {L: {}, R: {}});
});
