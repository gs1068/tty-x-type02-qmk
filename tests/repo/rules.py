"""リポジトリの規則の検査（task check）で共通に使うもの。"""

from __future__ import annotations

import re
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
KEYBOARD = ROOT / "keyboards" / "ttyx" / "type02"
PINS = KEYBOARD / "pins.h"
KEYMAPS = KEYBOARD / "keymaps"

BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.S)
LINE_COMMENT = re.compile(r"//[^\n]*")


def read(path: Path) -> str:
    return path.read_text(encoding="utf-8")


def code(path: Path) -> str:
    """コメントを除く。 規則はコメントの中の例に反応させない。"""
    return LINE_COMMENT.sub("", BLOCK_COMMENT.sub("", read(path)))


def tracked() -> list[Path]:
    """git に入っている（入る予定の）ファイル。 ディレクトリへのリンク（.claude/skills）は外す。"""
    out = subprocess.run(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard"],
        cwd=ROOT,
        capture_output=True,
        text=True,
        check=True,
    ).stdout.split()
    return [ROOT / f for f in out if (ROOT / f).is_file()]


def c_sources() -> list[Path]:
    return [p for p in tracked() if p.suffix in (".c", ".h")]
