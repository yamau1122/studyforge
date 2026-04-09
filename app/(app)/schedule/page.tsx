"use client";

import { useState, useEffect } from "react";
import { format, startOfWeek, addDays } from "date-fns";
import { ja } from "date-fns/locale";
import { RefreshCw } from "lucide-react";

const DAY_LABELS = ["月", "火", "水", "木", "金", "土", "日"];

interface Plan {
  id: string;
  dayOfWeek: number;
  plannedMinutes: number;
  focus: string | null;
  reasoning: string | null;
  qualification: { name: string; color: string };
}

export default function SchedulePage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [reasoning, setReasoning] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

  async function loadPlans() {
    setLoading(true);
    const res = await fetch("/api/schedule/current");
    if (res.ok) {
      const data = await res.json();
      setPlans(data.plans ?? []);
      setReasoning(data.reasoning ?? "");
    }
    setLoading(false);
  }

  async function generateSchedule() {
    setGenerating(true);
    const res = await fetch("/api/schedule/generate", { method: "POST" });
    if (res.ok) {
      const data = await res.json();
      setPlans(data.plans ?? []);
      setReasoning(data.reasoning ?? "");
    }
    setGenerating(false);
  }

  useEffect(() => { loadPlans(); }, []);

  return (
    <div className="p-6 max-w-4xl">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">週次スケジュール</h2>
          <p className="text-sm text-gray-400 mt-1">
            {format(weekStart, "M/d", { locale: ja })} 〜{" "}
            {format(addDays(weekStart, 6), "M/d(E)", { locale: ja })}
          </p>
        </div>
        <button
          onClick={generateSchedule}
          disabled={generating}
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          <RefreshCw className={`w-4 h-4 ${generating ? "animate-spin" : ""}`} />
          {generating ? "生成中..." : "AIで再生成"}
        </button>
      </div>

      {/* AIの判断理由 */}
      {reasoning && (
        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-4 mb-5 text-sm text-indigo-800">
          <p className="font-medium mb-1">AIの判断理由</p>
          <p>{reasoning}</p>
        </div>
      )}

      {/* 週次カレンダー */}
      <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
        <div className="grid grid-cols-7 border-b border-gray-200">
          {DAY_LABELS.map((day, i) => (
            <div
              key={i}
              className={`text-center py-2 text-xs font-medium ${
                i >= 5 ? "text-gray-400" : "text-gray-600"
              }`}
            >
              {day}
              <br />
              <span className="text-gray-400 font-normal">
                {format(addDays(weekStart, i), "M/d")}
              </span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 min-h-48">
          {DAY_LABELS.map((_, dayIndex) => {
            const dayPlans = plans.filter((p) => p.dayOfWeek === dayIndex);
            const isToday =
              format(new Date(), "yyyy-MM-dd") ===
              format(addDays(weekStart, dayIndex), "yyyy-MM-dd");
            return (
              <div
                key={dayIndex}
                className={`border-r border-gray-100 last:border-0 p-2 space-y-1.5 ${
                  isToday ? "bg-indigo-50/50" : ""
                }`}
              >
                {loading ? (
                  <div className="h-8 bg-gray-100 rounded animate-pulse" />
                ) : dayPlans.length === 0 ? (
                  <p className="text-xs text-gray-300 text-center pt-4">—</p>
                ) : (
                  dayPlans.map((plan) => (
                    <div
                      key={plan.id}
                      className="rounded-lg p-1.5 text-xs text-white"
                      style={{ backgroundColor: plan.qualification.color }}
                    >
                      <p className="font-medium truncate">{plan.qualification.name}</p>
                      <p className="opacity-80">{plan.plannedMinutes}分</p>
                      {plan.focus && (
                        <p className="opacity-70 truncate text-xs">{plan.focus}</p>
                      )}
                    </div>
                  ))
                )}
              </div>
            );
          })}
        </div>
      </div>

      {plans.length === 0 && !loading && (
        <p className="text-center text-gray-400 mt-6 text-sm">
          スケジュールがありません。「AIで再生成」ボタンを押してください。
        </p>
      )}
    </div>
  );
}
