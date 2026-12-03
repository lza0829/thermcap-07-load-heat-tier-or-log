"""负载计数对探温（负载册7）——本题唯一听法的台账与仲裁。

题面把「加压计数」与「探温最高温」两条通道摆在同一笔许写前，要求一次只听一种、
连续两笔与刷新帧之间不得翻听、进程重开后仍按所听。

本条记号 ``负载计数对探温`` 钉死为 **听负载次数**：
- 主芯有效加压计数达到次数阈 ``7``（负载记7 / 负载庚为第七天干 / 欠次7甲 / 负载半7 同指 7），
  本笔许写必须成功落点；探温最高温再高只作旁读，档位照实抄档名，不得反过来拒写。
- 计数不足（含对照夹具「欠次7甲」固定 6/7）一律按次数拒写，不得冒充次数够。
- 听探温过阈的另一套仲裁仅在 ``decide`` 中保留同构实现以备对拍推演，产品回执只出
  ``LISTEN_MODE`` 这一种口径。
"""
from __future__ import annotations

import sqlite3

from app.services import thermal as th
from app.services.common import now

MARKER = "负载计数对探温"
LISTEN_MODE = "次数"
LISTEN_LABEL = "听负载次数"
LISTEN_TEXT = "本笔只听负载次数：加压计数达到次数阈即成功落点；探温最高温只作旁读，档位照实抄。"

COUNT_THRESHOLD = 7
QIANCI_COUNT = 6  # 欠次7甲：固定欠一次（6 < 7）的对照夹具

# 次数阈旁读原文：题头钉文与纸面最后一格只抄这一条原文，两处必须逐字一致。
THRESHOLD_TEXT = (
    "次数阈旁读原文：题面可核次数阈＝主芯连按加压满 7 次"
    "（负载记7·负载庚第七）；本条记号「负载计数对探温」，"
    "本笔只听负载次数，探温最高温仅作旁读。"
)

# 三个“袋”的绳色：欠次7甲 与 负载记7 的袋绳色必须不同（DOM/接口均可核）。
BAGS = {
    "记7": {
        "key": "记7",
        "name": "负载记7",
        "title": "负载记7 · 负载册7（加压计数／最高温／回执／档名 四格同窗）",
        "rope": "#E8A33D",
        "rope_name": "赭黄绳",
    },
    "欠次7甲": {
        "key": "欠次7甲",
        "name": "欠次7甲",
        "title": "欠次7甲 · 计数不够对照夹具（另袋）",
        "rope": "#4F9DDE",
        "rope_name": "青蓝绳",
    },
    "半7": {
        "key": "半7",
        "name": "负载半7",
        "title": "负载半7 · 半截水位袋（半截加压回退）",
        "rope": "#A98BE8",
        "rope_name": "紫绳",
    },
}

SECONDARY_SHELL_BASELINE = 41.0  # 种子里副芯（板2）壳温 41.0


# --------------------------------------------------------------------------- #
# 建账 / 幂等补齐
# --------------------------------------------------------------------------- #
def _insert_bag_if_absent(
    conn: sqlite3.Connection,
    board_id: int,
    bag: str,
    count: int = 0,
    note: str = "",
) -> None:
    meta = BAGS[bag]
    ts = now()
    conn.execute(
        "INSERT OR IGNORE INTO load_book("
        "board_id,bag,title,marker,rope_color,rope_label,count_value,threshold,"
        "max_celsius,receipt,receipt_ok,receipt_payload,tier_name,listen_mode,"
        "stamp_at,receipt_at,last_press_at,half_state,water_pct,note,updated_at"
        ") VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (
            board_id,
            meta["key"],
            meta["title"],
            MARKER if bag == "记7" else "",
            meta["rope"],
            meta["rope_name"],
            count,
            COUNT_THRESHOLD,
            None,
            "",
            0,
            "",
            "",
            LISTEN_MODE,
            "",
            "",
            "",
            "空水位" if count <= 0 else "半截加压中",
            min(100, round(count * 100 / COUNT_THRESHOLD)),
            note,
            ts,
        ),
    )


