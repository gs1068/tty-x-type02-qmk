// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

#include "paw3222_3wire.h"
#include "gpio.h"
#include "wait.h"
#include "util.h"
#include "pointing_device_internal.h"

#define REG_PRODUCT_ID1 0x00
#define REG_MOTION 0x02
#define REG_DELTA_X 0x03
#define REG_DELTA_Y 0x04
#define REG_OPERATION_MODE 0x05
#define REG_CONFIGURATION 0x06
#define REG_WRITE_PROTECT 0x09
#define REG_CPI_X 0x0d
#define REG_CPI_Y 0x0e
#define REG_DELTA_XY_HI 0x12
#define REG_MOUSE_OPTION 0x19
#define REG_BANK 0x7f

#define PAW3222_PRODUCT_ID 0x30
#define ADDR_WRITE 0x80
#define MOTION_DETECTED 0x80
#define OPERATION_MODE_SLEEP_MASK 0x18
#define CONFIGURATION_RESET 0x80
#define WRITE_PROTECT_DISABLE 0x5a
#define WRITE_PROTECT_ENABLE 0x00
#define MOUSE_OPTION_XY_12BIT 0x04

#define CPI_STEP_X 30
#define CPI_STEP_Y 29

#define PRODUCT_ID_TRIES 10
#define PRODUCT_ID_RETRY_MS 100
#define CONFIGURE_TRIES 3
#define RESET_MS 50

typedef struct {
    uint8_t addr;
    uint8_t value;
} reg_value_t;

// Required after power-up for VDD 2.1-3.6 V; tracking is not guaranteed without it.
static const reg_value_t tracking_settings[] = {
    {0x2b, 0x6d}, {0x30, 0x2e}, {0x5c, 0xd4}, {REG_BANK, 0x01}, {0x06, 0x14}, {0x31, 0x25}, {0x34, 0xc4},
    {0x36, 0xcc}, {0x37, 0x42}, {0x38, 0x01}, {0x3a, 0x76},     {0x3b, 0x34}, {0x42, 0x39}, {0x43, 0xf2},
    {0x44, 0x39}, {0x45, 0xf0}, {0x46, 0x12}, {0x47, 0x39},     {0x48, 0xe3}, {0x49, 0x48}, {0x4a, 0xd3},
    {0x4b, 0x98}, {0x64, 0x46}, {0x71, 0x28}, {0x72, 0x28},     {REG_BANK, 0x00},
};

const pointing_device_driver_t paw3222_3wire_pointing_device_driver = {
    .init       = paw3222_3wire_init,
    .get_report = paw3222_3wire_get_report,
    .set_cpi    = paw3222_3wire_set_cpi,
    .get_cpi    = paw3222_3wire_get_cpi,
};

// SPI mode 3: SCLK idles high, the host shifts on the falling edge, the sensor samples on the rising edge.
// 1 us per half period keeps every datasheet minimum (250 ns) and stays under the 2 MHz limit.

static void cs_select(void) {
    gpio_write_pin_low(PAW3222_3WIRE_CS_PIN);
    wait_us(1); // tNCS-LEAD
}

static void cs_deselect(void) {
    wait_us(1); // tNCS-LAG
    gpio_write_pin_high(PAW3222_3WIRE_CS_PIN);
    wait_us(2); // tNCS-HI
}

static void write_byte(uint8_t data) {
    gpio_set_pin_output(PAW3222_3WIRE_SDIO_PIN);
    for (int8_t b = 7; b >= 0; b--) {
        gpio_write_pin_low(PAW3222_3WIRE_SCLK_PIN);
        gpio_write_pin(PAW3222_3WIRE_SDIO_PIN, (data >> b) & 1);
        wait_us(1);
        gpio_write_pin_high(PAW3222_3WIRE_SCLK_PIN);
        wait_us(1);
    }
}

static uint8_t read_byte(void) {
    uint8_t data = 0;
    for (uint8_t i = 0; i < 8; i++) {
        gpio_write_pin_low(PAW3222_3WIRE_SCLK_PIN);
        wait_us(1);
        data = (data << 1) | (gpio_read_pin(PAW3222_3WIRE_SDIO_PIN) ? 1 : 0);
        gpio_write_pin_high(PAW3222_3WIRE_SCLK_PIN);
        wait_us(1);
    }
    return data;
}

// The host must release SDIO before the sensor drives the first data bit.
static uint8_t transfer_read(uint8_t addr) {
    write_byte(addr & ~ADDR_WRITE);
    gpio_set_pin_input_high(PAW3222_3WIRE_SDIO_PIN);
    wait_us(10); // tPREP-RD
    return read_byte();
}

static uint8_t read_reg(uint8_t addr) {
    cs_select();
    uint8_t value = transfer_read(addr);
    cs_deselect();
    return value;
}

static void write_reg(uint8_t addr, uint8_t value) {
    cs_select();
    write_byte(addr | ADDR_WRITE);
    write_byte(value);
    cs_deselect();
}

static void update_reg(uint8_t addr, uint8_t mask, uint8_t value) {
    uint8_t current = read_reg(addr);
    write_reg(addr, (current & ~mask) | (value & mask));
}

static int16_t sign_extend_12(uint16_t value) {
    return (int16_t)(value << 4) >> 4;
}

static uint16_t constrain_cpi(uint16_t cpi) {
    return cpi < PAW3222_3WIRE_CPI_MIN ? PAW3222_3WIRE_CPI_MIN : (cpi > PAW3222_3WIRE_CPI_MAX ? PAW3222_3WIRE_CPI_MAX : cpi);
}

