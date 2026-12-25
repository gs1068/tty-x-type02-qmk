# 参加のしかた

TTY-X TYPE-02 のファームで気づいたことがあれば、Issue や PR で教えていただけると助かります。

## Issue

- [Issue の作成](https://github.com/gs1068/tty-x-type02-qmk/issues/new/choose) から、種類（ファームの不具合・要望）を選べます
- いただいた Issue にはすべて目を通しますが、お返事できないこともあります

## 手元で試してから PR を出す

macOS か Linux で、次のものを入れます。 Windows では WSL2 の中で同じ手順を使ってください（qmk_firmware へシンボリックリンクを張ります）。

| 道具 | 役目 | 入れ方 |
|---|---|---|
| [QMK CLI](https://docs.qmk.fm/newbs_getting_started) | ファームを組む・書く | `brew install qmk/qmk/qmk` のあと `qmk setup` |
| [Task](https://taskfile.dev/installation/) | 下のコマンドを呼び出す | `brew install go-task` |
| [uv](https://docs.astral.sh/uv/getting-started/installation/) | Python の道具 | `brew install uv` |

```sh
task setup        # 初回だけ（道具の確認と qmk_firmware へのリンク）
task check        # 整形・静的検査・型・リポジトリの規則
task test         # PAW3222 のドライバを PC の上で確かめる
task build        # ファームを組む（build/ に .uf2 が出る）
task build:dummy  # ピンが決まる前でも、仮のピンで組めるかを見る
```

書き方の決まりは [docs/conventions.md](../docs/conventions.md) に、組み方の詳しいことは [docs/development.md](../docs/development.md) にあります。
`task check` が決まりを全部確かめます（コミットの前にも同じものが走ります）。
GitHub Actions でも同じ検査が走るように用意してありますが、いまは止めてあります。 手元の `task check` と `task test` の結果を PR に書いていただけると助かります。

ブランチは `main` から切ります。 名前は自由です。 1 つの PR に 1 つの変更だと、確かめやすくて助かります。
PR は `task pr -- --title '…' --body-file <本文>` で作ると、タイトルを確かめてからドラフトで作ります。 確かめ終えたら「Ready for review」で Open にしてください。

PR のタイトルは `型(scope): 説明` です（例: `feat(keymap): 英数とかなを同時押しで切り替える`）。 説明は何語で書いてもかまいません。
main にはスカッシュで入り、このタイトルが件名とリリースノートの 1 行になります。 型の一覧は PR の雛形にあります。 PR の中のコミットの書き方は問いません。

## PR で直せない所

`keyboards/ttyx/type02/pins.h` のピンは、基板の設計データから写したものです。 ここが誤っているときは、PR ではなく Issue でお知らせください。

## AI を使って書く

AI に書いてもらった変更も、そのまま出していただいて大丈夫です。 使ったかどうかを知らせる必要もありません。

エージェントに作業させるときは、[AGENTS.md](../AGENTS.md) と `.agents/skills/` を読ませると、このリポジトリの決まりと手順が伝わります。
決まりは `task check` が確かめるので、通っていれば書き方で指摘することはありません。

## ライセンス

このリポジトリは QMK と同じ GPL-2.0-or-later です。 いただいた変更も同じライセンスで扱います。
