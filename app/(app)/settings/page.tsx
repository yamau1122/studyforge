"use client";

import { useState, useEffect } from "react";

const DAY_NAMES = ["月", "火", "水", "木", "金", "土", "日"];

export default function SettingsPage() {
  const [form, setForm] = useState({
    dailyStudyMinutes: 60,
    weekdayAvailability: [1, 1, 1, 1, 1, 0, 0],
    studyStartHour: 20,
  });
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    fetch("/api/users/me")
      .then((r) => r.json())
      .then((data) => {
        if (data.dailyStudyMinutes) {
          setForm({
            dailyStudyMinutes: data.dailyStudyMinutes,
            weekdayAvailability: data.weekdayAvailability ?? [1, 1, 1, 1, 1, 0, 0],
            studyStartHour: data.studyStartHour ?? 20,
          });
        }
      });
  }, []);

  async function handleSave() {
    setLoading(true);
    await fetch("/api/users/me", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    setLoading(false);
  }

  function toggleDay(i: number) {
    const next = [...form.weekdayAvailability];
    next[i] = next[i] === 1 ? 0 : 1;
    setForm({ ...form, weekdayAvailability: next });
  }

  return (
    <div className="p-6 max-w-xl">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">設定</h2>

      <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            1日の目標学習時間: <strong>{form.dailyStudyMinutes}分</strong>
          </label>
          <input
            type="range"
            min={15}
            max={480}
            step={15}
            value={form.dailyStudyMinutes}
            onChange={(e) => setForm({ ...form, dailyStudyMinutes: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
          <div className="flex justify-between text-xs text-gray-400 mt-0.5">
            <span>15分</span>
            <span>8時間</span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            学習できる曜日
          </label>
          <div className="flex gap-2">
            {DAY_NAMES.map((day, i) => (
              <button
                key={i}
                type="button"
                onClick={() => toggleDay(i)}
                className={`w-10 h-10 rounded-full text-sm font-medium transition-colors ${
                  form.weekdayAvailability[i] === 1
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-100 text-gray-400"
                }`}
              >
                {day}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            学習開始時刻: <strong>{form.studyStartHour}時</strong>
          </label>
          <input
            type="range"
            min={5}
            max={23}
            value={form.studyStartHour}
            onChange={(e) => setForm({ ...form, studyStartHour: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
        </div>

        <button
          onClick={handleSave}
          disabled={loading}
          className="w-full bg-indigo-600 text-white py-2.5 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
        >
          {saved ? "保存しました ✓" : loading ? "保存中..." : "設定を保存"}
        </button>
      </div>
    </div>
  );
}
