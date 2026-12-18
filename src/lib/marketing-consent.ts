import { prisma } from "@/lib/prisma";

/** Local, dependency-free normaliser so this helper is testable outside Next. */
function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * One consent decision, written to both stores.
 *
 * `User` is the account-of-record for members; `EmailSubscriber` is the list
 * used for marketing sends. Keeping them separate allowed them to drift, so
 * every consent surface goes through this helper. Both opt-in AND opt-out stamp
 * `marketingConsentAt` — an audit needs the time of the last decision, not just
 * the time someone said yes.
 *
 * `userId` is preferred when the caller already knows it; otherwise the
 * address is normalised and matched case-insensitively against stored emails
 * (which registration also normalises). Absence of a User is not an error:
 * newsletter visitors can still be recorded in the subscriber list.
 */
export async function syncConsentForEmail(
  email: string,
  consent: boolean,
  userId?: string | null
): Promise<void> {
  const normalized = normalizeEmail(email);
  if (!normalized) return;

  const now = new Date();
  await prisma.user.updateMany({
    where: userId ? { id: userId } : { email: normalized },
    data: { marketingConsent: consent, marketingConsentAt: now },
  });

  await prisma.emailSubscriber.upsert({
    where: { email: normalized },
    update: { subscribed: consent },
    create: { email: normalized, subscribed: consent, source: "marketing-consent" },
  });
}
