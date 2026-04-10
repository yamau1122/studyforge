import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { differenceInDays, format } from "date-fns";
import { ja } from "date-fns/locale";
import { Calendar, MessageSquare, BookOpen, AlertTriangle, Play } from "lucide-react";
import StudySessionForm from "./StudySessionForm";
import QualificationActions from "./QualificationActions";
import CurriculumSection from "./CurriculumSection";

export default async function QualificationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { id } = await params;
  const qual = await prisma.qualification.findFirst({
    where: { id, userId: session.user.id },
    include: {
      subjects: true,
      weakPoints: { where: { resolved: false }, orderBy: { severity: "desc" }, take: 5 },
      studySessions: {
        where: { completed: true },
        orderBy: { date: "desc" },
        take: 10,
      },
    },
  });

  if (!qual) notFound();

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const daysLeft = qual.examDate ? differenceInDays(qual.examDate, today) : null;
  const avgMastery =
    qual.subjects.length > 0
      ? qual.subjects.reduce((sum, s) => sum + s.masteryLevel, 0) / qual.subjects.length
      : 0;

  const totalStudiedMinutes = await prisma.studySession.aggregate({
    where: { qualificationId: id, completed: true },
    _sum: { actualMinutes: true },
  });

  return (
    <div className="p-6 max-w-3xl">
      {/* ヘッダー */}
      <div className="flex items-start justify-between mb-6">
        <div className="flex items-center gap-3">
          <div
            className="w-5 h-5 rounded-full flex-shrink-0"
            style={{ backgroundColor: qual.color }}
          />
          <div>
            <h2 className="text-2xl font-bold text-gray-900">{qual.name}</h2>
            {qual.category && <p className="text-sm text-gray-400">{qual.category}</p>}
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Link
            href={`/chat?qualificationId=${id}`}
            className="flex items-center gap-1.5 border border-gray-200 text-gray-600 px-3 py-1.5 rounded-lg text-sm hover:bg-gray-50"
          >
            <MessageSquare className="w-4 h-4" />
            AIに質問
          </Link>
          <QualificationActions qualificationId={id} currentStatus={qual.status} />
        </div>
      </div>

      {/* サマリーカード */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            試験まで
          </p>
          <p className="text-2xl font-bold text-gray-900">
            {daysLeft !== null ? (
              <span className={daysLeft <= 30 ? "text-red-600" : ""}>{daysLeft}日</span>
            ) : (
              <span className="text-gray-300 text-lg">未設定</span>
            )}
          </p>
          {qual.examDate && (
            <p className="text-xs text-gray-400">
              {format(qual.examDate, "M/d(E)", { locale: ja })}
            </p>
          )}
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <p className="text-xs text-gray-400 mb-1 flex items-center gap-1">
            <BookOpen className="w-3 h-3" />
            総学習時間
          </p>
          <p className="text-2xl font-bold text-gray-900">
            {Math.round((totalStudiedMinutes._sum.actualMinutes ?? 0) / 60)}h
          </p>
          <p className="text-xs text-gray-400">
            {totalStudiedMinutes._sum.actualMinutes ?? 0}分
          </p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200">
          <p className="text-xs text-gray-400 mb-1">平均習熟度</p>
          <p className="text-2xl font-bold text-gray-900">{Math.round(avgMastery * 100)}%</p>
          <div className="mt-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.round(avgMastery * 100)}%`, backgroundColor: qual.color }}
            />
          </div>
        </div>
      </div>

      {/* 科目別習熟度 */}
      {qual.subjects.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
          <h3 className="font-semibold text-gray-900 mb-3">科目別習熟度</h3>
          <div className="space-y-3">
            {qual.subjects.map((subject) => (
              <div key={subject.id}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-gray-700">{subject.name}</span>
                  <span className="text-gray-400">{Math.round(subject.masteryLevel * 100)}%</span>
                </div>
                <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.round(subject.masteryLevel * 100)}%`,
                      backgroundColor: qual.color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 弱点 */}
      {qual.weakPoints.length > 0 && (
        <div className="bg-orange-50 border border-orange-200 rounded-xl p-4 mb-4">
          <h3 className="font-semibold text-orange-800 mb-2 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4" />
            弱点トピック
          </h3>
          <div className="space-y-2">
            {qual.weakPoints.map((wp) => (
              <div key={wp.id} className="bg-white rounded-lg p-3">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-gray-900">{wp.topic}</p>
                  <span className="text-xs text-orange-600">
                    深刻度 {Math.round(wp.severity * 100)}%
                  </span>
                </div>
                {wp.aiAdvice && (
                  <p className="text-xs text-gray-500 mt-1">{wp.aiAdvice}</p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* カリキュラム */}
      <div className="mb-4">
        <CurriculumSection qualificationId={id} qualificationName={qual.name} />
      </div>

      {/* 学習記録フォーム */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-4">
        <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
          <Play className="w-4 h-4 text-indigo-600" />
          学習を記録する
        </h3>
        <StudySessionForm
          qualificationId={id}
          subjects={qual.subjects.map((s) => ({ id: s.id, name: s.name }))}
        />
      </div>

      {/* 最近の学習ログ */}
      {qual.studySessions.length > 0 && (
        <div className="bg-white rounded-xl border border-gray-200 p-4">
          <h3 className="font-semibold text-gray-900 mb-3">最近の学習</h3>
          <div className="space-y-2">
            {qual.studySessions.map((s) => (
              <div
                key={s.id}
                className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0"
              >
                <div>
                  <p className="text-sm text-gray-900">
                    {format(s.date, "M/d(E)", { locale: ja })}
                  </p>
                  {s.memo && <p className="text-xs text-gray-400 truncate max-w-xs">{s.memo}</p>}
                </div>
                <div className="flex items-center gap-3">
                  {s.selfScore && (
                    <span className="text-xs text-yellow-600">
                      {"★".repeat(s.selfScore)}{"☆".repeat(5 - s.selfScore)}
                    </span>
                  )}
                  <span className="text-xs text-gray-500">{s.actualMinutes}分</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
