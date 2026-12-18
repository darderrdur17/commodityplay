import type {
  FeatureComparisonGroup,
  LandingContent,
  LandingTrackFeature,
} from "@/data/landing-content";
import type { MentorOverride, MentorProfile, MentorSegment, MentorTrack } from "@/data/mentors";
import { UNASSIGNED_SEGMENT_ID } from "@/data/mentors";
import type { MentorConnectSegmentCopy } from "@/data/mentor-connect-content";

/**
 * SERVER-ONLY merge helpers — used by getLandingContent(), mergeLandingContent(), and
 * deploy sync. Do not import these in client components; CMS copy is merged once on the
 * server so live pages reflect admin saves without a second pass over repo defaults.
 */

type PlainObject = Record<string, unknown>;

function isPlainObject(value: unknown): value is PlainObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Landing payload keys that have been retired from the product.
 *
 * `deepMerge` keeps any key that exists only in the stored CMS payload — which is
 * what protects an admin's edits from repo defaults. The side effect is that a
 * group REMOVED from the code stays alive in the live page's data forever. The
 * "client ads & shoutouts" group is retired (8 Nov 2026): its seeded rows were
 * invented companies, so leaving the key in the payload would keep publishing them
 * in the page source even though nothing renders them.
 *
 * Stripped on the read path (so the served page never carries it) and on the deploy
 * sync (so the stored payload is cleaned in every environment).
 *
 * ⚠️ Keep this list to groups that were genuinely retired. Do NOT make the merge
 * schema-driven instead: `landingContentSchema` does not describe every landing key
 * (`careerEdgeNote` / `salesEdgeNote` are absent from it), so a schema-driven strip
 * would delete live content.
 */
const RETIRED_LANDING_KEYS = ["clientAds"] as const;

/** Remove retired groups from a landing payload. Returns the same object. */
export function stripRetiredLandingKeys<T extends object>(payload: T): T {
  const record = payload as Record<string, unknown>;
  for (const key of RETIRED_LANDING_KEYS) {
    delete record[key];
  }
  return payload;
}

/** CMS values win; defaults fill missing keys. */
export function deepMerge<T extends PlainObject>(defaults: T, overrides: Partial<T> | PlainObject): T {
  const result = { ...defaults };

  for (const key of Object.keys(overrides)) {
    const overrideVal = overrides[key];
    const defaultVal = defaults[key];

    if (overrideVal === undefined) continue;

    if (isPlainObject(overrideVal) && isPlainObject(defaultVal)) {
      result[key as keyof T] = deepMerge(
        defaultVal as PlainObject,
        overrideVal
      ) as T[keyof T];
      continue;
    }

    result[key as keyof T] = overrideVal as T[keyof T];
  }

  return result;
}

export function mergeByKey<T>(
  defaults: T[],
  overrides: T[],
  key: keyof T
): T[] {
  const overrideMap = new Map(overrides.map((item) => [String(item[key]), item]));
  return defaults.map((item) => {
    const match = overrideMap.get(String(item[key]));
    return match ? ({ ...item, ...match } as T) : item;
  });
}

/**
 * Fully CMS-owned list (stat rows, etc.). Once the admin saves rows, that array is the
 * source of truth — renaming a label, reordering, adding, or removing rows all stick.
 * Keyed merges must not be used here: they drop any row whose key the admin edited.
 */
export function resolveEditableList<T>(defaults: T[], cms?: T[]): T[] {
  return cms && cms.length > 0 ? cms : defaults;
}

function isMentorTrack(value: unknown): value is MentorTrack {
  return value === "career" || value === "sales" || value === "both";
}

/**
 * Mentor Connect segments are CMS-owned once the admin has saved a `segments` array.
 *
 * `mergeByKey` cannot be used here: it iterates over defaults, so every admin-added
 * segment is silently dropped. This resolver keeps the saved order and contents (so
 * edits, additions, removals and reordering all survive), backfills missing fields on
 * legacy saved rows, and re-appends only *built-in* rows missing from an old payload —
 * never a custom row the admin deliberately removed. Legacy rows without `track`
 * resolve to "both".
 */
export function resolveMentorConnectSegmentCopy(
  defaults: MentorConnectSegmentCopy[],
  cms?: MentorConnectSegmentCopy[]
): MentorConnectSegmentCopy[] {
  const normalizeRow = (row: MentorConnectSegmentCopy): MentorConnectSegmentCopy => ({
    id: row.id,
    title: row.title,
    blurb: row.blurb,
    track: isMentorTrack(row.track) ? row.track : "both",
  });

  if (!cms?.length) return defaults.map(normalizeRow);

  const defaultById = new Map(defaults.map((row) => [row.id, row] as const));
  const seen = new Set<string>();
  const merged: MentorConnectSegmentCopy[] = [];

  for (const row of cms) {
    if (!row?.id || seen.has(row.id)) continue;
    seen.add(row.id);
    const base = defaultById.get(row.id);
    merged.push(
      normalizeRow({
        id: row.id,
        title: row.title ?? base?.title ?? "",
        blurb: row.blurb ?? base?.blurb ?? "",
        track: isMentorTrack(row.track) ? row.track : base?.track ?? "both",
      })
    );
  }

  // Old saved payloads can predate a built-in segment. Built-ins are code-owned and
  // must stay visible in the editor; removed custom segments are not in `defaults`,
  // so they are intentionally not resurrected.
  for (const row of defaults) {
    if (!seen.has(row.id)) merged.push(normalizeRow(row));
  }
  return merged;
}

