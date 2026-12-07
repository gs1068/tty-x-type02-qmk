# komainu

有線の分割キーボード。 左右とも RP2040 を基板に直付けし、TRRS の全二重シリアルでつなぐ。 右に 19 mm のトラックボール（PAW3222）。

* USB を挿した側がマスターになる（左右どちらでも）
* 基板の配線で決まる値は [pins.h](pins.h) に集めてある。 埋めるまでビルドは止まる
* ボールのセンサーは [paw3222_3wire](paw3222_3wire/)（NCS・SCLK・SDIO 1 本をビットバンギング）

## ビルド

External Userspace はキーマップしか探さないので、キーボードの定義は qmk_firmware へリンクする。

    ln -s "$PWD/keyboards/komainu" "$(qmk env QMK_FIRMWARE)/keyboards/komainu"
    qmk compile -kb komainu -km default
