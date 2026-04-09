"use client";

import { useState, useEffect } from "react";
import { format, parseISO, getDay } from "date-fns";
import { ja } from "date-fns/locale";

interface HeatmapDay {
  date: string;
  minutes: number;
  level: 0 | 1 | 2 | 3 | 4;
}

const LEVEL_COLORS = [
  "bg-gray-100",
  "bg-indigo-200",
  "bg-indigo-400",
  "bg-indigo-600",
  "bg-indigo-800",
];

export default function StreakHeatmap() {
  const [heatmap, setHeatmap] = useState<HeatmapDay[]>([]);
  const [tooltip, setTooltip] = useState<{ date: string; minutes: number } | null>(null);

  useEffect(() => {
    fetch("/api/gamification/streak")
      .then((r) => r.json())
      .then((data) => setHeatmap(data.heatmap ?? []));
  }, []);

  if (heatmap.length === 0) {
    return <div className="h-20 bg-gray-50 rounded-lg animate-pulse" />;
  }

  // 週ごとにグループ化（先頭を月曜始まりに調整）
  const weeks: (HeatmapDay | null)[][] = [];
  let currentWeek: (HeatmapDay | null)[] = [];

  // 最初の日が月曜でない場合、パディング
  const firstDay = heatmap[0];
  const firstDayOfWeek = (getDay(parseISO(firstDay.date)) + 6) % 7; // 0=月
  for (let i = 0; i < firstDayOfWeek; i++) currentWeek.push(null);

  for (const day of heatmap) {
    currentWeek.push(day);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }

  return (
    <div className="relative">
      <div className="flex gap-1 overflow-x-auto pb-1">
        {weeks.map((week, wi) => (
          <div key={wi} className="flex flex-col gap-1">
            {week.map((day, di) =>
              day === null ? (
                <div key={di} className="w-3 h-3" />
              ) : (
                <div
                  key={di}
                  className={`w-3 h-3 rounded-sm cursor-pointer transition-transform hover:scale-125 ${LEVEL_COLORS[day.level]}`}
                  onMouseEnter={() => setTooltip({ date: day.date, minutes: day.minutes })}
                  onMouseLeave={() => setTooltip(null)}
                />
              )
            )}
          </div>
        ))}
      </div>

      {tooltip && (
        <div className="absolute bottom-full mb-1 left-1/2 -translate-x-1/2 bg-gray-900 text-white text-xs rounded-lg px-2.5 py-1.5 whitespace-nowrap z-10">
          {format(parseISO(tooltip.date), "M月d日(E)", { locale: ja })}:{" "}
          {tooltip.minutes > 0 ? `${tooltip.minutes}分` : "学習なし"}
        </div>
      )}

      <div className="flex items-center gap-1 mt-2 text-xs text-gray-400">
        <span>少</span>
        {LEVEL_COLORS.map((c, i) => (
          <div key={i} className={`w-3 h-3 rounded-sm ${c}`} />
        ))}
        <span>多</span>
      </div>
    </div>
  );
}
