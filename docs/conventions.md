# 規約

このリポジトリでファームを書くときの決まり。 **守れているかは `task check` が確かめる**（中身は `.pre-commit-config.yaml`。 コミットの前と GitHub Actions の `Check` も同じ）。
検査で確かめられない決まりには「（目で見る）」と書いてある。

```sh
task check        # 機械で見る決まりを全部。push の前に通す
task fmt          # 整形し直す
task test         # PAW3222 のドライバを PC の上で確かめる
task build:dummy  # 仮のピンで qmk lint と qmk compile を通す
```

## 1. 一次情報を 1 か所に置く

**同じ値を 2 か所に書かない。** 片方だけ直してずれる。

| 何を | どこに | 読む側 |
|---|---|---|
| 組むファームの組み合わせ | `qmk.json` の `build_targets`（`qmk userspace-add` で足す） | `tools/build.py`・`qmk userspace-compile` |
| qmk_firmware の版 | `.github/workflows/build.yml` の `QMK_REF`（**コミットで固定**） | CI・`task setup` |
| ピン（基板の配線で決まる値） | `keyboards/ttyx/type02/pins.h` | `config.h` |
| 仮のピン | `tools/dummy_pins.h`（名前は `pins.h` と同じにする・検査） | `task build:dummy` |
| 機能・USB・左右の分け方・キーの並び | `keyboards/ttyx/type02/keyboard.json` | QMK |
| `keyboard.json` に書けない設定 | `keyboards/ttyx/type02/config.h`・`rules.mk` | QMK |
| レイヤー | キーマップの `enum layers` | キーマップ |

## 2. 直書きしない

- **レイヤーは名前で指す。** `MO(NUM)`。 番号を書かない（検査）
- **`keyboard.json` に書ける設定は `keyboard.json` に書く。** `rules.mk` に `*_ENABLE` を書かない（検査・`qmk lint`）
- **`config.h` は `keyboard.json` に欄が無い設定だけ。** 書いてよい名前は `tests/repo/test_config.py` の一覧（理由つき）。 `pins.h` にはピンだけを置く（検査）
- **キーマップのレイヤーは `enum layers` と同じ順に、どのレイヤーもキーの数だけ書く。** どこかに `QK_BOOT` を残す（`task flash` の入り口・検査）
- **LED の数は左右に分けて書く。** `rgblight.led_count` は `split_count` の和（検査）
- **キーの並び・マトリクス・LED の数は基板と同じ。** 設計リポジトリの検査が、隣にあるこのリポジトリの `keyboard.json` と突き合わせる
- **C の数は名前を付けた定数にする。** レジスタの番地・時間・大きさは `#define` か `static const`（目で見る）
- **Python の数も名前を付ける。** ruff の `PLR2004`（マジックナンバー）が落とす。 テストの期待値だけは直に書いてよい

## 3. 原因の側で直す

**合わないものを、見えている側で打ち消さない。**

- ボールの向きが逆なら、`config.h` の `POINTING_DEVICE_INVERT_X` / `POINTING_DEVICE_ROTATION_*` で直す。 ドライバの中で符号を反転する、キーマップで打ち消す、をしない（目で見る）
- 設定が効かないなら、効かない理由を突き止める。 警告を消すために設定を消さない

### 定番から外れない

**足す前に、QMK に同じ働きが無いかを調べる。** あればそれを使う。 自分で書かない（目で見る）。
外れたものは、理由をここに書く。 自分で書いたドライバがこの表に無いと落ちる。 QMK の内側のヘッダ・マイコンを直に触るヘッダ・
キーボードの側の `*_user`・使わなくなった名前は `tests/repo/test_upstream.py` の一覧にあるものだけ（検査）。

| 外れたもの | 理由 | いつ外せるか |
|---|---|---|
| `keyboards/ttyx/type02/paw3222_3wire/`（`POINTING_DEVICE_DRIVER = custom`） | QMK の `paw3222` はハードウェア SPI で MOSI と MISO を両方 SDIO につなぐ。 TTY-X の基板は SDIO 1 本 | QMK の PAW3222 が 3 線に対応したら |

## 4. C（`keyboards/`・`tests/paw3222/fake/`）

- **整形は clang-format**（QMK と同じ `.clang-format`。 版は `pyproject.toml` で固定）。 手で揃えない（検査）。 表やキーマップの並びは `// clang-format off` で囲む
- 1 つの部品に 1 つのディレクトリ。 ドライバは `keyboards/ttyx/type02/<名前>/` に置き、`rules.mk` の `SRC` で足す
- **ハードウェアに頼らない部分は `tests/` で PC の上で確かめる。** ドライバは偽の `gpio.h`・`wait.h` とピンの模型（`tests/paw3222/fake/`）につないで、時間の決まりまで見る
- 関数は短く、名前で役目が分かるようにする。 分岐の数（循環的複雑度）10 まで・50 行まで・引数 6 つまで（検査・lizard）。 ファイルは 500 行まで（検査）。 コメントは §8
- ヘッダは `#pragma once`（検査）
- QMK の関数を使うときは、`QMK_REF` の版のヘッダで名前を確かめる

