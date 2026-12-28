"""PAW3222 のドライバを PC の cc で組み、ピンの模型（fake/fake_sensor.c）につないで読み込む。"""

from __future__ import annotations

import ctypes
import shutil
import subprocess
from collections.abc import Iterator
from dataclasses import dataclass
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
DRIVER = ROOT / "keyboards" / "ttyx" / "type02" / "paw3222_3wire"
FAKE = Path(__file__).resolve().parent / "fake"

VARIANTS = {"SDIO だけ": [], "MOTION あり": ["-DFAKE_WITH_MOTION"]}


class Access(ctypes.Structure):
    _fields_ = (
        ("op", ctypes.c_char),
        ("bank", ctypes.c_uint8),
        ("addr", ctypes.c_uint8),
        ("value", ctypes.c_uint8),
        ("applied", ctypes.c_bool),
        ("t_us", ctypes.c_uint64),
    )


class Motion(ctypes.Structure):
    _fields_ = (("dx", ctypes.c_int16), ("dy", ctypes.c_int16))


class MouseReport(ctypes.Structure):
    _fields_ = (
        ("buttons", ctypes.c_uint8),
        ("x", ctypes.c_int8),
        ("y", ctypes.c_int8),
        ("v", ctypes.c_int8),
        ("h", ctypes.c_int8),
    )


@dataclass(frozen=True, slots=True)
class Op:
    op: str
    bank: int
    addr: int
    value: int
    applied: bool
    t_us: int


def build(out: Path, flags: list[str]) -> Path:
    cc = shutil.which("cc")
    if cc is None:
        pytest.fail("C コンパイラ（cc）が無い")
    lib = out / "libpaw3222.so"
    subprocess.run(
        [
            cc,
            "-std=c11",
            "-Wall",
            "-Wextra",
            "-Werror",
            "-fPIC",
            "-shared",
            f"-I{FAKE}",
            f"-I{DRIVER}",
            "-include",
            str(FAKE / "pins.h"),
            *flags,
            str(DRIVER / "paw3222_3wire.c"),
            str(FAKE / "fake_sensor.c"),
            "-o",
            str(lib),
        ],
        check=True,
    )
    return lib


class Bench:
    """ドライバと模型を 1 つの共有ライブラリで持つ。"""

    def __init__(self, path: Path, *, motion_pin: bool) -> None:
        self.motion_pin = motion_pin
        self._lib = ctypes.CDLL(str(path))
        lib = self._lib
        lib.paw3222_3wire_init.restype = ctypes.c_bool
        lib.paw3222_3wire_read_motion.restype = Motion
        lib.paw3222_3wire_get_report.restype = MouseReport
        lib.paw3222_3wire_get_report.argtypes = [MouseReport]
        lib.paw3222_3wire_set_cpi.argtypes = [ctypes.c_uint16]
        lib.paw3222_3wire_get_cpi.restype = ctypes.c_uint16
        lib.paw3222_3wire_force_awake.argtypes = [ctypes.c_bool]
        lib.paw3222_3wire_force_awake.restype = ctypes.c_bool
        lib.fake_set_default.argtypes = [ctypes.c_uint8] * 3
        lib.fake_reg.argtypes = [ctypes.c_uint8] * 2
        lib.fake_reg.restype = ctypes.c_uint8
        lib.fake_move.argtypes = [ctypes.c_int16] * 2
        lib.fake_access_count.restype = ctypes.c_size_t
        lib.fake_access.argtypes = [ctypes.c_size_t]
        lib.fake_access.restype = Access
        lib.fake_error.restype = ctypes.c_char_p
        lib.fake_now_us.restype = ctypes.c_uint64
        lib.fake_reset_count.restype = ctypes.c_uint32

    def power_on(self) -> None:
        self._lib.fake_power_on()

    def init(self) -> bool:
        return bool(self._lib.paw3222_3wire_init())

    def read_motion(self) -> tuple[int, int]:
        m = self._lib.paw3222_3wire_read_motion()
        return int(m.dx), int(m.dy)

    def get_report(self, report: MouseReport) -> MouseReport:
        result: MouseReport = self._lib.paw3222_3wire_get_report(report)
        return result

    def set_cpi(self, cpi: int) -> None:
        self._lib.paw3222_3wire_set_cpi(cpi)

    def get_cpi(self) -> int:
        return int(self._lib.paw3222_3wire_get_cpi())

    def force_awake(self, enable: bool) -> bool:
        return bool(self._lib.paw3222_3wire_force_awake(enable))

    def set_default(self, bank: int, addr: int, value: int) -> None:
        self._lib.fake_set_default(bank, addr, value)

    def reg(self, addr: int, bank: int = 0) -> int:
        return int(self._lib.fake_reg(bank, addr))

    def move(self, dx: int, dy: int) -> None:
        self._lib.fake_move(dx, dy)

    def log(self) -> list[Op]:
        rows = (self._lib.fake_access(i) for i in range(self._lib.fake_access_count()))
        return [Op(r.op.decode(), r.bank, r.addr, r.value, bool(r.applied), r.t_us) for r in rows]

    def error(self) -> str | None:
        raw: bytes | None = self._lib.fake_error()
        return None if raw is None else raw.decode()

    def resets(self) -> int:
        return int(self._lib.fake_reset_count())


@pytest.fixture(scope="session")
def builds(tmp_path_factory: pytest.TempPathFactory) -> dict[str, Path]:
    return {
        name: build(tmp_path_factory.mktemp(f"paw3222-{i}"), flags)
        for i, (name, flags) in enumerate(VARIANTS.items())
    }


@pytest.fixture(params=list(VARIANTS))
def bench(request: pytest.FixtureRequest, builds: dict[str, Path]) -> Iterator[Bench]:
    name: str = request.param
    b = Bench(builds[name], motion_pin=bool(VARIANTS[name]))
    b.power_on()
    yield b
    assert b.error() is None, b.error()


@pytest.fixture
def ready(bench: Bench) -> Bench:
    assert bench.init()
    return bench
