import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { redirect } from "next/navigation";
import { Flame, Star, Trophy, Clock } from "lucide-react";
import StreakHeatmap from "./StreakHeatmap";

const RARITY_COLORS: Record<string, string> = {
  COMMON: "bg-gray-50 border-gray-200",
  RARE: "bg-blue-50 border-blue-200",
  EPIC: "bg-purple-50 border-purple-200",
  LEGENDARY: "bg-yellow-50 border-yellow-200",
};

const RARITY_LABELS: Record<string, string> = {
  COMMON: "コモン",
  RARE: "レア",
  EPIC: "エピック",
  LEGENDARY: "レジェンダリー",
};

export default async function GamificationPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const [user, allBadges, userBadges] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.badge.findMany({ orderBy: [{ rarity: "asc" }, { xpReward: "asc" }] }),
    prisma.userBadge.findMany({
      where: { userId: session.user.id },
      include: { badge: true },
    }),
  ]);

  if (!user) redirect("/login");

  const earnedBadgeCodes = new Set(userBadges.map((ub) => ub.badge.code));
  const level = getLevel(user.totalXp);

  return (
    <div className="p-6 max-w-3xl">
      <h2 className="text-2xl font-bold text-gray-900 mb-6">実績・ゲーミフィケーション</h2>

      {/* ステータス */}
      <div className="grid grid-cols-4 gap-4 mb-5">
        <div className="bg-white rounded-xl p-4 border border-gray-200 text-center">
          <Flame className="w-5 h-5 text-orange-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-gray-900">{user.currentStreak}</p>
          <p className="text-xs text-gray-400">連続日数</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 text-center">
          <Star className="w-5 h-5 text-yellow-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-gray-900">{user.totalXp.toLocaleString()}</p>
          <p className="text-xs text-gray-400">総XP</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 text-center">
          <Trophy className="w-5 h-5 text-indigo-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-gray-900">Lv.{level.level}</p>
          <p className="text-xs text-gray-400">{level.title}</p>
        </div>
        <div className="bg-white rounded-xl p-4 border border-gray-200 text-center">
          <Clock className="w-5 h-5 text-green-500 mx-auto mb-1" />
          <p className="text-2xl font-bold text-gray-900">
            {Math.round(user.totalStudyMinutes / 60)}h
          </p>
          <p className="text-xs text-gray-400">総学習時間</p>
        </div>
      </div>

      {/* レベル進捗 */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5">
        <div className="flex justify-between text-sm mb-2">
          <span className="font-medium text-gray-900">Lv.{level.level} {level.title}</span>
          <span className="text-gray-400">
            {user.totalXp.toLocaleString()} / {level.nextXp.toLocaleString()} XP
          </span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-600 rounded-full transition-all"
            style={{ width: `${level.progress}%` }}
          />
        </div>
        {level.level < 8 && (
          <p className="text-xs text-gray-400 mt-1">
            次のレベルまであと {(level.nextXp - user.totalXp).toLocaleString()} XP
          </p>
        )}
      </div>

      {/* ストリークヒートマップ */}
      <div className="bg-white rounded-xl border border-gray-200 p-4 mb-5">
        <div className="flex items-center justify-between mb-3">
          <h3 className="font-semibold text-gray-900">学習カレンダー（過去90日）</h3>
          <span className="text-xs text-gray-400">最長: {user.longestStreak}日</span>
        </div>
        <StreakHeatmap />
      </div>

      {/* バッジ */}
      <div className="bg-white rounded-xl border border-gray-200 p-4">
        <h3 className="font-semibold text-gray-900 mb-4">
          バッジ ({userBadges.length}/{allBadges.length})
        </h3>
        {allBadges.length === 0 ? (
          <p className="text-sm text-gray-400 text-center py-4">
            バッジデータがありません。
            <code className="text-xs bg-gray-100 px-1 rounded">npm run db:seed</code> を実行してください。
          </p>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {allBadges.map((badge) => {
              const earned = earnedBadgeCodes.has(badge.code);
              return (
                <div
                  key={badge.id}
                  className={`rounded-xl border p-3 transition-opacity ${
                    earned ? RARITY_COLORS[badge.rarity] : "bg-gray-50 border-gray-200 opacity-40"
                  }`}
                >
                  <div className="text-2xl mb-1">{badge.iconUrl ?? "🏅"}</div>
                  <p className="text-sm font-medium text-gray-900">{badge.name}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{badge.description}</p>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs text-gray-400">{RARITY_LABELS[badge.rarity]}</span>
                    <span className="text-xs font-medium text-indigo-600">+{badge.xpReward} XP</span>
                  </div>
                  {earned && (
                    <span className="text-xs text-green-600 font-medium">獲得済み ✓</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function getLevel(xp: number) {
  const levels = [
    { level: 1, title: "入門者", minXp: 0, nextXp: 500 },
    { level: 2, title: "学習者", minXp: 500, nextXp: 1500 },
    { level: 3, title: "努力家", minXp: 1500, nextXp: 3500 },
    { level: 4, title: "挑戦者", minXp: 3500, nextXp: 7000 },
    { level: 5, title: "上級者", minXp: 7000, nextXp: 15000 },
    { level: 6, title: "エキスパート", minXp: 15000, nextXp: 30000 },
    { level: 7, title: "マスター", minXp: 30000, nextXp: 60000 },
    { level: 8, title: "レジェンド", minXp: 60000, nextXp: 60000 },
  ];

  const current = [...levels].reverse().find((l) => xp >= l.minXp) ?? levels[0];
  const progress =
    current.level === 8
      ? 100
      : Math.round(((xp - current.minXp) / (current.nextXp - current.minXp)) * 100);

  return { ...current, progress };
}
