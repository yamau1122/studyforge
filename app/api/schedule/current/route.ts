import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { startOfWeek } from "date-fns";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });

  const plans = await prisma.studyPlan.findMany({
    where: { userId: session.user.id, weekStart, isActive: true },
    include: { qualification: { select: { name: true, color: true } } },
    orderBy: [{ dayOfWeek: "asc" }, { plannedMinutes: "desc" }],
  });

  const reasoning = plans[0]?.reasoning ?? "";
  return NextResponse.json({ plans, reasoning });
}
