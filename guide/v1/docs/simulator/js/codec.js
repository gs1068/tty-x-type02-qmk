// 選んだ内容の初期値と違う所だけを「半体.欄値.欄値」で書き、URL の # に入れる（例 1B.b8_R.x3）。
// 刻印の文字で長くなるときは、文字のまま書いて deflate で縮め z を頭に付ける（`pack`・短いほうを使う）。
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

function fieldCodecs(palette, form = PLAIN) {
  const anod = colorCodec(palette.anodize, 'name');
  const grid = {cnc: anod, print: colorCodec(palette.resin, 'name')};
  return {
    b: {key: 'bezel', ...anod}, t: {key: 'tray', ...anod}, x: {key: 'cover_x', ...anod}, r: {key: 'ball_plate', ...anod},
    a: {key: 'acryl', ...colorCodec(ACRYL_COLORS, 'name')},
    k: {key: 'keycap', ...colorCodec(KEYCAP_COLORS, 'hex')},
    o: {key: 'ball', ...colorCodec(BALL_COLORS, 'hex')},
    e: {key: 'led', ...colorCodec(LED_COLORS, 'name')},
    g: {key: 'grid', put: (v) => v.proc[0] + grid[v.proc].put(v.color), get: (t) => { const proc = t[0] === 'p' ? 'print' : 'cnc'; return {proc, color: grid[proc].get(t.slice(1))}; }},
    m: {key: 'mark', ...markCodec(form)},
  };
}

// 区切りに使う . _ ~ も符号にする（encodeURIComponent はこの 3 つを残す）
const pct = (t) => encodeURIComponent(t).replace(/[._~]/g, (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`);
const CONTROL = /[\x1d-\x1f]/g;

// 書き方。 PLAIN は URL にそのまま入る形、RAW は縮める前の形（区切りは入力できない制御文字・文字はそのまま）
const PLAIN = {part: '_', tok: '.', leg: '~', esc: pct, unesc: decodeURIComponent};
const RAW = {part: '\x1d', tok: '\x1e', leg: '\x1f', esc: (t) => t.replace(CONTROL, ''), unesc: (t) => t};

function markCodec(form) {
  return {
    put: (m) => {
      const flags = MARK_KEYS.map((k) => MARK[k].indexOf(m[k])).join('');
      return m.mode === 'text' ? [flags, ...LEG_ORDER.map((k) => form.esc(m.legs[k]))].join(form.leg) : flags;
    },
    get: (t) => {
      const [flags, ...legs] = t.split(form.leg);
      const m = Object.fromEntries(MARK_KEYS.map((k, i) => [k, MARK[k][Number(flags[i])] ?? MARK[k][0]]));
      m.legs = Object.fromEntries(LEG_ORDER.map((k, i) => [k, form.unesc(legs[i] || '')]));
      return m;
    },
  };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

function halfTokens(sel, base, codecs) {
  return Object.entries(codecs).filter(([, c]) => !same(sel[c.key], base[c.key])).map(([id, c]) => id + c.put(sel[c.key]));
}

// 先頭の版。 見本の色の並びや欄の書き方を変えたら上げ、古い版の URL は初期値で開く（番号の色がずれないように）
export const CODE_VERSION = '1';

// 左右で同じ欄は B に 1 回だけ書き、残りを L・R に書く（読むときは B を先に当てる）
export function encode(sel, base, palette, form = PLAIN) {
  const codecs = fieldCodecs(palette, form), l = halfTokens(sel.L, base, codecs), r = halfTokens(sel.R, base, codecs);
  const both = l.filter((t) => r.includes(t));
  const parts = [['B', ...both], ['L', ...l.filter((t) => !both.includes(t))], ['R', ...r.filter((t) => !both.includes(t))]];
  const body = parts.filter((p) => p.length > 1).map((p) => p.join(form.tok)).join(form.part);
  return body ? `${CODE_VERSION}${body}` : '';
}

// 読めた欄だけ返す（壊れた欄は飛ばす）
export function decode(text, palette, form = PLAIN) {
  const codecs = fieldCodecs(palette, form), out = {L: {}, R: {}};
  if (!text.startsWith(CODE_VERSION)) return out;
  for (const part of text.slice(CODE_VERSION.length).split(form.part)) {
    const [half, ...tokens] = part.split(form.tok);
    const halves = half === 'B' ? ['L', 'R'] : [half].filter((h) => h in out);
    for (const tok of tokens) {
      const c = codecs[tok[0]], v = c?.get(tok.slice(1));
      if (v !== undefined) for (const h of halves) out[h][c.key] = v;
    }
  }
  return out;
}

const PACKED = 'z';
const toB64 = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromB64 = (t) => Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), (ch) => ch.charCodeAt(0));
const through = async (bytes, stream) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer());

// URL に入れる符号。 文字のまま書いて縮めた形（z）と、そのままの形の短いほう
export async function pack(sel, base, palette) {
  const plain = encode(sel, base, palette), raw = encode(sel, base, palette, RAW);
  if (!raw) return plain;
  const packed = PACKED + toB64(await through(new TextEncoder().encode(raw), new CompressionStream('deflate-raw')));
  return packed.length < plain.length ? packed : plain;
}

// pack の逆。 壊れた符号は初期値（空）で開く
export async function unpack(text, palette) {
  if (!text.startsWith(PACKED)) return decode(text, palette);
  try {
    const raw = new TextDecoder().decode(await through(fromB64(text.slice(PACKED.length)), new DecompressionStream('deflate-raw')));
    return decode(raw, palette, RAW);
  } catch {
    return {L: {}, R: {}};
  }
}
