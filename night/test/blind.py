"""Prepare blinded JSON sheets from private, frozen M6 Chrome pools."""
import json
from pathlib import Path
from secrets import SystemRandom
import sys


def sheets(cases):
    if len({case["case"] for case in cases}) != len(cases):
        raise ValueError("Use separate IDs for each prompt and settings combination")
    pool = {}
    for case in cases:
        arms, outside = case["arms"], case["outside"]
        if set(arms) != {"js", "m5", "candidate"} or not outside:
            raise ValueError("Need all three arms and independent eligible samples")
        for group in [*arms.values(), outside]:
            if len(group) != len(set(group)) or len(group) > 20:
                raise ValueError("Expected unique top 20 or fewer per source")
            for appid in group:
                key = case["case"], appid
                pool[key] = dict(case=key[0], prompt=case["prompt"], appid=appid,
                                 title=case["titles"][str(appid)], grade=None)
    if not pool:
        raise ValueError("No judgments to collect")
    for _ in range(2):
        rows = [dict(row) for row in pool.values()]
        SystemRandom().shuffle(rows)
        yield rows


if __name__ == "__main__":
    folder = Path(__file__).resolve().parents[1] / "semantic/.venv/m6"
    cases = json.loads((folder / "private.json").read_text(encoding="utf8"))
    for name, rows in zip(("A", "B"), sheets(cases), strict=True):
        with (folder / f"{name}.json").open("x", encoding="utf8") as stream:
            json.dump(rows, stream, ensure_ascii=False, indent=2)
        print(name, len(rows), "missing grades")
