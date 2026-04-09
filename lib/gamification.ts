import { prisma } from "./prisma";
import { differenceInDays, startOfDay } from "date-fns";

// XP計算
export function calculateXp(params: {
  actualMinutes: number;
  plannedMinutes: number;
  selfScore: number;
  currentStreak: number;
}): number {
  const { actualMinutes, plannedMinutes, selfScore, currentStreak } = params;
  const base = actualMinutes;
  const achievementBonus = actualMinutes >= plannedMinutes ? 50 : 0;
  const scoreBonus = (selfScore - 3) * 20;
  const streakBonus = Math.min(currentStreak * 2, 100);
  return Math.max(0, base + achievementBonus + scoreBonus + streakBonus);
}

// ストリーク更新
export async function updateStreak(userId: string, sessionDate: Date) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) return;

  const today = startOfDay(sessionDate);
  const lastStudy = user.lastStudyDate ? startOfDay(user.lastStudyDate) : null;
  const daysDiff = lastStudy ? differenceInDays(today, lastStudy) : null;

  let newStreak = user.currentStreak;

  if (daysDiff === null || daysDiff > 1) {
    // ストリーク回復チケットがある場合は1日スキップを許容
    if (daysDiff === 2 && user.streakShieldCount > 0) {
      newStreak = user.currentStreak + 1;
      await prisma.user.update({
        where: { id: userId },
        data: {
          currentStreak: newStreak,
          longestStreak: Math.max(newStreak, user.longestStreak),
          lastStudyDate: today,
          streakShieldCount: user.streakShieldCount - 1,
        },
      });
      return newStreak;
    }
    newStreak = 1;
  } else if (daysDiff === 1) {
    newStreak = user.currentStreak + 1;
  }
  // daysDiff === 0 は同日の再記録なのでストリーク変化なし

  await prisma.user.update({
    where: { id: userId },
    data: {
      currentStreak: newStreak,
      longestStreak: Math.max(newStreak, user.longestStreak),
      lastStudyDate: today,
    },
  });

  return newStreak;
}

// バッジ付与チェック
const BADGE_CONDITIONS: {
  code: string;
  check: (stats: UserStats) => boolean;
}[] = [
  { code: "FIRST_STUDY", check: (s) => s.totalSessions >= 1 },
  { code: "STREAK_3", check: (s) => s.currentStreak >= 3 },
  { code: "STREAK_7", check: (s) => s.currentStreak >= 7 },
  { code: "STREAK_30", check: (s) => s.currentStreak >= 30 },
  { code: "STREAK_100", check: (s) => s.currentStreak >= 100 },
  { code: "MULTI_QUAL_3", check: (s) => s.activeQualifications >= 3 },
  { code: "TOTAL_100H", check: (s) => s.totalStudyMinutes >= 6000 },
  { code: "TOTAL_500H", check: (s) => s.totalStudyMinutes >= 30000 },
  { code: "FIRST_PASS", check: (s) => s.passedQualifications >= 1 },
];

interface UserStats {
  currentStreak: number;
  totalStudyMinutes: number;
  totalSessions: number;
  activeQualifications: number;
  passedQualifications: number;
}

export async function checkAndAwardBadges(userId: string) {
  const [user, sessions, qualifications] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.studySession.count({ where: { userId, completed: true } }),
    prisma.qualification.findMany({
      where: { userId },
      select: { status: true },
    }),
  ]);

  if (!user) return [];

  const stats: UserStats = {
    currentStreak: user.currentStreak,
    totalStudyMinutes: user.totalStudyMinutes,
    totalSessions: sessions,
    activeQualifications: qualifications.filter((q) => q.status === "ACTIVE").length,
    passedQualifications: qualifications.filter((q) => q.status === "PASSED").length,
  };

  const alreadyEarned = await prisma.userBadge.findMany({
    where: { userId },
    select: { badge: { select: { code: true } } },
  });
  const earnedCodes = new Set(alreadyEarned.map((ub) => ub.badge.code));

  const newBadges: string[] = [];
  for (const condition of BADGE_CONDITIONS) {
    if (!earnedCodes.has(condition.code) && condition.check(stats)) {
      const badge = await prisma.badge.findUnique({ where: { code: condition.code } });
      if (badge) {
        await prisma.userBadge.create({
          data: { userId, badgeId: badge.id },
        });
        await prisma.user.update({
          where: { id: userId },
          data: { totalXp: { increment: badge.xpReward } },
        });
        newBadges.push(badge.code);
      }
    }
  }

  return newBadges;
}
