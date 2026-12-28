"""docs/conventions.md に文で書いた決まりのうち、ファイルを読めば確かめられるもの。"""

from __future__ import annotations

import ast
import re
from pathlib import Path

import pytest
from rules import KEYBOARD, KEYMAPS, PINS, ROOT, c_sources, code, read, tracked

DOCS = sorted(
    [
        ROOT / "AGENTS.md",
        ROOT / "README.md",
        ROOT / "THIRD_PARTY_NOTICES.md",
        ROOT / ".github" / "CONTRIBUTING.md",
        *(ROOT / "docs").glob("*.md"),
        *(ROOT / ".agents" / "skills").glob("*/SKILL.md"),
    ]
)
QUOTED = re.compile(r"(?<!設計リポジトリ )(?<!設計リポジトリの )(?<!QMK の )`([^`\s]+)`")
"""前に持ち主を書いた、ほかのリポジトリの場所は引き当てない。"""
PLACE = re.compile(
    r"^(?:\.agents|\.claude|\.github|LICENSES|docs|keyboards|tests|tools)/[\w./*,-]+$"
)
NOT_TRACKED = ("build/",)


@pytest.mark.parametrize("doc", DOCS, ids=lambda p: str(p.relative_to(ROOT)))
def test_文書に書いた場所が実在する(doc: Path) -> None:
    places = {p.rstrip(".,") for p in QUOTED.findall(read(doc)) if PLACE.match(p)}
    missing = sorted(
        p for p in places if not p.startswith(NOT_TRACKED) and not any(ROOT.glob(p.rstrip("/")))
    )
    assert not missing, missing


UV_WITH = re.compile(r"\buv\s+run\b[^\n]*\s--with\b")


def test_依存をuv_runのwithで足さない() -> None:
    runners = [
        ROOT / "Taskfile.yml",
        *(ROOT / ".github" / "workflows").glob("*.yml"),
        *(ROOT / "tools").glob("*.py"),
    ]
    assert not [str(p.relative_to(ROOT)) for p in runners if UV_WITH.search(read(p))]


COMMENT_RUN_MAX = 2
DOCSTRING_MAX = 6
C_LIKE = (".c", ".h", ".js", ".mjs")
HASH_LIKE = (".py", ".mk", ".yml", ".yaml", ".toml")
LONG_ALLOWED = ("Copyright", "SPDX")
"""著作権とライセンスの表示は続けてよい。"""


def comment_runs(path: Path) -> list[list[str]]:
    c_like = path.name.endswith(C_LIKE)
    runs: list[list[str]] = [[]]
    in_block = False
    for line in read(path).splitlines():
        s = line.strip()
        if c_like:
            is_comment = in_block or s.startswith(("/*", "//"))
            if s.startswith("/*") or in_block:
                in_block = "*/" not in s
        else:
            is_comment = s.startswith("#") and not s.startswith("#!")
        if is_comment:
            runs[-1].append(s)
        elif runs[-1]:
            runs.append([])
    return [r for r in runs if r]


def test_コメントは長く続けない() -> None:
    long = [
        f"{path.relative_to(ROOT)}: {run[0]}"
        for path in tracked()
        if path.name.endswith(C_LIKE + HASH_LIKE) and not path.is_relative_to(ROOT / "LICENSES")
        for run in comment_runs(path)
        if len(run) > COMMENT_RUN_MAX and not any(k in line for line in run for k in LONG_ALLOWED)
    ]
    assert not long, long


def test_docstringは長く書かない() -> None:
    long = []
    for path in tracked():
        if path.suffix != ".py":
            continue
        for node in ast.walk(ast.parse(read(path))):
            if not isinstance(node, ast.Module | ast.ClassDef | ast.FunctionDef):
                continue
            doc = ast.get_docstring(node)
            if doc and len(doc.splitlines()) > DOCSTRING_MAX:
                long.append(f"{path.relative_to(ROOT)}: {doc.splitlines()[0]}")
    assert not long, long


