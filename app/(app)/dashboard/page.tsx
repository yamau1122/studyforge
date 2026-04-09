import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { differenceInDays, format, startOfWeek } from "date-fns";
import { ja } from "date-fns/locale";
import { BookOpen, Flame, Clock, Plus } from "lucide-react";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const weekStart = startOfWeek(today, { weekStartsOn: 1 });
  const dayOfWeek = (today.getDay() + 6) % 7; // 0=月〜6=日

  const [user, qualifications, todayPlans, todaySessions] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.qualification.findMany({
      where: { userId: session.user.id, status: "ACTIVE" },
      orderBy: { examDate: "asc" },
    }),
    prisma.studyPlan.findMany({
      where: {
        userId: session.user.id,
        weekStart: weekStart,
        dayOfWeek: dayOfWeek,
        isActive: true,
      },
      include: { qualification: true },
    }),
    prisma.studySession.findMany({
      where: { userId: session.user.id, date: today, completed: true },
      include: { qualification: { select: { name: true, color: true } } },
    }),
  ]);

  if (!user) redirect("/login");

  const totalPlannedToday = todayPlans.reduce((sum, p) => sum + p.plannedMinutes, 0);
  const totalDoneToday = todaySessions.reduce((sum, s) => sum + (s.actualMinutes ?? 0), 0);

  return (
    <div className="p-6 max-w-4xl">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">
          おはようございます、{session.user.name?.split(" ")[0]}さん
        </h2>
        <p className="text-gray-500 text-sm mt-1">
          {format(today, "yyyy年M月d日(E)", { locale: ja })}
        </p>
      </div>

      {/* ステータスカード */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-2 text-orange-500 mb-1">
            <Flame className="w-4 h-4" />
            <span className="text-xs font-medium">連続学習</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{user.currentStreak}</p>
          <p className="text-xs text-gray-400">日連続</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-2 text-indigo-500 mb-1">
            <Clock className="w-4 h-4" />
            <span className="text-xs font-medium">今日の進捗</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{totalDoneToday}</p>
          <p className="text-xs text-gray-400">/ {totalPlannedToday}分</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 shadow-sm">
          <div className="flex items-center gap-2 text-purple-500 mb-1">
            <BookOpen className="w-4 h-4" />
            <span className="text-xs font-medium">学習中の資格</span>
          </div>
          <p className="text-3xl font-bold text-gray-900">{qualifications.length}</p>
          <p className="text-xs text-gray-400">資格</p>
        </div>
      </div>

      {/* 今日のミッション */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm mb-6">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">今日のミッション</h3>
          {todayPlans.length === 0 && (
            <Link
              href="/schedule"
              className="text-xs text-indigo-600 hover:underline"
            >
              スケジュールを生成 →
            </Link>
          )}
        </div>
        <div className="p-4 space-y-3">
          {todayPlans.length === 0 ? (
            <p className="text-sm text-gray-400 text-center py-4">
              今日の学習計画がありません。スケジュールを生成してください。
            </p>
          ) : (
            todayPlans.map((plan) => {
              const done = todaySessions.find(
                (s) => s.qualificationId === plan.qualificationId
              );
              return (
                <div
                  key={plan.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-gray-50"
                >
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: plan.qualification.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">
                      {plan.qualification.name}
                    </p>
                    {plan.focus && (
                      <p className="text-xs text-gray-500 truncate">{plan.focus}</p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-500">{plan.plannedMinutes}分</span>
                    {done ? (
                      <span className="text-xs bg-green-100 text-green-700 px-2 py-0.5 rounded-full">
                        完了
                      </span>
                    ) : (
                      <Link
                        href={`/qualifications/${plan.qualificationId}`}
                        className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded-full hover:bg-indigo-200"
                      >
                        開始
                      </Link>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* 資格一覧 */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-semibold text-gray-900">学習中の資格</h3>
          <Link
            href="/qualifications/new"
            className="flex items-center gap-1 text-xs text-indigo-600 hover:underline"
          >
            <Plus className="w-3 h-3" />
            追加
          </Link>
        </div>
        <div className="p-4 space-y-2">
          {qualifications.length === 0 ? (
            <div className="text-center py-8">
              <p className="text-gray-400 text-sm mb-3">まだ資格が登録されていません</p>
              <Link
                href="/qualifications/new"
                className="inline-flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700"
              >
                <Plus className="w-4 h-4" />
                最初の資格を登録する
              </Link>
            </div>
          ) : (
            qualifications.map((qual) => {
              const daysLeft = qual.examDate
                ? differenceInDays(qual.examDate, today)
                : null;
              return (
                <Link
                  key={qual.id}
                  href={`/qualifications/${qual.id}`}
                  className="flex items-center gap-3 p-3 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  <div
                    className="w-3 h-3 rounded-full flex-shrink-0"
                    style={{ backgroundColor: qual.color }}
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{qual.name}</p>
                    {qual.category && (
                      <p className="text-xs text-gray-400">{qual.category}</p>
                    )}
                  </div>
                  {daysLeft !== null && (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full ${
                        daysLeft <= 30
                          ? "bg-red-100 text-red-700"
                          : daysLeft <= 90
                          ? "bg-yellow-100 text-yellow-700"
                          : "bg-gray-100 text-gray-500"
                      }`}
                    >
                      残{daysLeft}日
                    </span>
                  )}
                </Link>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
