import { NextRequest } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Anthropic from "@anthropic-ai/sdk";

const client = new Anthropic();

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return new Response("Unauthorized", { status: 401 });
  }

  const body = await req.json();
  const { message, qualificationId } = body;

  if (!message) return new Response("Message required", { status: 400 });

  // 資格コンテキストを取得
  let systemPrompt = "あなたは資格学習をサポートする専門コーチです。具体的・実践的なアドバイスを日本語で提供してください。";

  if (qualificationId) {
    const qual = await prisma.qualification.findFirst({
      where: { id: qualificationId, userId: session.user.id },
      include: {
        subjects: { select: { name: true, masteryLevel: true } },
        weakPoints: { where: { resolved: false }, select: { topic: true } },
      },
    });

    if (qual) {
      const daysUntilExam = qual.examDate
        ? Math.max(0, Math.ceil((qual.examDate.getTime() - Date.now()) / 86400000))
        : null;
      systemPrompt = `あなたは${qual.name}の学習をサポートする専門コーチです。
現在の学習状況:
- 試験まで: ${daysUntilExam !== null ? `${daysUntilExam}日` : "未設定"}
- 科目と習熟度: ${qual.subjects.map((s) => `${s.name}(${Math.round(s.masteryLevel * 100)}%)`).join(", ") || "未設定"}
- 弱点: ${qual.weakPoints.map((w) => w.topic).join(", ") || "なし"}

具体的・実践的なアドバイスを日本語で提供してください。回答が長い場合は見出しで整理してください。`;
    }
  }

  // チャット履歴を取得（直近20件）
  const history = await prisma.chatMessage.findMany({
    where: {
      userId: session.user.id,
      ...(qualificationId ? { qualificationId } : { qualificationId: null }),
    },
    orderBy: { createdAt: "asc" },
    take: 20,
    select: { role: true, content: true },
  });

  // ユーザーメッセージを保存
  await prisma.chatMessage.create({
    data: {
      userId: session.user.id,
      qualificationId: qualificationId ?? null,
      role: "USER",
      content: message,
    },
  });

  // SSEストリーミング
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let fullResponse = "";

      const anthropicStream = client.messages.stream({
        model: "claude-sonnet-4-6",
        max_tokens: 2048,
        system: systemPrompt,
        messages: [
          ...history.map((h) => ({
            role: (h.role === "USER" ? "user" : "assistant") as "user" | "assistant",
            content: h.content,
          })),
          { role: "user" as const, content: message },
        ],
      });

      for await (const chunk of anthropicStream) {
        if (chunk.type === "content_block_delta" && chunk.delta.type === "text_delta") {
          const text = chunk.delta.text;
          fullResponse += text;
          controller.enqueue(encoder.encode(`data: ${JSON.stringify({ text })}\n\n`));
        }
      }

      // AIの返答を保存
      await prisma.chatMessage.create({
        data: {
          userId: session.user!.id!,
          qualificationId: qualificationId ?? null,
          role: "ASSISTANT",
          content: fullResponse,
        },
      });

      controller.enqueue(encoder.encode("data: [DONE]\n\n"));
      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return new Response("Unauthorized", { status: 401 });

  const { searchParams } = new URL(req.url);
  const qualificationId = searchParams.get("qualificationId");

  const messages = await prisma.chatMessage.findMany({
    where: {
      userId: session.user.id,
      role: { not: "SYSTEM" },
      ...(qualificationId ? { qualificationId } : {}),
    },
    orderBy: { createdAt: "asc" },
    take: 50,
  });

  return Response.json(messages);
}
