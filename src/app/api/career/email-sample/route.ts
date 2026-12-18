import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { sendCareerSampleEmail } from "@/lib/email";
import { normalizeEmail } from "@/lib/admin-access";
import {
  RATE_LIMITS,
  checkRateLimit,
  getClientIp,
  rateLimitKey,
  rateLimitResponse,
} from "@/lib/rate-limit";

/**
 * "Get an email sample" — sends the fixed career sample note to the address the
 * visitor supplies. Deliberately NOT a lead-capture endpoint: it never writes
 * an EmailSubscriber row and never grants access or changes a member's tier.
 */
const schema = z.object({
  // 254 is the RFC maximum for an email address; `.email()` alone does not
  // bound the length. Trim first so a pasted trailing space still validates.
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address")
    .max(254, "Email is too long")
    .optional(),
});

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => null);
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.errors[0]?.message ?? "Invalid email address" },
      { status: 400 }
    );
  }

  // A signed-in visitor uses the account email even if the client sends one;
  // that address is still parsed through the same schema above.
  const session = await auth();
  const candidate = session?.user?.email?.trim() || parsed.data.email?.trim() || "";
  const validated = schema.shape.email.safeParse(candidate);
  if (!validated.success) {
    return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
  }
  const email = normalizeEmail(validated.data ?? "");

  const limit = await checkRateLimit(
    rateLimitKey("career-sample", getClientIp(req), email),
    RATE_LIMITS.careerEmailSample
  );
  if (!limit.allowed) return rateLimitResponse(limit);

  try {
    const result = await sendCareerSampleEmail(email);
    if (!result.ok) {
      const message =
        "skipped" in result ? result.reason : "Could not send the sample email";
      return NextResponse.json({ error: message }, { status: 503 });
    }
    return NextResponse.json({ success: true, message: "Sample sent — check your inbox." });
  } catch (err) {
    console.error("[career/email-sample]", err);
    return NextResponse.json({ error: "Could not send the sample email" }, { status: 500 });
  }
}