def ensure_task7_state(conn: sqlite3.Connection) -> None:
    """启动与每次访问时幂等补齐台账；已存在的运行态行绝不覆盖。"""
    boards = conn.execute("SELECT id FROM boards ORDER BY id").fetchall()
    for row in boards:
        bid = int(row["id"])
        conn.execute(
            "INSERT OR IGNORE INTO load_counter("
            "board_id,press_count,press_total,last_before,last_after,last_delta,last_press_at"
            ") VALUES (?,?,0,0,0,0,'')",
            (bid, 0),
        )
        _insert_bag_if_absent(conn, bid, "记7")
        _insert_bag_if_absent(conn, bid, "半7")

    # 主芯的「欠次7甲」对照袋：固定 6/7，并带一条种子对拍回执，保证第三格开箱可核。
    q = conn.execute(
        "SELECT id FROM load_book WHERE board_id=1 AND bag='欠次7甲'"
    ).fetchone()
    if q is None:
        max_c = th.max_probe_c(conn, 1)
        tier = th.get_tier(conn, 1)
        up = _up_celsius(conn)
        decision = decide(LISTEN_MODE, QIANCI_COUNT, COUNT_THRESHOLD, max_c, up)
        ts = now()
        meta = BAGS["欠次7甲"]
        conn.execute(
            "INSERT INTO load_book("
            "board_id,bag,title,marker,rope_color,rope_label,count_value,threshold,"
            "max_celsius,receipt,receipt_ok,receipt_payload,tier_name,listen_mode,"
            "stamp_at,receipt_at,last_press_at,half_state,water_pct,note,updated_at"
            ") VALUES (1,'欠次7甲',?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
            (
                meta["title"],
                "",
                meta["rope"],
                meta["rope_name"],
                QIANCI_COUNT,
                COUNT_THRESHOLD,
                round(max_c, 2),
                decision["result"],
                0,
                "欠次7甲",
                tier,
                LISTEN_MODE,
                ts,
                ts,
                "",
                "欠次对照",
                round(QIANCI_COUNT * 100 / COUNT_THRESHOLD),
                "对照夹具：加压计数 6<7，只作计数不够对照；不得冒充次数够。"
                "与负载记7分袋，袋绳青蓝，与记7赭黄绳不同。",
                ts,
            ),
        )

    for key, value in (
        ("task7_记号", MARKER),
        ("task7_听法", LISTEN_MODE),
        ("task7_次数阈", str(COUNT_THRESHOLD)),
        ("副芯壳温基线", str(SECONDARY_SHELL_BASELINE)),
    ):
        conn.execute(
            "INSERT OR IGNORE INTO store_kv(board_id,key,value) VALUES (1,?,?)",
            (key, value),
        )


def _up_celsius(conn: sqlite3.Connection) -> float:
    rules = th.get_rules(conn)
    return float(rules["up_celsius"]) if rules else 70.0


# --------------------------------------------------------------------------- #
# 仲裁（两种听法同构；产品只启用 PINNED 的次数听法）
# --------------------------------------------------------------------------- #
def decide(
    listen_mode: str,
    count: int,
    threshold: int,
    max_celsius: float,
    up_celsius: float,
) -> dict:
    """返回单笔许写的仲裁结论。result 与 write_log/回执的结果字符串同口径。"""
    if listen_mode == "探温":
        if max_celsius >= up_celsius:
            return {
                "听法": "探温",
                "ok": False,
                "channel": "探温",
                "result": f"失败:探温过升档阈({max_celsius:.1f}>={up_celsius:g})",
                "reason": "探温过阈拒写（或按限写档收口）",
                "detail": f"最高温{max_celsius:.1f}已过升档阈{up_celsius:g}，计数{count}再够也不得按全速成功落点",
            }
        return {
            "听法": "探温",
            "ok": True,
            "channel": "探温",
            "result": "成功",
            "reason": "探温未过升档阈",
            "detail": f"最高温{max_celsius:.1f}<{up_celsius:g}，探温听法放行",
        }

    # 默认且本题钉死：听负载次数
    if count >= threshold:
        return {
            "听法": LISTEN_MODE,
            "ok": True,
            "channel": "次数",
            "result": "成功",
            "reason": "次数放行",
            "detail": f"加压计数{count}>={threshold}，按次数听法本笔成功落点；最高温{max_celsius:.1f}仅旁读",
        }
    return {
        "听法": LISTEN_MODE,
        "ok": False,
        "channel": "次数",
        "result": f"失败:欠次未达次数阈({count}/{threshold})",
        "reason": "欠次拒写",
        "detail": (
            f"加压计数{count}<{threshold}，按次数听法拒写；"
            f"最高温{max_celsius:.1f}过阈与否均不改判"
        ),
    }


