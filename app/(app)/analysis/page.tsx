import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle } from "lucide-react";
import ProgressChart from "./ProgressChart";
import WeakPointActions from "./WeakPointActions";
import WeakPointItem from "./WeakPointItem";

interface WeakPointWithQual {
  id: string;
  topic: string;
  description: string | null;
  severity: number;
  aiAdvice: string | null;
  qualification: { name: string; color: string };
}

export default async function AnalysisPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [weakPoints, weeklyReview] = await Promise.all([
    prisma.weakPoint.findMany({
      where: {
        qualification: { userId: session.user.id },
        resolved: false,
      },
      include: { qualification: { select: { name: true, color: true } } },
      orderBy: { severity: "desc" },
    }),
    prisma.weeklyReview.findFirst({
      where: { userId: session.user.id },
      orderBy: { weekStart: "desc" },
    }),
  ]);

  return (
    <div className="p-6 max-w-3xl">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">弱点分析</h2>

      {/* 進捗グラフ */}
      <ProgressChart />

      {/* 週次レビュー */}
      {weeklyReview && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5">
          <h3 className="font-semibold text-gray-900 mb-2">先週の振り返り</h3>
          <p className="text-sm text-gray-600">{weeklyReview.summary}</p>
          <div className="mt-3 flex items-center gap-4 text-sm text-gray-500">
            <span>達成率: <strong>{Math.round(weeklyReview.completionRate * 100)}%</strong></span>
            <span>総学習: <strong>{weeklyReview.totalMinutes}分</strong></span>
          </div>
          {Array.isArray(weeklyReview.topInsights) && weeklyReview.topInsights.length > 0 && (
            <ul className="mt-3 space-y-1">
              {(weeklyReview.topInsights as string[]).map((insight, i) => (
                <li key={i} className="text-xs text-gray-500 flex gap-2">
                  <span className="text-indigo-400">•</span>
                  {insight}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* 弱点一覧 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-900 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-orange-500" />
            弱点トピック ({weakPoints.length}件)
          </h3>
          <WeakPointActions />
        </div>
        {weakPoints.length === 0 ? (
          <div className="text-center py-8 text-gray-400">
            <CheckCircle className="w-10 h-10 mx-auto mb-2 text-green-400" />
            <p>弱点は検出されていません</p>
            <p className="text-xs mt-1">学習セッションを記録すると自動的に分析されます</p>
          </div>
        ) : (
          <div className="space-y-3">
            {weakPoints.map((wp: WeakPointWithQual) => (
              <WeakPointItem
                key={wp.id}
                id={wp.id}
                topic={wp.topic}
                description={wp.description}
                severity={wp.severity}
                aiAdvice={wp.aiAdvice}
                qualification={wp.qualification}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