const LEGACY_SALES_TRACK_SEED: { title: string; desc: string }[] = [
  { title: "Sales Nudges", desc: "Market Talking Points" },
  { title: "Prep Library", desc: "Bookmark the talking points prior meetings" },
  { title: "Account Intelligence Track", desc: "Link market talking points to specific accounts" },
  { title: "Mentor Connect", desc: "Ask practitioners your sales-prep questions, anonymously." },
  { title: "Desk Channel", desc: "Practitioner Q&As that show how desks frame commercial problems." },
  { title: "Market Role Movements", desc: "Track which firms are growing and hiring — your next target accounts." },
];

/** First accordion seed (title was Sales Nudges, caption was the tool name). */
export function resolveSalesTrackToolsFeatures(
  defaults: LandingContent["sales"]["trackTools"]["features"],
  cms?: LandingContent["sales"]["trackTools"]["features"]
): LandingContent["sales"]["trackTools"]["features"] {
  if (!cms?.length) return defaults;
  const isUneditedSeed =
    cms.length === LEGACY_SALES_TRACK_SEED.length &&
    cms.every(
      (row, i) =>
        row.title === LEGACY_SALES_TRACK_SEED[i]?.title &&
        row.desc === LEGACY_SALES_TRACK_SEED[i]?.desc
    );
  return isUneditedSeed ? defaults : cms;
}

/** Same as mergeByKey but repo defaults win over CMS on conflicting fields. */
export function mergeByKeyDefaultsWin<T>(
  defaults: T[],
  overrides: T[],
  key: keyof T
): T[] {
  const overrideMap = new Map(overrides.map((item) => [String(item[key]), item]));
  return defaults.map((item) => {
    const match = overrideMap.get(String(item[key]));
    return match ? ({ ...match, ...item } as T) : item;
  });
}

/** Split legacy single-line headings ("What We Cover. Entire Market Spectrum.") into title + accent. */
export function normalizeChapterCoverageHeadline(input: {
  title?: string;
  titleAccent?: string;
  defaultTitle: string;
  defaultTitleAccent: string;
}): { title: string; titleAccent: string } {
  if (input.titleAccent?.trim()) {
    return {
      title: input.title?.trim() || input.defaultTitle,
      titleAccent: input.titleAccent.trim(),
    };
  }

  const title = input.title?.trim() || input.defaultTitle;
  const split = title.match(/^(.+?\.\s+)(.+)$/);
  if (split) {
    const accent = split[2].trim();
    return {
      title: split[1].trim(),
      titleAccent: accent.endsWith(".") ? accent : `${accent}.`,
    };
  }

  return { title, titleAccent: input.defaultTitleAccent };
}

/** Case study sample — CMS copy wins; repo defaults fill structure and new cards. */
export function resolveCaseStudySample(
  defaults: LandingContent,
  cms?: Partial<LandingContent["caseStudySample"]>
): LandingContent["caseStudySample"] {
  return {
    eyebrow: cms?.eyebrow ?? defaults.caseStudySample.eyebrow,
    title: cms?.title ?? defaults.caseStudySample.title,
    titleAccent: cms?.titleAccent ?? defaults.caseStudySample.titleAccent,
    description: cms?.description ?? defaults.caseStudySample.description,
    categoryTags: cms?.categoryTags ?? defaults.caseStudySample.categoryTags,
    disclaimer: cms?.disclaimer ?? defaults.caseStudySample.disclaimer,
    viewMoreHref: cms?.viewMoreHref ?? defaults.caseStudySample.viewMoreHref,
    featuredSlugs: (() => {
      const fromFeatured = (cms?.featuredSlugs ?? []).map((slug) => slug.trim()).filter(Boolean);
      if (fromFeatured.length > 0) return fromFeatured;
      if (cms?.cards?.length) return cms.cards.map((card) => card.slug).filter(Boolean);
      return defaults.caseStudySample.featuredSlugs ?? defaults.caseStudySample.cards.map((card) => card.slug);
    })(),
    cards: cms?.cards?.length
      ? cms.cards
      : defaults.caseStudySample.cards,
  };
}

