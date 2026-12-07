// Copyright 2026 KARAKURI +
// SPDX-License-Identifier: GPL-2.0-or-later

// PAW3222 の 3 線シリアルを、ピンの上げ下げと時刻から読み解く模型。 時間の決まりはデータシートの最小値

#include <stddef.h>
#include <string.h>
#include "fake_sensor.h"
#include "gpio.h"
#include "wait.h"
#include "pins.h"

#define NS_PER_US 1000ULL
#define NS_PER_MS 1000000ULL

#define T_NCS_PU_NS 1000000ULL
#define T_NCS_LEAD_NS 1000ULL
#define T_NCS_LAG_NS 1000ULL
#define T_NCS_HI_NS 2000ULL
#define T_SCLK_HALF_NS 250ULL
#define T_SETUP_WR_NS 250ULL
#define T_HOLD_WR_NS 250ULL
#define T_PREP_RD_NS 10000ULL
#define T_HOLD_RD_NS 250ULL

#define BANKS 2
#define REGS 128
#define ADDR_MASK 0x7f
#define ADDR_WRITE 0x80
#define BITS 8

#define REG_PRODUCT_ID1 0x00
#define REG_PRODUCT_ID2 0x01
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

#define MOTION_DETECTED 0x80
#define CONFIGURATION_RESET 0x80
#define WRITE_PROTECT_DISABLE 0x5a
#define NIBBLE 0x0f
#define BYTE 0xff

typedef enum { PHASE_ADDR, PHASE_WRITE, PHASE_READ } phase_t;

typedef struct {
    uint64_t now;
    bool     cs;
    bool     sclk;
    bool     sdio_out;
    bool     sdio_level;
    bool     port_ready;
    bool     clocked;
    uint64_t cs_fell;
    uint64_t cs_rose;
    uint64_t sclk_fell;
    uint64_t sclk_rose;
    uint64_t sdio_changed;
    uint64_t addr_done;
    uint64_t sensor_release;
    bool     sensor_drives;
    bool     sensor_bit;
    phase_t  phase;
    uint8_t  bit;
    uint8_t  shift;
    uint8_t  addr;
    uint8_t  out;
} bus_t;

static bus_t         bus;
static uint8_t       defaults[BANKS][REGS];
static uint8_t       regs[BANKS][REGS];
static int16_t       pending_dx;
static int16_t       pending_dy;
static fake_access_t accesses[FAKE_LOG_MAX];
static size_t        access_count;
static const char   *first_error;
static uint32_t      resets;

static void fail(const char *message) {
    if (first_error == NULL) {
        first_error = message;
    }
}

static void load_defaults(void) {
    memset(defaults, 0, sizeof(defaults));
    defaults[0][REG_PRODUCT_ID1]    = 0x30;
    defaults[0][REG_PRODUCT_ID2]    = 0x02;
    defaults[0][REG_OPERATION_MODE] = 0xb8;
    defaults[0][REG_CONFIGURATION]  = 0x11;
    defaults[0][REG_CPI_X]          = 0x1b;
    defaults[0][REG_CPI_Y]          = 0x1b;
}

void fake_power_on(void) {
    memset(&bus, 0, sizeof(bus));
    bus.cs   = true;
    bus.sclk = true;
    load_defaults();
    memcpy(regs, defaults, sizeof(regs));
    pending_dx = pending_dy = 0;
    access_count            = 0;
    first_error             = NULL;
    resets                  = 0;
}

void fake_set_default(uint8_t bank, uint8_t addr, uint8_t value) {
    defaults[bank][addr] = value;
    regs[bank][addr]     = value;
}

uint8_t fake_reg(uint8_t bank, uint8_t addr) {
    return regs[bank][addr];
}

void fake_move(int16_t dx, int16_t dy) {
    pending_dx += dx;
    pending_dy += dy;
}

size_t fake_access_count(void) {
    return access_count;
}

fake_access_t fake_access(size_t i) {
    return accesses[i];
}

const char *fake_error(void) {
    return first_error;
}

uint64_t fake_now_us(void) {
    return bus.now / NS_PER_US;
}

uint32_t fake_reset_count(void) {
    return resets;
}

static uint8_t bank(void) {
    return regs[0][REG_BANK] & 1;
}

