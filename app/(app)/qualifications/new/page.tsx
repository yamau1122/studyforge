"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";

const COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f97316", "#eab308", "#22c55e", "#06b6d4",
];

const CATEGORIES = ["IT・テクノロジー", "ビジネス・経営", "語学", "医療・福祉", "法律・会計", "その他"];

export default function NewQualificationPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    name: "",
    category: "",
    examDate: "",
    color: COLORS[0],
    autoSchedule: true,
    memo: "",
  });
  const [subjects, setSubjects] = useState<string[]>([""]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    const res = await fetch("/api/qualifications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        subjects: subjects.filter((s) => s.trim()).map((name) => ({ name })),
      }),
    });

    if (res.ok) {
      const qual = await res.json();
      // スケジュール自動生成
      if (form.autoSchedule) {
        await fetch("/api/schedule/generate", { method: "POST" });
      }
      router.push(`/qualifications/${qual.id}`);
    }
    setLoading(false);
  }

  return (
    <div className="p-6 max-w-xl">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">資格を登録</h2>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">資格名 *</label>
          <input
            type="text"
            required
            placeholder="例: AWS Solutions Architect, 簿記3級"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">カテゴリ</label>
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="">選択してください</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">試験日</label>
          <input
            type="date"
            value={form.examDate}
            onChange={(e) => setForm({ ...form, examDate: e.target.value })}
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">カラー</label>
          <div className="flex gap-2">
            {COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setForm({ ...form, color })}
                className="w-8 h-8 rounded-full border-2 transition-all"
                style={{
                  backgroundColor: color,
                  borderColor: form.color === color ? "#1f2937" : "transparent",
                }}
              />
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            科目・分野 <span className="text-gray-400 text-xs">(任意)</span>
          </label>
          <div className="space-y-2">
            {subjects.map((subject, i) => (
              <div key={i} className="flex gap-2">
                <input
                  type="text"
                  placeholder={`科目 ${i + 1}`}
                  value={subject}
                  onChange={(e) => {
                    const next = [...subjects];
                    next[i] = e.target.value;
                    setSubjects(next);
                  }}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {subjects.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setSubjects(subjects.filter((_, j) => j !== i))}
                    className="p-2 text-gray-400 hover:text-red-500"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() => setSubjects([...subjects, ""])}
              className="flex items-center gap-1 text-xs text-indigo-600 hover:underline"
            >
              <Plus className="w-3 h-3" />
              科目を追加
            </button>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">メモ</label>
          <textarea
            value={form.memo}
            onChange={(e) => setForm({ ...form, memo: e.target.value })}
            rows={2}
            placeholder="参考書・勉強方針など"
            className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <input
            type="checkbox"
            id="autoSchedule"
            checked={form.autoSchedule}
            onChange={(e) => setForm({ ...form, autoSchedule: e.target.checked })}
            className="rounded"
          />
          <label htmlFor="autoSchedule" className="text-sm text-gray-700">
            AIがスケジュールを自動生成する
          </label>
        </div>

        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={() => router.back()}
            className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg text-sm hover:bg-gray-50"
          >
            キャンセル
          </button>
          <button
            type="submit"
            disabled={loading || !form.name}
            className="flex-1 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? "登録中..." : "登録する"}
          </button>
        </div>
      </form>
    </div>
  );
}