/** Chapter coverage — CMS section copy wins; chapter rows are CMS-owned (add/remove/reorder). */
export function resolveChapterCoverage(
  defaults: LandingContent,
  cms?: Partial<LandingContent["chapterCoverage"]>
): LandingContent["chapterCoverage"] {
  const headline = normalizeChapterCoverageHeadline({
    title: cms?.title,
    titleAccent: cms?.titleAccent,
    defaultTitle: defaults.chapterCoverage.title,
    defaultTitleAccent: defaults.chapterCoverage.titleAccent,
  });
  return {
    eyebrow: cms?.eyebrow ?? defaults.chapterCoverage.eyebrow,
    title: headline.title,
    titleAccent: headline.titleAccent,
    description: cms?.description ?? defaults.chapterCoverage.description,
    footerNote: cmsString(cms?.footerNote, defaults.chapterCoverage.footerNote),
    chapters: resolveEditableList(defaults.chapterCoverage.chapters, cms?.chapters),
  };
}

/** What's Inside — CMS section copy wins; feature rows merge by title. */
export function resolveWhatsInside(
  defaults: LandingContent,
  cms?: Partial<LandingContent["whatsInside"]>
): LandingContent["whatsInside"] {
  return {
    titleLine1: cms?.titleLine1 ?? defaults.whatsInside.titleLine1,
    titleLine2: cms?.titleLine2 ?? defaults.whatsInside.titleLine2,
    description: cms?.description ?? defaults.whatsInside.description,
    // Keyed on `icon` (stable, not admin-editable) so editing a card title still saves.
    features: cms?.features?.length
      ? mergeByKey(defaults.whatsInside.features, cms.features, "icon")
      : defaults.whatsInside.features,
  };
}

/** Admin edits to a Feature Comparison table fully replace defaults once saved (full editorial control over cells). */
export function resolveComparisonGroups(
  defaultGroups: FeatureComparisonGroup[],
  cmsGroups?: FeatureComparisonGroup[]
): FeatureComparisonGroup[] {
  return cmsGroups && cmsGroups.length > 0 ? cmsGroups : defaultGroups;
}

/** Career landing testimonials — fully CMS-editable (not code-locked). */
export function resolveTestimonials(
  defaults: LandingContent,
  cms?: Partial<LandingContent["testimonials"]>
): LandingContent["testimonials"] {
  return {
    eyebrow: cms?.eyebrow ?? defaults.testimonials.eyebrow,
    title: cms?.title ?? defaults.testimonials.title,
    items: cms?.items?.length ? cms.items : defaults.testimonials.items,
  };
}

/** Sales landing testimonials — fully CMS-editable (not code-locked). */
export function resolveSalesTestimonials(
  defaults: LandingContent,
  cms?: Partial<LandingContent["salesTestimonials"]>
): LandingContent["salesTestimonials"] {
  return {
    eyebrow: cms?.eyebrow ?? defaults.salesTestimonials.eyebrow,
    title: cms?.title ?? defaults.salesTestimonials.title,
    items: cms?.items?.length ? cms.items : defaults.salesTestimonials.items,
  };
}

/** Track picker captions on signup modals and related flows. */
export function resolveTrackSelection(
  defaults: LandingContent,
  cms?: Partial<LandingContent["trackSelection"]>
): LandingContent["trackSelection"] {
  return {
    career: {
      title: cms?.career?.title?.trim() || defaults.trackSelection.career.title,
      caption: cms?.career?.caption?.trim() || defaults.trackSelection.career.caption,
    },
    sales: {
      title: cms?.sales?.title?.trim() || defaults.trackSelection.sales.title,
      caption: cms?.sales?.caption?.trim() || defaults.trackSelection.sales.caption,
    },
  };
}

/** Mentor Connect hero copy — fully CMS-editable (not code-locked). */
export function resolveMentorConnect(
  defaults: LandingContent,
  cms?: Partial<LandingContent["mentorConnect"]>
): LandingContent["mentorConnect"] {
  return {
    eyebrow: cms?.eyebrow ?? defaults.mentorConnect.eyebrow,
    title: cms?.title ?? defaults.mentorConnect.title,
  };
}

/**
 * Shared "Plans & pricing" CTA band — fully CMS-editable.
 *
 * One band for both tracks, so there is no per-track split here. `cmsString`
 * (not `??`) keeps an intentionally-cleared string rather than silently
 * restoring the default.
 */
export function resolvePricingCtaBand(
  defaults: LandingContent,
  cms?: Partial<LandingContent["pricingCtaBand"]>
): LandingContent["pricingCtaBand"] {
  return {
    eyebrow: cmsString(cms?.eyebrow, defaults.pricingCtaBand.eyebrow),
    title: cmsString(cms?.title, defaults.pricingCtaBand.title),
    description: cmsString(cms?.description, defaults.pricingCtaBand.description),
    button: cmsString(cms?.button, defaults.pricingCtaBand.button),
  };
}

/**
 * Free-plan hero band on `/pricing`. Same `cmsString` rule as the pricing band
 * above — an intentionally-cleared line stays cleared rather than being silently
 * restored from the defaults.
 */
