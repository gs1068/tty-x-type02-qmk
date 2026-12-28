"""qmk.json の組み合わせを qmk lint で見て qmk compile で組み、build/ に UF2 を出す。

task build          # 本番。 pins.h が未定のあいだは止めた理由を出して終わる
task build:dummy    # 仮のピン（tools/dummy_pins.h）で組み、ドライバとキーマップが通るかを見る
"""

from __future__ import annotations

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SERIES = "ttyx"
"""qmk_firmware の keyboards/ にリンクするシリーズのディレクトリ。 型はこの下に並ぶ。"""
SOURCE = ROOT / "keyboards" / SERIES
PINS = SOURCE / "type02" / "pins.h"
DUMMY_PINS = ROOT / "tools" / "dummy_pins.h"
OUT = ROOT / "build"
TOOLCHAIN = (
    Path("/opt/homebrew/opt/arm-none-eabi-gcc@8/bin"),
    Path("/opt/homebrew/opt/arm-none-eabi-binutils/bin"),
)
STOP = re.compile(r"^\s*#\s*error\b", re.M)
"""pins.h の #error が残っていれば、ピンはまだ決まっていない。"""


def targets() -> list[tuple[str, str]]:
    data = json.loads((ROOT / "qmk.json").read_text(encoding="utf-8"))
    return [(kb, km) for kb, km in data["build_targets"]]


def pins_ready() -> bool:
    return STOP.search(PINS.read_text(encoding="utf-8")) is None


def env() -> dict[str, str]:
    e = dict(os.environ)
    extra = [str(p) for p in TOOLCHAIN if p.is_dir()]
    e["PATH"] = os.pathsep.join([*extra, e.get("PATH", "")])
    return e


def qmk_home() -> Path:
    out = subprocess.run(
        ["qmk", "env", "QMK_FIRMWARE"], capture_output=True, text=True, check=True, env=env()
    )
    return Path(out.stdout.strip())


def check_link(home: Path) -> None:
    link = home / "keyboards" / SERIES
    if not link.is_symlink() or link.resolve() != SOURCE.resolve():
        sys.exit(f"{link} がこのリポジトリを指していない（task setup）")


def compile_all(home: Path, run_env: dict[str, str]) -> list[Path]:
    built = []
    for kb, km in targets():
        target = ["-kb", kb, "-km", km]
        for cmd, failure in (
            (["qmk", "lint", "--strict", *target], "qmk lint が通らない"),
            (["qmk", "compile", *target, "-j", str(os.cpu_count() or 1)], "組めない"),
        ):
            if subprocess.run(cmd, cwd=home, env=run_env, check=False).returncode != 0:
                sys.exit(f"{kb}:{km} {failure}")
        built.append(home / ".build" / f"{kb.replace('/', '_')}_{km}.uf2")
    return built


def shadow(home: Path, work: Path) -> Path:
    """qmk_firmware を指すリンクの束に、仮のピンの写しを置く。 qmk_firmware は触らない。"""
    tree = work / "qmk_firmware"
    tree.mkdir()
    for entry in home.iterdir():
        if entry.name not in ("keyboards", ".build"):
            (tree / entry.name).symlink_to(entry)
    kb = tree / "keyboards" / SERIES
    shutil.copytree(SOURCE, kb, symlinks=True)
    shutil.copyfile(DUMMY_PINS, kb / PINS.relative_to(SOURCE))
    return tree


def build() -> None:
    if not pins_ready():
        sys.exit(
            "keyboards/ttyx/type02/pins.h のピンが未定なので組まない（基板待ち）。"
            " ドライバとキーマップが通るかだけ見るなら task build:dummy"
        )
    home = qmk_home()
    check_link(home)
    run_env = env() | {"QMK_USERSPACE": str(ROOT)}
    OUT.mkdir(exist_ok=True)
    for uf2 in compile_all(home, run_env):
        shutil.copyfile(uf2, OUT / uf2.name)
        print(f"build/{uf2.name}")


def build_dummy() -> None:
    home = qmk_home()
    run_env = env()
    run_env.pop("QMK_USERSPACE", None)
    with tempfile.TemporaryDirectory(prefix="ttyx-type02-dummy-") as work:
        tree = shadow(home, Path(work))
        run_env["QMK_HOME"] = str(tree)
        compile_all(tree, run_env)
    print("仮のピンで組めた（UF2 は捨てた。 焼かない）")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dummy", action="store_true", help="仮のピンで組めるかだけ見る")
    args = parser.parse_args()
    if args.dummy:
        build_dummy()
    else:
        build()


if __name__ == "__main__":
    main()
