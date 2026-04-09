import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { subDays, format, startOfDay } from "date-fns";

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const period = searchParams.get("period") ?? "30"; // 日数
  const days = parseInt(period);

  const from = subDays(new Date(), days);

  const sessions = await prisma.studySession.findMany({
    where: {
      userId: session.user.id,
      completed: true,
      date: { gte: from },
    },
    include: { qualification: { select: { name: true, color: true } } },
    orderBy: { date: "asc" },
  });

  // 日別・資格別の集計
  const dailyMap = new Map<string, Map<string, { minutes: number; color: string; name: string }>>();

  for (const s of sessions) {
    const dateKey = format(s.date, "yyyy-MM-dd");
    const qualId = s.qualificationId;

    if (!dailyMap.has(dateKey)) dailyMap.set(dateKey, new Map());
    const dayMap = dailyMap.get(dateKey)!;

    if (!dayMap.has(qualId)) {
      dayMap.set(qualId, {
        minutes: 0,
        color: s.qualification.color,
        name: s.qualification.name,
      });
    }
    dayMap.get(qualId)!.minutes += s.actualMinutes ?? 0;
  }

  // グラフ用データに変換
  const chartData = Array.from(dailyMap.entries()).map(([date, qualMap]) => {
    const entry: Record<string, any> = { date };
    let total = 0;
    qualMap.forEach((v, qualId) => {
      entry[v.name] = v.minutes;
      total += v.minutes;
    });
    entry.total = total;
    return entry;
  });

  // 資格ごとのメタ情報
  const qualMeta = new Map<string, { color: string }>();
  sessions.forEach((s) => {
    if (!qualMeta.has(s.qualification.name)) {
      qualMeta.set(s.qualification.name, { color: s.qualification.color });
    }
  });

  return NextResponse.json({
    chartData,
    qualifications: Object.fromEntries(qualMeta),
    totalMinutes: sessions.reduce((sum, s) => sum + (s.actualMinutes ?? 0), 0),
    totalSessions: sessions.length,
  });
}
