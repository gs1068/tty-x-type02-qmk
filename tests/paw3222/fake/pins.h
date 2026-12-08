// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#define PAW3222_3WIRE_CS_PIN 1
#define PAW3222_3WIRE_SCLK_PIN 2
#define PAW3222_3WIRE_SDIO_PIN 3
#define FAKE_MOTION_PIN 4

#ifdef FAKE_WITH_MOTION
#    define PAW3222_3WIRE_MOTION_PIN FAKE_MOTION_PIN
#endif