export function resolvePricingFreePanel(
  defaults: LandingContent,
  cms?: Partial<LandingContent["pricingFreePanel"]>
): LandingContent["pricingFreePanel"] {
  return {
    title: cmsString(cms?.title, defaults.pricingFreePanel.title),
    line1: cmsString(cms?.line1, defaults.pricingFreePanel.line1),
    line2: cmsString(cms?.line2, defaults.pricingFreePanel.line2),
    cta: cmsString(cms?.cta, defaults.pricingFreePanel.cta),
    note: cmsString(cms?.note, defaults.pricingFreePanel.note),
  };
}

/**
 * Job Board Waitlist copy on `/waitlist`. Lives in the `landing` module (like the
 * pricing groups above) even though the page is not the landing page.
 *
 * Same `cmsString` rule as the pricing groups — an intentionally-cleared line
 * stays cleared rather than being silently restored from the defaults. The
 * `benefits` list is CMS-owned once the admin saves it (`resolveEditableList`):
 * renaming, reordering, adding or removing a card all stick.
 */
export function resolveWaitlistCopy(
  defaults: LandingContent,
  cms?: Partial<LandingContent["waitlist"]>
): LandingContent["waitlist"] {
  return {
    pill: cmsString(cms?.pill, defaults.waitlist.pill),
    title: cmsString(cms?.title, defaults.waitlist.title),
    subheadline: cmsString(cms?.subheadline, defaults.waitlist.subheadline),
    signedInTitle: cmsString(cms?.signedInTitle, defaults.waitlist.signedInTitle),
    signedInBody: cmsString(cms?.signedInBody, defaults.waitlist.signedInBody),
    signedOutTitle: cmsString(cms?.signedOutTitle, defaults.waitlist.signedOutTitle),
    signedOutBody: cmsString(cms?.signedOutBody, defaults.waitlist.signedOutBody),
    consentPrefix: cmsString(cms?.consentPrefix, defaults.waitlist.consentPrefix),
    consentSuffix: cmsString(cms?.consentSuffix, defaults.waitlist.consentSuffix),
    submitSignedIn: cmsString(cms?.submitSignedIn, defaults.waitlist.submitSignedIn),
    submitSignedOut: cmsString(cms?.submitSignedOut, defaults.waitlist.submitSignedOut),
    benefits: resolveEditableList(defaults.waitlist.benefits, cms?.benefits),
    gdprNote: cmsString(cms?.gdprNote, defaults.waitlist.gdprNote),
  };
}

/**
 * One sales-track feature section. Arrays are replaced wholesale once non-empty
 * (`deepMerge` does not merge arrays element-wise, so an admin deleting a row must
 * not have it silently restored from defaults).
 */
function resolveTrackFeature(
  defaults: LandingTrackFeature,
  cms?: Partial<LandingTrackFeature>
): LandingTrackFeature {
  return {
    eyebrow: cmsString(cms?.eyebrow, defaults.eyebrow),
    headline: cmsString(cms?.headline, defaults.headline),
    lede: cmsString(cms?.lede, defaults.lede),
    points: cms?.points?.length
      ? cms.points.map((point) => ({ label: point.label, text: point.text }))
      : defaults.points,
  };
}

/** Sales-track feature sections — resolved per section so one edit cannot reset its siblings. */
export function resolveSalesFeatures(
  defaults: LandingContent,
  cms?: Partial<LandingContent["salesFeatures"]>
): LandingContent["salesFeatures"] {
  return {
    marketNudges: resolveTrackFeature(defaults.salesFeatures.marketNudges, cms?.marketNudges),
    prepLibrary: resolveTrackFeature(defaults.salesFeatures.prepLibrary, cms?.prepLibrary),
    accountIntelligence: resolveTrackFeature(
      defaults.salesFeatures.accountIntelligence,
      cms?.accountIntelligence
    ),
  };
}

/** Mentor Connect landing section — shared by both tracks, so no per-track split. */
export function resolveMentorSection(
  defaults: LandingContent,
  cms?: Partial<LandingContent["mentorSection"]>
): LandingContent["mentorSection"] {
  const d = defaults.mentorSection;
  return {
    eyebrow: cmsString(cms?.eyebrow, d.eyebrow),
    headline: cmsString(cms?.headline, d.headline),
    lede: cmsString(cms?.lede, d.lede),
    steps: cms?.steps?.length
      ? cms.steps.map((step) => ({ num: step.num, title: step.title, body: step.body }))
      : d.steps,
    primaryCta: cmsString(cms?.primaryCta, d.primaryCta),
    secondaryCta: cmsString(cms?.secondaryCta, d.secondaryCta),
    demoHint: cmsString(cms?.demoHint, d.demoHint),
    demoFoot: cmsString(cms?.demoFoot, d.demoFoot),
    rosterTitle: cmsString(cms?.rosterTitle, d.rosterTitle),
    rosterSub: cmsString(cms?.rosterSub, d.rosterSub),
    rosterNote: cmsString(cms?.rosterNote, d.rosterNote),
    creditPill: cmsString(cms?.creditPill, d.creditPill),
    sampleQuestion: cmsString(cms?.sampleQuestion, d.sampleQuestion),
    sampleAnswer: cmsString(cms?.sampleAnswer, d.sampleAnswer),
    mentors: cms?.mentors?.length
      ? cms.mentors.map((m) => ({
          id: m.id,
          years: m.years,
          title: m.title,
          category: m.category,
          bio: m.bio,
        }))
      : d.mentors,
  };
}

