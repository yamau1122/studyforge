// Claudeの応答からJSONを取り出す。```json ... ``` で囲まれていても、前後に文章があっても読めるようにする
export function parseAiJson<T>(text: string): T {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : text;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end <= start) throw new Error("JSON not found in AI response");
  return JSON.parse(body.slice(start, end + 1)) as T;
}
