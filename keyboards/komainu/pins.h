// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// TODO(komainu PCB): 基板の配線で決まる値はこのファイルだけに置く。 komainu の基板の生成器から写す。
// 埋めるまでビルドは止まる。 行と列の数・キーとマトリクスの対応は keyboard.json の matrix_size と layouts。

#pragma once

#error "komainu: ピンが未定。 keyboards/komainu/pins.h を komainu の基板の生成器の出力で埋めてから、この行を消す"

// マトリクス（左右で違えば MATRIX_ROW_PINS_RIGHT / MATRIX_COL_PINS_RIGHT も）
#define MATRIX_ROW_PINS \
    { KOMAINU_TBD }
#define MATRIX_COL_PINS \
    { KOMAINU_TBD }
#define DIODE_DIRECTION KOMAINU_TBD

// 左右をつなぐ全二重シリアル（PIO なのでどの GPIO でも可。 TRRS の中で TX と RX を交差させる）
#define SERIAL_USART_TX_PIN KOMAINU_TBD
#define SERIAL_USART_RX_PIN KOMAINU_TBD

// 左右の判別。 POINTING_DEVICE_RIGHT はこれで右を知る（USB の有無では決まらない）。
// 基板に判別のピンが無ければ SPLIT_HAND_PIN を消して EE_HANDS にする
#define SPLIT_HAND_PIN KOMAINU_TBD

// PAW3222（右だけ。 FFC の先のセンサー基板）
#define PAW3222_3WIRE_CS_PIN KOMAINU_TBD
#define PAW3222_3WIRE_SCLK_PIN KOMAINU_TBD
#define PAW3222_3WIRE_SDIO_PIN KOMAINU_TBD
// #define PAW3222_3WIRE_MOTION_PIN KOMAINU_TBD

// 外付けフラッシュが W25Q080 互換でなければ RP2040_FLASH_* を選ぶ
