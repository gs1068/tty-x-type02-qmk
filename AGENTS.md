# AGENTS.md

AI のコーディングエージェント（ツールは問わない）と、人の開発者に向けた作業の手引き。

**TTY-X TYPE-02 のファームウェア。** QMK の External Userspace。 有線の分割（左右とも RP2040・全二重シリアル・USB を挿した側がマスター）。 右に PAW3222 のトラックボール。

基板・ケース・仕様は設計リポジトリ（プライベート）にある。**ここには入れない。**

## 入口

```sh
task setup           # 道具の確認と qmk_firmware へのリンク（初回）
task check           # 機械で見る決まりを全部（.pre-commit-config.yaml）。 通らない変更は渡さない
task check:changed   # 変えたファイルだけ。 作業を終える前に回す
task fmt             # 整形
task test            # PAW3222 のドライバを PC の上で、ピンの模型につないで確かめる
task build           # qmk.json の組み合わせを組む。 pins.h が未定のあいだは止まる
task build:dummy     # 仮のピンで組めるかだけ見る
task flash           # RPI-RP2 に書く
task pr -- --title '型(scope): 説明' --body-file <本文>   # PR は必ずドラフト
```

**足す前に、QMK に同じ働きが無いかを調べる。** あればそれを使う（`docs/conventions.md` の §3）。

決まりは `docs/conventions.md`、組み方は `docs/development.md`、手順は `.agents/skills/`（変更を出す: `pull-request`・焼く: `flash`）。

## 機械では止まらないこと

1. **`keyboards/ttyx/type02/pins.h` を推測で埋めない。** 基板の配線で決まる値はこのファイルだけに置き、設計リポジトリの基板の生成器から写す。 埋めるまでビルドは `#error` で止まる。 ドライバやキーマップを確かめたいときは `task build:dummy`
2. **qmk_firmware の版を勝手に上げない。** CI は `.github/workflows/build.yml` の `QMK_REF` で組む。 上げるときはそこを変え、手元の qmk_firmware も揃えて `task build:dummy`・`task test` を通す
3. **「組めた」は「動く」ではない。** 機能を足したら実機で 1 回使って確かめ、確かめる手順を PR の本文に書く
4. **GitHub Actions はいま止めてある。** 有効にしない。 push の前に手元で `task check`・`task test`・`task build:dummy` を通す

## 詳しい資料

構成と、過去に踏んだ罠は `docs/development.md`。 **組めない・動かないときは、先に罠の表を引く。**

## まだ決まっていないこと

`docs/development.md` の同じ見出しにある。 **推測で埋めない。**
