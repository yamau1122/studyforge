# StudyForge

資格試験の学習計画・進捗・弱点を、AIと一緒に管理するWebサービスです。
試験日から逆算した学習スケジュールの生成、YouTube動画からの学習カリキュラム作成、学習ログと習熟度の可視化を1つにまとめています。

- **公開URL**: https://studyforge-seven.vercel.app （Googleアカウントでログイン）
- **開発**: 個人開発（設計から本番デプロイ・運用まで。実装にはClaude Codeを使用）
- **想定ユーザー**: 資格試験に向けて独学する学生・社会人

## 主な機能

| 機能 | 内容 |
| --- | --- |
| 資格管理 | 資格ごとに試験日・科目・習熟度・弱点トピックを管理。試験までの残日数と総学習時間を表示 |
| 学習スケジュール生成 | 試験日までの残り日数・習熟度・優先度から、資格ごとの1日の学習時間を配分（`lib/schedule-algorithm.ts`） |
| YouTubeカリキュラム | 目標文・プレイリストURL・動画URLのいずれかから、AIが動画を選び、週ごとの学習順に並べる |
| 学習記録 | 学習時間・自己評価（5段階）・メモを記録し、習熟度と弱点分析に反映 |
| AIチャット | 資格ごとの質問に回答 |
| ゲーミフィケーション | XP・バッジ・連続学習日数のヒートマップで継続を後押し |
| 週次レビュー | Vercel Cronで毎週自動実行し、前週の学習をAIが振り返る |

## 技術構成

| 領域 | 技術 |
| --- | --- |
| フロントエンド / サーバー | Next.js 16（App Router）、React 19、TypeScript、Tailwind CSS |
| 認証 | NextAuth v5（Google OAuth） |
| DB / ORM | PostgreSQL（Vercel Postgres）、Prisma 7（`@prisma/adapter-pg`） |
| 外部API | Anthropic Claude API、YouTube Data API v3 |
| インフラ | Vercel（本番デプロイ・環境変数・Cron） |

### カリキュラム生成の流れ

```
ユーザーの入力（目標 / プレイリスト / 動画URL）
  → Claudeが検索クエリを生成
  → YouTube Data APIで動画を取得し、DBに保存
  → Claudeが学習順と週の割り振りを決定
  → カリキュラムとして保存し、完了チェックでXPを付与
```

## 本番運用で起きた問題と対処

| 事象 | 原因 | 対処 |
| --- | --- | --- |
| ビルド失敗（型エラー） | NextAuth v5 の Google プロバイダの設定方法が旧版と違っていた | 環境変数の渡し方を修正し、初期化を遅延させる形に変更 |
| 本番でGoogleログインが動かない | 認証用URLの環境変数が古いプレビューURLのままで、OAuthのコールバック先がずれていた | 本番URLに直して再デプロイ |
| カリキュラム生成が無反応 | 外部APIの失敗やAIの応答の読み取り失敗を、サーバーでも画面でも握りつぶしていた | 失敗の原因をログに残し、画面に理由を表示するように変更 |
| AIの応答を読み取れない | ClaudeがJSONをコードブロック（```json）で囲んで返すことがあり、そのままでは読めなかった | 応答からJSONを取り出す共通処理（`lib/ai-json.ts`）を作り、AIを使う4つの機能すべてに適用 |

外部APIの失敗を利用者に見える形で返すこと、ローカルと本番の設定の差を意識することを、この運用から学びました。

## ローカルでの起動

```bash
npm install
cp .env.example .env   # 下の環境変数を設定
npx prisma db push
npm run dev
```

必要な環境変数: `DATABASE_URL` / `AUTH_SECRET` / `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET` / `ANTHROPIC_API_KEY` / `YOUTUBE_API_KEY` / `CRON_SECRET`