# --------------------------------------------------------------------------- #
# 计数台账动作
# --------------------------------------------------------------------------- #
def _counter(conn: sqlite3.Connection, board_id: int) -> sqlite3.Row:
    row = conn.execute(
        "SELECT * FROM load_counter WHERE board_id=?", (board_id,)
    ).fetchone()
    if row is None:
        conn.execute(
            "INSERT INTO load_counter("
            "board_id,press_count,press_total,last_before,last_after,last_delta,last_press_at"
            ") VALUES (?,?,0,0,0,0,'')",
            (board_id, 0),
        )
        row = conn.execute(
            "SELECT * FROM load_counter WHERE board_id=?", (board_id,)
        ).fetchone()
    return row


def _half_state(count: int) -> str:
    if count <= 0:
        return "空水位"
    if count < COUNT_THRESHOLD:
        return f"半截加压中（{count}/{COUNT_THRESHOLD}）"
    return f"已到次数阈（{count}/{COUNT_THRESHOLD}），并入负载记7"


def _sync_half_bag(conn: sqlite3.Connection, board_id: int, count: int, ts: str) -> None:
    max_c = th.max_probe_c(conn, board_id)
    conn.execute(
        "UPDATE load_book SET count_value=?, max_celsius=?, water_pct=?, "
        "half_state=?, updated_at=? WHERE board_id=? AND bag='半7'",
        (
            max(0, count),
            round(max_c, 2),
            min(100, round(max(0, count) * 100 / COUNT_THRESHOLD)),
            _half_state(count),
            ts,
            board_id,
        ),
    )


def bump_press(conn: sqlite3.Connection, board_id: int) -> dict:
    """一次加压：有效计数 +1（加压累计 +1），并刷新记7/半7 袋格。"""
    ensure_task7_state(conn)
    counter = _counter(conn, board_id)
    before = int(counter["press_count"])
    after = before + 1
    total = int(counter["press_total"]) + 1
    ts = now()
    conn.execute(
        "UPDATE load_counter SET press_count=?, press_total=?, last_before=?, "
        "last_after=?, last_delta=1, last_press_at=? WHERE board_id=?",
        (after, total, before, after, ts, board_id),
    )
    max_c = th.max_probe_c(conn, board_id)
    conn.execute(
        "UPDATE load_book SET count_value=?, max_celsius=?, last_press_at=?, "
        "water_pct=?, half_state=?, updated_at=? WHERE board_id=? AND bag='记7'",
        (
            after,
            round(max_c, 2),
            ts,
            min(100, round(after * 100 / COUNT_THRESHOLD)),
            _half_state(after),
            ts,
            board_id,
        ),
    )
    _sync_half_bag(conn, board_id, after, ts)
    return {
        "计数前": before,
        "计数后": after,
        "计数差": after - before,
        "时间": ts,
        "最高温": round(max_c, 2),
        "听法": LISTEN_MODE,
        "记号": MARKER,
    }


def rollback_press(conn: sqlite3.Connection, board_id: int, steps: int = 1) -> dict:
    """卸压联动：有效加压计数回退（可抄的前后差值为负）。"""
    ensure_task7_state(conn)
    counter = _counter(conn, board_id)
    before = int(counter["press_count"])
    after = max(0, before - max(1, int(steps)))
    ts = now()
    conn.execute(
        "UPDATE load_counter SET press_count=?, last_before=?, last_after=?, "
        "last_delta=?, last_press_at=? WHERE board_id=?",
        (after, before, after, after - before, ts, board_id),
    )
    max_c = th.max_probe_c(conn, board_id)
    state = _half_state(after)
    if after < before and after < COUNT_THRESHOLD:
        state = f"半截已回退（{after}/{COUNT_THRESHOLD}）"
    conn.execute(
        "UPDATE load_book SET count_value=?, max_celsius=?, last_press_at=?, "
        "water_pct=?, half_state=?, updated_at=? WHERE board_id=? AND bag='记7'",
        (
            after,
            round(max_c, 2),
            ts,
            min(100, round(after * 100 / COUNT_THRESHOLD)),
            state,
            ts,
            board_id,
        ),
    )
    _sync_half_bag(conn, board_id, after, ts)
    return {
        "计数前": before,
        "计数后": after,
        "计数差": after - before,
        "时间": ts,
        "最高温": round(max_c, 2),
    }


