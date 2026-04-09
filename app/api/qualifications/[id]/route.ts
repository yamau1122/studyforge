import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { z } from "zod";

const updateSchema = z.object({
  name: z.string().min(1).optional(),
  category: z.string().optional(),
  examDate: z.string().nullable().optional(),
  targetScore: z.number().nullable().optional(),
  currentScore: z.number().nullable().optional(),
  passScore: z.number().nullable().optional(),
  priority: z.number().min(0.1).max(10).optional(),
  autoSchedule: z.boolean().optional(),
  status: z.enum(["ACTIVE", "PASSED", "FAILED", "SUSPENDED", "ARCHIVED"]).optional(),
  color: z.string().optional(),
  memo: z.string().nullable().optional(),
});

async function getQualificationForUser(id: string, userId: string) {
  return prisma.qualification.findFirst({ where: { id, userId } });
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const qualification = await prisma.qualification.findFirst({
    where: { id, userId: session.user.id },
    include: {
      subjects: true,
      weakPoints: { where: { resolved: false }, orderBy: { severity: "desc" } },
      studySessions: {
        where: { completed: true },
        orderBy: { date: "desc" },
        take: 10,
      },
    },
  });

  if (!qualification) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(qualification);
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const qual = await getQualificationForUser(id, session.user.id);
  if (!qual) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const body = await req.json();
  const parsed = updateSchema.safeParse(body);
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const { examDate, ...rest } = parsed.data;
  const updated = await prisma.qualification.update({
    where: { id },
    data: {
      ...rest,
      ...(examDate !== undefined ? { examDate: examDate ? new Date(examDate) : null } : {}),
    },
    include: { subjects: true },
  });

  return NextResponse.json(updated);
}

export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { id } = await params;
  const qual = await getQualificationForUser(id, session.user.id);
  if (!qual) return NextResponse.json({ error: "Not found" }, { status: 404 });

  await prisma.qualification.update({ where: { id }, data: { status: "ARCHIVED" } });
  return NextResponse.json({ success: true });
}
