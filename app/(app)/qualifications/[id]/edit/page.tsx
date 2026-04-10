"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { X } from "lucide-react";

const COLORS = [
  "#6366f1", "#8b5cf6", "#ec4899", "#ef4444",
  "#f97316", "#eab308", "#22c55e", "#06b6d4",
];

const CATEGORIES = ["IT・テクノロジー", "ビジネス・経営", "語学", "医療・福祉", "法律・会計", "その他"];

interface Subject {
  id: string;
  name: string;
}

export default function EditQualificationPage() {
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);
  const [existingSubjects, setExistingSubjects] = useState<Subject[]>([]);
  const [form, setForm] = useState({
    name: "",
    category: "",
    examDate: "",
    color: COLORS[0],
    autoSchedule: true,
    memo: "",
    priority: 1.0,
  });

  useEffect(() => {
    fetch(`/api/qualifications/${id}`)
      .then((r) => r.json())
      .then((data) => {
        setForm({
          name: data.name ?? "",
          category: data.category ?? "",
          examDate: data.examDate ? data.examDate.split("T")[0] : "",
          color: data.color ?? COLORS[0],
          autoSchedule: data.autoSchedule ?? true,
          memo: data.memo ?? "",
          priority: data.priority ?? 1.0,
        });
        setExistingSubjects(data.subjects ?? []);
        setFetching(false);
      });
  }, [id]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);

    await fetch(`/api/qualifications/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        examDate: form.examDate || null,
      }),
    });

    router.push(`/qualifications/${id}`);
    router.refresh();
  }

  if (fetching) {
    return (
      <div className="p-6 max-w-xl">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-48" />
          <div className="h-40 bg-gray-100 rounded" />
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-xl">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">資格を編集</h2>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">資格名 *</label>
          <input
            type="text"
            required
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
          <label className="block text-sm font-medium text-gray-700 mb-1">
            優先度: <strong>{form.priority.toFixed(1)}</strong>
          </label>
          <input
            type="range"
            min={0.1}
            max={10}
            step={0.1}
            value={form.priority}
            onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
            className="w-full accent-indigo-600"
          />
          <div className="flex justify-between text-xs text-gray-400 mt-0.5">
            <span>低</span>
            <span>高</span>
          </div>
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

        {existingSubjects.length > 0 && (
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              登録済みの科目 <span className="text-gray-400 text-xs">(編集不可)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {existingSubjects.map((s) => (
                <span
                  key={s.id}
                  className="text-xs bg-gray-100 text-gray-600 px-2 py-1 rounded-full"
                >
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        )}

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">メモ</label>
          <textarea
            value={form.memo}
            onChange={(e) => setForm({ ...form, memo: e.target.value })}
            rows={3}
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
            {loading ? "保存中..." : "変更を保存"}
          </button>
        </div>
      </form>
    </div>
  );
}
