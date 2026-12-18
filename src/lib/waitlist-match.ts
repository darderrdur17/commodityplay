/**
 * Pure, read-time matcher for job-board waitlist rows written before signup
 * linked the two. Kept separate from the API route so it can be exercised by
 * the verification harness without importing Next server infrastructure.
 */

export interface LinkedWaitlistUser {
  name: string | null;
  tier: string;
}

export interface MatchedWaitlistUser extends LinkedWaitlistUser {
  email: string;
}

function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * An explicit relation always wins; a case-insensitive email match is a
 * fallback. Nothing is written or backfilled — this is display-only resolution.
 */
export function resolveWaitlistEntries<
  T extends { email: string; user?: LinkedWaitlistUser | null }
>(entries: T[], users: MatchedWaitlistUser[]): Array<T & { user: LinkedWaitlistUser | null }> {
  const byEmail = new Map<string, MatchedWaitlistUser>();
  for (const user of users) {
    byEmail.set(normalizeEmail(user.email), user);
  }
  return entries.map((entry) => {
    if (entry.user) return { ...entry, user: entry.user };
    const matched = byEmail.get(normalizeEmail(entry.email));
    return {
      ...entry,
      user: matched ? { name: matched.name, tier: matched.tier } : null,
    };
  });
}
