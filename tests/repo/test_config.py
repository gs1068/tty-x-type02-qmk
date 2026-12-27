"""config.h・pins.h・keyboard.json に書く設定の規則。"""

from __future__ import annotations

import re
from collections import Counter

from rules import KEYBOARD, PINS, code, read

DEFINE = re.compile(r"^\s*#\s*define\s+(\w+)", re.M)
CONFIG = KEYBOARD / "config.h"

CONFIG_ONLY = {
    "SERIAL_USART_FULL_DUPLEX": "keyboard.json に欄が無い",
    "SPLIT_POINTING_ENABLE": "keyboard.json に欄が無い",
    "POINTING_DEVICE_RIGHT": "keyboard.json に欄が無い",
}
"""config.h に書く設定（理由つき）。 足すときは keyboard.json に欄が無いことを QMK の
data/mappings/info_config.hjson で確かめる。"""

PIN_NAMES = re.compile(r"_PINS?(_RIGHT)?$|^DIODE_DIRECTION$")
"""pins.h に置く名前。 基板の配線で決まる値。"""


def test_config_hは一覧にある設定だけ() -> None:
    assert set(DEFINE.findall(code(CONFIG))) == set(CONFIG_ONLY)


def test_config_hはピンを読む() -> None:
    assert '#include "pins.h"' in read(CONFIG)


def test_pins_hにはピンだけを置く() -> None:
    """ピン以外の設定が混ざると、基板から写し直すときに消える。"""
    assert [n for n in DEFINE.findall(code(PINS)) if not PIN_NAMES.search(n)] == []


def test_同じ名前を2か所で決めない() -> None:
    names = Counter([*DEFINE.findall(code(CONFIG)), *DEFINE.findall(code(PINS))])
    assert [n for n, c in names.items() if c > 1] == []
