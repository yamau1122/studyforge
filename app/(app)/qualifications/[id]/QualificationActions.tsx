"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Edit2, CheckCircle, XCircle, PauseCircle, Trash2 } from "lucide-react";

interface Props {
  qualificationId: string;
  currentStatus: string;
}

const STATUS_OPTIONS = [
  { value: "PASSED", label: "合格", icon: CheckCircle, color: "text-green-600 hover:bg-green-50 border-green-200" },
  { value: "FAILED", label: "不合格", icon: XCircle, color: "text-red-600 hover:bg-red-50 border-red-200" },
  { value: "SUSPENDED", label: "一時停止", icon: PauseCircle, color: "text-yellow-600 hover:bg-yellow-50 border-yellow-200" },
  { value: "ACTIVE", label: "再開", icon: CheckCircle, color: "text-indigo-600 hover:bg-indigo-50 border-indigo-200" },
];

export default function QualificationActions({ qualificationId, currentStatus }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState<string | null>(null);
  const [showConfirm, setShowConfirm] = useState<string | null>(null);

  const options = STATUS_OPTIONS.filter((o) =>
    currentStatus === "ACTIVE"
      ? o.value !== "ACTIVE"
      : o.value === "ACTIVE"
  );

  async function handleStatusChange(status: string) {
    setLoading(status);
    await fetch(`/api/qualifications/${qualificationId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    setShowConfirm(null);
    setLoading(null);
    router.refresh();
    if (status !== "ACTIVE") router.push("/qualifications");
  }

  async function handleArchive() {
    setLoading("ARCHIVE");
    await fetch(`/api/qualifications/${qualificationId}`, { method: "DELETE" });
    setLoading(null);
    router.push("/qualifications");
  }

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <Link
        href={`/qualifications/${qualificationId}/edit`}
        className="flex items-center gap-1.5 border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg text-sm hover:bg-gray-50 transition-colors"
      >
        <Edit2 className="w-4 h-4" />
        編集
      </Link>

      {options.map((opt) => {
        const Icon = opt.icon;
        if (showConfirm === opt.value) {
          return (
            <div key={opt.value} className="flex items-center gap-1.5">
              <span className="text-xs text-gray-500">本当に{opt.label}にしますか？</span>
              <button
                onClick={() => handleStatusChange(opt.value)}
                disabled={loading === opt.value}
                className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-lg hover:bg-gray-700 disabled:opacity-50"
              >
                {loading === opt.value ? "処理中..." : "はい"}
              </button>
              <button
                onClick={() => setShowConfirm(null)}
                className="text-xs border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50"
              >
                キャンセル
              </button>
            </div>
          );
        }
        return (
          <button
            key={opt.value}
            onClick={() => setShowConfirm(opt.value)}
            className={`flex items-center gap-1.5 border px-3 py-1.5 rounded-lg text-sm transition-colors ${opt.color}`}
          >
            <Icon className="w-4 h-4" />
            {opt.label}
          </button>
        );
      })}

      {currentStatus === "ACTIVE" && (
        showConfirm === "ARCHIVE" ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-gray-500">削除しますか？</span>
            <button
              onClick={handleArchive}
              disabled={loading === "ARCHIVE"}
              className="text-xs bg-red-600 text-white px-3 py-1.5 rounded-lg hover:bg-red-700 disabled:opacity-50"
            >
              {loading === "ARCHIVE" ? "処理中..." : "削除"}
            </button>
            <button
              onClick={() => setShowConfirm(null)}
              className="text-xs border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg hover:bg-gray-50"
            >
              キャンセル
            </button>
          </div>
        ) : (
          <button
            onClick={() => setShowConfirm("ARCHIVE")}
            className="flex items-center gap-1.5 border border-red-200 text-red-500 px-3 py-1.5 rounded-lg text-sm hover:bg-red-50 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            削除
          </button>
        )
      )}
    </div>
  );
}
