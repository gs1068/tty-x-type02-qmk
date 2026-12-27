// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// TODO(TTY-X PCB): 基板の配線で決まる値はこのファイルだけに置く。 TTY-X の基板の生成器から写す。
// 埋めるまでビルドは止まる。 行と列の数・キーとマトリクスの対応は keyboard.json の matrix_size と layouts。

#pragma once

#error "TTY-X: ピンが未定。 keyboards/ttyx/type02/pins.h を TTY-X の基板の生成器の出力で埋めてから、この行を消す"

// マトリクス（左右で違えば MATRIX_ROW_PINS_RIGHT / MATRIX_COL_PINS_RIGHT も）
#define MATRIX_ROW_PINS {TTYX_TBD}
#define MATRIX_COL_PINS {TTYX_TBD}
#define DIODE_DIRECTION TTYX_TBD

// 左右をつなぐ全二重シリアル（PIO なのでどの GPIO でも可。 TRRS の中で TX と RX を交差させる）
#define SERIAL_USART_TX_PIN TTYX_TBD
#define SERIAL_USART_RX_PIN TTYX_TBD

// 左右の判別。 POINTING_DEVICE_RIGHT はこれで右を知る（USB の有無では決まらない）。
// 基板に判別のピンが無ければ SPLIT_HAND_PIN を消して EE_HANDS にする
#define SPLIT_HAND_PIN TTYX_TBD

// PAW3222（右だけ。 FFC の先のセンサー基板）
#define PAW3222_3WIRE_CS_PIN TTYX_TBD
#define PAW3222_3WIRE_SCLK_PIN TTYX_TBD
#define PAW3222_3WIRE_SDIO_PIN TTYX_TBD
// #define PAW3222_3WIRE_MOTION_PIN TTYX_TBD

// 色を変えられる LED（SK6805-EC15）の数珠つなぎの入力（左右とも 6 個・keyboard.json の rgblight）。
// 設計では GPIO25（暫定・RP2040 の 3.3 V を 5 V へ上げるバッファの先）
#define WS2812_DI_PIN TTYX_TBD

// 外付けフラッシュが W25Q080 互換でなければ RP2040_FLASH_* を選ぶ
