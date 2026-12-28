// 選べるもの。 ケースの色は素材（assets/catalog.json）の JLCCNC の標準色、キーキャップとボールは買い手が用意するので目安の色。

export const PARTS = [
  {key: 'preset', ja: 'おすすめ', kind: 'preset', ui: true},
  {key: 'bezel', ja: 'トップケース', kind: 'anodize'},
  {key: 'tray', ja: 'ボトムケース', kind: 'anodize'},
  {key: 'grid', ja: 'プレート', kind: 'grid'},
  {key: 'cover_x', ja: 'X カバー', kind: 'anodize'},
  {key: 'ball_plate', ja: 'ボールリング', kind: 'anodize', ballOnly: true},
  {key: 'acryl', ja: 'アクリルパネル', kind: 'acryl'},
  {key: 'mark', ja: '刻印', kind: 'mark'},
  {key: 'led', ja: 'LED', kind: 'led'},
  {key: 'keycap', ja: 'キーキャップ', kind: 'free'},
  {key: 'ball', ja: 'ボール', kind: 'free', ballOnly: true},
];

export const SIDE_JA = {both: '左右', L: '左', R: '右'};
export const LEG_ORDER = ['ot', 'it', 'ob', 'ib'];
export const LEG_JA = {ot: '外・奥', it: '内・奥', ob: '外・手前', ib: '内・手前'};

export const KEYCAP_COLORS = [
  {name: 'charcoal', ja: 'チャコール', hex: '1e1e21'},
  {name: 'gray', ja: 'グレー', hex: '6d6e73'},
  {name: 'white', ja: 'ホワイト', hex: 'ecebe6'},
  {name: 'beige', ja: 'ベージュ', hex: 'd8cdb6'},
  {name: 'navy', ja: 'ネイビー', hex: '23304f'},
  {name: 'olive', ja: 'オリーブ', hex: '5b5d3c'},
  {name: 'red', ja: 'レッド', hex: 'a8282e'},
];

export const BALL_COLORS = [
  {name: 'red', ja: 'レッド', hex: '7a1d22'},
  {name: 'black', ja: 'ブラック', hex: '0d0d0f'},
  {name: 'blue', ja: 'ブルー', hex: '1f3f8f'},
  {name: 'white', ja: 'ホワイト', hex: 'e9e8e3'},
  {name: 'yellow', ja: 'イエロー', hex: 'd8a520'},
  {name: 'silver', ja: 'シルバー', hex: 'c9cbcf', metal: true},
];

// 中央の窓の、色を変えられる LED（左右 3 個ずつ）。 光る色はファームで変えられる
export const LED_COLORS = [
  {name: 'off', ja: '消灯', hex: 'ece9df'},
  {name: 'white', ja: '白', hex: 'f4f1ff'},
  {name: 'red', ja: '赤', hex: 'ff2a2a'},
  {name: 'amber', ja: '琥珀', hex: 'ffa21f'},
  {name: 'green', ja: '緑', hex: '2cff6a'},
  {name: 'cyan', ja: '水色', hex: '31d8ff'},
  {name: 'blue', ja: '青', hex: '2f5bff'},
  {name: 'magenta', ja: '桃', hex: 'ff3bd2'},
];

// おすすめの配色（左右とも同じに当てる・ケースの色は JLCCNC の標準色の名前）
export const PRESETS = [
  {ja: 'はじめの色', set: {}},
  {ja: 'オールブラック', set: {bezel: 'Black', tray: 'Black', cover_x: 'Black', grid: {proc: 'cnc', color: 'Black'}, keycap: '1e1e21', led: 'white'}},
  {ja: 'シルバー', set: {bezel: 'Natural', tray: 'Natural', cover_x: 'Black', grid: {proc: 'cnc', color: 'Natural'}, keycap: 'ecebe6', ball: '0d0d0f'}},
  {ja: 'コバルト', set: {bezel: 'Cobalt blue', tray: 'Natural', cover_x: 'Natural', keycap: 'ecebe6', led: 'cyan'}},
  {ja: 'シャンパン', set: {bezel: 'Champagne', tray: 'Black', cover_x: 'Black', keycap: 'd8cdb6', led: 'amber'}},
  {ja: '赤い X', set: {bezel: 'Black', tray: 'Black', cover_x: 'Red', keycap: '1e1e21', ball: '7a1d22', led: 'red'}},
];

// 帯のカバーのアクリル。 透明はキットに付き、ほかはデータで買い手が頼む（色は目安）
export const ACRYL_COLORS = [
  {name: 'clear', ja: '透明', hex: 'dfe7ea', opacity: 0.12, roughness: 0.02, kit: true},
  {name: 'smoke', ja: 'スモーク', hex: '2a2b2e', opacity: 0.55, roughness: 0.02},
  {name: 'frost', ja: 'すりガラス', hex: 'eef1f2', opacity: 0.6, roughness: 0.55},
  {name: 'blue', ja: 'ブルー', hex: '2f6fd0', opacity: 0.45, roughness: 0.02},
  {name: 'red', ja: 'レッド', hex: 'c42a2a', opacity: 0.45, roughness: 0.02},
  {name: 'orange', ja: 'オレンジ', hex: 'e8781e', opacity: 0.45, roughness: 0.02},
  {name: 'green', ja: 'グリーン', hex: '2e9b57', opacity: 0.45, roughness: 0.02},
];

// 刻印の書体（どれも OFL・index.html で読む）。 [太さ, 書体, 字の大きさの比]
export const FONTS = {
  ind: {ja: '工業', latin: ['600', 'Oswald', 1.25], kanji: ['900', 'Noto Serif JP', 0.95]},
  mono: {ja: '等幅', latin: ['400', 'Share Tech Mono', 1.05], kanji: ['700', 'Noto Sans JP', 0.9]},
  stencil: {ja: 'ステンシル', latin: ['800', 'Big Shoulders Stencil Display', 1.3], kanji: ['900', 'Noto Sans JP', 0.92]},
};

// レーザーはアルマイトを飛ばして下地のアルミが出る（金属の銀）、UV 印刷は面に乗るつや消しの黒
export const INKS = {
  laser: {ja: 'レーザー', color: '#c9ccd1', metalness: 0.85, roughness: 0.32},
  uv: {ja: 'UV 印刷', color: '#111112', metalness: 0, roughness: 0.55},
};

// 色は見本の名前か、色コード（# で始まる 16 進・コードで頼める業者向け）
export const COLOR_SOURCES = {sample: '見本の色', code: '色コード'};
export const isCode = (value) => typeof value === 'string' && value.startsWith('#');
export const swatchOf = (list, value) => (isCode(value)
  ? {name: value.toUpperCase(), ja: '色コード', hex: value.slice(1)}
  : list.find((c) => c.name === value) || list[0]);

export const MARK_MODES = {sample: '見本', text: '文字', none: 'なし'};
export const GRID_PROCS = {cnc: '削り出し', print: '3D プリント'};
export const READ_DIRS = {up: '下から読む', down: '上から読む'};
export const WRITING = {tate: '縦書き', yoko: '横書き'};
export const MARK_TEXT_MAX = 20;
