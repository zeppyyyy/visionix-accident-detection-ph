"""Pure metric formulas for the technical evaluation. Each returns None when it cannot be measured."""
from __future__ import annotations

from typing import Optional

PLATE_BUCKETS = [
    ("under 60 px", 0, 59),
    ("60–99 px", 60, 99),
    ("100–149 px", 100, 149),
    ("150 px and wider", 150, 10**6),
]


def ratio(num: float, den: float) -> Optional[float]:
    return num / den if den > 0 else None


def precision(tp: int, fp: int) -> Optional[float]:
    return ratio(tp, tp + fp)


def recall(tp: int, true_incidents: int) -> Optional[float]:
    if true_incidents <= 0:
        return None
    return min(tp / true_incidents, 1.0)


def f1(p: Optional[float], r: Optional[float]) -> Optional[float]:
    if p is None or r is None or (p + r) == 0:
        return None
    return 2 * p * r / (p + r)


def mean(total: float, count: int) -> Optional[float]:
    return total / count if count > 0 else None


def plate_bucket(crop_width: int) -> str:
    for label, lo, hi in PLATE_BUCKETS:
        if lo <= crop_width <= hi:
            return label
    return PLATE_BUCKETS[-1][0]