/** Career track pricing — CMS edits (price, tiers, feature comparison) apply; code fills any missing tiers. */
export function resolvePricing(
  defaults: LandingContent,
  cms?: Partial<LandingContent["pricing"]>
): LandingContent["pricing"] {
  return {
    title: cms?.title ?? defaults.pricing.title,
    subtitle: cms?.subtitle ?? defaults.pricing.subtitle,
    tiers: cms?.tiers?.length ? mergeByKey(defaults.pricing.tiers, cms.tiers, "name") : defaults.pricing.tiers,
    comparison: {
      groups: resolveComparisonGroups(defaults.pricing.comparison.groups, cms?.comparison?.groups),
    },
  };
}

/** Sales track pricing — CMS edits (price, tiers) apply; code fills any missing tiers. */
export function resolveSalesPricing(
  defaults: LandingContent,
  cms?: Partial<LandingContent["sales"]>
): LandingContent["sales"]["pricing"] {
  return cms?.pricing?.length ? mergeByKey(defaults.sales.pricing, cms.pricing, "name") : defaults.sales.pricing;
}

/** Sales ROI — CMS copy wins; stat rows merge by label. */
export function resolveSalesRoi(
  defaults: LandingContent,
  cms?: Partial<LandingContent["sales"]>
): LandingContent["sales"]["roi"] {
  const cmsRoi = cms?.roi;
  return {
    eyebrow: cmsRoi?.eyebrow ?? defaults.sales.roi.eyebrow,
    title: cmsRoi?.title ?? defaults.sales.roi.title,
    titleAccent: cmsRoi?.titleAccent ?? defaults.sales.roi.titleAccent,
    description: cmsRoi?.description ?? defaults.sales.roi.description,
    quote: cmsRoi?.quote ?? defaults.sales.roi.quote,
    quoteAuthor: cmsRoi?.quoteAuthor ?? defaults.sales.roi.quoteAuthor,
    quoteSubtitle: cmsRoi?.quoteSubtitle ?? defaults.sales.roi.quoteSubtitle,
    stats: resolveEditableList(defaults.sales.roi.stats, cmsRoi?.stats),
  };
}

/** Prefer an explicit CMS string when the admin saved one (including empty overrides). */
function cmsString(cms: string | undefined, fallback: string): string {
  return cms !== undefined ? cms : fallback;
}

/** Career hero — CMS copy wins; repo defaults fill missing structure. */
export function resolveCareerContent(
  defaults: LandingContent,
  cms?: Partial<LandingContent["career"]>
): LandingContent["career"] {
  const base = cms ? { ...defaults.career, ...cms } : defaults.career;
  return {
    ...base,
    eyebrow: cmsString(cms?.eyebrow, defaults.career.eyebrow),
    headline: cmsString(cms?.headline, defaults.career.headline),
    headlineAccent: cmsString(cms?.headlineAccent, defaults.career.headlineAccent),
    description: cmsString(cms?.description, defaults.career.description),
    heroStats: resolveEditableList(defaults.career.heroStats, cms?.heroStats),
    ctaPrimary: cmsString(cms?.ctaPrimary, defaults.career.ctaPrimary),
    ctaSecondary: cmsString(cms?.ctaSecondary, defaults.career.ctaSecondary),
    ...resolveCareerFinalCta(defaults, cms),
  };
}

function resolveCareerFinalCta(
  defaults: LandingContent,
  cms?: Partial<LandingContent["career"]>
): Pick<
  LandingContent["career"],
  "finalCtaTitle" | "finalCtaAccent" | "finalCtaPrimary" | "finalCtaSecondary" | "finalCtaImageAssetId"