static uint8_t *reg(uint8_t addr) {
    return addr == REG_BANK ? &regs[0][REG_BANK] : &regs[bank()][addr];
}

static void log_access(char op, uint8_t addr, uint8_t value, bool applied) {
    if (access_count < FAKE_LOG_MAX) {
        accesses[access_count++] = (fake_access_t){op, bank(), addr, value, applied, bus.now / NS_PER_US};
    }
}

static void latch_motion(void) {
    uint16_t x     = (uint16_t)pending_dx;
    uint16_t y     = (uint16_t)pending_dy;
    bool     moved = pending_dx != 0 || pending_dy != 0;

    regs[0][REG_MOTION]      = moved ? MOTION_DETECTED : 0;
    regs[0][REG_DELTA_X]     = x & BYTE;
    regs[0][REG_DELTA_Y]     = y & BYTE;
    regs[0][REG_DELTA_XY_HI] = (uint8_t)((((x >> BITS) & NIBBLE) << 4) | ((y >> BITS) & NIBBLE));
    pending_dx = pending_dy = 0;
}

static uint8_t read_register(uint8_t addr) {
    if (addr == REG_MOTION && bank() == 0) {
        latch_motion();
    }
    uint8_t value = *reg(addr);
    log_access('R', addr, value, true);
    return value;
}

static bool is_read_only(uint8_t addr) {
    return bank() == 0 && (addr <= REG_DELTA_Y || addr == REG_DELTA_XY_HI);
}

static void full_reset(void) {
    memcpy(regs, defaults, sizeof(regs));
    resets++;
}

static void write_register(uint8_t addr, uint8_t value) {
    bool protected = addr > REG_WRITE_PROTECT && regs[0][REG_WRITE_PROTECT] != WRITE_PROTECT_DISABLE;
    bool applied   = !protected && !is_read_only(addr);
    log_access('W', addr, value, applied);
    if (!applied) {
        return;
    }
    if (addr == REG_CONFIGURATION && bank() == 0 && (value & CONFIGURATION_RESET)) {
        full_reset();
        return;
    }
    *reg(addr) = value;
}

static void finish_byte(void) {
    switch (bus.phase) {
        case PHASE_ADDR:
            bus.addr = bus.shift & ADDR_MASK;
            if (bus.shift & ADDR_WRITE) {
                bus.phase = PHASE_WRITE;
            } else {
                bus.phase     = PHASE_READ;
                bus.out       = read_register(bus.addr);
                bus.addr_done = bus.now;
            }
            break;
        case PHASE_WRITE:
            write_register(bus.addr, bus.shift);
            bus.phase = PHASE_ADDR;
            break;
        case PHASE_READ:
            bus.sensor_drives  = false;
            bus.sensor_release = bus.now + T_HOLD_RD_NS;
            bus.phase          = PHASE_ADDR;
            break;
    }
    bus.bit   = 0;
    bus.shift = 0;
}

static void cs_falls(void) {
    if (bus.now - bus.cs_rose < T_NCS_HI_NS && bus.port_ready) {
        fail("tNCS-HI: NCS の High が 2 us に足りない");
    }
    if (!bus.sclk) {
        fail("NCS を下げるとき SCLK が Low（モード 3 は High で待つ）");
    }
    bus.cs_fell = bus.now;
    bus.clocked = false;
    bus.phase   = PHASE_ADDR;
    bus.bit     = 0;
    bus.shift   = 0;
}

static void cs_rises(void) {
    if (!bus.port_ready) {
        if (bus.clocked || bus.now - bus.cs_fell < T_NCS_PU_NS) {
            fail("tNCSPU: 電源のあと NCS を 1 ms Low にする前に通信した");
        }
        bus.port_ready = true;
    }
    if (bus.clocked && bus.now - bus.sclk_rose < T_NCS_LAG_NS) {
        fail("tNCS-LAG: 最後の SCLK の立ち上がりから 1 us 待たずに NCS を上げた");
    }
    if (bus.bit != 0 || bus.phase == PHASE_WRITE) {
        fail("バイトの途中で NCS を上げた");
    }
    bus.sensor_drives = false;
    bus.cs_rose       = bus.now;
}

