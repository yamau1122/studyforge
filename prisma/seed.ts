import { config } from "dotenv";
config();
import { PrismaClient, BadgeRarity } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL! });
const prisma = new PrismaClient({ adapter });

const BADGES: Array<{
  code: string;
  name: string;
  description: string;
  iconUrl: string;
  rarity: BadgeRarity;
  xpReward: number;
  category: string;
}> = [
  { code: "FIRST_STUDY", name: "初学習", description: "初めての学習セッションを完了", iconUrl: "📖", rarity: "COMMON", xpReward: 50, category: "milestone" },
  { code: "STREAK_3", name: "3日連続", description: "3日連続で学習を達成", iconUrl: "🔥", rarity: "COMMON", xpReward: 100, category: "streak" },
  { code: "STREAK_7", name: "1週間継続", description: "7日連続で学習を達成", iconUrl: "🌟", rarity: "RARE", xpReward: 300, category: "streak" },
  { code: "STREAK_30", name: "1ヶ月継続", description: "30日連続で学習を達成", iconUrl: "💫", rarity: "EPIC", xpReward: 1000, category: "streak" },
  { code: "STREAK_100", name: "100日伝説", description: "100日連続で学習を達成", iconUrl: "👑", rarity: "LEGENDARY", xpReward: 5000, category: "streak" },
  { code: "FIRST_QUAL", name: "チャレンジ開始", description: "最初の資格を登録", iconUrl: "🎯", rarity: "COMMON", xpReward: 50, category: "milestone" },
  { code: "MULTI_QUAL_3", name: "マルチチャレンジャー", description: "3つ以上の資格を同時に学習", iconUrl: "⚡", rarity: "RARE", xpReward: 500, category: "milestone" },
  { code: "TOTAL_100H", name: "100時間達成", description: "総学習時間が100時間を突破", iconUrl: "🏅", rarity: "EPIC", xpReward: 2000, category: "milestone" },
  { code: "TOTAL_500H", name: "500時間の証", description: "総学習時間が500時間を突破", iconUrl: "🏆", rarity: "LEGENDARY", xpReward: 10000, category: "milestone" },
  { code: "WEAKNESS_SLAYER", name: "弱点克服者", description: "5つ以上の弱点を克服", iconUrl: "⚔️", rarity: "RARE", xpReward: 600, category: "mastery" },
  { code: "PERFECT_WEEK", name: "完璧な一週間", description: "週の計画を100%達成", iconUrl: "✨", rarity: "EPIC", xpReward: 1500, category: "milestone" },
  { code: "FIRST_PASS", name: "初合格", description: "初めて資格試験に合格", iconUrl: "🎉", rarity: "LEGENDARY", xpReward: 3000, category: "mastery" },
  { code: "NIGHT_OWL", name: "夜の探求者", description: "夜22時以降に10回学習", iconUrl: "🦉", rarity: "COMMON", xpReward: 200, category: "milestone" },
  { code: "EARLY_BIRD", name: "朝の挑戦者", description: "朝7時前に10回学習", iconUrl: "🌅", rarity: "COMMON", xpReward: 200, category: "milestone" },
];

async function main() {
  console.log("Seeding badges...");
  for (const badge of BADGES) {
    await prisma.badge.upsert({
      where: { code: badge.code },
      update: badge,
      create: badge,
    });
  }
  console.log(`${BADGES.length} badges seeded.`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
