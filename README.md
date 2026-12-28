<h1 align="center">TTY-X TYPE-02</h1>

<p align="center">
  <b>TTY-X</b> シリーズの 2 機種目 — 据え置きの有線分割キーボード。 右手の親指でトラックボール<br>
  A wired split keyboard with a thumb trackball, in a machined aluminum case
</p>

<p align="center">
  <a href="https://github.com/gs1068/tty-x-type02-qmk/actions/workflows/build.yml"><img src="https://github.com/gs1068/tty-x-type02-qmk/actions/workflows/build.yml/badge.svg" alt="Build"></a>
  <a href="https://github.com/gs1068/tty-x-type02-qmk/actions/workflows/test.yml"><img src="https://github.com/gs1068/tty-x-type02-qmk/actions/workflows/test.yml/badge.svg" alt="Test"></a>
  <a href="https://github.com/gs1068/tty-x-type02-qmk/actions/workflows/pages.yml"><img src="https://github.com/gs1068/tty-x-type02-qmk/actions/workflows/pages.yml/badge.svg" alt="Pages"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-GPL--2.0--or--later-blue.svg" alt="License: GPL-2.0-or-later"></a>
</p>

![TTY-X TYPE-02](guide/v1/docs/img/hero.jpg)

**TTY-X TYPE-02** は、机に据えて使う有線の分割キーボードのキットです。
44 キーの格子配列に、右手の親指で転がす 19 mm のトラックボールを載せ、QMK で動きます。
左右の内側の窓には、USB・RP2040 などの部品が並び、刻印した X カバー越しに見えます。

ケースはアルミの削り出しです。キットにはケースが入らず、付いてくるデータでお好きな業者に発注していただきます。
色は部品ごとに、左右別々に選べます。

## 色と刻印を試す

[![色と刻印のシミュレーター](guide/v1/docs/simulator/og.png)](https://gs1068.github.io/tty-x-type02-qmk/v1/simulator/)

**[シミュレーター](https://gs1068.github.io/tty-x-type02-qmk/v1/simulator/)** で、ケースの部品ごとの色・X カバーの刻印・キーキャップとボールの色・窓の LED を試せます。
選んだ内容は URL に入るので、そのまま共有できます。

## 始める

| | |
|---|---|
| 📖 組み立てる | **[ビルドガイド v1](https://gs1068.github.io/tty-x-type02-qmk/v1/)** |
| 🎨 色と刻印を決める | **[シミュレーター](https://gs1068.github.io/tty-x-type02-qmk/v1/simulator/)** |
| 🔩 ケースを発注する | **[ケースを発注する](https://gs1068.github.io/tty-x-type02-qmk/v1/case-order/)** |
| 💾 ファームを入れる | **[ファームを書き直す](https://gs1068.github.io/tty-x-type02-qmk/v1/firmware/)** |
| 🐛 不具合を知らせる | **[Issue](https://github.com/gs1068/tty-x-type02-qmk/issues/new/choose)**（[参加のしかた](.github/CONTRIBUTING.md)） |

### ビルドガイドの版

基板に刷ってある版（`ttyx_type02 rev1`）と同じ番号の版（v1）のガイドをお使いください。

- **v1** — [ビルドガイド](https://gs1068.github.io/tty-x-type02-qmk/v1/)（`guide/v1/`）

## キットに入るもの

| 入っている | ご自身で購入する |
|---|---|
| メイン基板（左右・表の部品は実装済み）・トラックボールケース・センサー基板・FFC のケーブルとコネクタ・アクリルパネル（左右）・ベアリング・ネジ | アルミのケース（データで発注）・ダイオード・ソケット・キースイッチ・キーキャップ・ボール・ケーブル |

詳しくは [用意するもの](https://gs1068.github.io/tty-x-type02-qmk/v1/parts/) をご覧ください。ご自身で購入したケースは保証の対象外です（[ご購入前に](https://gs1068.github.io/tty-x-type02-qmk/v1/terms/)）。

## 仕様

| | |
|---|---|
| キー数 / 配列 | **44** / 格子（オーソリニア）＋ 親指行 |
| キーピッチ | **17.0 mm** |
| MCU | **RP2040** ×2（左右とも基板に直付け） |
| スイッチ | Kailh Choc V2（ホットスワップ） |
| トラックボール | **19 mm・右手親指**。PAW3222 をセンサー基板に載せ、FFC でメイン基板へ |
| つなぎ方 | 有線。パソコンとは USB-C、左右は TRRS（全二重シリアル）。**USB を挿した側がマスター**（左右どちらでも） |
| LED | 窓に左右 6 個ずつ（色はファームで変えられる） |
| ケース | アルミの削り出し・アルマイト（ボトムケース・トップケース・プレート・X カバー・ボールリング） |
| ファーム | **QMK**（External Userspace） |

**ピンは基板から写しました。** `keyboards/ttyx/type02/pins.h` は設計の基板から写したもので、ファームはまだ実機で確かめていません。

## 手元で組む

```sh
task setup        # 初回だけ。 qmk・ツールチェーンの確認と、qmk_firmware へのリンク
task build        # build/ttyx_type02_default.uf2
task flash        # RPI-RP2 のドライブに書く
```

## ドキュメント

| | |
|---|---|
| [ビルドガイド](https://gs1068.github.io/tty-x-type02-qmk/v1/) | 組み立て・ケースの発注・書き込み・困ったとき（`guide/`） |
| [開発者向けの資料](docs/development.md) | 構成・手元での組み方・ドライバ・確かめ方 |
| [書き方の決まり](docs/conventions.md) | 一次情報の置き場所・C / Python / JS の書き方・PR とリリース |
| [参加のしかた](.github/CONTRIBUTING.md) | Issue と PR |
| [AGENTS.md](AGENTS.md) | 作業の手引き（AI のコーディングエージェントと開発者向け） |

## ディレクトリ

| | |
|---|---|
| `keyboards/ttyx/type02/` | キーボードの定義（設定・ピン・キーの並び）と既定のキーマップ |
| `keyboards/ttyx/type02/paw3222_3wire/` | トラックボールのセンサー（PAW3222）のドライバ |
| `tests/` | リポジトリの決まり・ドライバ・シミュレーターの試験 |
| `tools/` | 組む・確かめる・ガイドを撮る道具（`task` から呼ぶ） |
| `guide/` | ビルドガイド（MkDocs）とシミュレーター。 版ごとに `guide/v<N>/`（基板に刷ってある rev<N> と同じ番号） |
| `docs/` | 開発者向けの資料 |

## ライセンス

- このリポジトリのコード：GPL-2.0-or-later（[LICENSE](LICENSE)）
- ビルドガイド：MIT
- 組んだ `.uf2` には ChibiOS/RT（GPL-3.0）などが入るため、`.uf2` は GPL-3.0 で配ります（[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)）

<p align="center"><sub>Designed by <a href="https://x.com/karakuri_plus">KARAKURI +</a></sub></p>
