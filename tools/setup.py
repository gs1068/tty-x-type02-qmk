"""手元で組む準備を確かめる（task setup）。 qmk_firmware へのリンクが無ければ張る。"""

from __future__ import annotations

import re
import shutil
import subprocess
import sys
from pathlib import Path

import build
import yaml

WORKFLOW = build.ROOT / ".github" / "workflows" / "build.yml"
GCC_MAJOR = "8"
GCC_VERSION = re.compile(r"\b(\d+)\.\d+\.\d+\b")


def qmk_ref() -> str:
    data = yaml.safe_load(WORKFLOW.read_text(encoding="utf-8"))
    return str(data["env"]["QMK_REF"])


def check_qmk() -> Path:
    if shutil.which("qmk") is None:
        sys.exit("qmk が無い。 brew install qmk/qmk/qmk のあと qmk setup")
    home = build.qmk_home()
    if not (home / "quantum").is_dir():
        sys.exit(f"{home} が qmk_firmware ではない。 qmk setup で用意する")
    return home


def check_gcc() -> str:
    gcc = shutil.which("arm-none-eabi-gcc", path=build.env()["PATH"])
    if gcc is None:
        sys.exit("arm-none-eabi-gcc が無い。 brew install osx-cross/arm/arm-none-eabi-gcc@8")
    out = subprocess.run([gcc, "--version"], capture_output=True, text=True, check=True).stdout
    m = GCC_VERSION.search(out)
    if m is None or m[1] != GCC_MAJOR:
        sys.exit(f"{gcc} は {GCC_MAJOR} 系ではない。 QMK が勧める arm-none-eabi-gcc@8 を先に置く")
    return f"{gcc}（{m[0]}）"


def link(home: Path) -> str:
    path = home / "keyboards" / build.KEYBOARD
    if not path.exists() and not path.is_symlink():
        path.symlink_to(build.SOURCE)
        return f"{path} -> {build.SOURCE}（張った）"
    if not path.is_symlink() or path.resolve() != build.SOURCE.resolve():
        sys.exit(f"{path} が別の物を指している。 消すか、このリポジトリへのリンクにする")
    return f"{path} -> {build.SOURCE}"


def check_ref(home: Path) -> str:
    want = qmk_ref()
    have = subprocess.run(
        ["git", "-C", str(home), "rev-parse", "HEAD"], capture_output=True, text=True, check=True
    ).stdout.strip()
    if have != want:
        return f"qmk_firmware {have[:12]}（CI は {want[:12]}。 違いで組めないときは揃える）"
    return f"qmk_firmware {have[:12]}（CI と同じ）"


def main() -> None:
    home = check_qmk()
    for line in (check_gcc(), link(home), check_ref(home)):
        print(line)


if __name__ == "__main__":
    main()