> {
  const defaultTitle = defaults.career.finalCtaTitle;
  const defaultAccent = defaults.career.finalCtaAccent;

  let title = cmsString(cms?.finalCtaTitle, defaultTitle).trim();
  let accent = cms?.finalCtaAccent !== undefined ? cms.finalCtaAccent : defaultAccent;

  // Strip legacy combined copy so accent isn't duplicated on the page.
  title = title
    .split("\n")[0]
    ?.replace(/\s*join the desk community\.?\s*(today\.?)?\s*/gi, " ")
    .replace(/\s+/g, " ")
    .trim() || defaultTitle;

  if (!title) title = defaultTitle;

  return {
    finalCtaTitle: title,
    finalCtaAccent: accent,
    // `cmsString` keeps an intentionally-cleared label cleared (the owner can
    // blank a button rather than have the default silently reappear).
    finalCtaPrimary: cmsString(cms?.finalCtaPrimary, defaults.career.finalCtaPrimary),
    finalCtaSecondary: cmsString(cms?.finalCtaSecondary, defaults.career.finalCtaSecondary),
    // Unlike the labels, a blanked image must become `undefined`, not "": the
    // renderer treats an empty string as "no image", but keeping it out of the
    // payload entirely is what the schema's `.optional()` expects.
    finalCtaImageAssetId: cms?.finalCtaImageAssetId?.trim() || undefined,
  };
}

/** Sales track — CMS copy wins; repo defaults fill missing structure. */
export function resolveSalesContent(
  defaults: LandingContent,
  cms?: Partial<LandingContent["sales"]>
): LandingContent["sales"] {
  const base = cms ? { ...defaults.sales, ...cms } : defaults.sales;
  return {
    ...base,
    eyebrow: cmsString(cms?.eyebrow, defaults.sales.eyebrow),
    headline: cmsString(cms?.headline, defaults.sales.headline),
    headlineAccent: cmsString(cms?.headlineAccent, defaults.sales.headlineAccent),
    description: cmsString(cms?.description, defaults.sales.description),
    ctaPrimary: cmsString(cms?.ctaPrimary, defaults.sales.ctaPrimary),
    ctaSecondary: cmsString(cms?.ctaSecondary, defaults.sales.ctaSecondary),
    stats: resolveEditableList(defaults.sales.stats, cms?.stats),
    pricing: resolveSalesPricing(defaults, cms),
    comparison: {
      groups: resolveComparisonGroups(defaults.sales.comparison.groups, cms?.comparison?.groups),
    },
    roi: resolveSalesRoi(defaults, cms),
    whoSection: {
      label: cmsString(cms?.whoSection?.label, defaults.sales.whoSection.label),
      headline: cmsString(cms?.whoSection?.headline, defaults.sales.whoSection.headline),
    },
    problem: {
      eyebrow: cmsString(cms?.problem?.eyebrow, defaults.sales.problem.eyebrow),
      headline: cmsString(cms?.problem?.headline, defaults.sales.problem.headline),
      description: cmsString(cms?.problem?.description, defaults.sales.problem.description),
      cards: resolveEditableList(defaults.sales.problem.cards, cms?.problem?.cards),
    },
    learn: {
      eyebrow: cmsString(cms?.learn?.eyebrow, defaults.sales.learn.eyebrow),
      headline: cmsString(cms?.learn?.headline, defaults.sales.learn.headline),
      description: cmsString(cms?.learn?.description, defaults.sales.learn.description),
      items: resolveEditableList(defaults.sales.learn.items, cms?.learn?.items),
    },
    trackTools: {
      eyebrow: cmsString(cms?.trackTools?.eyebrow, defaults.sales.trackTools.eyebrow),
      headline: cmsString(cms?.trackTools?.headline, defaults.sales.trackTools.headline),
      description: cmsString(cms?.trackTools?.description, defaults.sales.trackTools.description),
      features: resolveSalesTrackToolsFeatures(
        defaults.sales.trackTools.features,
        cms?.trackTools?.features
      ),
    },
    starterCard: {
      title: cmsString(cms?.starterCard?.title, defaults.sales.starterCard.title),
      description: cmsString(cms?.starterCard?.description, defaults.sales.starterCard.description),
      items: resolveEditableList(defaults.sales.starterCard.items, cms?.starterCard?.items),
    },
    teamLicences: {
      label: cmsString(cms?.teamLicences?.label, defaults.sales.teamLicences.label),
      heading: cmsString(cms?.teamLicences?.heading, defaults.sales.teamLicences.heading),
      body: cmsString(cms?.teamLicences?.body, defaults.sales.teamLicences.body),
    },
  };
}

/** Ground-level section — CMS copy wins; feature rows merge by title. */
export function resolveGroundLevelView(
  defaults: LandingContent,
  cms?: Partial<LandingContent["groundLevelView"]>
): LandingContent["groundLevelView"] {
  return {
    eyebrow: cms?.eyebrow ?? defaults.groundLevelView.eyebrow,
    title: cms?.title ?? defaults.groundLevelView.title,
    description: cms?.description ?? defaults.groundLevelView.description,
    features: cms?.features?.length
      ? mergeByKey(defaults.groundLevelView.features, cms.features, "title")
      : defaults.groundLevelView.features,
  };
}

/** Turn a brand-new mentor override (self-submitted application or admin-added mentor,
 * `isNew: true`) into a full `MentorProfile`-shaped row for the admin Mentors tab. */
