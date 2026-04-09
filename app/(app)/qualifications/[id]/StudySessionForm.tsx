"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Play, Square, Check } from "lucide-react";

interface Props {
  qualificationId: string;
  subjects: { id: string; name: string }[];
}

export default function StudySessionForm({ qualificationId, subjects }: Props) {
  const router = useRouter();
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const [form, setForm] = useState({
    subjectId: "",
    plannedMinutes: 30,
    selfScore: 3,
    memo: "",
  });
  const [loading, setLoading] = useState(false);
  const [xpEarned, setXpEarned] = useState<number | null>(null);

  useEffect(() => {
    if (timerRunning) {
      intervalRef.current = setInterval(() => setElapsedSeconds((s) => s + 1), 1000);
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [timerRunning]);

  function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function handleComplete() {
    setLoading(true);
    if (timerRunning) setTimerRunning(false);

    const actualMinutes = Math.max(1, Math.round(elapsedSeconds / 60));
    const today = new Date().toISOString().split("T")[0];

    const res = await fetch("/api/study-sessions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        qualificationId,
        subjectId: form.subjectId || undefined,
        date: today,
        plannedMinutes: form.plannedMinutes,
        actualMinutes,
        selfScore: form.selfScore,
        memo: form.memo,
        completed: true,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setXpEarned(data.xpEarned);
      setElapsedSeconds(0);
      setTimeout(() => {
        setXpEarned(null);
        router.refresh();
      }, 2000);
    }
    setLoading(false);
  }

  return (
    <div className="space-y-4">
      {/* タイマー */}
      <div className="flex items-center gap-4">
        <div className="text-3xl font-mono font-bold text-gray-900 w-24">
          {formatTime(elapsedSeconds)}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setTimerRunning(!timerRunning)}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              timerRunning
                ? "bg-orange-100 text-orange-700 hover:bg-orange-200"
                : "bg-indigo-100 text-indigo-700 hover:bg-indigo-200"
            }`}
          >
            {timerRunning ? (
              <><Square className="w-4 h-4" />一時停止</>
            ) : (
              <><Play className="w-4 h-4" />開始</>
            )}
          </button>
          {elapsedSeconds > 0 && (
            <button
              type="button"
              onClick={() => { setElapsedSeconds(0); setTimerRunning(false); }}
              className="px-3 py-2 text-sm text-gray-500 hover:text-gray-700"
            >
              リセット
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {subjects.length > 0 && (
          <div>
            <label className="block text-xs text-gray-500 mb-1">科目</label>
            <select
              value={form.subjectId}
              onChange={(e) => setForm({ ...form, subjectId: e.target.value })}
              className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm"
            >
              <option value="">選択なし</option>
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
          </div>
        )}
        <div>
          <label className="block text-xs text-gray-500 mb-1">予定時間 (分)</label>
          <input
            type="number"
            min={1}
            max={480}
            value={form.plannedMinutes}
            onChange={(e) => setForm({ ...form, plannedMinutes: Number(e.target.value) })}
            className="w-full border border-gray-300 rounded-lg px-2 py-1.5 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-500 mb-1">
          理解度 {form.selfScore}/5
        </label>
        <input
          type="range"
          min={1}
          max={5}
          value={form.selfScore}
          onChange={(e) => setForm({ ...form, selfScore: Number(e.target.value) })}
          className="w-full accent-indigo-600"
        />
        <div className="flex justify-between text-xs text-gray-400 mt-0.5">
          <span>難しかった</span>
          <span>よく理解できた</span>
        </div>
      </div>

      <div>
        <label className="block text-xs text-gray-500 mb-1">メモ (任意)</label>
        <textarea
          rows={2}
          value={form.memo}
          onChange={(e) => setForm({ ...form, memo: e.target.value })}
          placeholder="学習内容・気づきなど"
          className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
        />
      </div>

      {xpEarned !== null ? (
        <div className="flex items-center gap-2 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700">
          <Check className="w-5 h-5" />
          <span className="font-medium">記録完了！ +{xpEarned} XP 獲得</span>
        </div>
      ) : (
        <button
          type="button"
          onClick={handleComplete}
          disabled={loading || elapsedSeconds === 0}
          className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-40 transition-colors"
        >
          <Check className="w-4 h-4" />
          {loading ? "記録中..." : "学習を完了として記録"}
        </button>
      )}
    </div>
  );
}
