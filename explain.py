"""Exact interventional SHAP with a single zero reference.
For an additive function every coalition has the same marginal gain.
For a clipped sum with two features, average both insertion orders.
"""


def additive(terms):
    factors = {k: round(v, 2) for k, v in terms.items()}
    return round(sum(factors.values()), 2), factors


def clipped(level, trend):
    y = max(0, level + trend)
    a = (max(0, level) + y - max(0, trend)) / 2
    return additive({"Historical mean": a, "Time trend": y - a})


def health(income, cost, payment, cash, debt):
    surplus = income - cost - payment
    rate = surplus / income if income else 0
    burden = payment / income if income else float(bool(payment))
    cover = max(0, cash) / (cost + payment) if cost + payment else 0
    score, factors = additive(
        {
            "Savings rate": 30 * min(1, max(0, rate) / 0.35),
            "Room after debt payments": 25 * max(0, 1 - burden / 0.5) if income else 0,
            "Cash reserve": 30 * min(1, cover / 6),
            "Low outstanding debt": (
                15 * max(0, 1 - debt / max(1, income * 12)) if income else 0
            ),
        }
    )
    return dict(
        score=round(score),
        factors=factors,
        rate=round(100 * rate, 1),
        burden=round(100 * burden, 1),
        cover=round(cover, 1),
        surplus=round(surplus, 2),
    )
