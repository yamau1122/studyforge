import { differenceInDays } from "date-fns";

interface QualificationInput {
  id: string;
  name: string;
  examDate: Date | null;
  priority: number;
  autoSchedule: boolean;
  subjects: { masteryLevel: number }[];
}

interface AllocationResult {
  qualificationId: string;
  weight: number;
  dailyMinutes: number;
}

// 試験日緊急度スコア
function urgencyScore(daysUntilExam: number): number {
  if (daysUntilExam <= 0) return 0;
  if (daysUntilExam <= 7) return 1.0;
  if (daysUntilExam <= 14) return 0.9;
  if (daysUntilExam <= 30) return 0.8;
  if (daysUntilExam <= 60) return 0.65;
  if (daysUntilExam <= 90) return 0.5;
  if (daysUntilExam <= 180) return 0.35;
  return 0.2;
}

export function calculateScheduleWeights(
  qualifications: QualificationInput[],
  dailyStudyMinutes: number
): AllocationResult[] {
  const active = qualifications.filter((q) => q.autoSchedule);
  if (active.length === 0) return [];

  const today = new Date();

  const weights = active.map((qual) => {
    // 手動優先度が1.0以外なら直接使用
    const hasManualPriority = qual.priority !== 1.0;

    let baseWeight: number;
    if (hasManualPriority) {
      baseWeight = qual.priority;
    } else {
      const daysUntil = qual.examDate ? differenceInDays(qual.examDate, today) : 90;
      const urgency = urgencyScore(daysUntil);
      const avgMastery =
        qual.subjects.length > 0
          ? qual.subjects.reduce((sum, s) => sum + s.masteryLevel, 0) / qual.subjects.length
          : 0.3;
      const masteryGap = 1.0 - avgMastery;
      baseWeight = urgency * 0.7 + masteryGap * 0.3;
    }

    return { qualificationId: qual.id, baseWeight };
  });

  const totalWeight = weights.reduce((sum, w) => sum + w.baseWeight, 0);

  return weights.map((w) => ({
    qualificationId: w.qualificationId,
    weight: w.baseWeight / totalWeight,
    dailyMinutes: Math.round(dailyStudyMinutes * (w.baseWeight / totalWeight)),
  }));
}

// Claudeに渡すコンテキスト構造を生成
export function buildScheduleContext(params: {
  user: { dailyStudyMinutes: number; weekdayAvailability: number[] };
  qualifications: Array<{
    id: string;
    name: string;
    examDate: Date | null;
    priority: number;
    subjects: Array<{ name: string; masteryLevel: number }>;
    recentStudyMinutes: number;
    weakPoints: string[];
  }>;
  weekStart: string;
  allocations: AllocationResult[];
}) {
  const { user, qualifications, weekStart, allocations } = params;
  const today = new Date();

  return {
    user: {
      dailyMinutes: user.dailyStudyMinutes,
      availability: user.weekdayAvailability,
    },
    qualifications: qualifications.map((qual) => {
      const allocation = allocations.find((a) => a.qualificationId === qual.id);
      return {
        id: qual.id,
        name: qual.name,
        examDate: qual.examDate?.toISOString().split("T")[0] ?? null,
        daysUntilExam: qual.examDate ? differenceInDays(qual.examDate, today) : null,
        suggestedDailyMinutes: allocation?.dailyMinutes ?? 0,
        suggestedWeight: allocation ? Math.round(allocation.weight * 100) : 0,
        subjects: qual.subjects,
        recentStudyMinutes: qual.recentStudyMinutes,
        weakPoints: qual.weakPoints,
      };
    }),
    weekStart,
  };
}
