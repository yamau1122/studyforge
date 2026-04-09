import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import Link from "next/link";

export default async function Home() {
  const session = await auth();
  if (session) redirect("/dashboard");

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-indigo-50 to-purple-50">
      <div className="max-w-2xl mx-auto px-6 text-center">
        <h1 className="text-5xl font-bold text-gray-900 mb-4">
          Study<span className="text-indigo-600">Forge</span>
        </h1>
        <p className="text-xl text-gray-600 mb-8">
          複数の資格を並列で、AIが最適な学習計画を自動生成
        </p>
        <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
          <div className="bg-white rounded-xl p-4 shadow-sm border text-left">
            <div className="text-2xl mb-2">📅</div>
            <h3 className="font-semibold text-gray-900">AI スケジュール生成</h3>
            <p className="text-sm text-gray-500">試験日から逆算して週次計画を自動作成</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border text-left">
            <div className="text-2xl mb-2">🎯</div>
            <h3 className="font-semibold text-gray-900">弱点分析</h3>
            <p className="text-sm text-gray-500">学習ログから苦手分野を検出しアドバイス</p>
          </div>
          <div className="bg-white rounded-xl p-4 shadow-sm border text-left">
            <div className="text-2xl mb-2">🏆</div>
            <h3 className="font-semibold text-gray-900">ゲーミフィケーション</h3>
            <p className="text-sm text-gray-500">ストリーク・バッジでモチベーションを維持</p>
          </div>
        </div>
        <Link
          href="/login"
          className="inline-block bg-indigo-600 text-white px-8 py-3 rounded-full text-lg font-medium hover:bg-indigo-700 transition-colors"
        >
          Googleでログインして始める
        </Link>
      </div>
    </div>
  );
}
