"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles } from "lucide-react";

export default function WeakPointActions() {
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function handleAnalyze() {
    setLoading(true);
    await fetch("/api/analysis/weak-points", { method: "POST" });
    router.refresh();
    setLoading(false);
  }

  return (
    <button
      onClick={handleAnalyze}
      disabled={loading}
      className="flex items-center gap-1.5 text-xs bg-orange-50 border border-orange-200 text-orange-700 px-3 py-1.5 rounded-lg hover:bg-orange-100 disabled:opacity-50 transition-colors"
    >
      <Sparkles className="w-3.5 h-3.5" />
      {loading ? "分析中..." : "AIで弱点を分析"}
    </button>
  );
}