## 5. Python（`tools/`・`tests/`）

- **ruff（lint と整形）と mypy（strict）を通す**（検査）。 設定は `pyproject.toml`
- 複雑さ（10 まで）・無効にしたコード・使っていないコード・重複も落ちる（検査・ruff の `C90` と `ERA`・vulture・pylint）
- 依存は `pyproject.toml` に書く。 `uv run --with` で足さない（検査）
- `tools/build.py` は CI の素の Python でも動かす。 標準ライブラリだけで書く

## 5.5 ガイドの JS（`guide/v1/docs/simulator/js/`）

- 関数の分岐 10・50 行・引数 6 つまで（検査・lizard）。 ファイルは 500 行まで、コメントは §8 と同じ（検査）
- 画面に頼らない部分（共有の符号 `codec.js`）は `tests/simulator/` で Node の上で確かめる（検査・`task test:sim`）
- 数には名前を付ける（目で見る）。 three.js などは CDN の版を `index.html` の importmap で固定する

## 6. 依存を上げる

- `QMK_REF` は**コミットで固定**する（検査）。 枝の名前で指さない
- 上げたら `task build:dummy`・`task test`・実機での確認（キー・ボール・左右どちらに挿してもマスターになるか）を通す

## 7. 確かめ方

- ドライバのテストは毎回まっさらから組む（`tests/paw3222/conftest.py` が一時ディレクトリで組む）
- 模型（`tests/paw3222/fake/fake_sensor.c`）の時間の決まりはデータシートの最小値。 模型を緩めてテストを通さない

**「組めた」は「動く」ではない。** 機能を足したら、その機能を実機で 1 回使って確かめる。
確かめる手順は、変更と一緒に書いて渡す。

## 8. コメントと文書

- **個人名を書かない。** 参照が要るときはリポジトリやキーボードの名前で書く（検査）
- **コメントはできるだけ書かない。** 名前と構成で伝える。 残すのは、消すと次の人が壊す制約だけ。 1 つにつき 1 行で、経緯・表・強調は書かない。 3 行以上は続けない（検査。 著作権の表示は別）
- **文書に書く場所は `` ` `` で囲む。** 実在するかを確かめる（検査）。 ほかのリポジトリの場所は、前に「QMK の」「設計リポジトリの」と書く

## 9. 変更の出し方

**main へは PR のスカッシュでしか入らない**（`.github/settings/` を `task repo:settings` で当てる。 非公開で無料のあいだは ruleset が使えない）。
手順は `.agents/skills/pull-request/SKILL.md`。

- **PR のタイトルが main の件名とリリースノートの 1 行になる。** `型(scope): 説明`（`pr.yml` の「タイトル」の検査）。
  型は Conventional Commits。 説明の言葉は問わない
- **PR の中の 1 つずつのコミットは消える。** 書き方は問わない
- **PR はドラフトで作る**（`task pr`）。 ドラフトでは CI が走らない
- 本文は `.github/pull_request_template.md` の見出しを残して埋める（「本文」の検査）
- Dependabot の PR は、タイトル・本文・ラベルの検査の対象から外してある。 タイトルは `ci: bump …` の形で出る（`.github/dependabot.yml`）

### ブランチ

GitHub Flow。 長く残るブランチは `main` だけ。 作業のブランチは `main` から切り、1 つの PR に 1 つの変更。 名前は問わない（迷ったら `型/短い説明`）。

## 10. リリース

**人がするのは、下書きの Release を Publish することだけ。** ラベル・版の番号・ノート・タグ・`.uf2` の添付は自動。

```
PR（タイトルの型でラベルが付く）→ main にスカッシュ → Release の下書きが書き直される
  → GitHub の Releases で下書きを Publish（タグもここで作られる）→ .uf2 とライセンスが添付される
```

| タイトル | ラベル | 版 | ノート |
|---|---|---|---|
| 型の後ろに `!` | `breaking` | major | 先頭に出す（焼き直したあとに作業が要る） |
| `…(keymap):`（`keyboards/ttyx/type02/keymaps/` を触ったら必須） | `keymap` | minor | |
| `feat` / `perf` | `enhancement` | minor | |
| `fix` | `bug` | patch | |
| `docs` | `documentation` | patch | |
| `refactor` / `test` / `build` / `ci` / `chore` | `chore` | patch | 出さない |

対応は `tools/pr_label.py`、ノートは `.github/release-drafter.yml`、添付は `.github/workflows/release.yml`。

## 11. ライセンス

- 自分で書いた C には `SPDX-License-Identifier: GPL-2.0-or-later` を付ける（検査）
- ファームに入る第三者のものは `THIRD_PARTY_NOTICES.md` に載せ、全文を `LICENSES/` に置く。 ChibiOS/RT が GPL-3.0 なので、`.uf2` は GPL-3.0 で配る
