import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ qualificationId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { qualificationId } = await params;

  const qual = await prisma.qualification.findFirst({
    where: { id: qualificationId, userId: session.user.id },
  });
  if (!qual) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const items = await prisma.curriculumItem.findMany({
    where: { qualificationId },
    include: { video: true },
    orderBy: [{ weekNumber: "asc" }, { order: "asc" }],
  });

  return NextResponse.json(items);
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ qualificationId: string }> }
) {
  const session = await auth();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { qualificationId } = await params;
  const { searchParams } = new URL(req.url);
  const itemId = searchParams.get("itemId");

  const qual = await prisma.qualification.findFirst({
    where: { id: qualificationId, userId: session.user.id },
  });
  if (!qual) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (itemId) {
    await prisma.curriculumItem.delete({ where: { id: itemId } });
  }

  return NextResponse.json({ success: true });
}
