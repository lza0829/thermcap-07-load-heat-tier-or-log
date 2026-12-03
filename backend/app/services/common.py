from __future__ import annotations
from datetime import datetime, timezone


def now() -> str:
    # 微秒精度 UTC ISO 串：同秒内的加压行 / 拓印 / 回执也能按时间严格排序。
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%S.%f") + "Z"


def row_dict(row) -> dict:
    return dict(row) if row is not None else {}


TIERS = ("全速", "降频", "只读", "停写")
