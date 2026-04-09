"use client";

import { useState, useEffect, useRef } from "react";
import { Send, Bot, User } from "lucide-react";

interface Message {
  role: "USER" | "ASSISTANT";
  content: string;
  id?: string;
}

interface Qualification {
  id: string;
  name: string;
  color: string;
}

export default function ChatPage() {
  const [qualifications, setQualifications] = useState<Qualification[]>([]);
  const [selectedQualId, setSelectedQualId] = useState<string>("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    fetch("/api/qualifications").then((r) => r.json()).then(setQualifications);
  }, []);

  useEffect(() => {
    if (selectedQualId !== undefined) {
      const url = selectedQualId
        ? `/api/chat?qualificationId=${selectedQualId}`
        : "/api/chat";
      fetch(url)
        .then((r) => r.json())
        .then((data) => setMessages(data.filter((m: Message) => m.role !== "SYSTEM" as any)));
    }
  }, [selectedQualId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend() {
    if (!input.trim() || loading) return;

    const userMessage = input.trim();
    setInput("");
    setMessages((prev) => [...prev, { role: "USER", content: userMessage }]);
    setLoading(true);

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        message: userMessage,
        qualificationId: selectedQualId || undefined,
      }),
    });

    if (!res.body) { setLoading(false); return; }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let assistantText = "";

    setMessages((prev) => [...prev, { role: "ASSISTANT", content: "" }]);

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      const lines = chunk.split("\n").filter((l) => l.startsWith("data: "));
      for (const line of lines) {
        const data = line.slice(6);
        if (data === "[DONE]") break;
        try {
          const { text } = JSON.parse(data);
          assistantText += text;
          setMessages((prev) => {
            const next = [...prev];
            next[next.length - 1] = { role: "ASSISTANT", content: assistantText };
            return next;
          });
        } catch {}
      }
    }
    setLoading(false);
  }

  return (
    <div className="flex flex-col h-full">
      {/* ヘッダー */}
      <div className="p-4 border-b border-gray-200 bg-white flex items-center gap-4">
        <h2 className="text-lg font-bold text-gray-900">AIチャット</h2>
        <select
          value={selectedQualId}
          onChange={(e) => setSelectedQualId(e.target.value)}
          className="border border-gray-300 rounded-lg px-3 py-1.5 text-sm"
        >
          <option value="">全般的な質問</option>
          {qualifications.map((q) => (
            <option key={q.id} value={q.id}>{q.name}</option>
          ))}
        </select>
      </div>

      {/* メッセージエリア */}
      <div className="flex-1 overflow-auto p-4 space-y-4">
        {messages.length === 0 && (
          <div className="text-center py-12 text-gray-400">
            <Bot className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p>資格学習に関することなら何でも聞いてください</p>
          </div>
        )}
        {messages.map((msg, i) => (
          <div
            key={i}
            className={`flex gap-3 ${msg.role === "USER" ? "justify-end" : "justify-start"}`}
          >
            {msg.role === "ASSISTANT" && (
              <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0">
                <Bot className="w-4 h-4 text-indigo-600" />
              </div>
            )}
            <div
              className={`max-w-lg rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap ${
                msg.role === "USER"
                  ? "bg-indigo-600 text-white"
                  : "bg-white border border-gray-200 text-gray-800"
              }`}
            >
              {msg.content || (loading && i === messages.length - 1 ? "..." : "")}
            </div>
            {msg.role === "USER" && (
              <div className="w-8 h-8 rounded-full bg-gray-200 flex items-center justify-center flex-shrink-0">
                <User className="w-4 h-4 text-gray-500" />
              </div>
            )}
          </div>
        ))}
        <div ref={bottomRef} />
      </div>

      {/* 入力エリア */}
      <div className="p-4 border-t border-gray-200 bg-white">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && handleSend()}
            placeholder="質問を入力... (Enterで送信)"
            disabled={loading}
            className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <button
            onClick={handleSend}
            disabled={loading || !input.trim()}
            className="bg-indigo-600 text-white p-2.5 rounded-xl hover:bg-indigo-700 disabled:opacity-40 transition-colors"
          >
            <Send className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
