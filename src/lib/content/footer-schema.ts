import { z } from "zod";
import {
  DEFAULT_SITE_FOOTER,
  FAQ_SECTION_HREF,
  type FooterLinkItem,
  type SiteFooterContent,
} from "@/data/footer-content";
import { BRAND_EMAIL_SUPPORT } from "@/lib/brand";
import { deepMerge } from "@/lib/content/merge";
import { normalizeLegalPages } from "@/data/legal-content";
import { PRICING_HREF } from "@/lib/pricing-routes";

const footerLinkSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
  action: z.enum(["link", "contact", "mailto"]).optional(),
});

const siteFooterNewsletterSchema = z.object({
  heading: z.string().min(1),
  subtext: z.string().min(1),
  placeholder: z.string().min(1),
  buttonLabel: z.string().min(1),
  successMessage: z.string().min(1),
});

const legalSectionSchema = z.object({
  heading: z.string().min(1),
  body: z.string().min(1),
});

const legalPageSchema = z.object({
  label: z.string().min(1),
  href: z.string().min(1),
  pageTitle: z.string().min(1),
  lastUpdated: z.string().min(1),
  sections: z.array(legalSectionSchema).min(1),
});

export const siteFooterSchema = z.object({
  blurb: z.string().min(1),
  newsletter: siteFooterNewsletterSchema,
  columns: z.object({
    contents: z.array(footerLinkSchema).min(1),
    community: z.array(footerLinkSchema).min(1),
    access: z.array(footerLinkSchema).min(1),
  }),
  legal: z.object({
    privacy: legalPageSchema,
    terms: legalPageSchema,
  }),
  operatorNotifyEmails: z.array(z.string().email()).min(1).max(20),
  /** Saved payloads freeze the owner's links: no more legacy repairs at read time. */
  repairsDisabled: z.boolean().optional(),
});

const emailCheck = z.string().email();

export function normalizeOperatorNotifyEmails(raw?: string[] | null): string[] {
  const list = [
    ...new Set(
      (raw ?? [])
        .map((email) => email.trim().toLowerCase())
        .filter((email) => emailCheck.safeParse(email).success)
    ),
  ];
  const unique = list.length > 0 ? list : [BRAND_EMAIL_SUPPORT];
  return unique.slice(0, 20);
}

const MENTOR_APPLY_HREF = "/mentor-apply";
const BE_A_MENTOR_LINK: FooterLinkItem = { label: "Be a Mentor", href: MENTOR_APPLY_HREF };

/**
 * Global copy request (18 Dec): both old learner-side labels — `career track`
 * and `learning track` (the latter is what the live CMS row actually stores,
 * from Frances's screenshot) — are now "Learner Track" everywhere. This is a
 * COPY pass, not a link repair, so it must run on every read — including when
 * `repairsDisabled` is true (that flag exists to protect an owner's
 * hrefs/actions/link list, not to opt out of site-wide wording). Exact-match
 * and idempotent: every other label is returned verbatim.
 */
function normalizeFooterCopyLabel(label: string): string {
  return /^(career track|learning track)$/i.test(label.trim()) ? "Learner Track" : label;
}

/** Always-on label pass; href and action are deliberately untouched. */
function normalizeFooterColumnLabels(
  columns: SiteFooterContent["columns"]
): SiteFooterContent["columns"] {
  const rename = (links: FooterLinkItem[]) =>
    links.map((link) => ({ ...link, label: normalizeFooterCopyLabel(link.label) }));
  return {
    contents: rename(columns.contents),
    community: rename(columns.community),
    access: rename(columns.access),
  };
}

