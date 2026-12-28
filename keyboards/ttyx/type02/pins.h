// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// 基板の配線で決まる値はここだけに置く。 設計リポジトリの `task pcb:qmk` から写し、基板の RP2040 の足と突き合わせた。
// 行と列の数・キーとマトリクスの対応は keyboard.json の matrix_size と layouts。

#pragma once

// マトリクス。 RP2040 は裏返せないので、左右で足の並びが違う
#define MATRIX_ROW_PINS {GP2, GP3, GP4, GP5}
#define MATRIX_COL_PINS {GP6, GP7, GP8, GP9, GP10, GP11, GP12}
#define MATRIX_ROW_PINS_RIGHT {GP12, GP13, GP14, GP15}
#define MATRIX_COL_PINS_RIGHT {GP17, GP22, GP23, GP24, GP26, GP27, GP28}
// ダイオードのカソードが行（左右とも全キー）
#define DIODE_DIRECTION COL2ROW

// 左右をつなぐ全二重シリアル（左右とも同じ GPIO。 TRRS の中で TX と RX を交差させる）
#define SERIAL_USART_TX_PIN GP0
#define SERIAL_USART_RX_PIN GP1

// 左右の判別。 左は 10k で 3.3 V、右は 10k で GND へ引く（High が左・QMK の既定）
#define SPLIT_HAND_PIN GP29

// PAW3222（右だけ）。 SDIO は SPI0 の RX（GP16）に直につながり、TX（GP19）は抵抗を通して同じ線に入る。
// 3 線式のドライバは GP16 だけで読み書きし、GP19 は使わない
#define PAW3222_3WIRE_CS_PIN GP20
#define PAW3222_3WIRE_SCLK_PIN GP18
#define PAW3222_3WIRE_SDIO_PIN GP16
#define PAW3222_3WIRE_MOTION_PIN GP21

// 色を変えられる LED（SK6805-EC15）の数珠つなぎの入力（左右とも 6 個）。 3.3 V を 5 V へ上げるバッファの先
#define WS2812_DI_PIN GP25

// 外付けフラッシュは W25Q128JV（W25Q080 と同じ命令）。 QMK の既定の第 2 段のブートローダー（分周 4）で動く
