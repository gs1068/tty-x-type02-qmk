// 下のパネル。 部品を選び、左右を選び、色や刻印を選ぶ。
import {ACRYL_COLORS, BALL_COLORS, COLOR_SOURCES, LED_COLORS, PRESETS, FONTS, GRID_PROCS, INKS, KEYCAP_COLORS, LEG_JA, LEG_ORDER, MARK_MODES, MARK_TEXT_MAX, PARTS, READ_DIRS, SIDE_JA, WRITING, isCode, swatchOf} from './options.js';
import {freshHalf} from './state.js';

const INK_HINT = {laser: 'アルマイトを削り、下地の銀が出ます', uv: '面に黒のインクを乗せます'};

export const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  Object.assign(e, attrs);
  e.append(...kids);
  return e;
};

function seg(options, current, onPick, disabled = () => false) {
  const box = el('div', {className: 'seg'});
  for (const [value, label] of Object.entries(options)) {
    const b = el('button', {className: value === String(current) ? 'on' : '', disabled: disabled(value)}, label);
    b.onclick = () => onPick(value);
    box.append(b);
  }
  return box;
}

function swatch(c, on, onPick) {
  const b = el('button', {className: on ? 'sw on' : 'sw', title: c.ja, ariaLabel: c.ja});
  b.style.background = `#${c.hex}`;
  b.onclick = onPick;
  return b;
}

function anyColor(current, onPick) {
  const pick = el('input', {type: 'color', className: 'sw any', title: '好きな色', ariaLabel: '好きな色', value: `#${current || 'ffffff'}`});
  pick.oninput = () => onPick(pick.value.slice(1));
  return pick;
}

function caption(hit, current, by, note) {
  if (!current) return el('div', {className: 'name'}, '左右で違う色');
  const sub = by === 'name' && hit ? hit.name : note;
  return el('div', {className: 'name'}, hit ? hit.ja : '好きな色', el('small', {}, sub));
}

// 色の丸を並べる。 by は今の値と比べる欄（name か hex）。 free なら好きな色も選べる
function swatches(list, current, onPick, {by = 'name', free = false, note = ''} = {}) {
  const row = el('div', {className: 'sws'}, ...list.map((c) => swatch(c, c[by] === current, () => onPick(c[by]))));
  if (free) row.append(anyColor(current, onPick));
  return [row, caption(list.find((c) => c[by] === current), current, by, note)];
}

const HEX = /^#?[0-9a-f]{6}$/i;

// 色コードを打つ欄と色の選択。 どちらで変えても同じ値になる
function codeInput(value, onPick) {
  const hex = isCode(value) ? value : '#888888';
  const picker = el('input', {type: 'color', className: 'sw any on', value: hex, title: '色を選ぶ', ariaLabel: '色を選ぶ'});
  picker.style.background = hex;
  const text = el('input', {className: 'code', value: hex.toUpperCase(), maxLength: 7, spellcheck: false, ariaLabel: '色コード'});
  picker.oninput = () => { picker.style.background = picker.value; onPick(picker.value); };
  text.onchange = () => { if (HEX.test(text.value)) onPick(`#${text.value.replace('#', '').toLowerCase()}`); };
  return el('div', {className: 'row'}, picker, text);
}

// 見本の色か色コードかを選び、色を選ぶ。 value が null なら左右で違う
function colorChooser(list, value, onPick, fallback) {
  const source = value === null ? null : isCode(value) ? 'code' : 'sample';
  const toggle = seg(COLOR_SOURCES, source, (v) => onPick(v === 'code' ? `#${swatchOf(list, value ?? fallback).hex}` : fallback));
  if (source !== 'code') return [toggle, el('div', {className: 'gap-s'}), ...swatches(list, value, onPick)];
  return [toggle, el('div', {className: 'gap-s'}), codeInput(value, onPick), el('div', {className: 'hint'}, '色コードで頼める業者向けです（JLCCNC は見本の色だけ）')];
}

export class Dock {
  constructor(root, choice, catalog, onChange) {
    this.root = root;
    this.choice = choice;
    this.palette = catalog.palette;
    this.ballHalf = catalog.ball_half;
    this.onChange = onChange;
  }

  set(fn) { this.choice.update(this.ballHalf, fn); this.onChange({paint: true}); }

  choose(part, side) {
    const c = this.choice;
    c.part = part;
    if (side) c.side = side;
    if (c.partInfo().ballOnly) c.side = this.ballHalf;
    this.onChange({focus: true});
  }

  render(warns = []) {
    const c = this.choice, info = c.partInfo(), first = c.sel[c.targets(this.ballHalf)[0]];
    const parts = this.root.querySelector('#parts'), sides = this.root.querySelector('#sides'), body = this.root.querySelector('#body');
    parts.replaceChildren(...PARTS.map((p) => {
      const b = el('button', {className: p.key === c.part ? 'on' : ''}, p.ja);
      b.onclick = () => this.choose(p.key);
      return b;
    }));
    parts.querySelector('.on')?.scrollIntoView({inline: 'center', block: 'nearest', behavior: 'smooth'});
    sides.hidden = !!info.ui;
    sides.replaceChildren(...seg(SIDE_JA, c.side, (v) => this.choose(c.part, v), (v) => info.ballOnly && v !== this.ballHalf).children);
    body.replaceChildren(...this.body(info, first, c.mixed()), el('div', {className: 'warn'}, warns.join('・')));
  }

