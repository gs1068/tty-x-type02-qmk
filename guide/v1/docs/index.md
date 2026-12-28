# TTY-X TYPE-02 ビルドガイド

![TTY-X TYPE-02](img/hero.jpg)

**TTY-X TYPE-02** は、据え置きの有線の分割キーボードのキットです。
44 キー・17 mm のキーの間隔・Choc V2・右手のトラックボール（19 mm）で、左右は TRRS のケーブルでつなぎます。
左右の内側の中央の窓に並ぶ USB・RP2040 などの部品が、X カバー越しに見えます。

!!! tip "はじめに"
    先に [安全のために](safety.md) と [ご購入前に（保証と責任の範囲）](terms.md) をご覧ください。
    はんだ付けが初めての方は [はんだ付けの基本](soldering.md) を、分からない言葉は [用語](glossary.md) をご覧ください。

## ケースはご自身で頼みます

キットに入るのは、基板・トラックボールケース・アクリルパネル・ベアリング・ネジです。
アルミのケースは、キットに付くデータで JLCCNC にご自身で頼みます。色は部品ごとに、左右別々に選べます。

色と刻印は [シミュレーター](simulator.md) で試せます。

## 組み立ての順番

左右とも同じ順で進めます。

| 章 | すること |
|---|---|
| 0 | [用意するもの](parts.md) をそろえる |
| 1 | [ケースを頼む](case-order.md)。届くまでに日数がかかるので、先に頼みます |
| 2 | [ダイオードとソケットを付ける](diodes.md) |
| 3 | [トラックボールケースとセンサー基板（右）](trackball.md) |
| 4 | [ケースに入れる前の確認](precheck.md)：ファームを書き、キーとボールを確かめる |
| 5 | [ケースに組む](case.md) |
| — | [パソコンとつなぐ](connect.md) |

ファームの更新は [ファームを書き直す](firmware.md) にあります。困ったときは [困ったとき](trouble.md) をご覧ください。

!!! warning "TRRS のケーブル"
    TRRS のケーブルは、USB を抜いてから抜き挿しします。

## ライセンス

- ファーム：GPL-3.0（[THIRD_PARTY_NOTICES](https://github.com/gs1068/tty-x-type02-qmk/blob/main/THIRD_PARTY_NOTICES.md)）
- このガイド：MIT

## 作者

KARAKURI +（[note](https://note.com/karakuri_plus) ／ [X](https://x.com/karakuri_plus)）
