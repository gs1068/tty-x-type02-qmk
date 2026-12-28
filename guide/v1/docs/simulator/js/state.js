// 選んだ内容。 URL の # に短く入れて共有する（`codec.js`）。
import {ACRYL_COLORS, BALL_COLORS, KEYCAP_COLORS, LEG_ORDER, PARTS} from './options.js';
import {pack, unpack} from './codec.js';

export function freshHalf(palette) {
  const body = palette.default.body, cover = palette.default.cover;
  return {
    tray: body, bezel: body, cover_x: cover, ball_plate: cover,
    grid: {proc: 'cnc', color: body},
    acryl: ACRYL_COLORS[0].name,
    keycap: KEYCAP_COLORS[0].hex,
    ball: BALL_COLORS[0].hex,
    led: 'off',
    mark: {mode: 'sample', ink: 'laser', font: 'ind', dir: 'up', writing: 'tate', legs: Object.fromEntries(LEG_ORDER.map((k) => [k, '']))},
  };
}

export class Choice {
  constructor(halves, palette) {
    this.halves = halves;
    this.palette = palette;
    this.sel = Object.fromEntries(halves.map((h) => [h, freshHalf(palette)]));
    this.part = 'bezel';
    this.side = 'both';
  }

  // 読めた所だけ入れて、残りは初期値のまま
  async load(hash) {
    const v = await unpack(hash.slice(1), this.palette);
    for (const h of this.halves) Object.assign(this.sel[h], v[h]);
  }

  // URL の # を今の選択にする。 縮めるのは非同期なので、続けて変えたときは最後の 1 回だけ書く
  async save() {
    const turn = (this.saving = (this.saving || 0) + 1);
    const code = await pack(this.sel, freshHalf(this.palette), this.palette);
    if (turn === this.saving) history.replaceState(null, '', code ? `#${code}` : location.pathname + location.search);
  }

  partInfo(key = this.part) { return PARTS.find((p) => p.key === key); }

  // いま色を当てる半体。 ボールのある半体だけの部品は、その半体だけ
  targets(ballHalf) {
    const hs = this.side === 'both' ? this.halves : [this.side];
    return this.partInfo().ballOnly ? hs.filter((h) => h === ballHalf) : hs;
  }

  update(ballHalf, fn) {
    for (const h of this.targets(ballHalf)) fn(this.sel[h], h);
    this.save();
  }

  // いま選んでいる半体の値。 左右で違えば null（パネルでは何も選んでいない形で見せる）
  shared(ballHalf, read) {
    const values = this.targets(ballHalf).map((h) => read(this.sel[h]));
    return values.every((v) => v === values[0]) ? values[0] : null;
  }

  // 左右で違う値なら、パネルでは「左右で違う」と見せる
  mixed() {
    if (this.side !== 'both' || this.partInfo().ballOnly) return false;
    const [a, b] = this.halves.map((h) => JSON.stringify(this.sel[h][this.part]));
    return a !== b;
  }
}
