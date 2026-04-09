import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const createSchema = z.object({
  name: z.string().min(1),
  category: z.string().optional(),
  examDate: z.string().optional(),
  targetScore: z.number().optional(),
  passScore: z.number().optional(),
  priority: z.number().min(0.1).max(10).default(1.0),
  autoSchedule: z.boolean().default(true),
  color: z.string().default("#6366f1"),
  memo: z.string().optional(),
  subjects: z.array(z.object({ name: z.string() })).optional(),
});

export async function GET(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(req.url);
  const status = searchParams.get("status") ?? "ACTIVE";

  const qualifications = await prisma.qualification.findMany({
    where: { userId: session.user.id, status: status as any },
    include: {
      subjects: true,
      _count: { select: { studySessions: { where: { completed: true } } } },
    },
    orderBy: [{ examDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json(qualifications);
}

export async function POST(req: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const body = await req.json();
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const { subjects, examDate, ...data } = parsed.data;

  const qualification = await prisma.qualification.create({
    data: {
      ...data,
      userId: session.user.id,
      examDate: examDate ? new Date(examDate) : null,
      subjects: subjects
        ? { create: subjects.map((s) => ({ name: s.name })) }
        : undefined,
    },
    include: { subjects: true },
  });

  return NextResponse.json(qualification, { status: 201 });
}