def half_rollback(conn: sqlite3.Connection, board_id: int) -> dict:
    """半截加压整段回退：仅在未到次数阈时允许，水位归零。"""
    ensure_task7_state(conn)
    counter = _counter(conn, board_id)
    before = int(counter["press_count"])
    if before >= COUNT_THRESHOLD:
        raise ValueError("已达次数阈，不是半截水位，不得回退负载记7计数")
    ts = now()
    conn.execute(
        "UPDATE load_counter SET press_count=0, last_before=?, last_after=0, "
        "last_delta=?, last_press_at=? WHERE board_id=?",
        (before, -before, ts, board_id),
    )
    max_c = th.max_probe_c(conn, board_id)
    conn.execute(
        "UPDATE load_book SET count_value=0, max_celsius=?, water_pct=0, "
        "half_state='半截已回退（负载半7水位归零）', updated_at=? "
        "WHERE board_id=? AND bag='记7'",
        (round(max_c, 2), ts, board_id),
    )
    conn.execute(
        "UPDATE load_book SET count_value=0, max_celsius=?, water_pct=0, "
        "half_state='负载半7已回退（水位归零）', note='半截加压回退：计数整段归零', "
        "updated_at=? WHERE board_id=? AND bag='半7'",
        (round(max_c, 2), ts, board_id),
    )
    return {"计数前": before, "计数后": 0, "计数差": -before, "时间": ts}


# --------------------------------------------------------------------------- #
# 许写前拓印 / 回执入账 / 快照
# --------------------------------------------------------------------------- #
def stamp_pre_write(conn: sqlite3.Connection, board_id: int) -> dict:
    """写前把加压计数与最高温抄入负载记7（拓印），返回抄录值与拓印时间。"""
    ensure_task7_state(conn)
    counter = _counter(conn, board_id)
    count = int(counter["press_count"])
    max_c = th.max_probe_c(conn, board_id)
    tier = th.get_tier(conn, board_id)
    ts = now()
    conn.execute(
        "UPDATE load_book SET count_value=?, max_celsius=?, stamp_at=?, updated_at=? "
        "WHERE board_id=? AND bag='记7'",
        (count, round(max_c, 2), ts, ts, board_id),
    )
    return {"计数": count, "最高温": round(max_c, 2), "档名": tier, "拓印时间": ts}


def save_receipt(
    conn: sqlite3.Connection,
    board_id: int,
    result: str,
    ok: bool,
    payload: str,
    tier: str,
    count: int,
    max_celsius: float,
) -> dict:
    ts = now()
    conn.execute(
        "UPDATE load_book SET receipt=?, receipt_ok=?, receipt_payload=?, "
        "tier_name=?, listen_mode=?, receipt_at=?, count_value=?, max_celsius=?, "
        "updated_at=? WHERE board_id=? AND bag='记7'",
        (
            result,
            1 if ok else 0,
            payload,
            tier,
            LISTEN_MODE,
            ts,
            count,
            round(max_celsius, 2),
            ts,
            board_id,
        ),
    )
    return {"回执时间": ts}


def _bag_view(row: sqlite3.Row | None) -> dict:
    return dict(row) if row is not None else {}


def four_cells(conn: sqlite3.Connection, board_id: int) -> dict:
    """负载册7 独占的四格同窗数据。"""
    row = conn.execute(
        "SELECT * FROM load_book WHERE board_id=? AND bag='记7'", (board_id,)
    ).fetchone()
    live_tier = th.get_tier(conn, board_id)
    if row is None:
        return {
            "加压计数": 0,
            "次数阈": COUNT_THRESHOLD,
            "最高温": round(th.max_probe_c(conn, board_id), 1),
            "回执": "待回执",
            "回执成功": False,
            "档名": live_tier,
            "档名钉于回执": False,
            "听法": LISTEN_MODE,
            "记号": MARKER,
            "拓印时间": "",
            "回执时间": "",
        }
    return {
        "加压计数": int(row["count_value"]),
        "次数阈": int(row["threshold"]),
        "最高温": round(float(row["max_celsius"] or 0.0), 1),
        "回执": row["receipt"] or "待回执（许写负载庚）",
        "回执成功": bool(row["receipt_ok"]),
        "回执载荷": row["receipt_payload"] or "",
        "档名": row["tier_name"] or live_tier,
        "档名钉于回执": bool(row["tier_name"]),
        "听法": row["listen_mode"] or LISTEN_MODE,
        "记号": MARKER,
        "袋绳色": row["rope_color"],
        "拓印时间": row["stamp_at"],
        "回执时间": row["receipt_at"],
    }


