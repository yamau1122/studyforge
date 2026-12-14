const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

// YouTube APIのエラー（キー未設定・無効、クォータ超過など）を握りつぶさずログに残す
async function youtubeGet(url: string): Promise<any> {
  if (!process.env.YOUTUBE_API_KEY) {
    throw new Error("YOUTUBE_API_KEY is not set");
  }
  const res = await fetch(url);
  const data = await res.json();
  if (!res.ok || data.error) {
    const reason = data.error?.errors?.[0]?.reason ?? res.status;
    console.error("[youtube] API error:", reason, data.error?.message);
    throw new Error(`YouTube API error: ${reason}`);
  }
  return data;
}

export interface YouTubeVideo {
  youtubeId: string;
  title: string;
  description: string;
  durationSec: number;
  thumbnailUrl: string;
  channelName: string;
  publishedAt: string;
}

// ISO 8601 duration (PT1H2M3S) → seconds
function parseDuration(duration: string): number {
  const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return (
    parseInt(match[1] ?? "0") * 3600 +
    parseInt(match[2] ?? "0") * 60 +
    parseInt(match[3] ?? "0")
  );
}

function extractPlaylistId(url: string): string | null {
  const match = url.match(/[?&]list=([^&]+)/);
  return match ? match[1] : null;
}

function extractVideoId(url: string): string | null {
  const match = url.match(/(?:v=|youtu\.be\/)([^&?]+)/);
  return match ? match[1] : null;
}

async function fetchVideoDetails(videoIds: string[]): Promise<YouTubeVideo[]> {
  if (videoIds.length === 0) return [];
  const apiKey = process.env.YOUTUBE_API_KEY;
  const data = await youtubeGet(
    `${YOUTUBE_API_BASE}/videos?part=snippet,contentDetails&id=${videoIds.join(",")}&key=${apiKey}`
  );
  if (!data.items) return [];
  return data.items.map((item: any) => ({
    youtubeId: item.id,
    title: item.snippet.title,
    description: item.snippet.description?.slice(0, 500) ?? "",
    durationSec: parseDuration(item.contentDetails.duration),
    thumbnailUrl: item.snippet.thumbnails?.medium?.url ?? item.snippet.thumbnails?.default?.url ?? "",
    channelName: item.snippet.channelTitle,
    publishedAt: item.snippet.publishedAt,
  }));
}

export async function searchYouTubeVideos(query: string, maxResults = 8): Promise<YouTubeVideo[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const data = await youtubeGet(
    `${YOUTUBE_API_BASE}/search?part=snippet&q=${encodeURIComponent(query)}&type=video&maxResults=${maxResults}&key=${apiKey}`
  );
  if (!data.items) return [];
  const ids = data.items.map((item: any) => item.id.videoId);
  return fetchVideoDetails(ids);
}

export async function getPlaylistVideos(playlistUrl: string): Promise<YouTubeVideo[]> {
  const apiKey = process.env.YOUTUBE_API_KEY;
  const playlistId = extractPlaylistId(playlistUrl);
  if (!playlistId) throw new Error("Invalid playlist URL");

  const videoIds: string[] = [];
  let pageToken = "";

  do {
    const data = await youtubeGet(
      `${YOUTUBE_API_BASE}/playlistItems?part=contentDetails&playlistId=${playlistId}&maxResults=50${pageToken ? `&pageToken=${pageToken}` : ""}&key=${apiKey}`
    );
    if (!data.items) break;
    videoIds.push(...data.items.map((item: any) => item.contentDetails.videoId));
    pageToken = data.nextPageToken ?? "";
  } while (pageToken);

  // YouTube API allows max 50 IDs per request
  const results: YouTubeVideo[] = [];
  for (let i = 0; i < videoIds.length; i += 50) {
    const chunk = videoIds.slice(i, i + 50);
    results.push(...(await fetchVideoDetails(chunk)));
  }
  return results;
}

export async function getSingleVideo(url: string): Promise<YouTubeVideo | null> {
  const videoId = extractVideoId(url);
  if (!videoId) return null;
  const results = await fetchVideoDetails([videoId]);
  return results[0] ?? null;
}

export function formatDuration(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${m}:${String(s).padStart(2, "0")}`;
}
