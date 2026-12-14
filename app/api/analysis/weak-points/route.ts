import { parseAiJson } from "@/lib/ai-json";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Anthropic from "@anthropic-ai/sdk";
import { subDays } from "date-fns";

const client = new Anthropic();

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const qualificationId = searchParams.get("qualificationId");

  const weakPoints = await prisma.weakPoint.findMany({
    where: {
      qualification: { userId: session.user.id },
      ...(qualificationId ? { qualificationId } : {}),
      resolved: false,
    },
    include: { qualification: { select: { name: true, color: true } } },
    orderBy: { severity: "desc" },
  });

  return NextResponse.json(weakPoints);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json().catch(() => ({}));
  const { qualificationId } = body;

  // 対象資格を取得
  const qualifications = await prisma.qualification.findMany({
    where: {
      userId: session.user.id,
      status: "ACTIVE",
      ...(qualificationId ? { id: qualificationId } : {}),
    },
    include: {
      subjects: { select: { id: true, name: true, masteryLevel: true } },
      weakPoints: { where: { resolved: false }, select: { topic: true } },
    },
  });

  if (qualifications.length === 0) {
    return NextResponse.json({ error: "No active qualifications" }, { status: 400 });
  }

  const allNewWeakPoints: any[] = [];

  for (const qual of qualifications) {
    // 直近2週間の学習セッションを取得
    const sessions = await prisma.studySession.findMany({
      where: {
        qualificationId: qual.id,
        completed: true,
        date: { gte: subDays(new Date(), 14) },
      },
      include: { subject: { select: { name: true } } },
      orderBy: { date: "desc" },
    });

    if (sessions.length === 0) continue;

    const context = {
      qualification: qual.name,
      subjects: qual.subjects.map((s) => ({
        name: s.name,
        masteryLevel: Math.round(s.masteryLevel * 100),
      })),
      currentWeakPoints: qual.weakPoints.map((w) => w.topic),
      recentSessions: sessions.map((s) => ({
        date: s.date.toISOString().split("T")[0],
        subject: s.subject?.name ?? "未分類",
        minutes: s.actualMinutes,
        selfScore: s.selfScore,
        memo: s.memo,
      })),
    };

    const message = await client.messages.create({
      model: "claude-sonnet-4-6",
      max_tokens: 1024,
      system: `あなたは資格試験の弱点分析専門家です。学習履歴を分析し、弱点とアドバイスをJSON形式のみで返してください。
出力例: {"weakPoints":[{"topic":"トピック名","severity":0.8,"description":"説明","advice":"アドバイス"}],"overallAdvice":"全体コメント"}`,
      messages: [
        {
          role: "user",
          content: `以下の学習データを分析して弱点を特定してください:\n${JSON.stringify(context, null, 2)}`,
        },
      ],
    });

    const responseText = message.content[0].type === "text" ? message.content[0].text : "";
    let parsed: { weakPoints: any[]; overallAdvice: string };
    try {
      parsed = parseAiJson(responseText);
    } catch {
      continue;
    }

    // 弱点をDBに保存
    for (const wp of parsed.weakPoints ?? []) {
      const existing = await prisma.weakPoint.findFirst({
        where: { qualificationId: qual.id, topic: wp.topic, resolved: false },
      });

      if (!existing) {
        const created = await prisma.weakPoint.create({
          data: {
            qualificationId: qual.id,
            topic: wp.topic,
            description: wp.description,
            severity: Math.min(1, Math.max(0, wp.severity ?? 0.5)),
            aiAdvice: wp.advice,
          },
          include: { qualification: { select: { name: true, color: true } } },
        });
        allNewWeakPoints.push(created);
      }
    }
  }

  return NextResponse.json({ weakPoints: allNewWeakPoints });
}

export async function PATCH(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { id } = body;

  const wp = await prisma.weakPoint.findFirst({
    where: { id, qualification: { userId: session.user.id } },
  });
  if (!wp) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const updated = await prisma.weakPoint.update({
    where: { id },
    data: { resolved: true, resolvedAt: new Date() },
  });

  return NextResponse.json(updated);
}
