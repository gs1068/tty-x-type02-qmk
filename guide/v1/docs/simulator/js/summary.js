// まとめ（左右・部品ごとに選んだ内容）。 業者に頼むときの色の名前やコードをここで見る。
import {ACRYL_COLORS, BALL_COLORS, FONTS, INKS, KEYCAP_COLORS, LED_COLORS, MARK_MODES, PARTS, swatchOf} from './options.js';

const find = (list, key, value) => list.find((c) => c[key] === value);
const esc = (t) => t.replace(/[&<>"]/g, (ch) => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'})[ch]);

function chip(hex, label, sub = '') {
  return `<span class="chip" style="background:#${hex}"></span>${esc(label)}${sub ? `<small>${esc(sub)}</small>` : ''}`;
}

function markCell(m) {
  if (m.mode === 'none') return MARK_MODES.none;
  const how = m.mode === 'sample' ? MARK_MODES.sample : `${MARK_MODES.text}・${(FONTS[m.font] || FONTS.ind).ja}`;
  const legs = m.mode === 'text' ? Object.values(m.legs).filter(Boolean).join(' / ') : '';
  return `${how}・${INKS[m.ink].ja}${legs ? `<small>${esc(legs)}</small>` : ''}`;
}

function gridCell(grid, palette) {
  const cnc = grid.proc === 'cnc', c = swatchOf(cnc ? palette.anodize : palette.resin, grid.color);
  return chip(c.hex, `${cnc ? '' : '3D プリント・'}${c.ja}`, c.name);
}

const CELLS = {
  anodize: (part, s, palette) => { const c = swatchOf(palette.anodize, s[part.key]); return chip(c.hex, c.ja, c.name); },
  grid: (_, s, palette) => gridCell(s.grid, palette),
  acryl: (_, s) => { const a = swatchOf(ACRYL_COLORS, s.acryl); return chip(a.hex, a.ja, a.kit ? 'キットに付く' : `${a.ja === '色コード' ? `${a.name}・` : ''}自分で手配`); },
  mark: (_, s) => markCell(s.mark),
  led: (_, s) => { const c = swatchOf(LED_COLORS, s.led); return chip(c.hex, c.ja, c.name.startsWith('#') ? c.name : ''); },
  free: (part, s) => { const named = find(part.key === 'ball' ? BALL_COLORS : KEYCAP_COLORS, 'hex', s[part.key]); return chip(s[part.key], named ? named.ja : '好きな色', 'お手持ち'); },
};

const cell = (part, s, palette) => CELLS[part.kind](part, s, palette);

export function summaryTable(choice, catalog) {
  const rows = PARTS.filter((p) => !p.ui).map((p) => {
    const td = (h) => (p.ballOnly && h !== catalog.ball_half ? '—' : cell(p, choice.sel[h], catalog.palette));
    return `<tr><th>${p.ja}</th>${choice.halves.map((h) => `<td>${td(h)}</td>`).join('')}</tr>`;
  });
  return `<table><thead><tr><th></th><th>左</th><th>右</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}

// 自分の文字の刻印は、型（白が刻む所・1 mm 40 画素）を PNG で渡す。 設計のリポジトリの gen_xmask.py --from-png が DXF にする
function saveMarks(choice, halves) {
  for (const h of choice.halves) {
    if (choice.sel[h].mark.mode !== 'text') continue;
    halves[h].markCanvas.toBlob((blob) => {
      Object.assign(document.createElement('a'), {href: URL.createObjectURL(blob), download: `ttyx-type02-mark-${h}.png`}).click();
    }, 'image/png');
  }
}

export function bindSummary(root, {choice, catalog, halves}) {
  const $ = (s) => root.querySelector(s);
  $('#open-sum').onclick = () => {
    $('#sum-table').innerHTML = summaryTable(choice, catalog);
    $('#save-marks').hidden = !choice.halves.some((h) => choice.sel[h].mark.mode === 'text');
    $('#sum').hidden = false;
  };
  $('#save-marks').onclick = () => saveMarks(choice, halves);
  $('#close-sum').onclick = () => { $('#sum').hidden = true; };
  $('#sum').onclick = (e) => { if (e.target.id === 'sum') $('#sum').hidden = true; };
}
