"""PAW3222 の 3 線ドライバを、データシートの時間の決まりを見張る模型の上で動かす。

模型が見つけた違反は、どのテストでも後片付けで落とす（conftest の bench）。
"""

from __future__ import annotations

import pytest
from conftest import Bench, MouseReport

PRODUCT_ID1 = 0x00
OPERATION_MODE = 0x05
CONFIGURATION = 0x06
WRITE_PROTECT = 0x09
CPI_X = 0x0D
CPI_Y = 0x0E
MOUSE_OPTION = 0x19
BANK = 0x7F

SLEEP_BITS = 0x18
XY_12BIT = 0x04
CONFIGURATION_DEFAULT = 0x11


def test_NCSを1ms下げてから品番を読む(bench: Bench) -> None:
    assert bench.init()
    first = bench.log()[0]
    assert (first.op, first.addr) == ("R", PRODUCT_ID1)
    assert first.t_us >= 1000


def test_品番が違えば諦めて偽を返す(bench: Bench) -> None:
    bench.set_default(0, PRODUCT_ID1, 0x00)
    assert not bench.init()
    assert [o.op for o in bench.log()] == ["R"] * 10
    assert bench.resets() == 0


def test_起動でセンサーを1度だけリセットする(ready: Bench) -> None:
    assert ready.resets() == 1


def test_起動で書いた値は保護に止められず全部効く(ready: Bench) -> None:
    writes = [o for o in ready.log() if o.op == "W"]
    assert writes
    assert [o for o in writes if not o.applied] == []


def test_起動のあとは12ビット_既定のCPI_保護あり_バンク0(ready: Bench) -> None:
    assert ready.reg(MOUSE_OPTION) & XY_12BIT
    assert (ready.reg(CPI_X), ready.reg(CPI_Y)) == (32, 33)
    assert ready.get_cpi() == 960
    assert ready.reg(WRITE_PROTECT) == 0x00
    assert ready.reg(BANK) == 0x00


def test_バンク1の設定でバンク0の構成レジスタを書き換えない(ready: Bench) -> None:
    assert any(o.op == "W" and o.bank == 1 for o in ready.log())
    assert ready.reg(CONFIGURATION) == CONFIGURATION_DEFAULT


def test_既定では止まるとセンサーが眠る(ready: Bench) -> None:
    assert ready.reg(OPERATION_MODE) & SLEEP_BITS == SLEEP_BITS


def test_起こしたままにも戻すこともできる(ready: Bench) -> None:
    assert ready.force_awake(True)
    assert ready.reg(OPERATION_MODE) & SLEEP_BITS == 0
    assert ready.force_awake(False)
    assert ready.reg(OPERATION_MODE) & SLEEP_BITS == SLEEP_BITS


@pytest.mark.parametrize(
    ("cpi", "x", "y"),
    [
        (960, 32, 33),
        (945, 32, 33),
        (1000, 33, 34),
        (480, 16, 17),
        (4020, 134, 139),
        (0, 16, 17),
        (100, 16, 17),
        (4021, 134, 139),
        (65535, 134, 139),
    ],
)
def test_CPIは軸ごとの刻みに丸め_推奨の範囲に収める(ready: Bench, cpi: int, x: int, y: int) -> None:
    ready.set_cpi(cpi)
    assert (ready.reg(CPI_X), ready.reg(CPI_Y)) == (x, y)
    assert ready.get_cpi() == x * 30
    assert ready.reg(WRITE_PROTECT) == 0x00


@pytest.mark.parametrize(
    ("dx", "dy"),
    [(1, -1), (127, -128), (128, -129), (255, 256), (2047, -2048), (-1, 0), (0, 300)],
)
def test_12ビットの移動量を符号付きで読む(ready: Bench, dx: int, dy: int) -> None:
    ready.move(dx, dy)
    assert ready.read_motion() == (dx, dy)
    assert ready.read_motion() == (0, 0)


def test_動いていなければ移動量を読まない(ready: Bench) -> None:
    before = len(ready.log())
    assert ready.read_motion() == (0, 0)
    reads = len(ready.log()) - before
    assert reads == (0 if ready.motion_pin else 1)


def test_レポートはHIDの範囲に収めてほかの欄は残す(ready: Bench) -> None:
    ready.move(300, -300)
    report = ready.get_report(MouseReport(buttons=1, x=0, y=0, v=2, h=3))
    assert (report.buttons, report.x, report.y, report.v, report.h) == (1, 127, -127, 2, 3)


def test_動いていなければレポートの移動量を変えない(ready: Bench) -> None:
    report = ready.get_report(MouseReport(buttons=0, x=5, y=-5, v=0, h=0))
    assert (report.x, report.y) == (5, -5)


def test_読み続けても通信の決まりを破らない(ready: Bench) -> None:
    for i in range(50):
        ready.move(i, -i)
        assert ready.read_motion() == (i, -i)


def test_起動の前に溜まった移動量は捨てる(bench: Bench) -> None:
    bench.move(40, -40)
    assert bench.init()
    assert bench.read_motion() == (0, 0)