void paw3222_3wire_set_cpi(uint16_t cpi) {
    cpi = constrain_cpi(cpi);
    write_reg(REG_WRITE_PROTECT, WRITE_PROTECT_DISABLE);
    write_reg(REG_CPI_X, (cpi + CPI_STEP_X / 2) / CPI_STEP_X);
    write_reg(REG_CPI_Y, (cpi + CPI_STEP_Y / 2) / CPI_STEP_Y);
    write_reg(REG_WRITE_PROTECT, WRITE_PROTECT_ENABLE);
}

uint16_t paw3222_3wire_get_cpi(void) {
    return read_reg(REG_CPI_X) * CPI_STEP_X;
}

bool paw3222_3wire_force_awake(bool enable) {
    write_reg(REG_WRITE_PROTECT, WRITE_PROTECT_DISABLE);
    update_reg(REG_OPERATION_MODE, OPERATION_MODE_SLEEP_MASK, enable ? 0 : OPERATION_MODE_SLEEP_MASK);
    write_reg(REG_WRITE_PROTECT, WRITE_PROTECT_ENABLE);
    return ((read_reg(REG_OPERATION_MODE) & OPERATION_MODE_SLEEP_MASK) == 0) == enable;
}

// Without 12-bit mode the high nibbles in Delta_XY_Hi are garbage and get added to every count.
static bool load_settings(void) {
    write_reg(REG_WRITE_PROTECT, WRITE_PROTECT_DISABLE);
    update_reg(REG_MOUSE_OPTION, MOUSE_OPTION_XY_12BIT, MOUSE_OPTION_XY_12BIT);
    for (uint8_t i = 0; i < ARRAY_SIZE(tracking_settings); i++) {
        write_reg(tracking_settings[i].addr, tracking_settings[i].value);
    }
    write_reg(REG_WRITE_PROTECT, WRITE_PROTECT_ENABLE);
    return (read_reg(REG_MOUSE_OPTION) & MOUSE_OPTION_XY_12BIT) != 0;
}

static bool reset_and_load(void) {
    update_reg(REG_CONFIGURATION, CONFIGURATION_RESET, CONFIGURATION_RESET);
    wait_ms(RESET_MS);
    paw3222_3wire_set_cpi(PAW3222_3WIRE_CPI);
    return load_settings() && paw3222_3wire_force_awake(PAW3222_3WIRE_FORCE_AWAKE);
}

static bool wait_for_product_id(void) {
    for (uint8_t i = 0; i < PRODUCT_ID_TRIES; i++) {
        uint8_t id = read_reg(REG_PRODUCT_ID1);
        if (id == PAW3222_PRODUCT_ID) {
            return true;
        }
        pd_dprintf("PAW3222: product id %02x\n", id);
        wait_ms(PRODUCT_ID_RETRY_MS);
    }
    return false;
}

bool paw3222_3wire_init(void) {
    gpio_set_pin_output(PAW3222_3WIRE_SCLK_PIN);
    gpio_write_pin_high(PAW3222_3WIRE_SCLK_PIN);
    gpio_set_pin_input_high(PAW3222_3WIRE_SDIO_PIN);
#ifdef PAW3222_3WIRE_MOTION_PIN
    gpio_set_pin_input_high(PAW3222_3WIRE_MOTION_PIN);
#endif

    // NCS must be held low for 1 ms after VDD is stable, otherwise the serial port may not come up.
    gpio_set_pin_output(PAW3222_3WIRE_CS_PIN);
    gpio_write_pin_low(PAW3222_3WIRE_CS_PIN);
    wait_ms(2);
    gpio_write_pin_high(PAW3222_3WIRE_CS_PIN);
    wait_ms(1);

    if (!wait_for_product_id()) {
        return false;
    }

    bool loaded = false;
    for (uint8_t i = 0; i < CONFIGURE_TRIES && !loaded; i++) {
        loaded = reset_and_load();
    }
    if (!loaded) {
        pd_dprintf("PAW3222: failed to load settings\n");
        return false;
    }

    paw3222_3wire_read_motion();
    return true;
}

report_paw3222_3wire_t paw3222_3wire_read_motion(void) {
    report_paw3222_3wire_t report = {0};

#ifdef PAW3222_3WIRE_MOTION_PIN
    if (gpio_read_pin(PAW3222_3WIRE_MOTION_PIN)) {
        return report;
    }
#endif

    if ((read_reg(REG_MOTION) & MOTION_DETECTED) == 0) {
        return report;
    }

    cs_select();
    uint8_t dx    = transfer_read(REG_DELTA_X);
    uint8_t dy    = transfer_read(REG_DELTA_Y);
    uint8_t dxy_h = transfer_read(REG_DELTA_XY_HI);
    cs_deselect();

    // Delta_XY_Hi: X[11:8] in the high nibble, Y[11:8] in the low nibble.
    report.dx = sign_extend_12(((uint16_t)(dxy_h & 0xf0) << 4) | dx);
    report.dy = sign_extend_12(((uint16_t)(dxy_h & 0x0f) << 8) | dy);
    return report;
}

report_mouse_t paw3222_3wire_get_report(report_mouse_t mouse_report) {
    report_paw3222_3wire_t data = paw3222_3wire_read_motion();

    if (data.dx != 0 || data.dy != 0) {
        pd_dprintf("Raw ] X: %d, Y: %d\n", data.dx, data.dy);
        mouse_report.x = CONSTRAIN_HID_XY(data.dx);
        mouse_report.y = CONSTRAIN_HID_XY(data.dy);
    }

    return mouse_report;
}
