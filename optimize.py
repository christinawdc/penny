"""Lexicographic allocation and additive scenario utility."""

from explain import additive
from math import ceil


def allocate(goals, free, reserve, now, shift):
    left = max(0, free - reserve)
    result = []
    for g in sorted(goals, key=lambda x: (x["priority"], x["date"])):
        months = max(
            1,
            12 * (int(g["date"][:4]) - int(now[:4]))
            + int(g["date"][5:7])
            - int(now[5:7]),
        )
        gap = g["target"] - g["saved"]
        need = min(gap, ceil(gap / months))
        pay = min(left, need)
        left -= pay
        late = g["date"][:7] <= now[:7] and gap > 0
        state = (
            "Complete"
            if not gap
            else (
                "Unrealistic"
                if late or pay < need * 0.65
                else "At risk" if pay < need else "Achievable"
            )
        )
        result.append(
            dict(
                **g,
                need=need,
                pay=round(pay, 2),
                state=state,
                finish=(
                    shift(ceil(gap / pay))
                    if pay
                    else ("Now" if not gap else "Unfunded")
                )
            )
        )
    return result, round(max(0, free) - sum(g["pay"] for g in result), 2)


def rank(end, start, shortage, risk, feedback):
    scale = max(1, start["income"] * 6, abs(start["cash"]))
    bound = lambda x: max(-1, min(1, x))
    return additive(
        {
            "Cash growth": 40 * bound((end["cash"] - start["cash"]) / scale),
            "Debt remaining": -25 * bound(end["debt"] / scale),
            "Financial health": end["score"] * 0.25,
            "Shortfall risk": -shortage * {"Low": 40, "Medium": 30, "High": 20}[risk],
            "Prior feedback": max(-4, min(4, feedback)),
        }
    )
