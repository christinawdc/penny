import Access from "./Access";
import React, { useState as S, useEffect as E } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  Target,
  TrendingUp,
  GitFork,
  History,
  ShieldCheck,
  Plus,
  Bell,
  ChevronRight,
  X,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  ArrowDownLeft,
  PiggyBank,
  CalendarDays,
  Info,
  Sparkles,
  Plane,
  Laptop,
  Upload,
  Trash2,
  Pencil,
  Send,
  LogOut,
  Layers,
  ArrowRight,
  Menu,
  UserRound,
} from "lucide-react";
import "@fontsource-variable/inter/index.css";
import "./style.css";
const pages = [
  "Overview",
  "Transactions",
  "Budgets",
  "Goals",
  "Digital twin",
  "Forecast",
  "Scenario Studio",
  "Decision history",
  "Assistant",
  "Profile",
  "Privacy",
];
const icons = [
  LayoutDashboard,
  ArrowLeftRight,
  ChartPie,
  Target,
  Layers,
  TrendingUp,
  GitFork,
  History,
  Sparkles,
  UserRound,
  ShieldCheck,
];
const kinds = [
  "Income",
  "Expense",
  "Investment",
  "Withdrawal",
  "Savings",
  "Loan",
  "Repayment",
];
const colors = ["#14785e", "#e99c3b", "#6776cd", "#b35c86", "#2984a7"];
const money = (v) =>
  (v < 0 ? "−" : "") +
  "₹" +
  Math.abs(v).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const month = (m) =>
  new Date(m.slice(0, 7) + "-01T12:00").toLocaleString("en-GB", {
    month: "short",
    year: "numeric",
  });
const formObj = (f) =>
  Object.fromEntries(
    [...f.elements]
      .filter((x) => x.name)
      .map((x) => [x.name, x.type === "number" ? Number(x.value) : x.value]),
  );
