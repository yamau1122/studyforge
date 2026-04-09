import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subDays, format, eachDayOfInterval } from "date-fns";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const from = subDays(new Date(), 90);

  const sessions = await prisma.studySession.findMany({
    where: {
      userId: session.user.id,
      completed: true,
      date: { gte: from },
    },
    select: { date: true, actualMinutes: true },
    orderBy: { date: "asc" },
  });

  // 日別の学習時間マップ
  const dailyMinutes = new Map<string, number>();
  for (const s of sessions) {
    const key = format(s.date, "yyyy-MM-dd");
    dailyMinutes.set(key, (dailyMinutes.get(key) ?? 0) + (s.actualMinutes ?? 0));
  }

  // 90日分のデータを生成
  const heatmap = eachDayOfInterval({ start: from, end: new Date() }).map((date) => {
    const key = format(date, "yyyy-MM-dd");
    const minutes = dailyMinutes.get(key) ?? 0;
    return {
      date: key,
      minutes,
      level: minutes === 0 ? 0 : minutes < 30 ? 1 : minutes < 60 ? 2 : minutes < 120 ? 3 : 4,
    };
  });

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { currentStreak: true, longestStreak: true, totalStudyMinutes: true },
  });

  return NextResponse.json({ heatmap, ...user });
}
