// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// QMK の drivers/sensors/paw3222.c は MOSI と MISO を両方 SDIO につなぐ。 これは SDIO 1 本を GPIO で読み書きする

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

// PAW3222_3WIRE_MOTION_PIN を決めると、MOTION が Low のあいだだけレジスタを読む

#ifndef PAW3222_3WIRE_CPI
#    define PAW3222_3WIRE_CPI 960
#endif

// false: 止まるとセンサーが自分で眠る。 動き出しの 1 回目が遅れる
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
