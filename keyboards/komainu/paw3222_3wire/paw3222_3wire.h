// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later
//
// PixArt PAW3222 over its native 3-wire serial port (NCS / SCLK / one shared SDIO),
// bit-banged on any GPIO. drivers/sensors/paw3222.c needs hardware SPI with MOSI and
// MISO both wired to SDIO; this one needs a single SDIO pin.

#pragma once

#include <stdbool.h>
#include <stdint.h>
#include "pointing_device.h"

#ifndef PAW3222_3WIRE_CS_PIN
#    ifdef POINTING_DEVICE_CS_PIN
#        define PAW3222_3WIRE_CS_PIN POINTING_DEVICE_CS_PIN
#    else
#        error "PAW3222: define PAW3222_3WIRE_CS_PIN or POINTING_DEVICE_CS_PIN"
#    endif
#endif

#ifndef PAW3222_3WIRE_SCLK_PIN
#    ifdef POINTING_DEVICE_SCLK_PIN
#        define PAW3222_3WIRE_SCLK_PIN POINTING_DEVICE_SCLK_PIN
#    else
#        error "PAW3222: define PAW3222_3WIRE_SCLK_PIN or POINTING_DEVICE_SCLK_PIN"
#    endif
#endif

#ifndef PAW3222_3WIRE_SDIO_PIN
#    ifdef POINTING_DEVICE_SDIO_PIN
#        define PAW3222_3WIRE_SDIO_PIN POINTING_DEVICE_SDIO_PIN
#    else
#        error "PAW3222: define PAW3222_3WIRE_SDIO_PIN or POINTING_DEVICE_SDIO_PIN"
#    endif
#endif

// Optional: MOTION output (active low). When defined, registers are only read while it is asserted.
// PAW3222_3WIRE_MOTION_PIN

#ifndef PAW3222_3WIRE_CPI
#    define PAW3222_3WIRE_CPI 960
#endif

// Off: the sensor drops into its sleep modes when idle (lower power, slower first count).
#ifndef PAW3222_3WIRE_FORCE_AWAKE
#    define PAW3222_3WIRE_FORCE_AWAKE false
#endif

#define PAW3222_3WIRE_CPI_MIN 480
#define PAW3222_3WIRE_CPI_MAX 4020

typedef struct {
    int16_t dx;
    int16_t dy;
} report_paw3222_3wire_t;

extern const pointing_device_driver_t paw3222_3wire_pointing_device_driver;

bool                   paw3222_3wire_init(void);
report_paw3222_3wire_t paw3222_3wire_read_motion(void);
report_mouse_t         paw3222_3wire_get_report(report_mouse_t mouse_report);
void                   paw3222_3wire_set_cpi(uint16_t cpi);
uint16_t               paw3222_3wire_get_cpi(void);
bool                   paw3222_3wire_force_awake(bool enable);
