"""Causal one-step validation with a final untouched month for error reporting."""

from sklearn.linear_model import Ridge
from statistics import median
from math import sqrt
from explain import clipped


def fit(vals, kind):
    n = len(vals)
    avg = sum(vals) / n
    if kind == "Recent median":
        return lambda h: (median(vals[-3:]), {"Recent median": median(vals[-3:])})
    if kind == "Last month":
        return lambda h: (vals[-1], {"Last month": vals[-1]})
    model = Ridge(alpha=8).fit([[i] for i in range(n)], vals)
    # Geometric damping prevents a transient slope from growing for 120 months.
    return lambda h: clipped(
        avg, float(model.coef_[0]) * ((n - 1) / 2 + 0.9 * (1 - 0.9**h) / 0.1)
    )


def series(values, horizon):
    n = len(values)
    if n < 6:
        avg = round(sum(values) / n, 2)
        return [(avg, {"Recent average": avg})] * horizon, None, avg * 0.2
    folds = list(range(max(3, n - 6), n - 1))

    def errors(kind):
        return [fit(values[:i], kind)(1)[0] - values[i] for i in folds]

    scores = {
        kind: errors(kind) for kind in ("Recent median", "Damped ridge", "Last month")
    }
    winner = min(scores, key=lambda k: sum(abs(e) for e in scores[k]))
    held = abs(fit(values[:-1], winner)(1)[0] - values[-1])
    err = scores[winner]
    rmse = sqrt(sum(e * e for e in err) / len(err))
    metrics = dict(
        model=winner,
        MAE=round(sum(map(abs, err)) / len(err)),
        RMSE=round(rmse),
        holdout=round(held),
        folds=len(folds),
    )
    fn = fit(values, winner)
    return [fn(i + 1) for i in range(horizon)], metrics, 1.96 * max(rmse, held)


def forecast(history, horizon):
    inc, a, di = series([m["income"] for m in history], horizon)
    out, b, do = series([m["expense"] for m in history], horizon)
    return dict(
        metrics=[a, b],
        method="Adaptive forecast" if a else "Average fallback",
        used=len(history),
        through=history[-1]["month"],
        rows=[
            dict(
                income=i,
                expense=e,
                inFactors=f,
                outFactors=g,
                incomeRange=[max(0, round(i - di, 2)), round(i + di, 2)],
                expenseRange=[max(0, round(e - do, 2)), round(e + do, 2)],
            )
            for (i, f), (e, g) in zip(inc, out)
        ],
    )