async function api(path, body) {
  let res = await fetch(
    "/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: {
            "Content-Type":
              body instanceof File
                ? body.name.toLowerCase().endsWith(".csv")
                  ? "text/csv"
                  : "application/pdf"
                : "application/json",
          },
          body: body instanceof File ? body : JSON.stringify(body),
        },
  );
  let j = await res
    .json()
    .catch(() => ({ detail: "Server unavailable. Check the terminal." }));
  if (!res.ok)
    throw Error(
      Array.isArray(j.detail)
        ? j.detail.map((e) => e.loc.slice(1).join(" ") + " " + e.msg).join(", ")
        : j.detail,
    );
  return j;
}
function Field({
  label,
  name,
  v,
  options,
  type = "number",
  min = 0,
  max,
  step = 0.01,
  ...rest
}) {
  return (
    <label>
      {label}
      {options ? (
        <select name={name} defaultValue={v} {...rest}>
          {options.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      ) : (
        <input
          required
          type={type}
          min={min}
          max={max}
          step={type === "number" ? step : undefined}
          name={name}
          defaultValue={v}
          {...rest}
        />
      )}
    </label>
  );
}
function Brand() {
  return (
    <div className="brand">
      <svg width="36" height="36" viewBox="0 0 36 36">
        <path fill="#11684e" d="M1 12L17 3l16 9-8 5-8-5-8 5v13L1 25Z" />
        <path fill="#46b48b" d="M12 19l6-4 7 4 8-5v9l-15 9-6-4Z" />
      </svg>
      FinTwin
    </div>
  );
}
function Factors({ data, unit = "" }) {
  return (
    <div className="factors">
      {Object.entries(data).map(([k, v]) => (
        <div key={k}>
          <div className="row">
            {k}
            <b>
              {v > 0 ? "+" : ""}
              {unit}
              {v}
            </b>
          </div>
          <progress
            value={Math.abs(v)}
            max={Math.max(1, ...Object.values(data).map(Math.abs))}
            className={v < 0 ? "neg" : ""}
          />
        </div>
      ))}
    </div>
  );
}
function Gauge({ score }) {
  const point = (a, r) => [
    128 - r * Math.cos(a * Math.PI),
    120 - r * Math.sin(a * Math.PI),
  ];
  return (
    <svg className="gauge" viewBox="0 0 256 134">
      {["#ec8569", "#f3b251", "#f0d16a", "#a7d38f", "#55b791", "#13785b"].map(
        (c, i) => (
          <path
            key={c}
            fill="none"
            stroke={c}
            strokeWidth={15}
            strokeLinecap="round"
            d={
              "M" +
              point(i / 6 + 0.026, 109) +
              " A109 109 0 0 1 " +
              point((i + 1) / 6 - 0.026, 109)
            }
          />
        ),
      )}
      <circle
        cx={point(score / 100, 109)[0]}
        cy={point(score / 100, 109)[1]}
        r="8"
        stroke="white"
        strokeWidth="3"
        fill="#193e32"
      />
      <text
        x="128"
        y="98"
        textAnchor="middle"
        fontWeight="700"
        fontSize="49"
        fill="#132d25"
      >
        {score}
      </text>
      <text
        x="128"
        y="122"
        textAnchor="middle"
        fontWeight="500"
        fontSize="14"
        fill="#718079"
      >
        out of 100
      </text>
    </svg>
  );
}
function Spark({ data, k, color }) {
  let values = data.map((x) => x[k]),
    min = Math.min(...values),
    max = Math.max(...values);
  let points = values.map((v, i) => [
    (i * 100) / (values.length - 1 || 1),
    34 - (30 * (v - min)) / (max - min || 1),
  ]);
  let d = points
    .map(([x, y], i) => (i ? "L" + x + " " + y : "M" + x + " " + y))
    .join(" ");
  return (
    <svg className="spark" viewBox="0 0 102 44">
      <defs>
        <linearGradient id={k} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".24" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={d + " L100 44 L0 44Z"} fill={"url(#" + k + ")"} />
      <path
        d={d}
        stroke={color}
        strokeWidth="2.3"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}
const CashChart = React.lazy(() =>
  import("./Charts").then((m) => ({ default: m.CashChart })),
);
const Projection = React.lazy(() =>
  import("./Charts").then((m) => ({ default: m.Projection })),
);
function Dashboard({ d, go, modal }) {
  const { history: h, goals, tips } = d.twin,
    c = h.at(-1),
    prev = h.at(-2);

  return (
    <>
      <div className="stats">
        {[
          ["income", "Income", ArrowDownLeft, "#198864"],
          ["expense", "Expenses", ArrowUpRight, "#df922f"],
          ["surplus", "Monthly savings", PiggyBank, "#7663c8"],
          ["worth", "Net worth", Wallet, "#4184ce"],
        ].map(([k, title, Icon, color], i) => {
          let diff = prev?.[k]
            ? (100 * (c[k] - prev[k])) / Math.abs(prev[k])
            : null;
          return (
            <section key={k} className="stat">
              <div className="inline">
                <span
                  className="square"
                  style={{ background: color + "17", color }}
                >
                  <Icon size={18} />
                </span>
                {title}
              </div>
              <strong>{money(c[k])}</strong>
              <Spark data={h} k={k} color={color} />
              <div className="comparison">
                {diff === null ? (
                  "No prior data"
                ) : (
                  <>
                    <b className={diff < 0 != (i === 1) ? "bad" : ""}>
                      {diff < 0 ? (
                        <ArrowDownRight size={14} />
                      ) : (
                        <ArrowUpRight size={14} />
                      )}{" "}
                      {Math.abs(diff).toFixed(1)}%
                    </b>{" "}
                    vs last month
                  </>
                )}
              </div>
            </section>
          );
        })}
      </div>
      <div className="split">
        <React.Suspense fallback={<section>Loading cash flow…</section>}>
          <CashChart h={h} />
        </React.Suspense>
        <section className="health">
          <div className="row">
            <h2>Financial health</h2>
            <button title="How the score works" onClick={() => modal("score")}>
              <Info size={17} />
            </button>
          </div>
          <Gauge score={c.score} />
          <center>
            <b className="pill">
              {c.score >= 80
                ? "Excellent"
                : c.score >= 65
                  ? "Good"
                  : c.score >= 45
                    ? "Fair"
                    : "Needs attention"}
            </b>
          </center>
          <div className="metrics">
            {[
              ["Savings rate", c.rate + "%"],
              ["Debt-to-income", c.burden + "%"],
              [
                "Emergency cover",
                c.expense + c.paid ? c.cover + " months" : "No outflows",
              ],
            ].map(([k, v]) => (
              <div className="row" key={k}>
                {k}
                <b>{v}</b>
              </div>
            ))}
          </div>
        </section>
      </div>
      <div className="split">
        <section>
          <div className="row">
            <h2>Goal progress</h2>
            <button className="link" onClick={() => go(3)}>
              View all <ArrowRight size={15} />
            </button>
          </div>
          {goals.length ? (
            goals.slice(0, 3).map((g, i) => <GoalRow key={i} g={g} i={i} />)
          ) : (
            <p>Set your first goal to track progress.</p>
          )}
        </section>
        <section className="insight">
          <div className="inline">
            <Sparkles size={19} />
            <h2>Smart insights</h2>
          </div>
          {(tips.length
            ? tips
            : [
                "Compare a new purchase with your current plan before committing.",
              ]
          )
            .slice(0, 2)
            .map((t, i) => (
              <p key={i}>{t}</p>
            ))}
          <button className="link" onClick={() => go(6)}>
            Explore scenarios <ArrowRight size={16} />
          </button>
        </section>
      </div>
    </>
  );
}
function GoalRow({ g, i }) {
  const Icon = /emergency/i.test(g.name)
    ? ShieldCheck
    : /trip|travel/i.test(g.name)
      ? Plane
      : /laptop/i.test(g.name)
        ? Laptop
        : Target;
  return (
    <div className="goal">
      <span
        className="square"
        style={{ background: colors[i % 5] + "18", color: colors[i % 5] }}
      >
        <Icon size={21} />
      </span>
      <div>
        <div className="row">
          <b>{g.name}</b>
          <small>
            {money(g.saved)} / {money(g.target)}
          </small>
        </div>
        <progress
          value={g.saved}
          max={g.target}
          style={{ "--bar": colors[i % 5] }}
        />
      </div>
      <b>{Math.round((g.saved / g.target) * 100)}%</b>
    </div>
  );
}
function EntryForm({ item = {}, today }) {
  return (
    <>
      <Field
        name="kind"
        label="Type"
        options={kinds}
        v={item.kind || "Expense"}
      />
      <Field
        name="amount"
        label="Amount (₹)"
        min={0.01}
        v={item.amount || ""}
      />
      <Field
        type="date"
        name="date"
        label="Date"
        max={today}
        v={item.date ?? today}
      />
      <Field
        type="text"
        name="category"
        label="Category"
        list="cats"
        v={item.category}
        maxLength={80}
      />
      <datalist id="cats">
        {[
          "Salary",
          "Food",
          "Rent",
          "Travel",
          "Shopping",
          "Utilities",
          "Entertainment",
          "EMI",
        ].map((c) => (
          <option key={c}>{c}</option>
        ))}
      </datalist>
      <Field
        label="Description"
        name="note"
        type="text"
        required={false}
        maxLength={100}
        v={item.note}
      />
    </>
  );
}
function Import({ rows, d, save }) {
  const [items, set] = S(rows.map((x, i) => ({ ...x, id: i })));
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        save(items.map(({ warning, id, ...x }) => x));
      }}
    >
      <p>
        Review every row. Remove incorrect entries. Compare the count with the
        PDF as unrecognized lines are skipped.
      </p>
      {items.map((x, i) => (
        <div className="review" key={x.id}>
          <div className="row">
            <b>
              #{i + 1} {x.warning}
            </b>
            <button
              type="button"
              onClick={() => set(items.filter((y) => y !== x))}
            >
              <Trash2 />
            </button>
          </div>
          <div
            className="grid"
            onChange={(e) =>
              set(
                items.map((y) =>
                  y === x
                    ? {
                        ...x,
                        [e.target.name]:
                          e.target.type === "number"
                            ? +e.target.value
                            : e.target.value,
                      }
                    : y,
                ),
              )
            }
          >
            <EntryForm item={x} today={d.today} />
          </div>
        </div>
      ))}
      <button className="primary" disabled={!items.length}>
        Confirm {items.length} entries
      </button>
    </form>
  );
}
function Ledger({ d, edit, remove, upload, importFinny, go }) {
  const [search, set] = S(""),
    [kind, filter] = S("All types"),
    [period, selectPeriod] = S(""),
    [count, more] = S(50);
  const filtered = d.tx
    .map((x, i) => ({ ...x, i }))
    .reverse()
    .sort((a, b) => b.date.localeCompare(a.date))
    .filter(
      (x) =>
        (!period || x.date.startsWith(period)) &&
        (kind === "All types" || x.kind === kind) &&
        Object.values(x).join(" ").toLowerCase().includes(search.toLowerCase()),
    );
  const sum = (k) =>
    filtered.reduce((a, x) => (x.kind === k ? a + x.amount : a), 0);

  return (
    <section>
      <div className="row wrap">
        <div className="inline">
          <input
            aria-label="Search transactions"
            placeholder="Search transactions"
            value={search}
            onChange={(e) => set(e.target.value)}
          />
          <select
            aria-label="Filter type"
            onChange={(e) => filter(e.target.value)}
          >
            {["All types", ...kinds].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </div>
        {!d.demo && !d.finnySource && !d.tx.length && !d.goals.length && (
          <label className="btn">
            <Upload size={16} /> Import Finny 4 JSON
            <input
              hidden
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files[0];
                e.target.value = "";
                if (file) importFinny(file);
              }}
            />
          </label>
        )}
        {d.finnySource && (
          <button
            className="btn"
            onClick={() => {
              const url = URL.createObjectURL(
                new Blob([JSON.stringify(d.finnySource, null, 2)], {
                  type: "application/json",
                }),
              );
              const a = document.createElement("a");
              a.href = url;
              a.download = "Finny4-imported-plan.json";
              a.click();
              setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
          >
            Download original Finny plan
          </button>
        )}
        {d.permissions.pdf ? (
          <label className="btn">
            <Upload size={16} />
            Import PDF or CSV
            <input
              hidden
              type="file"
              accept=".pdf,.csv"
              onChange={(e) => {
                if (e.target.files[0]) upload(e.target.files[0]);
                e.target.value = "";
              }}
            />
          </label>
        ) : (
          <button className="btn" onClick={() => go(10)}>
            Enable statement import
          </button>
        )}
      </div>
      <div className="row wrap block">
        <select
          aria-label="Transaction month"
          className="small"
          value={period}
          onChange={(e) => selectPeriod(e.target.value)}
        >
          <option value="">All months</option>
          {[...new Set(d.tx.map((x) => x.date.slice(0, 7)))]
            .sort()
            .reverse()
            .map((x) => (
              <option key={x} value={x}>
                {month(x)}
              </option>
            ))}
        </select>
        <span>
          {filtered.length} entries · Income {money(sum("Income"))} · Expenses{" "}
          {money(sum("Expense"))}
        </span>
        <button
          disabled={!filtered.length}
          className="btn"
          onClick={() => exportCsv(filtered)}
        >
          Export CSV
        </button>
      </div>
      {!filtered.length && (
        <p>No matching entries. Add a transaction or change the filters.</p>
      )}
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {["Date", "Description", "Category", "Type", "Amount", ""].map(
                (x) => (
                  <th key={x}>{x}</th>
                ),
              )}
            </tr>
          </thead>
          <tbody>
            {filtered.slice(0, count).map((x) => (
              <tr key={x.i}>
                <td>{x.date}</td>
                <td>{x.note || "—"}</td>
                <td>{x.category}</td>
                <td>{x.kind}</td>
                <td>{money(x.amount)}</td>
                <td>
                  <div className="inline">
                    <button title="Edit" onClick={() => edit(x.i)}>
                      <Pencil size={16} />
                    </button>
                    <button title="Delete" onClick={() => remove(x.i)}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {filtered.length > count && (
        <button className="btn" onClick={() => more(count + 50)}>
          Show more
        </button>
      )}{" "}
    </section>
  );
}
function Budget({ d }) {
  const { budget, tips, goals, saving, payment, history } = d.twin;
  return (
    <>
      <section>
        <h2>Monthly allocation</h2>
        <p>
          Current income funds expenses and scheduled repayments first, then
          your savings floor and goals in priority order. Limits use up to four
          months of category spending.
        </p>
        <div className="grid">
          {Object.entries({
            Expenses: history.at(-1).expense,
            "Debt payment": payment,
            Goals: goals.reduce((s, g) => s + g.pay, 0),
            "Remaining savings": saving,
          }).map(([k, v]) => (
            <div className="box" key={k}>
              {k}
              <h2>{money(v)}</h2>
            </div>
          ))}
        </div>
      </section>
      <div className="split">
        <section>
          <h2>Adaptive limits</h2>
          {!budget.length && <p>Add expenses to generate limits.</p>}
          {budget.map((x) => (
            <div className="block" key={x.name}>
              <div className="row">
                <b>
                  {x.name} {x.recurring && <small>Recurring</small>}
                </b>
                {money(x.spent)} / {money(x.limit)}
              </div>
              <progress
                className={x.spent > x.limit ? "neg" : ""}
                value={Math.min(x.limit || 1, x.spent)}
                max={x.limit || 1}
              />
            </div>
          ))}
        </section>
        <section>
          <h2>Spending insights</h2>
          {tips.length ? (
            tips.map((t) => <p key={t}>{t}</p>)
          ) : (
            <p>No alerts this month.</p>
          )}
        </section>
      </div>
    </>
  );
}
function Profile({ p, save }) {
  return (
    <section>
      <h2>Personal details</h2>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          save(formObj(e.target));
        }}
      >
        <div className="grid">
          <Field type="text" name="name" label="Name" v={p.name} />
          <Field name="age" label="Age" min={13} max={110} step={1} v={p.age} />
          <Field
            name="stage"
            label="Life stage"
            options={[
              "Student",
              "Employed",
              "Self-employed",
              "Career break",
              "Retired",
            ]}
            v={p.stage}
          />
          <Field
            name="risk"
            label="Risk tolerance"
            options={["Low", "Medium", "High"]}
            v={p.risk}
          />
          <Field
            type="text"
            name="sources"
            label="Income sources"
            v={p.sources}
          />
        </div>
        <h2>Opening balances & constraints</h2>
        <p>
          Use balances before the first recorded transaction. Enter actual
          income and payments in Transactions. Forecasts assume your scheduled
          principal payment continues until the opening debt is cleared.
        </p>
        <div className="grid">
          {[
            ["cash", "Opening cash"],
            ["invest", "Opening investments"],
            ["debt", "Opening debt"],
            ["emi", "Monthly principal payment"],
            ["reserve", "Monthly savings floor"],
          ].map(([k, l]) => (
            <Field name={k} key={k} label={l + " (₹)"} v={p[k]} />
          ))}
        </div>
        <button className="primary">Save profile</button>
      </form>
    </section>
  );
}
function Results({ r, act, reload }) {
  const [metric, set] = S("cash"),
    [idx, pick] = S(0),
    [vote, rate] = S(r.vote);
  const { results, args, forecast } = r,
    main = results[0],
    isForecast = !args.options.length;
  let lower = 0,
    upper = 0;
  let paths = main.path.map((p, i) => {
    const row = forecast.rows[i];
    const lo = row.incomeRange[0] - row.expenseRange[1] - p.payment;
    const hi = row.incomeRange[1] - row.expenseRange[0] - p.payment;
    lower += lo - p.surplus;
    upper += hi - p.surplus;
    return {
      cashRange: [p.cash + lower, p.cash + upper],
      surplusRange: [lo, hi],
      month: p.month,
      ...Object.fromEntries(
        results.map((x, j) => ["p" + j, x.path[i][metric]]),
      ),
      ...row,
    };
  });
  const step = forecast.rows[idx],
    base = results.find((x) => x.name === "Current plan");
  const best = args.options.find((x) => x.name === main.name);
  return (
    <>
      <section id={isForecast ? undefined : "comparison"}>
        <div className="row wrap">
          <h2>{isForecast ? "Projected finances" : "Scenario comparison"}</h2>
          <select
            className="small"
            aria-label="Projection metric"
            value={metric}
            onChange={(e) => set(e.target.value)}
          >
            {Object.entries({
              cash: "Cash balance",
              debt: "Debt",
              surplus: "Monthly savings",
              score: "Health score",
              income: "Income",
              expense: "Expenses",
            }).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
        <div className="row wrap">
          <p>
            {r.asof} · {r.version} · {forecast.method} · {args.months} months
          </p>
          <button className="link" onClick={() => exportRun(r)}>
            Export projection CSV
          </button>
        </div>
        <React.Suspense fallback={<p>Loading projection…</p>}>
          <Projection {...{ paths, metric, isForecast, results }} />
        </React.Suspense>
        {!isForecast && (
          <>
            <p>
              Ranked by cash growth, final debt, health, shortfall months and
              feedback. Goal dates show when each target is funded within this
              simulation.
            </p>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Plan",
                      "Points",
                      "Final cash",
                      "Debt",
                      "Health",
                      "New EMI",
                      "Shortfall months",
                      "Lowest cash",
                      "Upfront gap",
                      ...Object.keys(main.dates),
                    ].map((v, i) => (
                      <th key={i}>{v}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {results.map((x) => (
                    <tr key={x.name}>
                      <td>{x.name}</td>
                      <td>{x.score}</td>
                      <td>{money(x.path.at(-1).cash)}</td>
                      <td>{money(x.path.at(-1).debt)}</td>
                      <td>{x.path.at(-1).score}</td>
                      <td>{money(x.emi)}</td>
                      <td>{x.short}</td>
                      <td>{x.minimum == null ? "—" : money(x.minimum)}</td>
                      <td>{x.gap == null ? "—" : money(x.gap)}</td>
                      {Object.values(x.dates).map((v, i) => (
                        <td key={i}>{v}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="box">
              <h2>Top plan · {main.name}</h2>
              {results
                .filter((x) => x.freeCash < 0)
                .map((x) => (
                  <p className="warning" key={x.name}>
                    {x.name} ·{" "}
                    {x.gap > 0
                      ? "Upfront cost exceeds cash by " + money(x.gap)
                      : "Spending would leave " +
                        money(-x.freeCash) +
                        " of earmarked goal money uncovered."}
                  </p>
                ))}
              <p>
                {main.short
                  ? "Review the savings floor or reduce expenses first. Even the top plan has a shortfall. "
                  : ""}
                {!best
                  ? "Keep your current budget and postpone the alternatives."
                  : `Plan for ${money(best.cost)} upfront and ${money(main.emi)} in new monthly payments. Adjust monthly spending by ${money(best.change)} and income by ${money(best.raiseBy)}.`}{" "}
                Final cash differs from the current plan by{" "}
                {money(main.path.at(-1).cash - base.path.at(-1).cash)}.
              </p>
              {vote ? (
                <b>{vote}</b>
              ) : (
                <div className="inline">
                  {["Accepted", "Ignored", "Rejected"].map((v, i) => (
                    <button
                      className="btn"
                      key={v}
                      onClick={() =>
                        act(async () => {
                          await api("feedback", { id: r.id, vote: v });
                          rate(v);
                          await reload();
                        })
                      }
                    >
                      {["Accept", "Ignore", "Reject"][i]}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {results.map((x) => (
              <details key={x.name}>
                <summary>
                  {x.name} · Why {x.score} points?
                </summary>
                <p>
                  Positive factors raise the ranking. Shortfall counts months
                  with negative cash or savings below your floor.
                </p>
                <Factors data={x.factors} />
              </details>
            ))}
          </>
        )}
      </section>
      <section>
        <div className="row wrap">
          <h2>Forecast details</h2>
          <select
            aria-label="Forecast detail month"
            className="small"
            onChange={(e) => pick(+e.target.value)}
          >
            {paths.map((x, i) => (
              <option key={i} value={i}>
                {month(x.month)}
              </option>
            ))}
          </select>
        </div>
        <p>
          {forecast.used ? (
            <>
              Using {forecast.used} months through {month(forecast.through)}.{" "}
              {forecast.partial
                ? "Only the current partial month is available. Treat results as preliminary. "
                : ""}
              {forecast.metrics[0]
                ? "Each series uses the best of three models on rolling validation. The shaded range uses 1.96 times the larger of validation RMSE and the last holdout error."
                : "Limited data. Using an average with a ±20% range."}
            </>
          ) : (
            "Saved forecast from version 1."
          )}{" "}
          Cash bands accumulate monthly extremes. Ranges are illustrative.
        </p>
        <div className="grid">
          {["income", "expense"].map((k, i) => (
            <div className="box" key={k}>
              <h3>
                {i ? "Expenses" : "Income"} · {money(step[k])}
              </h3>
              {forecast.metrics[i]?.model && (
                <p>
                  {forecast.metrics[i].model} · {forecast.metrics[i].folds}{" "}
                  validation folds · Holdout error{" "}
                  {money(forecast.metrics[i].holdout)}
                </p>
              )}
              {step[k + "Range"].map(money).join(" – ")}
              <p>
                {forecast.metrics[i] &&
                  "Mean absolute error " +
                    money(forecast.metrics[i].MAE) +
                    " · RMSE " +
                    money(forecast.metrics[i].RMSE)}
              </p>
              <Factors data={i ? step.outFactors : step.inFactors} unit="₹" />
            </div>
          ))}
        </div>
        <p>
          SHAP contributions show the contribution of the selected model’s
          inputs to each amount. Scenario adjustments apply after this forecast.
        </p>
        {results.map((x) => (
          <details key={x.name}>
            <summary>{x.name} · Monthly figures and health factors</summary>
            <Factors data={x.path[idx].factors} />
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Month",
                      "Income",
                      "Expenses",
                      "Debt paid",
                      "Surplus",
                      "Cash",
                      "Debt",
                      "Health",
                    ].map((k) => (
                      <th key={k}>{k}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {x.path.map((y) => (
                    <tr key={y.month}>
                      <td>{y.month}</td>
                      {[
                        "income",
                        "expense",
                        "payment",
                        "surplus",
                        "cash",
                        "debt",
                      ].map((k) => (
                        <td key={k}>{money(y[k])}</td>
                      ))}
                      <td>{y.score}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        ))}
      </section>
    </>
  );
}
const option = (i) => ({
  name: ["Save more", "Finance purchase", "Career change", "Higher education"][
    i
  ],
  cost: [0, 20000, 0, 60000][i],
  loan: i === 1 ? 100000 : 0,
  term: 24,
  apr: 10,
  raiseBy: i === 2 ? 8000 : 0,
  change: i === 0 ? -3000 : 0,
});
function Studio({ forecast = false, act, reload, initial }) {
  const [options, set] = S(initial?.args.options || [option(0), option(1)]),
    [r, result] = S(initial),
    [months, horizon] = S(initial?.args.months || 12);
  function submit() {
    act(async () => {
      let next = await api("scenarios/run", {
        months,
        options: forecast ? [] : options,
      });
      result(next);
      setTimeout(
        () =>
          document
            .getElementById("comparison")
            ?.scrollIntoView({ behavior: "smooth" }),
        100,
      );
    });
  }
  E(() => {
    if (forecast && !initial) submit();
  }, []);
  return (
    <>
      <section>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <div className="row wrap">
            <h2>
              {forecast ? "Forecast horizon" : "Compare with your current plan"}
            </h2>
            <Field
              label="Months (1–120)"
              min={1}
              max={120}
              step={1}
              value={months}
              onChange={(e) =>
                horizon(e.target.value === "" ? "" : +e.target.value)
              }
            />
          </div>
          {!forecast && (
            <>
              <p>
                Use signed monthly changes. A negative expense change increases
                savings. Upfront cost excludes the financed portion, which goes
                directly to the seller. No resale value or returns are assumed.
              </p>
              <div className="grid">
                {options.map((o, i) => (
                  <div key={i} className="box">
                    <div className="row">
                      <h3>Option {i + 1}</h3>
                      {options.length > 1 && (
                        <button
                          type="button"
                          title="Remove"
                          onClick={() => set(options.filter((_, j) => i !== j))}
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                    {Object.entries({
                      name: "Plan name",
                      cost: "Upfront cost (₹)",
                      loan: "New loan (₹)",
                      apr: "Annual interest (%)",
                      term: "Term (months)",
                      raiseBy: "Monthly income change (₹)",
                      change: "Monthly expense change (₹)",
                    }).map(([k, v]) => (
                      <Field
                        key={k}
                        type={k === "name" ? "text" : "number"}
                        label={v}
                        min={
                          ["change", "raiseBy"].includes(k)
                            ? -1e10
                            : k === "term"
                              ? 1
                              : 0
                        }
                        step={k === "term" ? 1 : 0.01}
                        max={k === "apr" ? 100 : k === "term" ? 480 : 1e10}
                        value={o[k]}
                        onChange={(e) =>
                          set(
                            options.map((x, j) =>
                              i !== j
                                ? x
                                : {
                                    ...x,
                                    [k]:
                                      k === "name" || e.target.value === ""
                                        ? e.target.value
                                        : +e.target.value,
                                  },
                            ),
                          )
                        }
                      />
                    ))}
                  </div>
                ))}
              </div>
              {options.length < 4 && (
                <button
                  type="button"
                  className="btn"
                  onClick={() =>
                    set([
                      ...options,
                      [0, 1, 2, 3]
                        .map(option)
                        .find((y) => !options.some((x) => x.name === y.name)),
                    ])
                  }
                >
                  + Add option
                </button>
              )}
            </>
          )}
          <button className="primary">
            {forecast ? "Update forecast" : "Run comparison"}{" "}
            <ArrowRight size={16} />
          </button>
        </form>
      </section>
      {r && <Results key={r.id} {...{ r, act, reload }} />}
    </>
  );
}
function Past({ act, reload, snap = false }) {
  const [pair, compare] = S([]),
    [items, set] = S([]),
    [r, result] = S(null),
    [filter, choose] = S(snap ? "Snapshot" : "Decisions");
  E(() => {
    act(async () => set(await api("events")));
  }, []);
  return (
    <>
      {r && (
        <>
          <button className="btn" onClick={() => result(null)}>
            ← Back to history
          </button>
          {r.results ? (
            <>
              <section>
                <div className="row wrap">
                  <h2>Saved assumptions</h2>
                  <button
                    className="btn"
                    onClick={() =>
                      act(async () => result(await api("replay/" + r.id, {})))
                    }
                  >
                    Replay original inputs
                  </button>
                </div>
                {r.args.options.map((x) => (
                  <p key={x.name}>
                    {x.name} · Upfront {money(x.cost)} · Loan {money(x.loan)} at{" "}
                    {x.apr}% for {x.term} months · Income change{" "}
                    {money(x.raiseBy)} · Spending change {money(x.change)}
                  </p>
                ))}
              </section>
              <Results key={r.id} {...{ r, act, reload }} />
            </>
          ) : (
            <section>
              <h2>Historical snapshot</h2>
              <pre>{JSON.stringify(r, null, 2)}</pre>
            </section>
          )}
        </>
      )}
      {!r && (
        <section>
          <div className="row">
            <h2>{snap ? "Twin snapshots" : "Activity"}</h2>
            {!snap && (
              <select
                className="small"
                aria-label="History filter"
                onChange={(e) => choose(e.target.value)}
              >
                {["Decisions", "Snapshot", "Audit log"].map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            )}
          </div>
          <p>
            Select a saved run to inspect it. Compare any two decisions using
            the checkboxes.
          </p>
          {filter === "Decisions" && pair.length > 0 && (
            <div className="box">
              <div className="row">
                <h3>Saved outcomes</h3>
                <button className="link" onClick={() => compare([])}>
                  Clear
                </button>
              </div>
              <p>
                Each run uses its own starting balance and horizon. Check the
                dates before comparing final values.
              </p>
              <div className="scroll">
                <table>
                  <thead>
                    <tr>
                      {[
                        "Run",
                        "As of",
                        "Plan",
                        "Months",
                        "Starting cash",
                        "Final cash",
                        "Final debt",
                        "Health",
                      ].map((k) => (
                        <th key={k}>{k}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pair.flatMap((record, i) =>
                      record.results.map((plan) => (
                        <tr key={record.id + plan.name}>
                          <td>{i + 1}</td>
                          <td>{record.asof}</td>
                          <td>{plan.name}</td>
                          <td>{record.args.months}</td>
                          <td>{money(record.start.cash)}</td>
                          <td>{money(plan.path.at(-1).cash)}</td>
                          <td>{money(plan.path.at(-1).debt)}</td>
                          <td>{plan.path.at(-1).score}</td>
                        </tr>
                      )),
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
          {items
            .filter(
              (x) =>
                filter === "Audit log" ||
                (filter === "Snapshot"
                  ? x.kind === filter
                  : ["Forecast", "Scenario"].includes(x.kind)),
            )
            .map((x) => (
              <div className="inline" key={x.id}>
                {filter === "Decisions" && (
                  <input
                    aria-label="Compare run"
                    type="checkbox"
                    checked={pair.some((y) => y.id === x.id)}
                    onChange={(e) =>
                      e.target.checked
                        ? act(async () =>
                            compare([
                              ...pair.slice(-1),
                              { ...(await api("events/" + x.id)), id: x.id },
                            ]),
                          )
                        : compare(pair.filter((y) => y.id !== x.id))
                    }
                  />
                )}
                <button
                  className="row record"
                  disabled={
                    ![
                      "Forecast",
                      "Scenario",
                      "Snapshot",
                      "Permissions",
                      "Feedback",
                    ].includes(x.kind)
                  }
                  onClick={() =>
                    act(async () =>
                      result({ ...(await api("events/" + x.id)), id: x.id }),
                    )
                  }
                >
                  {x.kind}
                  <small>{new Date(x.stamp).toLocaleString()}</small>
                  <ChevronRight size={15} />
                </button>
              </div>
            ))}
        </section>
      )}
    </>
  );
}
function Chat({ d, act }) {
  const [online, set] = S(false),
    [msgs, add] = S([]),
    [question, ask] = S("");
  return (
    <section>
      <h2>Financial assistant</h2>
      <p>
        Educational decision support only. This is not professional financial
        advice.
      </p>
      {d.llm && d.permissions.external ? (
        <label>
          <input
            type="checkbox"
            checked={online}
            onChange={() => set(!online)}
          />{" "}
          Send my question to OpenAI. Leave out personal details.
        </label>
      ) : (
        <p>
          Local mode · Rule-based answers. An API key and permission are
          required for OpenAI.
        </p>
      )}
      <p>
        {d.permissions.chat
          ? "Using your savings rate, debt burden, surplus and emergency cover."
          : "Personalization is off. Change it in Privacy."}
      </p>
      <div className="inline wrap">
        {["How much can I save?", "Explain EMI", "Emergency cover"].map((x) => (
          <button className="btn" key={x} onClick={() => ask(x)}>
            {x}
          </button>
        ))}
      </div>
      {msgs.map(([q, a], i) => (
        <div className="box" key={i}>
          <b>{q}</b>
          <p>{a}</p>
        </div>
      ))}
      <form
        className="inline"
        onSubmit={(e) => {
          e.preventDefault();
          act(async () => {
            let reply = await api("chat", { question, online });
            add([...msgs, [question, reply]]);
            ask("");
          });
        }}
      >
        <input
          required
          maxLength={500}
          value={question}
          onChange={(e) => ask(e.target.value)}
          placeholder="Ask about your finances"
        />
        <button className="primary">
          <Send size={16} />
          Send
        </button>
      </form>
    </section>
  );
}
function exportCsv(rows) {
  downloadTable("transactions", [
    ["Date", "Description", "Category", "Type", "Amount"],
    ...rows.map((x) => [x.date, x.note, x.category, x.kind, x.amount]),
  ]);
}
function exportRun(r) {
  downloadTable("projection", [
    [
      "Plan",
      "Month",
      "Income",
      "Expenses",
      "Debt payment",
      "Savings",
      "Cash",
      "Debt",
      "Health",
    ],
    ...r.results.flatMap((plan) =>
      plan.path.map((x) => [
        plan.name,
        x.month,
        x.income,
        x.expense,
        x.payment,
        x.surplus,
        x.cash,
        x.debt,
        x.score,
      ]),
    ),
  ]);
}
function downloadTable(filename, lines) {
  const quote = (v) =>
    typeof v === "number"
      ? String(v)
      : '"' +
        String(v)
          .replace(/^[\s]*[=+@-]/, (m) => "'" + m)
          .replaceAll('"', '""') +
        '"';

  const url = URL.createObjectURL(
    new Blob(
      ["\ufeff" + lines.map((r) => r.map(quote).join(",")).join("\r\n")],
      { type: "text/csv;charset=utf-8" },
    ),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "FinTwin-" + filename + ".csv";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}
function App() {
  const [d, data] = S(null),
    [page, setPage] = S(0),
    [dialog, modal] = S(null),
    [error, err] = S(""),
    [busy, wait] = S(false),
    [menu, toggle] = S(false),
    [toast, say] = S("");
  const go = (i) => {
    setPage(i);
    toggle(false);
    modal(null);
    window.scrollTo(0, 0);
  };
  const act = async (fn) => {
    wait(true);
    err("");
    try {
      await fn();
    } catch (e) {
      err(e.message);
      if (e.message === "Please sign in.") {
        go(0);
        data(false);
      }
    } finally {
      wait(false);
    }
  };
  const reload = async (i) => {
    let next = await api("state");
    data(next);
    if (!next.twin) go(10);
    else if (typeof i === "number") go(i);
  };
  E(() => {
    act(async () => {
      try {
        if (!(await api("access")).signedIn) {
          data(false);
          return;
        }
        await reload();
      } catch (e) {
        if (e.message !== "Please sign in.") {
          data(false);
          throw e;
        }
        data(false);
      }
    });
  }, []);
  E(() => {
    const sync = (e) => {
      if (e.key === "fintwin-session") window.location.reload();
    };
    window.addEventListener("storage", sync);
    const close = (e) => {
      if (e.key === "Escape") {
        modal(null);
        toggle(false);
      }
    };
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      window.removeEventListener("storage", sync);
    };
  }, []);
  const notify = (t) => {
    say(t);
    setTimeout(() => say(""), 2400);
  };
  const save = (kind, body) =>
    act(async () => {
      try {
        await api("change/" + kind, { ...body, rev: d.rev });
      } catch (e) {
        if (!e.message.includes("duplicate")) throw e;
        if (!confirm(e.message)) return;
        await api("change/" + kind, { ...body, rev: d.rev, confirm: true });
      }
      await reload();
      modal(null);
      notify("Changes saved");
    });
  const remove = (kind, index) =>
    confirm("Delete this record?") && save(kind, { index });
  const logout = () =>
    act(async () => {
      await api("auth/logout", {});
      localStorage.setItem("fintwin-session", String(Date.now()));
      data(false);
      go(0);
    });
  const status = (
    <>
      {busy && <div className="loading">Working…</div>}
      {(error || toast) && (
        <button
          role="alert"
          className={"toast " + (error ? "red" : "")}
          onClick={() => {
            err("");
            say("");
          }}
        >
          {error || toast}
          <X size={16} />
        </button>
      )}
    </>
  );
  if (!d)
    return (
      <>
        {status}
        {d === false ? (
          <Access {...{ api, act, reload, Brand, busy }} />
        ) : (
          <div className="auth">
            <Brand />
          </div>
        )}
      </>
    );
  const t = d.twin,
    c = t?.history.at(-1),
    p = d.profile,
    per = d.permissions,
    item = d.goals[dialog?.index];
  const tools = { act, reload };
  return (
    <div className={menu ? "app open" : "app"}>
      {status}
      {menu && <div className="shade" onClick={() => toggle(false)} />}
      <aside>
        <Brand />
        <nav>
          {pages.map((x, i) => {
            let Icon = icons[i];
            return (
              <React.Fragment key={x}>
                {[0, 4, 9].includes(i) && (
                  <h4>
                    {i === 0 ? "Workspace" : i === 4 ? "Planning" : "Account"}
                  </h4>
                )}
                <button
                  className={page === i ? "active" : ""}
                  onClick={() => go(i)}
                  disabled={!t && i !== 10}
                >
                  <Icon size={18} />
                  {x}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
        <div className="user">
          <button onClick={() => go(9)} disabled={!t}>
            <span className="avatar">
              {p.name
                .split(" ")
                .slice(0, 2)
                .map((x) => x[0])
                .join("")}
            </span>
            <div>
              {p.name}
              <small>{d.demo ? "Demo account" : p.stage}</small>
            </div>
          </button>
          <button
            title={d.demo ? "Sign in or register" : "Sign out"}
            onClick={logout}
          >
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <main>
        <header>
          <div className="inline">
            <button
              aria-label="Open navigation"
              className="mobile"
              onClick={() => toggle(true)}
            >
              <Menu />
            </button>
            <span className="crumb">
              Workspace <ChevronRight size={15} />
            </span>
            {pages[page]}
          </div>
          <div className="inline">
            {d.demo && (
              <button className="demo" onClick={logout}>
                Sign in
              </button>
            )}
            <button
              className="bell"
              aria-label="Alerts"
              onClick={() => modal("alerts")}
            >
              <Bell size={19} />
              {!!t?.tips.length && <i />}
            </button>
            <button
              className="primary"
              disabled={!t}
              onClick={() => modal({ type: "tx" })}
            >
              <Plus size={17} />
              Add transaction
            </button>
          </div>
        </header>
        <article>
          <div className="row heading">
            <div>
              <h1>{page === 0 ? "Financial overview" : pages[page]}</h1>
              {page === 0 && (
                <p>
                  Welcome back, {p.name.split(" ")[0]}.{" "}
                  {d.demo
                    ? "Here’s your sample financial snapshot."
                    : "Here’s your financial snapshot."}
                </p>
              )}
            </div>
            {page === 0 && (
              <div className="date">
                <CalendarDays size={16} />
                {new Date(d.today + "T12:00").toLocaleString("en-GB", {
                  month: "long",
                  year: "numeric",
                })}
              </div>
            )}
            {page === 3 && (
              <button
                className="primary"
                onClick={() => modal({ type: "goal" })}
              >
                <Plus size={16} />
                New goal
              </button>
            )}
          </div>
          {t && page === 0 && !d.tx.length && (
            <section className="insight">
              <h2>Start with your first month</h2>
              <p>
                Set your opening balances in Profile, then record income and
                expenses to personalize your projections.
              </p>
              <div className="inline wrap">
                <button className="btn" onClick={() => go(9)}>
                  Set balances
                </button>
                <button
                  className="primary"
                  onClick={() => modal({ type: "tx" })}
                >
                  Record an entry
                </button>
              </div>
            </section>
          )}
          {t && page === 0 && <Dashboard {...{ d, go, modal }} />}
          {page === 1 && (
            <Ledger
              d={d}
              go={go}
              edit={(index) => modal({ type: "tx", index })}
              remove={(i) => remove("tx", i)}
              importFinny={(file) =>
                act(async () => {
                  if (file.size > 10485760)
                    throw Error("Select a JSON export up to 10 MB.");
                  let source;
                  try {
                    source = JSON.parse(await file.text());
                  } catch {
                    throw Error("Choose a valid Finny 4 JSON export.");
                  }
                  if (
                    !Array.isArray(source?.accounts) ||
                    !Array.isArray(source.tx) ||
                    !Array.isArray(source.goals)
                  )
                    throw Error("Choose a Finny 4 export from Privacy centre.");
                  const transfers = source.tx.filter(
                    (t) => t?.type === "Transfer",
                  ).length;
                  if (
                    !confirm(
                      `Import ${source.accounts.length} accounts as combined cash, ${source.tx.length - transfers} ledger entries and ${source.goals.length} goals?\n\n${transfers} internal transfers and the emergency reserve stay in the source plan. Assets map to investments. Review EMI in Profile. Simulations and permissions won't be imported.`,
                    )
                  )
                    return;
                  await api("import-finny", { source, rev: d.rev });
                  await reload(1);
                  notify("Finny 4 plan imported");
                })
              }
              upload={(file) =>
                act(async () =>
                  modal({ type: "pdf", rows: await api("pdf", file) }),
                )
              }
            />
          )}
          {t && page === 2 && <Budget d={d} />}
          {t && page === 3 && (
            <section>
              <h2>Priority allocation</h2>
              <p>
                Saved amounts are earmarked within cash. Lower priority numbers
                are funded first. Monthly contributions assume a steady surplus
                after your savings floor.
              </p>
              {t.goals.map((g, i) => {
                let index = d.goals.findIndex((x) => x.name === g.name);
                return (
                  <div className="box" key={i}>
                    <GoalRow {...{ g, i }} />
                    <p>
                      Priority {g.priority} · {g.state} · Due {g.date}
                    </p>
                    <p>
                      Required {money(g.need)}/month · Allocated {money(g.pay)}
                      /month · Estimated completion {g.finish}
                    </p>
                    <div className="inline">
                      <button
                        className="btn"
                        onClick={() => modal({ type: "goal", index })}
                      >
                        Edit
                      </button>
                      <button
                        className="btn"
                        onClick={() => remove("goals", index)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </section>
          )}
          {t && page === 4 && (
            <>
              <section>
                <h2>Current balances</h2>
                <div className="grid">
                  {Object.entries({
                    Cash: c.cash,
                    Investments: c.invest,
                    Debt: c.debt,
                    "Net worth": c.worth,
                  }).map(([k, v]) => (
                    <div className="box" key={k}>
                      {k}
                      <h2>{money(v)}</h2>
                    </div>
                  ))}
                </div>
                <p>
                  Net worth equals cash plus investments less outstanding debt.
                  Monthly savings are income less expenses and principal
                  repayments, before transfers.
                </p>
                <button className="link" onClick={() => modal("score")}>
                  Explain health score
                </button>
              </section>
              <Past {...tools} snap />
            </>
          )}
          {page === 5 && <Studio key="forecast" {...tools} forecast />}
          {page === 6 && <Studio key="scenario" {...tools} />}
          {page === 7 && <Past {...tools} />}
          {page === 8 && <Chat {...{ d, act }} />}
          {page === 9 && (
            <Profile p={p} save={(profile) => save("profile", { profile })} />
          )}
          {page === 10 && (
            <section>
              <h2>Data permissions</h2>
              <p>
                {d.demo
                  ? "This workspace uses synthetic data. Sign in to create your own private account."
                  : "Your financial records are stored in this installation."}{" "}
                Revoking a permission stops future processing and keeps existing
                records.
              </p>
              {Object.entries({
                planning:
                  "Digital twin, goals, budgeting, predictions and simulations using your profile and ledger",
                pdf: "Local PDF and CSV statement processing",
                chat: "Assistant access to savings rate, debt burden, emergency cover and surplus",
                external:
                  "Allow OpenAI mode to receive submitted questions and any enabled assistant metrics",
              }).map(([k, l]) => (
                <label key={k} className="row record">
                  {l}
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={per[k]}
                    onChange={() =>
                      save("permissions", {
                        permissions: { ...per, [k]: !per[k] },
                      })
                    }
                  />
                </label>
              ))}
              <details>
                <summary>Review stored profile and financial inputs</summary>
                <pre>
                  {JSON.stringify(
                    {
                      profile: p,
                      transactions: d.tx,
                      goals: d.goals,
                      feedback: d.votes,
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
              {!d.demo && (
                <details>
                  <summary>Change password</summary>
                  <p>Updating your password signs you out on every device.</p>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const values = formObj(e.target);
                      act(async () => {
                        await api("password", values);
                        localStorage.setItem(
                          "fintwin-session",
                          String(Date.now()),
                        );
                        go(0);
                        data(false);
                        notify("Password changed. Please sign in.");
                      });
                    }}
                  >
                    <Field
                      label="Current password"
                      name="old"
                      type="password"
                      autoComplete="current-password"
                    />
                    <Field
                      label="New password (10+ characters)"
                      name="new"
                      type="password"
                      autoComplete="new-password"
                      minLength={10}
                    />
                    <button className="primary">Update password</button>
                  </form>
                </details>
              )}
              <button className="btn" onClick={logout}>
                {d.demo ? "Sign in or register" : "Sign out"}
              </button>
            </section>
          )}
          <footer>
            {d.demo ? "Synthetic demo data · " : ""}Educational planning only.
            Projections are estimates.
          </footer>
        </article>
      </main>
      {dialog && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) modal(null);
          }}
        >
          <section
            className="dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialogTitle"
          >
            <div className="row">
              <h2 id="dialogTitle">
                {dialog === "score"
                  ? "Financial health score"
                  : dialog === "alerts"
                    ? "Alerts"
                    : dialog.type === "pdf"
                      ? "Review statement"
                      : (dialog.index == null ? "Add " : "Edit ") +
                        (dialog.type === "goal" ? "goal" : "transaction")}
              </h2>
              <button aria-label="Close" onClick={() => modal(null)}>
                <X />
              </button>
            </div>
            {dialog === "alerts" &&
              (t?.tips.length ? (
                t.tips.map((x) => <p key={x}>{x}</p>)
              ) : (
                <p>No current alerts.</p>
              ))}
            {dialog === "score" && (
              <>
                <p>
                  {c.score}/100 · More savings and cash coverage raise the
                  score. Larger repayments and debt reduce it. This is a
                  planning heuristic, not a credit rating.
                </p>
                <Factors data={c.factors} />
                <p>
                  SHAP points add up to the rounded score. The model awards up
                  to 30 points each for saving 35% of income and holding six
                  months of cash, 25 for low payments and 15 for low debt.
                </p>
              </>
            )}
            {dialog.type === "tx" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save("tx", {
                    index: dialog.index,
                    entries: [formObj(e.target)],
                  });
                }}
              >
                <div className="grid">
                  <EntryForm today={d.today} item={d.tx[dialog.index]} />
                </div>
                <p>
                  Savings adds external cash. Investment moves cash into
                  holdings. Withdrawal reverses that transfer. Loan adds cash
                  and debt. Repayment reduces principal. Record interest
                  separately as an expense.
                </p>
                <button className="primary">Save transaction</button>
              </form>
            )}
            {dialog.type === "goal" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save("goals", {
                    index: dialog.index,
                    goal: formObj(e.target),
                  });
                }}
              >
                <Field
                  label="Goal name"
                  name="name"
                  type="text"
                  v={item?.name}
                />
                <div className="grid">
                  <Field
                    label="Target (₹)"
                    name="target"
                    min={1}
                    v={item?.target}
                  />
                  <Field label="Saved (₹)" name="saved" v={item?.saved || 0} />
                  <Field
                    label="Target date"
                    type="date"
                    name="date"
                    min={d.today}
                    v={item?.date}
                  />
                  <Field
                    label="Priority (1 is highest)"
                    name="priority"
                    min={1}
                    step={1}
                    max={99}
                    v={item?.priority || 1}
                  />
                </div>
                <button className="primary">Save goal</button>
              </form>
            )}
            {dialog.type === "pdf" && (
              <Import
                rows={dialog.rows}
                d={d}
                save={(entries) => save("tx", { entries })}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
