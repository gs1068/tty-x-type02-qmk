// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// task build:dummy だけが使う仮のピン。 基板とは関係ない。 名前は keyboards/ttyx/type02/pins.h と揃える

#pragma once

#define MATRIX_ROW_PINS {GP0, GP1, GP2, GP3}
#define MATRIX_COL_PINS {GP4, GP5, GP6, GP7, GP8, GP9, GP10}
#define MATRIX_ROW_PINS_RIGHT {GP0, GP1, GP2, GP3}
#define MATRIX_COL_PINS_RIGHT {GP4, GP5, GP6, GP7, GP8, GP9, GP10}
#define DIODE_DIRECTION COL2ROW

#define SERIAL_USART_TX_PIN GP12
#define SERIAL_USART_RX_PIN GP13

#define SPLIT_HAND_PIN GP14

#define PAW3222_3WIRE_CS_PIN GP15
#define PAW3222_3WIRE_SCLK_PIN GP16
#define PAW3222_3WIRE_SDIO_PIN GP17
#define PAW3222_3WIRE_MOTION_PIN GP18

#define WS2812_DI_PIN GP25
