// X のカバーの刻印の型（白が刻む所）。 置き方は設計のリポジトリの `gen_xmask.py` の `paste` と同じ。
import {FONTS, LEG_JA, SIDE_JA} from './options.js';

const PX = 40;
const GLYPH_EM = 1.45;
const ROOM = 0.9;
const TATE_ADVANCE = 1.05;
const SQUEEZE_MIN = 0.6;
const CJK = /[　-鿿＀-￯]/;

const loaded = {};
export const loadFont = (key) => (loaded[key] ??= Promise.all(
  [FONTS[key].latin, FONTS[key].kanji].map(([w, family]) => document.fonts.load(`${w} ${PX}px "${family}"`)),
));

export function markCanvas([w, h]) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * PX);
  c.height = Math.round(h * PX);
  return c;
}

// 右は外と内の脚を入れ替える（X は左右対称・脚の名前は左の半分で付けてある）
const legOf = (half, key) => (half === 'L' ? key : {o: 'i', i: 'o'}[key[0]] + key[1]);

class Writer {
  constructor(ctx, mark, font) {
    this.ctx = ctx;
    this.mark = mark;
    this.font = font;
  }

  style(ch, em) {
    const [w, family, k] = CJK.test(ch) ? this.font.kanji : this.font.latin;
    return `${w} ${em * k}px "${family}"`;
  }

  upright(ch) { return CJK.test(ch) && this.mark.writing === 'tate'; }

  advance(ch, em) {
    this.ctx.font = this.style(ch, em);
    return this.upright(ch) ? em * TATE_ADVANCE : this.ctx.measureText(ch).width;
  }

  // 縦書きは上から下へ読む。 横書きは選んだ向き
  fromTop(text) { return (this.mark.writing === 'tate' && CJK.test(text)) || this.mark.dir === 'down'; }

  // 脚 1 本に字を並べる。 入りきらない分は横に縮め、縮めすぎなら false
  leg({a, b, length}, text, toCanvas, scale) {
    const ctx = this.ctx, em = GLYPH_EM * scale * PX, top = this.fromTop(text);
    const [lo, hi] = (a[1] < b[1]) !== top ? [a, b] : [b, a];
    const glyphs = [...text], total = glyphs.reduce((t, ch) => t + this.advance(ch, em), 0);
    const sq = Math.min(1, (length * PX * ROOM) / total);
    ctx.save();
    ctx.translate(...toCanvas((lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2));
    ctx.rotate(-Math.atan2(hi[1] - lo[1], hi[0] - lo[0]));
    Object.assign(ctx, {fillStyle: '#fff', textBaseline: 'middle', textAlign: 'center'});
    let x = (-total * sq) / 2;
    for (const ch of glyphs) x += this.glyph(ch, x, em, sq, top);
    ctx.restore();
    return sq >= SQUEEZE_MIN;
  }

  glyph(ch, x, em, sq, top) {
    const ctx = this.ctx, w = this.advance(ch, em) * sq;
    ctx.save();
    ctx.translate(x + w / 2, 0);
    if (this.upright(ch)) ctx.rotate(top ? -Math.PI / 2 : Math.PI / 2);
    else ctx.scale(sq, 1);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
    return w;
  }
}

// X の外は刻めないので消す
function clip(ctx, xmark, toCanvas) {
  ctx.globalCompositeOperation = 'destination-in';
  ctx.beginPath();
  for (const loop of [xmark.outer, xmark.hole]) loop.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...toCanvas(x, y)));
  ctx.fillStyle = '#fff';
  ctx.fill('evenodd');
  ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalCompositeOperation = 'source-over';
}

// 型を描き、入りきらない脚の注意を返す
export async function drawMark(canvas, half, mark, xmark, sample) {
  const ctx = canvas.getContext('2d');
  const fontKey = mark.font in FONTS ? mark.font : 'ind';
  if (mark.mode === 'text') await loadFont(fontKey);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  if (mark.mode === 'sample') ctx.drawImage(sample, 0, 0, canvas.width, canvas.height);
  if (mark.mode !== 'text') return [];
  const [w, h] = xmark.size, toCanvas = (x, y) => [(x + w / 2) * PX, (h / 2 - y) * PX];
  const writer = new Writer(ctx, mark, FONTS[fontKey]), warns = [];
  for (const [key, text] of Object.entries(mark.legs)) {
    if (text && !writer.leg(xmark.legs[legOf(half, key)], text, toCanvas, xmark.scale)) warns.push(`${SIDE_JA[half]}の${LEG_JA[key]}が長すぎます`);
  }
  clip(ctx, xmark, toCanvas);
  return warns;
}
