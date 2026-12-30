from datetime import date, timedelta
from collections import Counter
import calendar, math
from concurrent.futures import ThreadPoolExecutor
from explain import health
from optimize import allocate, rank
from forecast import forecast


def today():
    from datetime import datetime, timezone

    return datetime.now(timezone(timedelta(hours=5, minutes=30))).date().isoformat()


def shift(n, now=None):
    y, m = map(int, (now or today())[:7].split("-"))
    y, m = divmod(y * 12 + m - 1 + n, 12)
    return f"{y:04d}-{m+1:02d}"


def sample():
    tx = []
    for j, (income, expense) in enumerate(
        zip(
            [
                54000,
                61000,
                57500,
                68000,
                63000,
                73500,
                66000,
                78000,
                71000,
                79500,
                74000,
                82500,
            ],
            [
                32500,
                36200,
                30100,
                39000,
                34500,
                42800,
                36100,
                47000,
                38900,
                44900,
                40200,
                42350,
            ],
        )
    ):

        def add(kind, cat, amount):
            tx.append(
                dict(
                    kind=kind,
                    category=cat,
                    amount=amount,
                    date=shift(j - 11) + "-01",
                    note=cat,
                )
            )

        add("Income", "Salary", income - 6000)
        add("Income", "Freelance", 6000)
        for c, v in [
            ("Rent", 16500),
            ("Food", round(expense * 0.21)),
            ("Travel", 4600),
            ("Utilities", 2800),
            ("Entertainment", 2300),
            ("Shopping", expense - 26200 - round(expense * 0.21)),
        ]:
            add("Expense", c, v)
        add("Investment", "Monthly fund", 14000)
        add("Repayment", "Education loan", 6500)
    return dict(
        tx=tx,
        goals=[
            dict(name=n, target=t, saved=s, date=shift(m) + "-28", priority=p)
            for n, t, s, m, p in [
                ("Emergency fund", 200000, 135000, 9, 1),
                ("New laptop", 100000, 42000, 8, 2),
                ("Japan trip", 180000, 18000, 12, 3),
            ]
        ],
    )


def twin(data, now=None):
    now = now or today()
    p = data["profile"]
    tx = data["tx"]
    cash, invest, debt = p["cash"], p["invest"], p["debt"]
    history = []
    first = min([x["date"][:7] for x in tx] + [now[:7]])
    cursor = first
    grouped = {}
    for x in tx:
        grouped.setdefault(x["date"][:7], []).append(x)
    while cursor <= now[:7]:
        sums = Counter()
        cats = Counter()
        for x in grouped.get(cursor, []):
            sums[x["kind"]] += x["amount"]
            if x["kind"] == "Expense":
                cats[x["category"]] += x["amount"]
        inc, cost, paid = sums["Income"], sums["Expense"], sums["Repayment"]
        inv = sums["Investment"] - sums["Withdrawal"]
        inc, cost, paid = [round(x, 2) for x in (inc, cost, paid)]
        cats = {k: round(v, 2) for k, v in cats.items()}
        invest = round(invest + inv, 2)
        debt = round(debt + sums["Loan"] - paid, 2)
        if min(debt, invest) < -0.001:
            raise ValueError(
                "Repayments or withdrawals exceed the recorded balance. Check opening balances."
            )
        cash += inc - cost - paid - inv + sums["Loan"] + sums["Savings"]
        history.append(
            dict(
                month=cursor,
                income=inc,
                expense=cost,
                paid=paid,
                categories=dict(cats),
                cash=round(cash, 2),
                invest=round(invest, 2),
                debt=round(debt, 2),
                worth=round(cash + invest - debt, 2),
                **health(inc, cost, paid, cash, debt),
            )
        )
        cursor = shift(1, cursor)
    h = history[-12:]
    cur = h[-1]
    payment = min(debt, p["emi"])
    free = cur["income"] - cur["expense"] - payment
    goals, saving = allocate(
        data["goals"], free, p["reserve"], now, lambda n: shift(n, now)
    )
    budget = []
    tips = []
    prev = h[-4:-1]
    total = max(
        0, cur["income"] - payment - p["reserve"] - sum(g["pay"] for g in goals)
    )
    weights = Counter()
    for m in h[-4:]:
        weights.update(m["categories"])
    for c, v in weights.most_common():
        limit = round(total * v / sum(weights.values()))
        spent = cur["categories"].get(c, 0)
        past = [m["categories"].get(c, 0) for m in prev]
        avg = sum(past) / max(1, len(past))
        if spent and spent >= 0.9 * limit:
            tips.append(
                f"{c} has used ₹{spent:,.0f} of ₹{limit:,}. Review this limit before spending more."
            )
        if avg and spent > avg * 1.4:
            tips.append(f"{c} spiked {spent/avg-1:.0%} above its recent average.")
        if len(past) == 3 and 0 < past[0] < past[1] < past[2] < spent:
            tips.append(f"{c} has risen for four consecutive months.")
        if (
            c.lower() in ("shopping", "entertainment")
            and sum(
                1
                for x in tx
                if x["date"][:7] == now[:7]
                and x["category"] == c
                and x["kind"] == "Expense"
            )
            >= 3
        ):
            tips.append(
                f"Frequent {c} purchases may include impulse spending. Check the entries."
            )
        budget.append(
            dict(
                name=c,
                limit=limit,
                spent=spent,
                recurring=bool(len(past) >= 2 and min(past) > 0 and spent),
            )
        )
    tips += [
        f"{g['name']} needs ₹{g['need']:,} monthly. Extend the deadline or change priority."
        for g in goals
        if g["state"] in ("At risk", "Unrealistic")
    ]
    if sum(g["saved"] for g in goals) > cash:
        tips.append(
            "Goal balances exceed available cash. Check your earmarked amounts."
        )
    if free < p["reserve"]:
        tips.append(
            "Monthly cash flow cannot cover your savings floor. Review your profile and expenses."
        )
    return dict(
        history=h, goals=goals, budget=budget, tips=tips, saving=saving, payment=payment
    )


