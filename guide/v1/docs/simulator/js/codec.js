// 選んだ内容を短い文字列にする（URL の # に入れて共有する・X の投稿に収まる長さ）。
// 初期値と違う所だけを「半体.欄値.欄値」で書く。 例: B.b8_R.x3（左右のトップケースがコバルトブルー・右の X カバーがレッド）
import {ACRYL_COLORS, BALL_COLORS, FONTS, KEYCAP_COLORS, LED_COLORS, LEG_ORDER} from './options.js';

const HEX6 = /^[0-9a-f]{6}$/;
const MARK = {mode: ['sample', 'text', 'none'], ink: ['laser', 'uv'], font: Object.keys(FONTS), dir: ['up', 'down'], writing: ['tate', 'yoko']};
const MARK_KEYS = Object.keys(MARK);

// 色は見本の番号 1 文字か、色コードの 16 進 6 文字
function colorCodec(list, by) {
  return {
    put: (v) => { const i = list.findIndex((c) => c[by] === v); return i >= 0 ? String(i) : v.replace('#', ''); },
    get: (t) => (HEX6.test(t) ? (by === 'hex' ? t : `#${t}`) : list[Number(t)]?.[by]),
  };
}

function fieldCodecs(palette) {
  const anod = colorCodec(palette.anodize, 'name');
  const grid = {cnc: anod, print: colorCodec(palette.resin, 'name')};
  return {
    b: {key: 'bezel', ...anod}, t: {key: 'tray', ...anod}, x: {key: 'cover_x', ...anod}, r: {key: 'ball_plate', ...anod},
    a: {key: 'acryl', ...colorCodec(ACRYL_COLORS, 'name')},
    k: {key: 'keycap', ...colorCodec(KEYCAP_COLORS, 'hex')},
    o: {key: 'ball', ...colorCodec(BALL_COLORS, 'hex')},
    e: {key: 'led', ...colorCodec(LED_COLORS, 'name')},
    g: {key: 'grid', put: (v) => v.proc[0] + grid[v.proc].put(v.color), get: (t) => { const proc = t[0] === 'p' ? 'print' : 'cnc'; return {proc, color: grid[proc].get(t.slice(1))}; }},
    m: {key: 'mark', put: putMark, get: getMark},
  };
}

// 区切りに使う . _ ~ も符号にする（encodeURIComponent はこの 3 つを残す）
const pct = (t) => encodeURIComponent(t).replace(/[._~]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);

function putMark(m) {
  const flags = MARK_KEYS.map((k) => MARK[k].indexOf(m[k])).join('');
  const legs = LEG_ORDER.map((k) => pct(m.legs[k])).join('~');
  return m.mode === 'text' ? `${flags}~${legs}` : flags;
}

function getMark(t) {
  const [flags, ...legs] = t.split('~');
  const m = Object.fromEntries(MARK_KEYS.map((k, i) => [k, MARK[k][Number(flags[i])] ?? MARK[k][0]]));
  m.legs = Object.fromEntries(LEG_ORDER.map((k, i) => [k, decodeURIComponent(legs[i] || '')]));
  return m;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function halfTokens(sel, base, codecs) {
  return Object.entries(codecs).filter(([, c]) => !same(sel[c.key], base[c.key])).map(([id, c]) => id + c.put(sel[c.key]));
}

// 先頭の版。 見本の色の並びや欄の書き方を変えたら上げ、古い版の URL は初期値で開く（番号の色がずれないように）
export const CODE_VERSION = '1';

// 左右で同じ欄は B に 1 回だけ書き、残りを L・R に書く（読むときは B を先に当てる）
export function encode(sel, base, palette) {
  const codecs = fieldCodecs(palette), l = halfTokens(sel.L, base, codecs), r = halfTokens(sel.R, base, codecs);
  const both = l.filter((t) => r.includes(t));
  const parts = [['B', ...both], ['L', ...l.filter((t) => !both.includes(t))], ['R', ...r.filter((t) => !both.includes(t))]];
  const body = parts.filter((p) => p.length > 1).map((p) => p.join('.')).join('_');
  return body ? `${CODE_VERSION}${body}` : '';
}

// 読めた欄だけ返す（壊れた欄は飛ばす）
export function decode(text, palette) {
  const codecs = fieldCodecs(palette), out = {L: {}, R: {}};
  if (!text.startsWith(CODE_VERSION)) return out;
  for (const part of text.slice(CODE_VERSION.length).split('_')) {
    const [half, ...tokens] = part.split('.');
    const halves = half === 'B' ? ['L', 'R'] : [half].filter((h) => h in out);
    for (const tok of tokens) {
      const c = codecs[tok[0]], v = c?.get(tok.slice(1));
      if (v !== undefined) for (const h of halves) out[h][c.key] = v;
    }
  }
  return out;
}
