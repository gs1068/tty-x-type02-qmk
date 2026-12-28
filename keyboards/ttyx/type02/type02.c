// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

#include "quantum.h"
#include "paw3222_3wire/paw3222_3wire.h"

bool pointing_device_driver_init(void) {
    return paw3222_3wire_init();
}

report_mouse_t pointing_device_driver_get_report(report_mouse_t mouse_report) {
    return paw3222_3wire_get_report(mouse_report);
}

uint16_t pointing_device_driver_get_cpi(void) {
    return paw3222_3wire_get_cpi();
}

void pointing_device_driver_set_cpi(uint16_t cpi) {
    paw3222_3wire_set_cpi(cpi);
}