def run(data, args, now=None):
    now = now or today()
    t = twin(data, now)
    start = t["history"][-1]
    p = data["profile"]
    months = args["months"]
    asof = date.fromisoformat(now)
    complete = asof.day == calendar.monthrange(asof.year, asof.month)[1]
    training = t["history"] if complete or len(t["history"]) == 1 else t["history"][:-1]
    fc = forecast(training, months)
    fc["partial"] = not complete and len(t["history"]) == 1

    def simulate(option):
        cash = start["cash"] - option["cost"]
        gap = round(max(0, -cash), 2)
        unreserved = round(cash - sum(g["saved"] for g in t["goals"]), 2)
        low = cash
        debt = start["debt"]
        loan = option["loan"]
        rate = option["apr"] / 1200
        n = option["term"]
        emi = loan * rate / (1 - (1 + rate) ** (-n)) if rate > 1e-9 else loan / n
        path = []
        short = 0
        funds = {g["name"]: g["saved"] for g in t["goals"]}
        dates = {k: "Beyond horizon" for k in funds}
        for j, r in enumerate(fc["rows"]):
            income = max(0, r["income"] + option["raiseBy"])
            cost = max(0, r["expense"] + option["change"])
            old = min(debt, p["emi"])
            debt -= old
            loan *= 1 + rate
            paid = min(loan, emi)
            loan = max(0, loan - paid)
            flow = income - cost - old - paid
            cash += flow
            low = min(low, cash)
            left = max(0, min(flow - p["reserve"], cash - sum(funds.values())))
            month = shift(j + 1, now)
            for g in t["goals"]:
                k = g["name"]
                remaining = max(
                    1,
                    12 * (int(g["date"][:4]) - int(month[:4]))
                    + int(g["date"][5:7])
                    - int(month[5:7])
                    + 1,
                )
                pay = min(
                    left,
                    math.ceil((g["target"] - funds[k]) / remaining),
                    g["target"] - funds[k],
                )
                funds[k] += pay
                left -= pay
                if funds[k] >= g["target"] and dates[k] == "Beyond horizon":
                    dates[k] = "Already funded" if g["saved"] == g["target"] else month
            short += int(cash < 0 or flow < p["reserve"])
            path.append(
                dict(
                    month=month,
                    cash=round(cash, 2),
                    debt=round(debt + loan, 2),
                    income=round(income, 2),
                    expense=round(cost, 2),
                    payment=round(old + paid, 2),
                    **health(income, cost, old + paid, cash, debt + loan),
                )
            )
        key = (
            "loan"
            if option["loan"]
            else (
                "cash"
                if option["cost"]
                else "budget" if option["change"] or option["raiseBy"] else "base"
            )
        )
        score, factors = rank(
            path[-1], start, short / months, p["risk"], data["votes"].get(key, 0)
        )
        if gap:
            factors["Unfunded upfront cost"] = -150
            score = round(score - 150, 2)
        return dict(
            gap=gap,
            freeCash=unreserved,
            minimum=round(low, 2),
            name=option["name"],
            key=key,
            path=path,
            dates=dates,
            score=score,
            factors=factors,
            emi=round(emi, 2),
            short=short,
        )

    with ThreadPoolExecutor(max_workers=5) as pool:
        results = list(
            pool.map(
                simulate,
                [
                    dict(
                        name="Current plan",
                        cost=0,
                        loan=0,
                        apr=0,
                        term=1,
                        raiseBy=0,
                        change=0,
                    )
                ]
                + args["options"],
            )
        )
    return dict(
        forecast=fc, results=sorted(results, key=lambda x: -x["score"]), start=start
    )
