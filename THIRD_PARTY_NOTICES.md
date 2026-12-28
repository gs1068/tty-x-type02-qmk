# Third-party notices

The firmware files (`.uf2`) built from this repository contain the software below.
The full license texts are in [`LICENSES/`](LICENSES/) and [`LICENSE`](LICENSE).
ChibiOS/RT is GPL-3.0 only, so the firmware as a whole is distributed under GPL-3.0.

TTY-X TYPE-02 のファームウェア（`.uf2`）には、次のソフトウェアが含まれます。 ライセンスの全文は `LICENSES/` と `LICENSE` にあります。
ChibiOS/RT が GPL-3.0 のため、ファーム全体は GPL-3.0 で配ります。

## Firmware

| Component | License | Copyright | Text |
|---|---|---|---|
| TTY-X keyboard, keymap and PAW3222 3-wire driver (`keyboards/ttyx/type02/`) | GPL-2.0-or-later | (c) 2026 KARAKURI + | `LICENSE` |
| QMK Firmware (qmk/qmk_firmware) | GPL-2.0-or-later | (c) QMK contributors | `LICENSE` |
| ChibiOS/RT kernel (lib/chibios) | GPL-3.0 | (c) 2006-2026 Giovanni Di Sirio | `LICENSES/GPL-3.0.txt` |
| ChibiOS/HAL (lib/chibios) | Apache-2.0 | (c) 2006-2026 Giovanni Di Sirio | `LICENSES/Apache-2.0.txt` |
| ChibiOS-Contrib RP2040 port (lib/chibios-contrib) | Apache-2.0 | (c) Giovanni Di Sirio and ChibiOS-Contrib contributors | `LICENSES/Apache-2.0.txt` |
| Raspberry Pi Pico SDK, parts (lib/pico-sdk) | BSD-3-Clause | (c) 2020 Raspberry Pi (Trading) Ltd. | `LICENSES/BSD-3-Clause-pico-sdk.txt` |
| printf (lib/printf) | MIT | (c) 2014 Marco Paland, (c) 2021 Eyal Rozenberg | `LICENSES/MIT-printf.txt` |
| FNV hash (lib/fnv) | Public domain | Landon Curt Noll and others | - |
| newlib-nano C library (`libc_nano.a`, `libm.a` of the toolchain) | BSD-style, per file | (c) Red Hat, Inc. and others | `LICENSES/COPYING.NEWLIB` |
| libgcc (toolchain) | GPL-3.0 with GCC Runtime Library Exception 3.1 | (c) Free Software Foundation, Inc. | `LICENSES/GPL-3.0.txt`, `LICENSES/GCC-exception-3.1.txt` |

## Source code

The corresponding source is this repository and qmk/qmk_firmware at the commit pinned in
[`.github/workflows/build.yml`](.github/workflows/build.yml) (`QMK_REF`), with its submodules.

対応するソースは、このリポジトリと、`.github/workflows/build.yml` の `QMK_REF` で固定した qmk/qmk_firmware（サブモジュールを含む）です。
