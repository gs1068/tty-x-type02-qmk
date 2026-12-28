"""QMK の定番から外れる書き方を、理由つきの一覧（docs/conventions.md と下の表）だけに留める。"""

from __future__ import annotations

import re
from pathlib import Path

import pytest
from rules import KEYBOARD, KEYMAPS, ROOT, c_sources, code, read, tracked

CONVENTIONS = ROOT / "docs" / "conventions.md"
CUSTOM_DRIVER = re.compile(r"^\s*(\w+_DRIVER)\s*=\s*custom\s*$", re.M)
SRC_DIR = re.compile(r"^\s*SRC\s*\+=\s*(\w+)/", re.M)
INCLUDE = re.compile(r'#include\s+[<"]([^>"]+)[>"]')

QMK_INTERNAL = {
    "pointing_device_internal.h": "QMK の決まりのドライバと同じ pd_dprintf でログを出す",
}
"""QMK の中の、キーボードから読む想定でないヘッダ。"""

SOC_HEADERS = re.compile(r"^(hardware/|hal_|RP2040\.h|ch\.h$|pico/)")
"""RP2040・ChibiOS を直に触るヘッダ。 使うなら下の表に理由を書く。"""
SOC_ALLOWED: dict[str, str] = {}

BANNED = {
    "RGB_DI_PIN": "WS2812_DI_PIN（QMK で無効になった名前）",
    "RGBLED_NUM": "keyboard.json の rgblight.led_count",
    "RGBLED_SPLIT": "keyboard.json の rgblight.split_count",
    "KC_MS_BTN": "MS_BTN1 など（QMK 0.27 で改名）",
    "RGB_TOG": "UG_TOGG（QMK 0.27 で改名）",
    "SOFT_SERIAL_PIN": "左右は全二重（SERIAL_USART_TX_PIN・SERIAL_USART_RX_PIN）",
}
"""戻すと、組めても黙って効かない・警告で止まる名前。"""


def keyboard_c() -> list[Path]:
    """キーマップの外（キーボードの側）の C。"""
    return [p for p in c_sources() if KEYBOARD in p.parents and KEYMAPS not in p.parents]


def test_自分で書いたドライバはconventionsの外れたものの表にある() -> None:
    rules = read(KEYBOARD / "rules.mk")
    table = read(CONVENTIONS)
    drivers = CUSTOM_DRIVER.findall(rules)
    dirs = SRC_DIR.findall(rules)
    assert drivers and dirs
    assert [d for d in drivers if f"`{d} = custom`" not in table] == []
    assert [d for d in dirs if f"`keyboards/ttyx/type02/{d}/`" not in table] == []


def test_QMKの内側のヘッダは一覧にあるものだけ() -> None:
    internal = {
        h
        for p in c_sources()
        for h in INCLUDE.findall(read(p))
        if h.endswith("_internal.h") or "../" in h
    }
    assert internal == set(QMK_INTERNAL)


def test_マイコンを直に触るのは一覧にあるものだけ() -> None:
    used = {h for p in c_sources() for h in INCLUDE.findall(read(p)) if SOC_HEADERS.search(h)}
    assert used == set(SOC_ALLOWED)


USER_HOOK = re.compile(r"^\s*[\w\s\*]+\b(\w+_user)\s*\([^;]*\)\s*\{", re.M)


def test_キーボードの側は_kbで差し込み_userはキーマップに残す() -> None:
    """キーボードの C で `*_user` を決めると、キーマップが同じ名前を使えなくなる。"""
    hits = {f"{p.relative_to(ROOT)}:{n}" for p in keyboard_c() for n in USER_HOOK.findall(code(p))}
    assert hits == set()


def _text_files() -> list[Path]:
    me = Path(__file__).resolve()
    skip = (".md", ".png", ".jpg", ".uf2", ".glb")
    return [p for p in tracked() if p.resolve() != me and not p.name.endswith(skip)]


@pytest.mark.parametrize("name", sorted(BANNED))
def test_使わなくなった名前を戻さない(name: str) -> None:
    hits = [str(p.relative_to(ROOT)) for p in _text_files() if name in read(p)]
    assert not hits, f"{name}: {BANNED[name]}（{', '.join(hits)}）"
