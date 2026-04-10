"use client";

import { useState, useEffect } from "react";
import { format, startOfWeek, addDays } from "date-fns";
import { ja } from "date-fns/locale";
import { RefreshCw, PlayCircle, CheckCircle, Circle, ExternalLink, Clock } from "lucide-react";

function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h}h${m}m`;
  return `${m}分`;
}

const DAY_LABELS = ["月", "火", "水", "木", "金", "土", "日"];

interface Plan {
  id: string;
  dayOfWeek: number;
  plannedMinutes: number;
  focus: string | null;
  reasoning: string | null;
  qualification: { name: string; color: string };
}

interface CurriculumItem {
  id: string;
  weekNumber: number;
  topic: string | null;
  completed: boolean;
  video: {
    youtubeId: string;
    title: string;
    channelName: string | null;
    durationSec: number;
    thumbnailUrl: string | null;
  };
  qualification: { name: string; color: string };
}

export default function SchedulePage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [reasoning, setReasoning] = useState("");
  const [loading, setLoading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [curriculumItems, setCurriculumItems] = useState<CurriculumItem[]>([]);
  const [completingId, setCompletingId] = useState<string | null>(null);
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

  async function loadCurriculum() {
    const res = await fetch("/api/qualifications");
    if (!res.ok) return;
    const quals = await res.json();
    const allItems: CurriculumItem[] = [];
    for (const qual of quals) {
      const r = await fetch(`/api/curriculum/${qual.id}`);
      if (!r.ok) continue;
      const items = await r.json();
      allItems.push(
        ...items
          .filter((i: any) => !i.completed)
          .map((i: any) => ({ ...i, qualification: { name: qual.name, color: qual.color } }))
      );
    }
    setCurriculumItems(allItems);
  }

  async function handleToggleComplete(item: CurriculumItem) {
    setCompletingId(item.id);
    const res = await fetch(`/api/curriculum/items/${item.id}`, { method: "PATCH" });
    if (res.ok) {
      setCurriculumItems((prev) => prev.filter((i) => i.id !== item.id));
    }
    setCompletingId(null);
  }

  useEffect(() => { loadPlans(); loadCurriculum(); }, []);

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

      {/* 未視聴の動画リスト */}
      {curriculumItems.length > 0 && (
        <div className="mt-6 bg-white rounded-xl border border-gray-200">
          <div className="p-4 border-b border-gray-100 flex items-center gap-2">
            <PlayCircle className="w-4 h-4 text-red-500" />
            <h3 className="font-semibold text-gray-900">未視聴の動画</h3>
            <span className="text-xs text-gray-400 ml-auto">{curriculumItems.length}本</span>
          </div>
          <div className="divide-y divide-gray-50">
            {curriculumItems.slice(0, 10).map((item) => (
              <div key={item.id} className="flex items-center gap-3 p-3">
                <div
                  className="w-1.5 h-10 rounded-full flex-shrink-0"
                  style={{ backgroundColor: item.qualification.color }}
                />
                {item.video.thumbnailUrl && (
                  <img
                    src={item.video.thumbnailUrl}
                    alt=""
                    className="w-16 h-10 object-cover rounded flex-shrink-0"
                  />
                )}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-gray-900 truncate">{item.video.title}</p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-xs text-gray-400">{item.qualification.name}</span>
                    <span className="text-xs text-gray-300">·</span>
                    <span className="text-xs text-gray-400 flex items-center gap-0.5">
                      <Clock className="w-3 h-3" />
                      {formatDuration(item.video.durationSec)}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-shrink-0">
                  <a
                    href={`https://www.youtube.com/watch?v=${item.video.youtubeId}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                  <button
                    onClick={() => handleToggleComplete(item)}
                    disabled={completingId === item.id}
                    className="p-1 text-gray-300 hover:text-green-500 transition-colors"
                  >
                    <Circle className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