C_FILE_MAX = 500
SPDX = "SPDX-License-Identifier: GPL-2.0-or-later"


def test_Cのファイルは長くしない() -> None:
    long = {
        str(p.relative_to(ROOT)): n
        for p in c_sources()
        if (n := len(read(p).splitlines())) > C_FILE_MAX
    }
    assert not long, long


def test_ガイドのJSのファイルは長くしない() -> None:
    long = {
        str(p.relative_to(ROOT)): n
        for p in tracked()
        if p.suffix in (".js", ".mjs") and (n := len(read(p).splitlines())) > C_FILE_MAX
    }
    assert not long, long


def test_ガイドのページは静的なページを上書きしない() -> None:
    """`<名前>.md` は `<名前>/index.html` に書き出され、同じ名前のフォルダの index.html を消す。"""
    clash = [
        str(md.relative_to(ROOT))
        for md in (ROOT / "guide").glob("v*/docs/*.md")
        if (md.parent / md.stem / "index.html").exists()
    ]
    assert not clash, clash


def test_ヘッダは2度読まれても壊れない() -> None:
    bare = [
        str(p.relative_to(ROOT))
        for p in c_sources()
        if p.suffix == ".h" and "#pragma once" not in read(p)
    ]
    assert not bare, bare


def test_自分で書いたCにはライセンスを書く() -> None:
    bare = [str(p.relative_to(ROOT)) for p in c_sources() if SPDX not in read(p)]
    assert not bare, bare


NUMBERED_LAYER = re.compile(
    r"\b(?:MO|TG|TO|TT|DF|OSL|LT|LM|PDF)\(\s*\d+\s*[,)]|^\s*\[\s*\d+\s*\]\s*=", re.M
)


@pytest.mark.parametrize("keymap", sorted(KEYMAPS.glob("*/keymap.c")), ids=lambda p: p.parent.name)
def test_レイヤーは名前で指す(keymap: Path) -> None:
    assert not NUMBERED_LAYER.findall(code(keymap))


ENABLE = re.compile(r"^\s*\w+_ENABLE\s*[:+]?=", re.M)


def test_keyboard_jsonに書ける機能をrules_mkに書かない() -> None:
    assert not ENABLE.findall(read(KEYBOARD / "rules.mk"))


DEFINE = re.compile(r"^\s*#\s*define\s+(\w+)", re.M)


def test_仮のピンは本物のピンと同じ名前を決める() -> None:
    dummy = set(DEFINE.findall(code(ROOT / "tools" / "dummy_pins.h")))
    assert dummy == set(DEFINE.findall(code(PINS)))


SRC = re.compile(r"^\s*SRC\s*\+=\s*(\S+\.c)\s*$", re.M)


def test_足したドライバにはPCの上のテストがある() -> None:
    sources = [Path(s) for s in SRC.findall(read(KEYBOARD / "rules.mk"))]
    tests = " ".join(read(p) for p in (ROOT / "tests").glob("*/conftest.py"))
    assert sources
    assert [str(s) for s in sources if s.name not in tests] == []


NOTICE_TEXT = re.compile(r"`(LICENSES/[^`]+)`")


def test_第三者の表示とライセンスの全文が揃う() -> None:
    cited = set(NOTICE_TEXT.findall(read(ROOT / "THIRD_PARTY_NOTICES.md")))
    present = {str(p.relative_to(ROOT)) for p in (ROOT / "LICENSES").iterdir()}
    assert cited == present


HONORIFIC = re.compile(r"[A-Za-z0-9_-]\s?さん")
"""英数字の名前に付いた敬称だけ拾う（「たくさん」は拾わない）。"""


def text(path: Path) -> str:
    try:
        return read(path)
    except UnicodeDecodeError:
        return ""


def test_個人名を書かない() -> None:
    hits = [str(p.relative_to(ROOT)) for p in tracked() if HONORIFIC.search(text(p))]
    assert not hits, hits