  body(info, first, mixed) {
    const value = (v) => (mixed ? null : v);
    if (info.kind === 'anodize') return colorChooser(this.palette.anodize, value(first[info.key]), (n) => this.set((t) => { t[info.key] = n; }), this.palette.default.body);
    if (info.kind === 'grid') return this.grid(first, value);
    if (info.kind === 'acryl') return this.acryl(first, value);
    if (info.kind === 'mark') return this.mark(first.mark);
    if (info.kind === 'led') return colorChooser(LED_COLORS, value(first.led), (n) => this.set((t) => { t.led = n; }), 'off');
    if (info.kind === 'preset') return [this.presets()];
    const list = info.key === 'ball' ? BALL_COLORS : KEYCAP_COLORS;
    return [...swatches(list, value(first[info.key]), (hex) => this.set((t) => { t[info.key] = hex; }), {by: 'hex', free: true, note: 'お手持ちに合わせて'})];
  }

  grid(first, value) {
    const cnc = first.grid.proc === 'cnc';
    return [
      el('div', {className: 'row gap'}, seg(GRID_PROCS, this.shared((s) => s.grid.proc), (v) => this.set((t) => { t.grid = {proc: v, color: v === 'cnc' ? this.palette.default.body : this.palette.resin[0].name}; }))),
      ...colorChooser(cnc ? this.palette.anodize : this.palette.resin, value(first.grid.color), (n) => this.set((t) => { t.grid.color = n; }), cnc ? this.palette.default.body : this.palette.resin[0].name),
    ];
  }

  acryl(first, value) {
    const kit = swatchOf(ACRYL_COLORS, first.acryl).kit;
    return [
      ...colorChooser(ACRYL_COLORS, value(first.acryl), (n) => this.set((t) => { t.acryl = n; }), ACRYL_COLORS[0].name),
      el('div', {className: 'hint'}, kit ? 'キットに付くもの' : 'データが付くので、ご自身で頼めます'),
    ];
  }

  shared(read) { return this.choice.shared(this.ballHalf, read); }

  mark(m) {
    const set = (k) => (v) => this.set((t) => { t.mark[k] = v; });
    const now = (k) => this.shared((s) => s.mark[k]);
    const ink = now('ink');
    const out = [el('div', {className: 'row'}, seg(MARK_MODES, now('mode'), set('mode')), seg(Object.fromEntries(Object.entries(INKS).map(([k, v]) => [k, v.ja])), ink, set('ink')))];
    out.push(el('div', {className: 'hint'}, INK_HINT[ink] ?? '左右で違う仕上げです'));
    if (m.mode !== 'text') return out;
    out.push(el('div', {className: 'row gap'},
      seg(Object.fromEntries(Object.entries(FONTS).map(([k, f]) => [k, f.ja])), now('font'), set('font')),
      seg(WRITING, now('writing'), set('writing')),
      seg(READ_DIRS, now('dir'), set('dir'), () => m.writing === 'tate')));
    out.push(el('div', {className: 'legs'}, ...LEG_ORDER.map((k) => this.legInput(k, m.legs[k]))));
    return out;
  }

  presets() {
    const box = el('div', {className: 'presets'});
    for (const p of PRESETS) {
      const look = {...freshHalf(this.palette), ...structuredClone(p.set)};
      const dots = ['bezel', 'cover_x', 'tray'].map((k) => {
        const d = el('span', {className: 'chip'});
        d.style.background = `#${swatchOf(this.palette.anodize, look[k]).hex}`;
        return d;
      });
      const b = el('button', {className: 'preset'}, el('span', {className: 'dots'}, ...dots), p.ja);
      b.onclick = () => this.applyPreset(p);
      box.append(b);
    }
    return box;
  }

  // おすすめは左右とも、はじめの色に重ねて当てる（刻印の文字は残す）
  applyPreset(p) {
    for (const h of this.choice.halves) {
      const mark = this.choice.sel[h].mark;
      this.choice.sel[h] = {...freshHalf(this.palette), ...structuredClone(p.set), mark};
    }
    this.choice.save();
    this.onChange({paint: true});
  }

  legInput(key, text) {
    const input = el('input', {value: text, maxLength: MARK_TEXT_MAX, placeholder: LEG_JA[key], ariaLabel: LEG_JA[key]});
    input.oninput = () => {
      for (const h of this.choice.targets(this.ballHalf)) this.choice.sel[h].mark.legs[key] = input.value;
      this.choice.save();
      this.onChange({paint: true, keepPanel: true});
    };
    return input;
  }
}
