// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define FAKE_LOG_MAX 4096

typedef struct {
    char     op;
    uint8_t  bank;
    uint8_t  addr;
    uint8_t  value;
    bool     applied;
    uint64_t t_us;
} fake_access_t;

void          fake_power_on(void);
void          fake_set_default(uint8_t bank, uint8_t addr, uint8_t value);
uint8_t       fake_reg(uint8_t bank, uint8_t addr);
void          fake_move(int16_t dx, int16_t dy);
size_t        fake_access_count(void);
fake_access_t fake_access(size_t i);
const char   *fake_error(void);
uint64_t      fake_now_us(void);
uint32_t      fake_reset_count(void);
