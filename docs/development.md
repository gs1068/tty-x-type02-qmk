# 開発者向けの資料

ファームの作りと、手元での組み方・書き方・確かめ方。 書き方の決まりは [conventions.md](conventions.md) をご覧ください。

## 構成

| 場所 | 中身 |
|---|---|
| `keyboards/ttyx/type02/keyboard.json` | 機能・USB・左右の分け方（全二重シリアル・USB を挿した側がマスター）・キーの並び |
| `keyboards/ttyx/type02/config.h` | `keyboard.json` に書けない設定。 ボールは右（`POINTING_DEVICE_RIGHT`） |
| `keyboards/ttyx/type02/pins.h` | 基板の配線で決まる値だけ。 埋めるまで `#error` で止まる |
| `keyboards/ttyx/type02/type02.c` | QMK のポインティングデバイスと `paw3222_3wire` をつなぐ |
| `keyboards/ttyx/type02/paw3222_3wire/` | PAW3222 を NCS・SCLK・SDIO 1 本で、GPIO から読み書きするドライバ |
| `keyboards/ttyx/type02/keymaps/default/` | 既定のキーマップ |
| `qmk.json` | 組む組み合わせ（External Userspace の決まりの形） |
| `tools/` | 組む・確かめる道具（`task` から呼ぶ） |
| `tests/repo/` | リポジトリの決まりの検査（`task check`）。 キーマップ（`test_keymap.py`）・設定（`test_config.py`）・定番から外れた所（`test_upstream.py`）・文書と CI（`test_conventions.py`・`test_github.py`） |
| `tests/paw3222/` | ドライバのテスト（`task test`） |

## 手元で組む

QMK の External Userspace は、キーマップは探すがキーボードの定義は探さない。
そこでシリーズのディレクトリ `keyboards/ttyx` を qmk_firmware の中へリンクする（`task setup` が張る）。 型は `keyboards/ttyx/type02` のようにこの下に並び、`-kb ttyx/type02` で組む。

```sh
ln -s "$PWD/keyboards/ttyx" "$(qmk env QMK_FIRMWARE)/keyboards/ttyx"
```

`task build` は `tools/build.py` を通して、次の環境で `qmk lint --strict` と `qmk compile` を回し、`build/` に UF2 を写す。

| | |
|---|---|
| `PATH` の先頭 | `/opt/homebrew/opt/arm-none-eabi-gcc@8/bin` と `/opt/homebrew/opt/arm-none-eabi-binutils/bin`（keg-only なので自分では `PATH` に入らない） |
| `QMK_USERSPACE` | このリポジトリ |
| 組む組み合わせ | `qmk.json` の `build_targets` |

**ピンが決まるまで `task build` は組まずに止まる。** `pins.h` の `#error` を見て、理由を出して終わる。
ドライバとキーマップが組めるかだけ見るときは `task build:dummy`。 qmk_firmware を指すリンクの束を一時ディレクトリに作り、
`pins.h` を `tools/dummy_pins.h` に差し替えた TTY-X TYPE-02 の写しで組む。 qmk_firmware には何も書かない。 UF2 は捨てる。

## 書く

`task flash` が `qmk flash build/ttyx_type02_default.uf2` を呼ぶ。 `RPI-RP2` のドライブが出るまで待って書く。 左右とも同じ UF2。

| 状態 | `RPI-RP2` の出し方 |
|---|---|
| まだ何も書いていない RP2040 | USB で挿すだけ |
| TTY-X TYPE-02 のファームが入っている | USB を挿した側で NUM レイヤーの `QK_BOOT`。 **入るのはマスター（USB を挿した側）だけ** |

## ドライバを確かめる

`task test` は `keyboards/ttyx/type02/paw3222_3wire/paw3222_3wire.c` を PC の `cc` でそのまま組み、偽の `gpio.h`・`wait.h` を通して
ピンの模型（`tests/paw3222/fake/fake_sensor.c`）につなぐ。 模型は SCLK の上げ下げを読んで PAW3222 のレジスタを読み書きし、次を見張る。

| 見張ること | 決まり |
|---|---|
| 電源のあと NCS を 1 ms Low | tNCSPU |
| NCS と SCLK の間合い | tNCS-LEAD・tNCS-LAG・tNCS-HI |
| SCLK の High と Low | 250 ns 以上 |
| 書くときの SDIO | 立ち上がりの 250 ns 前から 250 ns 後まで変えない |
| 読むとき | アドレスのあと 10 us 待つ・SDIO を放す・センサーが出しているあいだホストが出力にしない |
| 書き込み保護 | 0x09 より後ろのレジスタは 0x5A を書いたあいだだけ書ける |
| バンク | 0x7F でバンク 1 に切り替えた書き込みはバンク 0 に入らない |

テストは MOTION のピンを使う版と使わない版の両方で回る。 確かめていること:

- 起動: NCS を 1 ms 下げてから品番を読む・リセットは 1 回・書いた値が保護に止められない・終わると 12 ビット・既定の CPI・保護あり・バンク 0・センサーは眠れる。 品番が違えば諦める
- CPI を軸ごとの刻み（X 30・Y 29）に丸め、480〜4020 に収めること
- 12 ビットの移動量の符号（-2048〜2047）・読んだら消えること・起動前に溜まった分を捨てること
- HID のレポートを ±127 に収め、ボタンなどほかの欄を残すこと

## 罠

| 症状 | 原因 | 直し方 |
|---|---|---|
| `qmk compile -kb ttyx/type02` が「キーボードが無い」 | External Userspace はキーボードを探さない | `task setup`（リンクを張る） |
| `arm-none-eabi-gcc: command not found` | Homebrew の `arm-none-eabi-gcc@8` は keg-only | `task build` を使う（`PATH` を足す） |
| `pins.h: #error` | ピンが未定 | 基板の生成器の出力で埋める。 それまでは `task build:dummy` |
| `QK_BOOT` で右（左）が RPI-RP2 にならない | `QK_BOOT` はマスターだけを再起動する | 書きたい側に USB を挿し替えてから押す |
| `task check` の clang-format が手元の整形と合わない | clang-format は版ごとに整形が変わる | `task fmt`（`pyproject.toml` で固定した版で整形する） |
| ボールの右と左が逆に付く | `POINTING_DEVICE_RIGHT` は USB の有無でなく `SPLIT_HAND_PIN` で右を知る | `pins.h` の `SPLIT_HAND_PIN` を確かめる |

## まだ決まっていないこと

推測で埋めない。 基板が決まってから、設計リポジトリの値を写す。

- `keyboards/ttyx/type02/pins.h` の全部（マトリクス・ダイオードの向き・左右をつなぐ TX / RX・左右の判別・センサーの 3 本・LED の数珠つなぎの入力）
- LED の明るさの上限（`rgblight.max_brightness`）。 設計の LED は 1 個 15 mA（5 mA × 3 色）で、6 個の白の全点灯でも片側 90 mA
- 左右の判別を `SPLIT_HAND_PIN` にするか `EE_HANDS` にするか
- センサーの MOTION のピンを基板に引くか（`PAW3222_3WIRE_MOTION_PIN`）
- 外付けフラッシュの型（W25Q080 互換でなければ `RP2040_FLASH_*`）
- USB の VID / PID（`keyboard.json` はいま仮の `0xFEED` / `0x0000`）
- 基板に BOOTSEL のボタンを置くか
