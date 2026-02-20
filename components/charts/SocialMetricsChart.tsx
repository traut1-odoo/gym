"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";

interface DataPoint {
  date: string;
  followers: number;
  reach: number;
  engagement: number;
}

export function SocialMetricsChart({ data }: { data: DataPoint[] }) {
  if (!data?.length) {
    return (
      <div className="flex h-48 items-center justify-center text-sm text-gray-400">
        No social data available
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={200}>
      <LineChart data={data} margin={{ top: 5, right: 5, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 10, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
          interval={Math.floor(data.length / 6)}
        />
        <YAxis
          yAxisId="followers"
          tick={{ fontSize: 10, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
          width={40}
        />
        <YAxis
          yAxisId="engagement"
          orientation="right"
          domain={[0, 10]}
          tick={{ fontSize: 10, fill: "#9ca3af" }}
          axisLine={false}
          tickLine={false}
          width={30}
          tickFormatter={(v) => `${v}%`}
        />
        <Tooltip
          contentStyle={{ fontSize: "12px", borderRadius: "8px", border: "1px solid #e5e7eb" }}
        />
        <Legend wrapperStyle={{ fontSize: "12px" }} />
        <Line
          yAxisId="followers"
          type="monotone"
          dataKey="followers"
          name="Followers"
          stroke="#ec4899"
          strokeWidth={2}
          dot={false}
        />
        <Line
          yAxisId="followers"
          type="monotone"
          dataKey="reach"
          name="Reach"
          stroke="#0ea5e9"
          strokeWidth={2}
          dot={false}
          strokeDasharray="5 5"
        />
        <Line
          yAxisId="engagement"
          type="monotone"
          dataKey="engagement"
          name="Engagement %"
          stroke="#f59e0b"
          strokeWidth={2}
          dot={false}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}
