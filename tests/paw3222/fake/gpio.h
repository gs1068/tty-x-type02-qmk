// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

#pragma once

#include <stdbool.h>
#include <stdint.h>

typedef uint8_t pin_t;

void gpio_set_pin_output(pin_t pin);
void gpio_set_pin_input_high(pin_t pin);
void gpio_write_pin_high(pin_t pin);
void gpio_write_pin_low(pin_t pin);
void gpio_write_pin(pin_t pin, bool level);
bool gpio_read_pin(pin_t pin);
