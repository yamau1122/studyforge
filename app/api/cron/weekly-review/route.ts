import { parseAiJson } from "@/lib/ai-json";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import Anthropic from "@anthropic-ai/sdk";
import { startOfWeek, subWeeks, endOfWeek, format } from "date-fns";

const client = new Anthropic();

// Vercel Cron からのリクエストを認証
function verifyCronSecret(req: NextRequest) {
  const expected = process.env.CRON_SECRET;
  if (!expected) return false;
  return req.headers.get("authorization") === `Bearer ${expected}`;
}

export async function GET(req: NextRequest) {
  if (!verifyCronSecret(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const lastWeekStart = startOfWeek(subWeeks(new Date(), 1), { weekStartsOn: 1 });
  const lastWeekEnd = endOfWeek(lastWeekStart, { weekStartsOn: 1 });

  // アクティブなユーザーを取得（直近1ヶ月以内に学習した）
  const activeUsers = await prisma.user.findMany({
    where: {
      studySessions: {
        some: { completed: true, date: { gte: lastWeekStart } },
      },
    },
    select: { id: true },
  });

  let processed = 0;

  for (const user of activeUsers) {
    // 既に生成済みならスキップ
    const existing = await prisma.weeklyReview.findUnique({
      where: { userId_weekStart: { userId: user.id, weekStart: lastWeekStart } },
    });
    if (existing) continue;

    // 先週のセッションデータを取得
    const [sessions, plans] = await Promise.all([
      prisma.studySession.findMany({
        where: {
          userId: user.id,
          completed: true,
          date: { gte: lastWeekStart, lte: lastWeekEnd },
        },
        include: { qualification: { select: { name: true } } },
      }),
      prisma.studyPlan.findMany({
        where: {
          userId: user.id,
          weekStart: lastWeekStart,
          isActive: true,
        },
      }),
    ]);

    const totalMinutes = sessions.reduce((sum, s) => sum + (s.actualMinutes ?? 0), 0);
    const totalPlanned = plans.reduce((sum, p) => sum + p.plannedMinutes, 0);
    const completionRate = totalPlanned > 0 ? Math.min(1, totalMinutes / totalPlanned) : 0;

    const context = {
      weekStart: format(lastWeekStart, "yyyy-MM-dd"),
      totalStudyMinutes: totalMinutes,
      completionRate: Math.round(completionRate * 100),
      sessions: sessions.map((s) => ({
        qualification: s.qualification.name,
        minutes: s.actualMinutes,
        selfScore: s.selfScore,
        memo: s.memo,
      })),
    };

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: `あなたは資格学習コーチです。先週の学習データを分析して、振り返りと来週への提案をJSON形式のみで返してください。
出力例: {"summary":"先週の総括（2-3文）","topInsights":["インサイト1","インサイト2"],"nextWeekSuggestions":["提案1","提案2"]}`,
      messages: [
        {
          role: "user",
          content: `先週の学習データ:\n${JSON.stringify(context, null, 2)}`,
        },
      ],
    });

    const responseText = message.content[0].type === "text" ? message.content[0].text : "";
    let parsed: { summary: string; topInsights: string[]; nextWeekSuggestions: string[] };
    try {
      parsed = parseAiJson(responseText);
    } catch {
      continue;
    }

    await prisma.weeklyReview.create({
      data: {
        userId: user.id,
        weekStart: lastWeekStart,
        summary: parsed.summary,
        totalMinutes,
        completionRate,
        topInsights: parsed.topInsights ?? [],
        nextWeekSuggestions: parsed.nextWeekSuggestions ?? [],
      },
    });

    processed++;
  }

  return NextResponse.json({ processed });
}
