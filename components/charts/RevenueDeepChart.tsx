"use client";

import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface DataPoint {
  month: string;
  mrr: number;
  revenue: number;
  members: number;
}

const fmtCurrency = (v: number) =>
  `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`;

const CustomTooltip = ({ active, payload, label }: any) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-white p-3 shadow-lg text-xs">
      <p className="font-semibold text-gray-700 mb-2">{label}</p>
      {payload.map((p: any) => (
        <div key={p.dataKey} className="flex items-center gap-2">
          <div className="h-2 w-2 rounded-full" style={{ background: p.color }} />
          <span className="text-gray-500">{p.name}:</span>
          <span className="font-medium">{p.dataKey === "members" ? p.value : fmtCurrency(p.value)}</span>
        </div>
      ))}
    </div>
  );
};

export function RevenueDeepChart({ data }: { data: DataPoint[] }) {
  if (!data?.length) return <div className="flex h-64 items-center justify-center text-sm text-gray-400">No data</div>;
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis dataKey="month" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} />
        <YAxis yAxisId="left" tickFormatter={fmtCurrency} tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={45} />
        <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#9ca3af" }} axisLine={false} tickLine={false} width={35} />
        <Tooltip content={<CustomTooltip />} />
        <Legend wrapperStyle={{ fontSize: "12px" }} />
        <Bar yAxisId="left" dataKey="mrr" name="MRR" fill="#7c3aed" opacity={0.85} radius={[3, 3, 0, 0]} />
        <Bar yAxisId="left" dataKey="revenue" name="Revenue" fill="#0ea5e9" opacity={0.7} radius={[3, 3, 0, 0]} />
        <Line yAxisId="right" type="monotone" dataKey="members" name="Members" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
