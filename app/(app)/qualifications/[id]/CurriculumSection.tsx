"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  PlayCircle, CheckCircle, Circle, Loader2, Plus,
  ExternalLink, Clock, ChevronDown, ChevronUp, Trash2, Sparkles
} from "lucide-react";
import { formatDuration } from "@/lib/youtube";

interface Video {
  id: string;
  youtubeId: string;
  title: string;
  thumbnailUrl: string | null;
  channelName: string | null;
  durationSec: number;
}

interface CurriculumItem {
  id: string;
  weekNumber: number;
  topic: string | null;
  order: number;
  aiReason: string | null;
  completed: boolean;
  completedAt: string | null;
  xpEarned: number;
  video: Video;
}

interface Props {
  qualificationId: string;
  qualificationName: string;
}

type AddMode = "goal" | "playlist" | "video" | null;

export default function CurriculumSection({ qualificationId, qualificationName }: Props) {
  const router = useRouter();
  const [items, setItems] = useState<CurriculumItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<AddMode>(null);
  const [input, setInput] = useState("");
  const [overview, setOverview] = useState("");
  const [expandedWeeks, setExpandedWeeks] = useState<Set<number>>(new Set([1]));
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [flashXp, setFlashXp] = useState<{ id: string; xp: number } | null>(null);

  useEffect(() => {
    fetch(`/api/curriculum/${qualificationId}`)
      .then((r) => r.json())
      .then((data) => {
        setItems(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  }, [qualificationId]);

  async function handleGenerate() {
    if (!input.trim()) return;
    setGenerating(true);
    setGenerateError(null);

    const body: Record<string, string> = { qualificationId };
    if (addMode === "goal") body.goal = input;
    else if (addMode === "playlist") body.playlistUrl = input;
    else if (addMode === "video") body.videoUrl = input;

    const res = await fetch("/api/curriculum/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (res.ok) {
      const data = await res.json();
      setItems((prev) => {
        const existingIds = new Set(prev.map((i) => i.id));
        const newItems = (data.items ?? []).filter((i: CurriculumItem) => !existingIds.has(i.id));
        return [...prev, ...newItems];
      });
      if (data.overview) setOverview(data.overview);
      setExpandedWeeks(new Set([1, 2, 3, 4]));
      setInput("");
      setAddMode(null);
    } else {
      const data = await res.json().catch(() => ({}));
      setGenerateError(data.error ?? "カリキュラムの作成に失敗しました。");
    }
    setGenerating(false);
  }

  async function handleToggleComplete(item: CurriculumItem) {
    setCompletingId(item.id);
    const res = await fetch(`/api/curriculum/items/${item.id}`, { method: "PATCH" });
    if (res.ok) {
      const updated = await res.json();
      if (!item.completed && updated.xpEarned > 0) {
        setFlashXp({ id: item.id, xp: updated.xpEarned });
        setTimeout(() => setFlashXp(null), 2000);
      }
      setItems((prev) => prev.map((i) => (i.id === item.id ? updated : i)));
    }
    setCompletingId(null);
  }

  async function handleDelete(itemId: string) {
    await fetch(`/api/curriculum/${qualificationId}?itemId=${itemId}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.id !== itemId));
  }

  // 週ごとにグループ化
  const weeks = items.reduce<Record<number, CurriculumItem[]>>((acc, item) => {
    const w = item.weekNumber;
    if (!acc[w]) acc[w] = [];
    acc[w].push(item);
    return acc;
  }, {});

  const completedCount = items.filter((i) => i.completed).length;
  const totalMinutes = items.reduce((sum, i) => sum + Math.round(i.video.durationSec / 60), 0);

  return (
    <div className="bg-white rounded-xl border border-gray-200 p-4">
      {/* ヘッダー */}
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <PlayCircle className="w-4 h-4 text-red-500" />
            カリキュラム
          </h3>
          {items.length > 0 && (
            <p className="text-xs text-gray-400 mt-0.5">
              {completedCount}/{items.length}本完了 · 総再生時間 {Math.floor(totalMinutes / 60)}h{totalMinutes % 60}m
            </p>
          )}
        </div>
        <button
          onClick={() => setAddMode(addMode ? null : "goal")}
          className="flex items-center gap-1.5 text-xs bg-indigo-50 border border-indigo-200 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          動画を追加
        </button>
      </div>

      {/* AI概要 */}
      {overview && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-3 mb-3 text-xs text-indigo-800">
          {overview}
        </div>
      )}

      {/* 追加フォーム */}
      {addMode && (
        <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 mb-4">
          <div className="flex gap-2 mb-3">
            {(["goal", "playlist", "video"] as AddMode[]).map((mode) => (
              <button
                key={mode}
                onClick={() => { setAddMode(mode); setInput(""); }}
                className={`text-xs px-3 py-1.5 rounded-lg border transition-colors ${
                  addMode === mode
                    ? "bg-indigo-600 text-white border-indigo-600"
                    : "bg-white text-gray-600 border-gray-200 hover:bg-gray-50"
                }`}
              >
                {mode === "goal" ? "🎯 目標から生成" : mode === "playlist" ? "📋 プレイリスト" : "🎬 動画URL"}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleGenerate()}
              placeholder={
                addMode === "goal"
                  ? `例: ${qualificationName}の基礎から学びたい`
                  : addMode === "playlist"
                  ? "https://www.youtube.com/playlist?list=..."
                  : "https://www.youtube.com/watch?v=..."
              }
              className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              onClick={handleGenerate}
              disabled={generating || !input.trim()}
              className="flex items-center gap-1.5 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
            >
              {generating ? (
                <><Loader2 className="w-4 h-4 animate-spin" />生成中...</>
              ) : (
                <><Sparkles className="w-4 h-4" />生成</>
              )}
            </button>
          </div>
          {addMode === "goal" && (
            <p className="text-xs text-gray-400 mt-2">
              AIが関連するYouTube動画を検索してカリキュラムを作成します
            </p>
          )}
          {generateError && (
            <p className="text-sm text-red-600 mt-2">{generateError}</p>
          )}
        </div>
      )}

      {/* カリキュラム一覧 */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="text-center py-8 text-gray-400">
          <PlayCircle className="w-10 h-10 mx-auto mb-2 opacity-30" />
          <p className="text-sm">カリキュラムがまだありません</p>
          <p className="text-xs mt-1">「動画を追加」から学習カリキュラムを作成してください</p>
        </div>
      ) : (
        <div className="space-y-3">
          {Object.entries(weeks)
            .sort(([a], [b]) => Number(a) - Number(b))
            .map(([week, weekItems]) => {
              const weekNum = Number(week);
              const isExpanded = expandedWeeks.has(weekNum);
              const weekCompleted = weekItems.filter((i) => i.completed).length;
              const weekTotal = weekItems.length;

              return (
                <div key={week} className="border border-gray-100 rounded-xl overflow-hidden">
                  <button
                    onClick={() => {
                      setExpandedWeeks((prev) => {
                        const next = new Set(prev);
                        if (next.has(weekNum)) next.delete(weekNum);
                        else next.add(weekNum);
                        return next;
                      });
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 bg-gray-50 hover:bg-gray-100 transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-gray-700">Week {weekNum}</span>
                      {weekItems[0]?.topic && (
                        <span className="text-xs text-gray-400">{weekItems[0].topic}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-gray-400">{weekCompleted}/{weekTotal}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5 text-gray-400" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 text-gray-400" />
                      )}
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="divide-y divide-gray-50">
                      {weekItems.map((item) => (
                        <div
                          key={item.id}
                          className={`flex items-center gap-3 p-3 transition-colors ${
                            item.completed ? "bg-green-50/30" : "bg-white"
                          }`}
                        >
                          {/* サムネイル */}
                          {item.video.thumbnailUrl ? (
                            <img
                              src={item.video.thumbnailUrl}
                              alt=""
                              className="w-20 h-12 object-cover rounded flex-shrink-0"
                            />
                          ) : (
                            <div className="w-20 h-12 bg-gray-100 rounded flex-shrink-0 flex items-center justify-center">
                              <PlayCircle className="w-5 h-5 text-gray-300" />
                            </div>
                          )}

                          {/* 情報 */}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-medium leading-snug line-clamp-2 ${
                              item.completed ? "text-gray-400 line-through" : "text-gray-900"
                            }`}>
                              {item.video.title}
                            </p>
                            <div className="flex items-center gap-2 mt-0.5">
                              <span className="text-xs text-gray-400">{item.video.channelName}</span>
                              <span className="text-xs text-gray-300">·</span>
                              <span className="text-xs text-gray-400 flex items-center gap-0.5">
                                <Clock className="w-3 h-3" />
                                {formatDuration(item.video.durationSec)}
                              </span>
                            </div>
                            {item.aiReason && !item.completed && (
                              <p className="text-xs text-indigo-500 mt-0.5">{item.aiReason}</p>
                            )}
                          </div>

                          {/* アクション */}
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            {flashXp?.id === item.id && (
                              <span className="text-xs font-bold text-yellow-500 animate-bounce">
                                +{flashXp.xp}XP
                              </span>
                            )}
                            <a
                              href={`https://www.youtube.com/watch?v=${item.video.youtubeId}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 text-gray-400 hover:text-red-500 transition-colors"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                            <button
                              onClick={() => handleDelete(item.id)}
                              className="p-1.5 text-gray-300 hover:text-red-400 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleToggleComplete(item)}
                              disabled={completingId === item.id}
                              className="p-1 transition-colors"
                            >
                              {completingId === item.id ? (
                                <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
                              ) : item.completed ? (
                                <CheckCircle className="w-5 h-5 text-green-500" />
                              ) : (
                                <Circle className="w-5 h-5 text-gray-300 hover:text-indigo-500" />
                              )}
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
        </div>
      )}
    </div>
  );
}
