import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { calculateXp } from "@/lib/gamification";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;

  const item = await prisma.curriculumItem.findFirst({
    where: { id, qualification: { userId: session.user.id } },
    include: { video: true },
  });
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (item.completed) {
    // 完了取り消し
    const updated = await prisma.curriculumItem.update({
      where: { id },
      data: { completed: false, completedAt: null, xpEarned: 0 },
      include: { video: true },
    });
    if (item.xpEarned > 0) {
      await prisma.user.update({
        where: { id: session.user.id },
        data: { totalXp: { decrement: item.xpEarned } },
      });
    }
    return NextResponse.json(updated);
  }

  const user = await prisma.user.findUnique({ where: { id: session.user.id } });
  if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

  // 動画時間をベースにXP計算
  const videoMinutes = Math.round(item.video.durationSec / 60);
  const xpEarned = calculateXp({
    actualMinutes: videoMinutes,
    plannedMinutes: videoMinutes,
    selfScore: 4,
    currentStreak: user.currentStreak,
  });

  const updated = await prisma.curriculumItem.update({
    where: { id },
    data: { completed: true, completedAt: new Date(), xpEarned },
    include: { video: true },
  });

  // XP・学習時間・ストリーク更新（非同期）
  Promise.all([
    prisma.user.update({
      where: { id: session.user.id },
      data: {
        totalXp: { increment: xpEarned },
        totalStudyMinutes: { increment: videoMinutes },
      },
    }),
  ]).catch(console.error);

  return NextResponse.json({ ...updated, xpEarned });
}
