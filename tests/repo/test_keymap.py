"""キーマップと keyboard.json のキーの並び・LED の規則。"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Any

import pytest
from rules import KEYBOARD, KEYMAPS, PINS, code, read

KEYMAP_FILES = sorted(KEYMAPS.glob("*/keymap.c"))
ENUM_LAYERS = re.compile(r"enum\s+layers\s*\{([^}]*)\}")
LAYER_START = re.compile(r"\[(\w+)\]\s*=\s*LAYOUT\(")


def info() -> dict[str, Any]:
    data: dict[str, Any] = json.loads(read(KEYBOARD / "keyboard.json"))
    return data


def layout() -> list[dict[str, Any]]:
    keys: list[dict[str, Any]] = info()["layouts"]["LAYOUT"]["layout"]
    return keys


def _args(text: str, start: int) -> list[str]:
    """`LAYOUT(` の直後から対応する `)` までを、外側のカンマで分ける。"""
    depth, item, out = 0, "", []
    for ch in text[start:]:
        if ch == "(":
            depth += 1
        elif ch == ")":
            if depth == 0:
                break
            depth -= 1
        if ch == "," and depth == 0:
            out.append(item.strip())
            item = ""
        else:
            item += ch
    out.append(item.strip())
    return [a for a in out if a]


def layers(keymap: Path) -> dict[str, list[str]]:
    text = code(keymap)
    return {m[1]: _args(text, m.end()) for m in LAYER_START.finditer(text)}


@pytest.mark.parametrize("keymap", KEYMAP_FILES, ids=lambda p: p.parent.name)
def test_レイヤーの並びがenumと同じ(keymap: Path) -> None:
    """ずれると、MO(NUM) が別のレイヤーに入る。"""
    enum = ENUM_LAYERS.search(code(keymap))
    assert enum, "enum layers で名前を付ける"
    names = [n.split("=")[0].strip() for n in enum[1].split(",") if n.strip()]
    assert list(layers(keymap)) == names


@pytest.mark.parametrize("keymap", KEYMAP_FILES, ids=lambda p: p.parent.name)
def test_どのレイヤーもキーの数だけ書く(keymap: Path) -> None:
    """LAYOUT の引数の数は qmk compile でも止まるが、どのレイヤーの何個目かを先に出す。"""
    want = len(layout())
    got = {name: len(keys) for name, keys in layers(keymap).items()}
    assert got == dict.fromkeys(got, want)


@pytest.mark.parametrize("keymap", KEYMAP_FILES, ids=lambda p: p.parent.name)
def test_書き込みに入るキーがある(keymap: Path) -> None:
    """docs/development.md の「書く」は QK_BOOT で RPI-RP2 を出す。 無いと別の手段が要る。"""
    assert any("QK_BOOT" in keys for keys in layers(keymap).values())


def test_キーの位置はマトリクスの中で重ならない() -> None:
    size = info()["matrix_size"]
    places = [tuple(k["matrix"]) for k in layout()]
    assert len(set(places)) == len(places)
    assert all(0 <= r < size["rows"] and 0 <= c < size["cols"] for r, c in places)


def test_LEDの数は左右に分けた数の和() -> None:
    light = info().get("rgblight")
    if not light:
        pytest.skip("LED を使わない")
    split = light.get("split_count")
    assert split, "分割なので split_count で左右の数を書く（右に流す数が決まらない）"
    assert sum(split) == light["led_count"]


def test_LEDを使うなら信号の足を決める() -> None:
    if not info().get("features", {}).get("rgblight"):
        pytest.skip("LED を使わない")
    assert re.search(r"^\s*#\s*define\s+WS2812_DI_PIN\b", read(PINS), re.M)
