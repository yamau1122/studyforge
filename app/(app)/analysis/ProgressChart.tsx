"use client";

import { useState, useEffect } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { format, parseISO } from "date-fns";
import { ja } from "date-fns/locale";

interface ChartData {
  date: string;
  total: number;
  [key: string]: string | number;
}

interface QualMeta {
  [name: string]: { color: string };
}

export default function ProgressChart() {
  const [period, setPeriod] = useState(30);
  const [chartData, setChartData] = useState<ChartData[]>([]);
  const [qualMeta, setQualMeta] = useState<QualMeta>({});
  const [loading, setLoading] = useState(true);
  const [totalMinutes, setTotalMinutes] = useState(0);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/analysis/progress?period=${period}`)
      .then((r) => r.json())
      .then((data) => {
        setChartData(data.chartData ?? []);
        setQualMeta(data.qualifications ?? {});
        setTotalMinutes(data.totalMinutes ?? 0);
      })
      .finally(() => setLoading(false));
  }, [period]);

  const qualNames = Object.keys(qualMeta);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="font-semibold text-gray-900">学習進捗グラフ</h3>
          <p className="text-xs text-gray-400 mt-0.5">
            期間合計: {Math.round(totalMinutes / 60)}時間 {totalMinutes % 60}分
          </p>
        </div>
        <div className="flex gap-1.5">
          {[7, 30, 90].map((d) => (
            <button
              key={d}
              onClick={() => setPeriod(d)}
              className={`text-xs px-3 py-1.5 rounded-lg transition-colors ${
                period === d
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {d}日
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="h-48 bg-gray-50 rounded-lg animate-pulse" />
      ) : chartData.length === 0 ? (
        <div className="h-48 flex items-center justify-center text-gray-400 text-sm">
          この期間の学習記録がありません
        </div>
      ) : (
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={chartData} margin={{ top: 5, right: 5, left: -20, bottom: 5 }}>
            <XAxis
              dataKey="date"
              tickFormatter={(v) => format(parseISO(v), "M/d", { locale: ja })}
              tick={{ fontSize: 11 }}
              interval="preserveStartEnd"
            />
            <YAxis tick={{ fontSize: 11 }} unit="分" />
            <Tooltip
              formatter={(value, name) => [`${value}分`, String(name)]}
              labelFormatter={(label) =>
                format(parseISO(label as string), "M月d日(E)", { locale: ja })
              }
            />
            <Legend wrapperStyle={{ fontSize: 12 }} />
            {qualNames.map((name) => (
              <Bar
                key={name}
                dataKey={name}
                stackId="a"
                fill={qualMeta[name]?.color ?? "#6366f1"}
                radius={qualNames.indexOf(name) === qualNames.length - 1 ? [4, 4, 0, 0] : [0, 0, 0, 0]}
              />
            ))}
          </BarChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
