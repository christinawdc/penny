import React, { useState as S } from "react";
import {
  ComposedChart,
  Area,
  ResponsiveContainer,
  BarChart,
  Bar,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  Line,
  Legend,
} from "recharts";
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
const axis = {
  axisLine: false,
  tickLine: false,
  fontSize: 11,
  tick: { fill: "#718079" },
};
const tip = {
  formatter: money,
  cursor: { fill: "#f3f7f5" },
  contentStyle: { borderRadius: 12, border: "1px solid #e0e8e5" },
};
const scale = (v) =>
  "₹" +
  (Math.abs(v) >= 100000
    ? +(v / 100000).toFixed(1) + "L"
    : Math.abs(v) >= 1000
      ? +(v / 1000).toFixed(1) + "k"
      : v);
export function CashChart({ h }) {
  const [n, set] = S(6);
  return (
    <section>
      <div className="row">
        <h2>Cash flow</h2>
        <select
          className="small"
          aria-label="Cash flow period"
          value={n}
          onChange={(e) => set(+e.target.value)}
        >
          {[3, 6, 12].map((x) => (
            <option key={x} value={x}>
              Last {x} months
            </option>
          ))}
        </select>
      </div>
      <div className="legend">
        <i />
        Income
        <i />
        Expenses
      </div>
      <ResponsiveContainer width="100%" height={242}>
        <BarChart
          data={h.slice(-n)}
          barGap={5}
          margin={{ top: 8, right: 0, left: -6, bottom: 3 }}
        >
          <CartesianGrid
            vertical={false}
            strokeDasharray="4 4"
            stroke="#dee6e2"
          />
          <XAxis
            {...axis}
            tickMargin={12}
            dataKey="month"
            tickFormatter={(v) => month(v).slice(0, 3)}
          />
          <YAxis {...axis} tickFormatter={scale} width={56} tickMargin={7} />
          <Tooltip {...tip} labelFormatter={month} />
          <Bar
            dataKey="income"
            name="Income"
            fill="#168062"
            maxBarSize={26}
            radius={[5, 5, 0, 0]}
          />
          <Bar
            dataKey="expense"
            name="Expenses"
            fill="#f1b85c"
            maxBarSize={26}
            radius={[5, 5, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </section>
  );
}
export function Projection({ paths, metric, isForecast, results }) {
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={paths}>
        <XAxis
          {...axis}
          dataKey="month"
          tickFormatter={month}
          minTickGap={30}
        />
        <YAxis
          {...axis}
          width={65}
          tickFormatter={metric === "score" ? undefined : scale}
        />
        <CartesianGrid vertical={false} strokeDasharray="4 4" />
        <Tooltip
          {...tip}
          formatter={(v) =>
            Array.isArray(v)
              ? v.map(money).join(" – ")
              : metric === "score"
                ? v
                : money(v)
          }
        />
        <Legend />
        {isForecast && paths[0][metric + "Range"] && (
          <Area
            name="Illustrative range"
            dataKey={metric + "Range"}
            stroke="none"
            fill="#9cdcc5"
            fillOpacity={0.42}
          />
        )}
        {results.map((x, i) => (
          <Line
            key={i}
            name={x.name}
            dataKey={"p" + i}
            stroke={colors[i]}
            strokeWidth={3}
            dot={paths.length < 14}
          />
        ))}
      </ComposedChart>
    </ResponsiveContainer>
  );
}
