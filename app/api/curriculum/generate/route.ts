import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import Anthropic from "@anthropic-ai/sdk";
import { parseAiJson } from "@/lib/ai-json";
import {
  searchYouTubeVideos,
  getPlaylistVideos,
  getSingleVideo,
  type YouTubeVideo,
} from "@/lib/youtube";

const client = new Anthropic();

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const { qualificationId, goal, playlistUrl, videoUrl } = body;

  if (!qualificationId) return NextResponse.json({ error: "qualificationId required" }, { status: 400 });

  const qual = await prisma.qualification.findFirst({
    where: { id: qualificationId, userId: session.user.id },
  });
  if (!qual) return NextResponse.json({ error: "Not found" }, { status: 404 });

  let videos: YouTubeVideo[] = [];
  try {

    if (playlistUrl) {
      // プレイリストから取得
      videos = await getPlaylistVideos(playlistUrl);
    } else if (videoUrl) {
      // 単体動画
      const v = await getSingleVideo(videoUrl);
      if (v) videos = [v];
    } else if (goal) {
      // AIが検索クエリを生成して動画を検索
      const queryMsg = await client.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 512,
        system: "あなたは学習コンテンツの検索専門家です。学習目標に対して最適なYouTube検索クエリを3つ生成してください。JSONのみ返してください。",
        messages: [{
          role: "user",
          content: `学習目標: "${goal}"\n\n出力形式: {"queries":["クエリ1","クエリ2","クエリ3"]}`,
        }],
      });

      const queryText = queryMsg.content[0].type === "text" ? queryMsg.content[0].text : "";
      let queries: string[] = [goal];
      try {
        const parsed = parseAiJson<{ queries?: string[] }>(queryText);
        queries = parsed.queries ?? [goal];
      } catch {}

      // 各クエリで検索（重複除去）
      const seenIds = new Set<string>();
      for (const query of queries.slice(0, 3)) {
        const results = await searchYouTubeVideos(query, 6);
        for (const v of results) {
          if (!seenIds.has(v.youtubeId)) {
            seenIds.add(v.youtubeId);
            videos.push(v);
          }
        }
      }
    } else {
      return NextResponse.json({ error: "goal, playlistUrl, or videoUrl required" }, { status: 400 });
    }
  } catch (e) {
    console.error("[curriculum] video fetch failed:", e);
    return NextResponse.json({ error: "動画の取得に失敗しました。時間をおいてもう一度お試しください。" }, { status: 502 });
  }

  if (videos.length === 0) {
    console.error("[curriculum] no videos found", { goal, playlistUrl, videoUrl });
    return NextResponse.json({ error: "動画が見つかりませんでした。目標の書き方を変えるか、URLを確認してください。" }, { status: 404 });
  }

  // 動画をDBに保存（upsert）
  await Promise.all(
    videos.map((v) =>
      prisma.video.upsert({
        where: { youtubeId: v.youtubeId },
        update: {
          title: v.title,
          thumbnailUrl: v.thumbnailUrl,
          channelName: v.channelName,
        },
        create: {
          youtubeId: v.youtubeId,
          title: v.title,
          description: v.description,
          durationSec: v.durationSec,
          thumbnailUrl: v.thumbnailUrl,
          channelName: v.channelName,
          publishedAt: v.publishedAt ? new Date(v.publishedAt) : null,
        },
      })
    )
  );

  // AIがカリキュラムを生成
  const videoContext = videos.map((v, i) => ({
    index: i,
    youtubeId: v.youtubeId,
    title: v.title,
    channel: v.channelName,
    durationMin: Math.round(v.durationSec / 60),
    description: v.description?.slice(0, 200),
  }));

  const curriculumMsg = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    system: `あなたは学習カリキュラム設計の専門家です。動画リストを分析し、最適な学習順序と週次計画を作成してください。JSONのみ返してください。`,
    messages: [{
      role: "user",
      content: `資格名: ${qual.name}
学習目標: ${goal ?? "提供されたコンテンツの習得"}
試験日まで: ${qual.examDate ? Math.ceil((qual.examDate.getTime() - Date.now()) / 86400000) + "日" : "未設定"}

動画リスト:
${JSON.stringify(videoContext, null, 2)}

出力形式:
{
  "items": [
    {
      "youtubeId": "動画ID",
      "weekNumber": 1,
      "topic": "トピック名（例：基礎知識、応用編など）",
      "order": 1,
      "aiReason": "この動画を推奨する理由（30文字以内）"
    }
  ],
  "overview": "カリキュラム全体の説明（100文字以内）"
}`,
    }],
  });

  const currText = curriculumMsg.content[0].type === "text" ? curriculumMsg.content[0].text : "";
  let parsed: { items: any[]; overview: string };
  try {
    parsed = parseAiJson(currText);
  } catch (e) {
    console.error("[curriculum] AI response parse failed:", e, currText.slice(0, 500));
    return NextResponse.json({ error: "AIの応答を読み取れませんでした。もう一度お試しください。" }, { status: 500 });
  }

  // 既存カリキュラムアイテムを無効化せず、新しいものを追加
  const existingCount = await prisma.curriculumItem.count({ where: { qualificationId } });

  const savedItems = await Promise.all(
    parsed.items.map(async (item: any) => {
      const video = await prisma.video.findUnique({ where: { youtubeId: item.youtubeId } });
      if (!video) return null;

      // 既に同じ動画が登録済みならスキップ
      const existing = await prisma.curriculumItem.findFirst({
        where: { qualificationId, videoId: video.id },
      });
      if (existing) return existing;

      return prisma.curriculumItem.create({
        data: {
          qualificationId,
          videoId: video.id,
          weekNumber: item.weekNumber ?? 1,
          topic: item.topic,
          order: existingCount + (item.order ?? 0),
          aiReason: item.aiReason,
        },
        include: { video: true },
      });
    })
  );

  return NextResponse.json({
    items: savedItems.filter(Boolean),
    overview: parsed.overview,
    totalVideos: videos.length,
  });
}
