import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { normalizeEmail } from "@/lib/admin-access";
import { isCountryName } from "@/data/countries";
import { prisma } from "@/lib/prisma";
import { notifyOperatorLead } from "@/lib/email";
import { syncConsentForEmail } from "@/lib/marketing-consent";
import { RATE_LIMITS, checkRateLimit, getClientIp, rateLimitKey, rateLimitResponse } from "@/lib/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(200, "Name is too long"),
  email: z.string().trim().email().max(254, "Email is too long"),
  /**
   * `.max(72)` is a CORRECTNESS requirement, not a UX preference.
   *
   * bcrypt (and bcryptjs) hashes only the first 72 BYTES of the input and silently
   * discards the rest. Without this cap a member could set a 100-character
   * passphrase and believe all of it protects the account, when any password sharing
   * the same 72-byte prefix would also sign in. Rejecting the overlong input is
   * honest; truncating it is not.
   */
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(72, "Password must be 72 characters or fewer"),
  plan: z.enum(["starter", "pro", "elite"]).optional().default("starter"),
  track: z.enum(["CAREER", "SALES"]).default("CAREER"),
  /**
   * The member's country, chosen from the signup dropdown. Validated against the
   * shared `COUNTRIES` list so an arbitrary string can never be persisted here.
   * Required — the web signup form is the only caller of this route.
   */
  country: z.string().refine(isCountryName, "Please select a valid country"),
  /**
   * R-2 (team-lead override): terms acceptance is REQUIRED and must literally be
   * `true`. The web signup page is the only caller of this route (the mobile app
   * posts to its own `/api/mobile/auth/register`), so there is no other client to
   * protect — and accepting anything falsy here would let an account be created
   * with no terms acceptance recorded at all, defeating the feature.
   */
  termsAccepted: z.literal(true),
  /** Optional marketing opt-in. Absent means "not given" -> false. */
  marketingConsent: z.boolean().optional().default(false),
});

/**
 * Response for a request that cannot create an account.
 *
 * Deliberately identical whether or not the address is already registered: a
 * distinct "account already exists" reply is a user-enumeration oracle that
 * tells an attacker which addresses are worth attacking.
 */
const GENERIC_SIGNUP_FAILURE =
  "We could not create that account. If you already have one, sign in instead or reset your password.";

export async function POST(req: NextRequest) {
  try {
    // Malformed JSON is a client mistake and must be a 400. `req.json()` used to
    // throw into the catch-all below, which answered 500 and logged a parse stack.
    const body = await req.json().catch(() => null);
    if (body === null) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      // Return the specific field message. The old blanket "Invalid input" was
      // inherited from the anti-enumeration design, but that rule protects whether an
      // ADDRESS EXISTS, not why a field is malformed — a member told only "Invalid
      // input" cannot discover that a 73-character password is over the bcrypt limit.
      // Every other public route already returns `errors[0].message`.
      return NextResponse.json({ error: parsed.error.errors[0].message }, { status: 400 });
    }

    const { name, password, track, country, marketingConsent } = parsed.data;
    // `termsAccepted` is enforced by the schema (z.literal(true)); reaching this
    // point means it was `true`, so we can record acceptance unconditionally.
    // Store the normalised form so `Foo@X.com` and `foo@x.com` are one account.
    const email = normalizeEmail(parsed.data.email);

    const limit = await checkRateLimit(
      rateLimitKey("register", getClientIp(req)),
      RATE_LIMITS.register
    );
    if (!limit.allowed) return rateLimitResponse(limit);

    const { ensureCoreInfrastructure } = await import("@/lib/setup-database");
    await ensureCoreInfrastructure();

    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return NextResponse.json({ error: GENERIC_SIGNUP_FAILURE }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    // One timestamp for the signup event; marketing consent is only stamped when
    // it was actually given (null means "never opted in").
    const now = new Date();

    const user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        tier: "STARTER",
        track,
        country,
        onboardingDone: false,
        termsAcceptedAt: now,
        marketingConsent,
        marketingConsentAt: marketingConsent ? now : null,
      },
      select: { id: true, email: true },
    });

    // Keep the existing starter-signup subscriber metadata (name + source),
    // then let the shared helper make `subscribed` match the consent decision
    // recorded on the account. One helper keeps both stores authoritative.
    await prisma.emailSubscriber.upsert({
      where: { email },
      update: { subscribed: true },
      create: { email, name, source: "starter-signup", subscribed: true },
    });
    await syncConsentForEmail(email, marketingConsent, user.id);

    void notifyOperatorLead({
      kind: "operator_member_signup",
      subject: "New starter member signup",
      lines: [
        { label: "Name", value: name },
        { label: "Email", value: email },
        { label: "Country", value: country },
        { label: "Track", value: track },
        { label: "Tier", value: "STARTER" },
      ],
    });

    return NextResponse.json({ id: user.id, email: user.email }, { status: 201 });
  } catch (error) {
    console.error("[register]", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
