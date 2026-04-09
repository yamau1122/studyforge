import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle } from "lucide-react";
import ProgressChart from "./ProgressChart";
import WeakPointActions from "./WeakPointActions";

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
              <div key={wp.id} className="border border-gray-100 rounded-xl p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <div
                        className="w-2 h-2 rounded-full"
                        style={{ backgroundColor: wp.qualification.color }}
                      />
                      <span className="text-xs text-gray-400">{wp.qualification.name}</span>
                    </div>
                    <p className="text-sm font-medium text-gray-900">{wp.topic}</p>
                    {wp.description && (
                      <p className="text-xs text-gray-500 mt-0.5">{wp.description}</p>
                    )}
                  </div>
                  <div className="flex-shrink-0">
                    <div
                      className="text-xs px-2 py-0.5 rounded-full"
                      style={{
                        backgroundColor:
                          wp.severity > 0.7 ? "#fee2e2" : wp.severity > 0.4 ? "#fef3c7" : "#f0fdf4",
                        color:
                          wp.severity > 0.7 ? "#991b1b" : wp.severity > 0.4 ? "#92400e" : "#166534",
                      }}
                    >
                      深刻度 {Math.round(wp.severity * 100)}%
                    </div>
                  </div>
                </div>
                {wp.aiAdvice && (
                  <div className="mt-2 p-2 bg-blue-50 rounded-lg">
                    <p className="text-xs text-blue-800">{wp.aiAdvice}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
