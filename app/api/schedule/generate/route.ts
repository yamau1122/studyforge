import { parseAiJson } from "@/lib/ai-json";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Anthropic from "@anthropic-ai/sdk";
import { calculateScheduleWeights, buildScheduleContext } from "@/lib/schedule-algorithm";
import { startOfWeek, addDays, subDays, format } from "date-fns";
import { ja } from "date-fns/locale";

const client = new Anthropic();

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const weekStart = body.weekStart
    ? new Date(body.weekStart)
    : startOfWeek(new Date(), { weekStartsOn: 1 });

  const weekStartStr = format(weekStart, "yyyy-MM-dd");

  const [user, qualifications] = await Promise.all([
    prisma.user.findUnique({ where: { id: session.user.id } }),
    prisma.qualification.findMany({
      where: { userId: session.user.id, status: "ACTIVE" },
      include: {
        subjects: true,
        weakPoints: { where: { resolved: false }, select: { topic: true } },
        studySessions: {
          where: {
            date: { gte: subDays(new Date(), 7) },
            completed: true,
          },
          select: { actualMinutes: true },
        },
      },
    }),
  ]);

  if (!user || qualifications.length === 0) {
    return NextResponse.json({ error: "No active qualifications" }, { status: 400 });
  }

  const allocations = calculateScheduleWeights(qualifications, user.dailyStudyMinutes);

  const context = buildScheduleContext({
    user: {
      dailyStudyMinutes: user.dailyStudyMinutes,
      weekdayAvailability: user.weekdayAvailability as number[],
    },
    qualifications: qualifications.map((q) => ({
      id: q.id,
      name: q.name,
      examDate: q.examDate,
      priority: q.priority,
      subjects: q.subjects.map((s) => ({ name: s.name, masteryLevel: s.masteryLevel })),
      recentStudyMinutes: q.studySessions.reduce((sum, s) => sum + (s.actualMinutes ?? 0), 0),
      weakPoints: q.weakPoints.map((w) => w.topic),
    })),
    weekStart: weekStartStr,
    allocations,
  });

  const message = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: `あなたは資格学習の専門コーチです。与えられた情報をもとに週次学習スケジュールを生成してください。
出力は必ずJSON形式のみで返してください。コードブロック不要。
dayOfWeekは0=月曜〜6=日曜。利用可能な日(availability=1)のみスケジュールを作成してください。`,
    messages: [
      {
        role: "user",
        content: `以下の情報をもとに週次スケジュールを生成してください:\n${JSON.stringify(context, null, 2)}\n\n出力形式:\n{"allocations":[{"qualificationId":"...","dayOfWeek":0,"minutes":60,"focus":"今日の注力テーマ"}],"reasoning":"AIの判断理由（日本語で100文字程度）"}`,
      },
    ],
  });

  const responseText = message.content[0].type === "text" ? message.content[0].text : "";
  let parsed: { allocations: any[]; reasoning: string };
  try {
    parsed = parseAiJson(responseText);
  } catch {
    return NextResponse.json({ error: "AI response parse failed" }, { status: 500 });
  }

  // 既存の同週スケジュールを無効化
  await prisma.studyPlan.updateMany({
    where: { userId: session.user.id, weekStart: weekStart, isActive: true },
    data: { isActive: false },
  });

  // 新スケジュールを保存
  const plans = await Promise.all(
    parsed.allocations.map((a: any) =>
      prisma.studyPlan.create({
        data: {
          userId: session.user!.id!,
          qualificationId: a.qualificationId,
          weekStart: weekStart,
          dayOfWeek: a.dayOfWeek,
          plannedMinutes: a.minutes,
          focus: a.focus,
          reasoning: parsed.reasoning,
        },
        include: { qualification: { select: { name: true, color: true } } },
      })
    )
  );

  return NextResponse.json({ plans, reasoning: parsed.reasoning });
}