function synthesizeMentorProfile(override: MentorOverride): MentorProfile {
  return {
    id: override.id,
    headline: override.headline ?? "",
    years: override.years ?? 0,
    bio: override.bio ?? "",
    sampleReply: override.sampleReply ?? "",
    tags: override.tags ?? [],
    name: override.name,
    email: override.email,
    company: override.company,
    linkedIn: override.linkedIn,
    location: override.location,
    role: override.role,
    commodityDesk: override.commodityDesk,
    track: override.track ?? "both",
    status: override.status ?? "pending",
    isNew: true,
  };
}

/** Apply a saved override to a static profile. Only present fields win. */
function applyMentorOverride(mentor: MentorProfile, override?: MentorOverride): MentorProfile {
  if (!override) {
    return { ...mentor, track: mentor.track ?? "both", status: mentor.status ?? "active" };
  }
  return {
    ...mentor,
    headline: override.headline ?? mentor.headline,
    years: override.years ?? mentor.years,
    bio: override.bio ?? mentor.bio,
    sampleReply: override.sampleReply ?? mentor.sampleReply,
    tags: override.tags ?? mentor.tags,
    name: override.name ?? mentor.name,
    email: override.email ?? mentor.email,
    company: override.company ?? mentor.company,
    linkedIn: override.linkedIn ?? mentor.linkedIn,
    location: override.location ?? mentor.location,
    role: override.role ?? mentor.role,
    commodityDesk: override.commodityDesk ?? mentor.commodityDesk,
    track: override.track ?? mentor.track ?? "both",
    status: override.status ?? mentor.status ?? "active",
  };
}

/**
 * Layer admin-saved mentor overrides (from the "mentors" CMS module) over the static
 * mentors.json defaults, keyed by mentor id. Only fields present on the override are
 * applied; anything omitted falls back to the static default. `track` defaults to
 * "both" for profiles that have never been given an explicit track. `name`/`email`/
 * `company` are admin-only identity fields and must never reach public-facing surfaces.
 *
 * `segmentId` is honoured on EVERY non-deleted override. A static mentor whose override
 * targets another real segment is moved there (so admin-created segments go live as
 * soon as mentors are assigned). Unknown ids — including a deleted custom segment and
 * the "Unassigned" pseudo-segment — are ignored for static mentors so no mentor is
 * lost; brand-new entries with an unknown target fall back to "Unassigned".
 *
 * Overrides with `isNew: true` don't match any static mentor — they're brand-new
 * entries (self-submitted applications via /mentor-apply, or admin-added mentors)
 * and are synthesized into full profile rows, grouped by `segmentId` into the segment
 * the applicant picked. Entries with no matching real segment land in a synthetic
 * "Unassigned" segment appended at the end — this pseudo-segment exists only in the
 * resolved output (admin Mentors tab), never in the static defaults, so it's invisible
 * to any public-facing consumer that reads `MENTOR_SEGMENTS` directly.
 *
 * `customSegments` are optional CMS-owned segment shells (no static mentors). They are
 * appended as empty segments so both new and reassigned mentors can target them
 * without changing mentors.json. `order` sorts each segment's mentors by
 * `order.indexOf(id)`; missing ids (`-1`) sort as Infinity and keep their natural
 * (stable) position. Tombstoned ids are already excluded before this sort.
 */
