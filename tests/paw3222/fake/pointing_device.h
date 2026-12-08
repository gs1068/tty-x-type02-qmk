// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// QMK の report.h と pointing_device.h のうち、ドライバが使う分だけ。 拡張レポートは無い前提

#pragma once

#include <stdbool.h>
#include <stdint.h>

#define MOUSE_REPORT_XY_MIN (INT8_MIN + 1)
#define MOUSE_REPORT_XY_MAX INT8_MAX
#define CONSTRAIN_HID_XY(amt) ((amt) < MOUSE_REPORT_XY_MIN ? MOUSE_REPORT_XY_MIN : ((amt) > MOUSE_REPORT_XY_MAX ? MOUSE_REPORT_XY_MAX : (amt)))

typedef struct {
    uint8_t buttons;
    int8_t  x;
    int8_t  y;
    int8_t  v;
    int8_t  h;
} __attribute__((packed)) report_mouse_t;

typedef struct {
    bool (*init)(void);
    report_mouse_t (*get_report)(report_mouse_t mouse_report);
    void (*set_cpi)(uint16_t);
    uint16_t (*get_cpi)(void);
} pointing_device_driver_t;
