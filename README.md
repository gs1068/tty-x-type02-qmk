# tty-x-type02-qmk

TTY-X TYPE-02 のファームウェア。 [QMK](https://qmk.fm/) の External Userspace。

有線の分割キーボード。 左右とも RP2040 を基板に直付けし、TRRS の全二重シリアルでつなぐ。 USB を挿した側がマスターになる（左右どちらでも）。
右に 19 mm のトラックボール（PAW3222）。

**ピンは基板待ち。** `keyboards/ttyx/type02/pins.h` を埋めるまで `task build` は組まずに止まる。 それまでは `task build:dummy` で組めるかを見る。

## 組む

```sh
task setup        # 初回だけ。 qmk・ツールチェーンの確認と、qmk_firmware へのリンク
task build        # build/ttyx_type02_default.uf2
task flash        # RPI-RP2 のドライブに書く
```

組み方の詳しいことは [docs/development.md](docs/development.md)、書き方の決まりは [docs/conventions.md](docs/conventions.md)、参加のしかたは [CONTRIBUTING](.github/CONTRIBUTING.md)。

## ライセンス

GPL-2.0-or-later（[LICENSE](LICENSE)）。 組んだ `.uf2` には ChibiOS/RT（GPL-3.0）などが入るため、`.uf2` は GPL-3.0 で配る（[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）。
