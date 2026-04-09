import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import Link from "next/link";
import { differenceInDays } from "date-fns";
import { Plus, ChevronRight } from "lucide-react";

export default async function QualificationsPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const qualifications = await prisma.qualification.findMany({
    where: { userId: session.user.id, status: { not: "ARCHIVED" } },
    include: {
      subjects: true,
      _count: { select: { studySessions: { where: { completed: true } } } },
    },
    orderBy: [{ status: "asc" }, { examDate: "asc" }],
  });

  const active = qualifications.filter((q) => q.status === "ACTIVE");
  const others = qualifications.filter((q) => q.status !== "ACTIVE");
  const today = new Date();

  return (
    <div className="p-6 max-w-3xl">
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-2xl font-bold text-gray-900">資格管理</h2>
        <Link
          href="/qualifications/new"
          className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-indigo-700"
        >
          <Plus className="w-4 h-4" />
          資格を追加
        </Link>
      </div>

      {qualifications.length === 0 ? (
        <div className="bg-white rounded-xl border border-dashed border-gray-300 p-12 text-center">
          <p className="text-gray-400 mb-4">まだ資格が登録されていません</p>
          <Link
            href="/qualifications/new"
            className="inline-flex items-center gap-2 bg-indigo-600 text-white px-6 py-2 rounded-lg text-sm hover:bg-indigo-700"
          >
            <Plus className="w-4 h-4" />
            最初の資格を登録する
          </Link>
        </div>
      ) : (
        <>
          {active.length > 0 && (
            <section className="mb-6">
              <h3 className="text-sm font-medium text-gray-500 mb-3">学習中 ({active.length})</h3>
              <div className="space-y-2">
                {active.map((qual) => {
                  const daysLeft = qual.examDate ? differenceInDays(qual.examDate, today) : null;
                  const avgMastery =
                    qual.subjects.length > 0
                      ? qual.subjects.reduce((sum, s) => sum + s.masteryLevel, 0) / qual.subjects.length
                      : 0;
                  return (
                    <Link
                      key={qual.id}
                      href={`/qualifications/${qual.id}`}
                      className="flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-200 hover:border-indigo-200 hover:shadow-sm transition-all"
                    >
                      <div
                        className="w-4 h-4 rounded-full flex-shrink-0"
                        style={{ backgroundColor: qual.color }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-gray-900">{qual.name}</p>
                          {qual.category && (
                            <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                              {qual.category}
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{
                                  width: `${Math.round(avgMastery * 100)}%`,
                                  backgroundColor: qual.color,
                                }}
                              />
                            </div>
                            <span className="text-xs text-gray-400">
                              {Math.round(avgMastery * 100)}%
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <p className="text-xs text-gray-400">{qual._count.studySessions}回完了</p>
                          {daysLeft !== null && (
                            <p
                              className={`text-xs font-medium ${
                                daysLeft <= 30
                                  ? "text-red-600"
                                  : daysLeft <= 90
                                  ? "text-yellow-600"
                                  : "text-gray-500"
                              }`}
                            >
                              残{daysLeft}日
                            </p>
                          )}
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-300" />
                      </div>
                    </Link>
                  );
                })}
              </div>
            </section>
          )}

          {others.length > 0 && (
            <section>
              <h3 className="text-sm font-medium text-gray-500 mb-3">その他</h3>
              <div className="space-y-2">
                {others.map((qual) => (
                  <Link
                    key={qual.id}
                    href={`/qualifications/${qual.id}`}
                    className="flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-200 hover:border-gray-300 transition-colors opacity-70"
                  >
                    <div className="w-4 h-4 rounded-full bg-gray-300 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="font-medium text-gray-700">{qual.name}</p>
                    </div>
                    <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">
                      {qual.status === "PASSED" ? "合格" : qual.status === "FAILED" ? "不合格" : "停止中"}
                    </span>
                    <ChevronRight className="w-4 h-4 text-gray-300" />
                  </Link>
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