static void sclk_falls(void) {
    if (!bus.clocked && bus.now - bus.cs_fell < T_NCS_LEAD_NS) {
        fail("tNCS-LEAD: NCS を下げてから 1 us 待たずに SCLK を下げた");
    }
    if (bus.now - bus.sclk_rose < T_SCLK_HALF_NS) {
        fail("tSCLK-HI: SCLK の High が 250 ns に足りない");
    }
    bus.clocked   = true;
    bus.sclk_fell = bus.now;
    if (bus.phase != PHASE_READ) {
        return;
    }
    if (bus.bit == 0 && bus.now - bus.addr_done < T_PREP_RD_NS) {
        fail("tPREP-RD: アドレスから 10 us 待たずに読み始めた");
    }
    if (bus.sdio_out) {
        fail("読むあいだホストが SDIO を出力のまま");
    }
    bus.sensor_drives = true;
    bus.sensor_bit    = (bus.out >> (BITS - 1 - bus.bit)) & 1;
}

static void sclk_rises(void) {
    if (bus.now - bus.sclk_fell < T_SCLK_HALF_NS) {
        fail("tSCLK-LO: SCLK の Low が 250 ns に足りない");
    }
    bus.sclk_rose = bus.now;
    if (bus.phase != PHASE_READ) {
        if (!bus.sdio_out) {
            fail("書くビットで SDIO を出力にしていない");
        }
        if (bus.now - bus.sdio_changed < T_SETUP_WR_NS) {
            fail("tSETUP-WR: SDIO を変えてから 250 ns 待たずに SCLK を上げた");
        }
        bus.shift = (uint8_t)((bus.shift << 1) | (bus.sdio_level ? 1 : 0));
    }
    if (++bus.bit == BITS) {
        finish_byte();
    }
}

static void set_sclk(bool level) {
    if (level == bus.sclk) {
        return;
    }
    bus.sclk = level;
    if (bus.cs) {
        return;
    }
    if (level) {
        sclk_rises();
    } else {
        sclk_falls();
    }
}

static void set_sdio(bool level) {
    if (level != bus.sdio_level && !bus.cs && bus.sclk && bus.now - bus.sclk_rose < T_HOLD_WR_NS) {
        fail("tHOLD-WR: SCLK の立ち上がりから 250 ns 待たずに SDIO を変えた");
    }
    if (level != bus.sdio_level) {
        bus.sdio_changed = bus.now;
    }
    bus.sdio_level = level;
}

void gpio_write_pin(pin_t pin, bool level) {
    switch (pin) {
        case PAW3222_3WIRE_CS_PIN:
            if (level != bus.cs) {
                bus.cs = level;
                if (level) {
                    cs_rises();
                } else {
                    cs_falls();
                }
            }
            break;
        case PAW3222_3WIRE_SCLK_PIN:
            set_sclk(level);
            break;
        case PAW3222_3WIRE_SDIO_PIN:
            set_sdio(level);
            break;
        default:
            fail("知らないピンに書いた");
    }
}

void gpio_write_pin_high(pin_t pin) {
    gpio_write_pin(pin, true);
}

void gpio_write_pin_low(pin_t pin) {
    gpio_write_pin(pin, false);
}

void gpio_set_pin_output(pin_t pin) {
    if (pin == PAW3222_3WIRE_SDIO_PIN) {
        if (bus.sensor_drives || bus.now < bus.sensor_release) {
            fail("センサーが SDIO を出しているのにホストも出力にした");
        }
        bus.sdio_out = true;
    }
}

void gpio_set_pin_input_high(pin_t pin) {
    if (pin == PAW3222_3WIRE_SDIO_PIN) {
        bus.sdio_out = false;
    }
}

bool gpio_read_pin(pin_t pin) {
    switch (pin) {
        case PAW3222_3WIRE_SDIO_PIN:
            if (bus.sensor_drives) {
                return bus.sensor_bit;
            }
            return bus.sdio_out ? bus.sdio_level : true;
        case FAKE_MOTION_PIN:
            return pending_dx == 0 && pending_dy == 0;
        default:
            fail("知らないピンを読んだ");
            return false;
    }
}

void wait_us(uint32_t us) {
    bus.now += us * NS_PER_US;
}

void wait_ms(uint32_t ms) {
    bus.now += ms * NS_PER_MS;
}