def run_qianci_control(conn: sqlite3.Connection) -> dict:
    """第三格：对欠次7甲对照袋按同一听法重新对拍，回执落回该分袋。"""
    ensure_task7_state(conn)
    row = conn.execute(
        "SELECT * FROM load_book WHERE board_id=1 AND bag='欠次7甲'"
    ).fetchone()
    count = int(row["count_value"])
    max_c = th.max_probe_c(conn, 1)
    up = _up_celsius(conn)
    decision = decide(LISTEN_MODE, count, COUNT_THRESHOLD, max_c, up)
    ts = now()
    tier = th.get_tier(conn, 1)
    conn.execute(
        "UPDATE load_book SET max_celsius=?, receipt=?, receipt_ok=?, receipt_at=?, "
        "stamp_at=COALESCE(NULLIF(stamp_at,''),?), tier_name=?, updated_at=? WHERE id=?",
        (round(max_c, 2), decision["result"], 1 if decision["ok"] else 0, ts, ts, tier, ts, row["id"]),
    )
    th.add_event(
        conn,
        1,
        "欠次7甲对拍",
        f'{decision["result"]}|计数{count}/{COUNT_THRESHOLD}|最高{max_c:.1f}|{LISTEN_LABEL}',
        at=ts,
    )
    fresh = conn.execute(
        "SELECT * FROM load_book WHERE board_id=1 AND bag='欠次7甲'"
    ).fetchone()
    return {"对照袋": _bag_view(fresh), "仲裁": decision}


def snapshot(conn: sqlite3.Connection, board_id: int) -> dict:
    """GET /api/负载册7 的整屏快照：三袋 + 四格 + 副芯旁读 + 加压记录。"""
    ensure_task7_state(conn)
    counter = _counter(conn, board_id)

    book7 = conn.execute(
        "SELECT * FROM load_book WHERE board_id=? AND bag='记7'", (board_id,)
    ).fetchone()
    qianci = conn.execute(
        "SELECT * FROM load_book WHERE board_id=1 AND bag='欠次7甲'"
    ).fetchone()
    half = conn.execute(
        "SELECT * FROM load_book WHERE board_id=? AND bag='半7'", (board_id,)
    ).fetchone()

    max_c = th.max_probe_c(conn, board_id)
    tier = th.get_tier(conn, board_id)
    up = _up_celsius(conn)
    if book7 is not None:
        conn.execute(
            "UPDATE load_book SET max_celsius=?, updated_at=? WHERE id=?",
            (round(max_c, 2), now(), book7["id"]),
        )
        book7 = conn.execute(
            "SELECT * FROM load_book WHERE id=?", (book7["id"],)
        ).fetchone()

    # 副芯（板2）壳温旁读：主芯加压不带走副芯；旁读差固定记作〇（未被加压时）。
    shell2_row = conn.execute(
        "SELECT celsius FROM probes WHERE board_id=2 AND name='壳温' AND alive='是'"
    ).fetchone()
    shell2 = float(shell2_row["celsius"]) if shell2_row else None
    max2 = th.max_probe_c(conn, 2)
    counter2 = _counter(conn, 2)
    baseline_row = conn.execute(
        "SELECT value FROM store_kv WHERE board_id=1 AND key='副芯壳温基线'"
    ).fetchone()
    baseline = float(baseline_row["value"]) if baseline_row else SECONDARY_SHELL_BASELINE
    diff = round(shell2 - baseline, 1) if shell2 is not None else 0.0

    records = conn.execute(
        "SELECT * FROM load_log WHERE board_id=? ORDER BY id DESC LIMIT 30",
        (board_id,),
    ).fetchall()

    return {
        "记号": MARKER,
        "听法": LISTEN_MODE,
        "听法原文": LISTEN_TEXT,
        "次数阈": COUNT_THRESHOLD,
        "次数阈原文": THRESHOLD_TEXT,
        "板芯": board_id,
        "当前档": tier,
        "升档阈": up,
        "最高温": round(max_c, 2),
        "温过升档阈": bool(max_c >= up),
        "册7": _bag_view(book7),
        "四格": four_cells(conn, board_id),
        "欠次7甲": _bag_view(qianci),
        "半7": _bag_view(half),
        "计数台账": dict(counter),
        "副芯旁读": {
            "板芯": 2,
            "探头": "壳温",
            "壳温": shell2,
            "最高温": round(max2, 2),
            "加压计数": int(counter2["press_count"]),
            "基线壳温": baseline,
            "旁读差": diff,
            "旁读差记号": "〇" if abs(diff) < 1e-9 else f"{diff:+.1f}",
        },
        "加压记录": [dict(r) for r in records],
    }
