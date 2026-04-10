"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle } from "lucide-react";

interface Props {
  id: string;
  topic: string;
  description: string | null;
  severity: number;
  aiAdvice: string | null;
  qualification: { name: string; color: string };
}

export default function WeakPointItem({ id, topic, description, severity, aiAdvice, qualification }: Props) {
  const router = useRouter();
  const [resolving, setResolving] = useState(false);

  async function handleResolve() {
    setResolving(true);
    await fetch("/api/analysis/weak-points", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id }),
    });
    router.refresh();
  }

  return (
    <div className="border border-gray-100 rounded-xl p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 mb-1">
            <div
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ backgroundColor: qualification.color }}
            />
            <span className="text-xs text-gray-400">{qualification.name}</span>
          </div>
          <p className="text-sm font-medium text-gray-900">{topic}</p>
          {description && (
            <p className="text-xs text-gray-500 mt-0.5">{description}</p>
          )}
        </div>
        <div className="flex flex-col items-end gap-2 flex-shrink-0">
          <div
            className="text-xs px-2 py-0.5 rounded-full"
            style={{
              backgroundColor:
                severity > 0.7 ? "#fee2e2" : severity > 0.4 ? "#fef3c7" : "#f0fdf4",
              color:
                severity > 0.7 ? "#991b1b" : severity > 0.4 ? "#92400e" : "#166534",
            }}
          >
            深刻度 {Math.round(severity * 100)}%
          </div>
          <button
            onClick={handleResolve}
            disabled={resolving}
            className="flex items-center gap-1 text-xs text-green-600 border border-green-200 px-2 py-1 rounded-lg hover:bg-green-50 disabled:opacity-50 transition-colors"
          >
            <CheckCircle className="w-3 h-3" />
            {resolving ? "処理中..." : "解決済み"}
          </button>
        </div>
      </div>
      {aiAdvice && (
        <div className="mt-2 p-2 bg-blue-50 rounded-lg">
          <p className="text-xs text-blue-800">{aiAdvice}</p>
        </div>
      )}
    </div>
  );
}