export function resolveMentorSegments(
  defaults: MentorSegment[],
  overrides: MentorOverride[],
  order?: string[],
  customSegments: MentorSegment[] = []
): MentorSegment[] {
  const overrideMap = new Map(overrides.map((o) => [o.id, o]));
  const defaultIds = new Set(defaults.flatMap((s) => s.mentors.map((m) => m.id)));
  const deletedIds = new Set(overrides.filter((o) => o.deleted).map((o) => o.id));
  // An `isNew` override may reclaim a *seeded* id once that seed was deleted from the CMS (an
  // admin reuses the released id, e.g. PT-03). It then both replaces the seed row and renders as
  // a brand-new profile. Without this the reused id collides with the static mentors.json entry
  // and the new mentor silently vanishes from every surface.
  const reclaimedSeedIds = new Set(
    overrides.filter((o) => o.isNew && !o.deleted && defaultIds.has(o.id)).map((o) => o.id)
  );
  const suppressedIds = new Set([...deletedIds, ...reclaimedSeedIds]);

  // "Unassigned" is an admin-only bucket for new applications, never a target for a
  // static profile. Custom segment ids are valid targets only while present in CMS.
  const customIds = new Set(
    customSegments
      .map((s) => s.id)
      .filter((id) => id && id !== UNASSIGNED_SEGMENT_ID && !defaultIds.has(id))
  );
  const validTargetIds = new Set([...defaults.map((s) => s.id), ...customIds]);
  const movedByTarget = new Map<string, MentorProfile[]>();

  const resolved: MentorSegment[] = defaults.map((segment) => {
    const kept: MentorProfile[] = [];
    for (const mentor of segment.mentors) {
      if (suppressedIds.has(mentor.id)) continue;
      const override = overrideMap.get(mentor.id);
      const profile = applyMentorOverride(mentor, override);
      const target = override?.segmentId;
      if (
        target &&
        target !== segment.id &&
        target !== UNASSIGNED_SEGMENT_ID &&
        validTargetIds.has(target)
      ) {
        const moved = movedByTarget.get(target) ?? [];
        moved.push(profile);
        movedByTarget.set(target, moved);
      } else {
        kept.push(profile);
      }
    }
    return { ...segment, mentors: kept };
  });

  // CMS-only segments become live shelves as soon as a mentor targets them.
  for (const segment of customSegments) {
    if (!customIds.has(segment.id)) continue;
    resolved.push({ ...segment, mentors: [] });
  }

  for (const [targetId, mentors] of movedByTarget) {
    const idx = resolved.findIndex((s) => s.id === targetId);
    if (idx < 0) continue;
    const target = resolved[idx]!;
    resolved[idx] = { ...target, mentors: [...target.mentors, ...mentors] };
  }

  const newOverrides = overrides.filter((o) => o.isNew && !o.deleted);
  const segmentIndexById = new Map(resolved.map((s, i) => [s.id, i] as const));
  const unassigned: MentorProfile[] = [];

  for (const override of newOverrides) {
    const profile = synthesizeMentorProfile(override);
    const targetIdx =
      override.segmentId && override.segmentId !== UNASSIGNED_SEGMENT_ID
        ? segmentIndexById.get(override.segmentId)
        : undefined;

    if (targetIdx !== undefined) {
      const target = resolved[targetIdx]!;
      resolved[targetIdx] = { ...target, mentors: [...target.mentors, profile] };
    } else {
      unassigned.push(profile);
    }
  }

  if (unassigned.length > 0) {
    resolved.push({
      id: UNASSIGNED_SEGMENT_ID,
      num: "—",
      title: "Unassigned",
      blurb: "New applications awaiting segment assignment. Assign a real segment from the edit modal once reviewed.",
      mentors: unassigned,
    });
  }

  return resolved.map((segment) => ({
    ...segment,
    mentors: sortMentorsByOrder(segment.mentors, order),
  }));
}

function sortMentorsByOrder(mentors: MentorProfile[], order?: string[]): MentorProfile[] {
  if (!order?.length) return mentors;
  return [...mentors].sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    const ra = ia === -1 ? Number.POSITIVE_INFINITY : ia;
    const rb = ib === -1 ? Number.POSITIVE_INFINITY : ib;
    return ra - rb;
  });
}

/** Merge CMS landing copy over code defaults without losing new chapters/tiers from deploys. */
export function mergeLandingContent(
  defaults: LandingContent,
  cms: Partial<LandingContent>
): LandingContent {
  const merged = deepMerge(
    defaults as unknown as PlainObject,
    cms as PlainObject
  ) as unknown as LandingContent;

  merged.chapterCoverage = resolveChapterCoverage(defaults, cms.chapterCoverage);
  merged.caseStudySample = resolveCaseStudySample(defaults, cms.caseStudySample);
  merged.whatsInside = resolveWhatsInside(defaults, cms.whatsInside);
  merged.groundLevelView = resolveGroundLevelView(defaults, cms.groundLevelView);

  merged.pricing = resolvePricing(defaults, cms.pricing);
  merged.testimonials = resolveTestimonials(defaults, cms.testimonials);
  merged.salesTestimonials = resolveSalesTestimonials(defaults, cms.salesTestimonials);
  merged.trackSelection = resolveTrackSelection(defaults, cms.trackSelection);
  merged.mentorConnect = resolveMentorConnect(defaults, cms.mentorConnect);
  merged.pricingCtaBand = resolvePricingCtaBand(defaults, cms.pricingCtaBand);
  merged.pricingFreePanel = resolvePricingFreePanel(defaults, cms.pricingFreePanel);
  merged.waitlist = resolveWaitlistCopy(defaults, cms.waitlist);
  merged.salesFeatures = resolveSalesFeatures(defaults, cms.salesFeatures);
  merged.mentorSection = resolveMentorSection(defaults, cms.mentorSection);
  merged.career = resolveCareerContent(defaults, cms.career);

  merged.stats = resolveEditableList(defaults.stats, cms.stats);

  merged.sales = {
    ...resolveSalesContent(defaults, cms.sales),
    whoCards: cms.sales?.whoCards?.length
      ? mergeByKey(defaults.sales.whoCards, cms.sales.whoCards, "title")
      : defaults.sales.whoCards,
  };

  const legacyStrip = cms.membersStrip;
  merged.careerMembersStrip =
    cms.careerMembersStrip ?? legacyStrip ?? defaults.careerMembersStrip;
  merged.salesMembersStrip =
    cms.salesMembersStrip ?? legacyStrip ?? defaults.salesMembersStrip;

  // A group retired from the product must not reappear from the stored payload.
  stripRetiredLandingKeys(merged);

  return merged;
}