function normalizeFooterLink(link: FooterLinkItem): FooterLinkItem {
  const label = link.label.trim();
  if (/^job board$/i.test(label) && /job-openings/i.test(link.href)) {
    return { ...link, href: "/waitlist" };
  }
  /**
   * The FAQ stopped being a page and became a section at the foot of `/pricing`
   * (owner request, 11 Oct 2026). The live `site-footer` payload was saved while
   * `/faq` was still a page, and CMS values beat repo defaults — so editing
   * `DEFAULT_SITE_FOOTER` alone would leave the live footer pointing at a URL
   * that only 308s, adding a redirect hop on every click. Rewrite it here, the
   * same way the Job Board rule above repairs its own stale href.
   *
   * Idempotent by design: only an exact `/faq` (with or without a trailing
   * slash) is touched, so a custom href the owner sets later is left alone.
   */
  if (/^faq$/i.test(label) && /^\/faq\/?$/.test(link.href.trim())) {
    return { ...link, href: FAQ_SECTION_HREF };
  }
  /**
   * Team/Enterprise Licenses opens the Contact Us form, just like Be a Partner.
   * The live `site-footer` payload still stores this entry as a dead
   * `mailto:` link (Frances renamed the label to "Enterprise Licenses" in
   * Admin → Content), and CMS values beat repo defaults — so editing
   * `DEFAULT_SITE_FOOTER` alone would never reach production. Repair the href
   * and action at read time, as the Job Board / FAQ rules above do.
   *
   * Idempotent: the rule keys off the label only, so it holds no matter how
   * many times the payload is read, and the stored label is preserved —
   * Frances's "Enterprise Licenses" copy survives untouched.
   */
  if (/^(team|enterprise) licenses$/i.test(label)) {
    return { ...link, href: "#contact", action: "contact" };
  }
  // Always a real page — never inherit CMS "contact" action from Support/Partner copies.
  if (/^be a mentor$/i.test(label)) {
    return { ...BE_A_MENTOR_LINK };
  }
  /**
   * Frances (16 Dec 2026): "Be a Member" leads to the pricing page itself —
   * https://www.commodityplay.ai/pricing → `/pricing`. The live CMS payload can
   * still carry the old career-tracked anchor or a copied contact/mailto action,
   * and CMS values beat repo defaults — so the default alone would never reach
   * production. Repair the href and clear the action at read time, as above.
   *
   * Idempotent: keyed on the exact stored label (case-insensitive, trimmed), so
   * repeated reads are stable and the owner's label copy survives untouched.
   * `action: "link"` overrides any inherited "contact"/"mailto" action; the
   * footer renders a normal Link for "/pricing" regardless of a stale action.
   */
  if (/^be a member$/i.test(label)) {
    return { ...link, href: PRICING_HREF, action: "link" };
  }
  return link;
}

function ensureBeAMentorLink(links: FooterLinkItem[]): FooterLinkItem[] {
  const normalized = links.map(normalizeFooterLink);
  const mentor = BE_A_MENTOR_LINK;
  const withoutMentor = normalized.filter((l) => !/^be a mentor$/i.test(l.label.trim()));
  const memberIdx = withoutMentor.findIndex((l) => /^be a member$/i.test(l.label.trim()));
  const insertAt = memberIdx >= 0 ? memberIdx + 1 : 0;
  return [...withoutMentor.slice(0, insertAt), mentor, ...withoutMentor.slice(insertAt)];
}

function normalizeFooterColumns(columns: SiteFooterContent["columns"]): SiteFooterContent["columns"] {
  return {
    contents: columns.contents.map(normalizeFooterLink),
    community: columns.community.map(normalizeFooterLink),
    access: ensureBeAMentorLink(columns.access),
  };
}

export function mergeSiteFooterContent(
  cms: Partial<SiteFooterContent> | null | undefined
): SiteFooterContent {
  if (!cms) return DEFAULT_SITE_FOOTER;
  const merged = deepMerge(
    DEFAULT_SITE_FOOTER as unknown as Record<string, unknown>,
    cms as unknown as Record<string, unknown>
  ) as unknown as SiteFooterContent;
  // Site-wide copy is applied first and unconditionally. `repairsDisabled`
  // only gates the LEGACY LINK repairs below — it must never bypass the
  // owner's explicit global wording change.
  const columns = normalizeFooterColumnLabels(
    merged.columns ?? DEFAULT_SITE_FOOTER.columns
  );
  return {
    ...merged,
    // Once the owner has saved, their hrefs/actions/link list are deliberate.
    // The legacy link repairs exist only for old payloads written before the
    // editor exposed every link; running them over an edited payload would
    // silently restore a mentor row that was removed or overwrite a custom href.
    columns:
      cms.repairsDisabled === true ? columns : normalizeFooterColumns(columns),
    legal: normalizeLegalPages(merged.legal),
    operatorNotifyEmails: normalizeOperatorNotifyEmails(merged.operatorNotifyEmails),
  };
}

export function prepareSiteFooterForSave(payload: unknown) {
  const merged = mergeSiteFooterContent(payload as Partial<SiteFooterContent>);
  // Stamp before parsing: Zod would strip the flag (and the next read would
  // repair the very links the owner just saved) if it were not part of the
  // validated payload. Parsing still guards every other field as before.
  return siteFooterSchema.safeParse({ ...merged, repairsDisabled: true });
}

export function formatSiteFooterValidationErrors(
  result: ReturnType<typeof prepareSiteFooterForSave>
) {
  if (result.success) return null;
  return result.error.issues
    .slice(0, 8)
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
}
