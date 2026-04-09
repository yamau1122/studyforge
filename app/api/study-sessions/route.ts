import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";
import { calculateXp, updateStreak, checkAndAwardBadges } from "@/lib/gamification";

const createSchema = z.object({
  qualificationId: z.string(),
  subjectId: z.string().optional(),
  date: z.string(),
  plannedMinutes: z.number().min(1),
  actualMinutes: z.number().min(0).optional(),
  selfScore: z.number().min(1).max(5).optional(),
  memo: z.string().optional(),
  completed: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const qualificationId = searchParams.get("qualificationId");
  const from = searchParams.get("from");
  const to = searchParams.get("to");
  const todayOnly = searchParams.get("today") === "true";

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const sessions = await prisma.studySession.findMany({
    where: {
      userId: session.user.id,
      ...(qualificationId ? { qualificationId } : {}),
      ...(todayOnly ? { date: today } : {}),
      ...(from && to ? { date: { gte: new Date(from), lte: new Date(to) } } : {}),
    },
    include: {
      qualification: { select: { name: true, color: true } },
      subject: { select: { name: true } },
    },
    orderBy: { date: "desc" },
  });

  return NextResponse.json(sessions);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { date, actualMinutes, selfScore, plannedMinutes, completed, ...rest } = parsed.data;

  // 資格がユーザーのものか確認
  const qual = await prisma.qualification.findFirst({
    where: { id: parsed.data.qualificationId, userId: session.user.id },
  });
  if (!qual) return NextResponse.json({ error: "Qualification not found" }, { status: 404 });

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  let xpEarned = 0;
  if (completed && actualMinutes && selfScore) {
    xpEarned = calculateXp({
      actualMinutes,
      plannedMinutes,
      selfScore,
      currentStreak: user.currentStreak,
    });
  }

  const studySession = await prisma.studySession.create({
    data: {
      ...rest,
      userId: session.user.id,
      date: new Date(date),
      plannedMinutes,
      actualMinutes,
      selfScore,
      completed,
      xpEarned,
    },
    include: {
      qualification: { select: { name: true, color: true } },
    },
  });

  if (completed && actualMinutes) {
    // ストリーク更新・総学習時間更新・バッジチェック（非同期）
    Promise.all([
      updateStreak(session.user.id, new Date(date)),
      prisma.user.update({
        where: { id: session.user.id },
        data: {
          totalStudyMinutes: { increment: actualMinutes },
          totalXp: { increment: xpEarned },
        },
      }),
    ]).then(() => checkAndAwardBadges(session.user!.id!)).catch(console.error);
  }

  return NextResponse.json({ ...studySession, xpEarned }, { status: 201 });
}
