import type { PublishedMentorSegment, PublicMentorProfile } from "@/data/mentors";

export const SALES_ONLY_SEGMENT_ID = "sales-advisory";

/** Display segment id → value accepted by the question API (legacy ids kept as-is). */
export const SEGMENT_API_MAP: Record<string, string> = {
  "physical-paper": "physical-trading",
  "shipping-logistics": "operations",
  "risk-management": "finance",
  "market-intelligence": "analytics",
  tools: "sales",
  "sales-advisory": "sales-advisory",
};

/**
 * Safe fallback for CMS-created segments: the question API validates against a fixed
 * enum, so an unknown/custom display id must never be sent verbatim. "analytics" is
 * track-neutral (unlike "sales-advisory") and is always accepted for both tracks.
 * The question still targets the chosen `mentorId`, so routing stays correct.
 */
export const QUESTION_SEGMENT_FALLBACK = "analytics";

export function resolveQuestionSegment(segmentId: string | null | undefined): string {
  const id = (segmentId ?? "").trim();
  return (id && SEGMENT_API_MAP[id]) || QUESTION_SEGMENT_FALLBACK;
}

function mentorVisibleForTrack(mentor: PublicMentorProfile, track: "CAREER" | "SALES"): boolean {
  const mentorTrack = mentor.track ?? "both";
  if (mentorTrack === "both") return true;
  return mentorTrack === track.toLowerCase();
}

function segmentVisibleForTrack(segment: PublishedMentorSegment, track: "CAREER" | "SALES"): boolean {
  const segmentTrack = segment.track ?? "both";
  if (segmentTrack !== "both" && segmentTrack !== track.toLowerCase()) return false;
  // Preserve the hard sales-advisory rule even for legacy rows without a track.
  return track !== "CAREER" || segment.id !== SALES_ONLY_SEGMENT_ID;
}

/**
 * Filter mentor segments and profiles for a member's track.
 *
 * Segment-level visibility is checked first (a custom "sales" segment never appears
 * on Career; a "career" segment never appears on Sales), then each mentor's own track
 * and the Sales Advisory rule. A segment is dropped when no mentors survive.
 */
export function filterMentorSegmentsForTrack(
  segments: PublishedMentorSegment[],
  track: "CAREER" | "SALES"
): PublishedMentorSegment[] {
  return segments
    .filter((seg) => segmentVisibleForTrack(seg, track))
    .map((seg) => ({
      ...seg,
      mentors: seg.mentors.filter((m) => mentorVisibleForTrack(m, track)),
    }))
    .filter((seg) => seg.mentors.length > 0);
}

export function isSalesOnlyMentorSegment(segmentId: string): boolean {
  return segmentId === SALES_ONLY_SEGMENT_ID;
}

export function apiSegmentAllowedForTrack(
  segment: string,
  track: "CAREER" | "SALES"
): boolean {
  if (segment === "sales-advisory") return track === "SALES";
  return true;
}
