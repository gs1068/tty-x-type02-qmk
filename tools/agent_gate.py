"""エージェントが作業を終える前に、変えたファイルを検査する（Claude Code の Stop フック）。"""

from __future__ import annotations

import json
import subprocess
import sys

BLOCK = 2


def main() -> int:
    event = json.loads(sys.stdin.read() or "{}")
    # 2 度目に呼ばれたら通す。 回り続けないため
    if event.get("stop_hook_active"):
        return 0
    r = subprocess.run(["task", "check:changed"], capture_output=True, text=True, check=False)
    if r.returncode == 0:
        return 0
    sys.stderr.write(
        "task check:changed が落ちた。 直してから終える:\n" + r.stdout[-4000:] + r.stderr[-2000:]
    )
    return BLOCK


if __name__ == "__main__":
    sys.exit(main())
