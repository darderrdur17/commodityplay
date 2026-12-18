import { NextResponse } from "next/server";
import { assertSoleAdmin, normalizeEmail } from "@/lib/admin-access";
import { prisma } from "@/lib/prisma";
import { resolveWaitlistEntries } from "@/lib/waitlist-match";

export async function GET() {
  const denied = await assertSoleAdmin();
  if (denied) return denied;

  const entries = await prisma.jobWaitlistEntry.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      user: { select: { name: true, tier: true } },
    },
  });

  // One query for every distinct normalised address, compared case-insensitively.
  // No updates: the UI resolves at read time only.
  const emails = [...new Set(entries.map((entry) => normalizeEmail(entry.email)))];
  const matched = await prisma.user.findMany({
    where: { email: { in: emails } },
    select: { email: true, name: true, tier: true },
  });

  return NextResponse.json(resolveWaitlistEntries(entries, matched));
}
