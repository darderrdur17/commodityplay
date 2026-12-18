import { formatContentPlaceholders } from "@/lib/content/content-stat-placeholders";
import {
  MENTOR_SEGMENTS,
  UNASSIGNED_SEGMENT_ID,
  type MentorSegment,
  type MentorTrack,
} from "@/data/mentors";
import {
  DEFAULT_MENTOR_APPLY_PAGE_COPY,
  type MentorApplyPageCopy,
} from "@/data/mentor-apply-content";
import {
  DEFAULT_MENTOR_REWARD_RUNGS,
  type MentorRewardLadder,
  type MentorRewardRung,
} from "@/lib/mentor-reward-ladder";

export type { MentorRewardLadder, MentorRewardRung } from "@/lib/mentor-reward-ladder";

export type { MentorApplyPageCopy } from "@/data/mentor-apply-content";

export interface MentorConnectHero {
  eyebrow: string;
  title: string;
  /** Use {mentorCount} and {segmentCount} for live stats in the hero paragraph. */
  subtitle: string;
}

export interface MentorConnectCategory {
  id: string;
  label: string;
  track: "career" | "sales" | "both";
}

/** Per-segment title, caption and track visibility shown on the Mentor Connect browse grid. */
export interface MentorConnectSegmentCopy {
  id: string;
  title: string;
  blurb: string;
  /** Legacy saved rows have no track; they resolve to "both". */
  track?: MentorTrack;
}

export interface MentorConnectStep {
  /** Stable step id for admin keys and deploy merge — e.g. "01", "02", "03". */
  num: string;
  title: string;
  /** Supports {mentorCount} and {segmentCount} placeholders in step 01 copy. */
  body: string;
}

export interface MentorConnectCallout {
  title: string;
  body: string;
}

export interface MentorConnectHowItWorks {
  title: string;
  steps: MentorConnectStep[];
  callout: MentorConnectCallout;
}

export interface MentorConnectContent {
  hero: MentorConnectHero;
  categories: MentorConnectCategory[];
  /** Segment headings and blurbs — merged with mentors.json defaults by id. */
  segments: MentorConnectSegmentCopy[];
  howItWorks: MentorConnectHowItWorks;
  /** Ordered reward rungs — Frances edits thresholds and copy; v1 is tracking only. */
  rewardLadder: MentorRewardLadder;
  /** Public /mentor-apply copy (invitation form). */
  application: MentorApplyPageCopy;
}

export const DEFAULT_MENTOR_CONNECT_HOW_IT_WORKS: MentorConnectHowItWorks = {
  title: "How the Session Works",
  steps: [
    {
      num: "01",
      title: "Pick a Mentor",
      body: "Browse {segmentCount} segments and {mentorCount} anonymous practitioners. Read their background and pick the one closest to your question.",
    },
    {
      num: "02",
      title: "Ask One Question",
      body: "Each mentor will only answer one question per session. Make it count — be specific, give context, ask the question only they can answer. Each question is one credit. You can return back to the same mentor with another question, but another credit will be used. Follow up answers can be done at the discretion of each mentor.",
    },
    {
      num: "03",
      title: "Session Ends at 15",
      body: "Once you've used all 15 monthly credits, the session pauses until your credits reset. Your full transcript stays saved on this device for future reference.",
    },
  ],
  callout: {
    title: "Strictly anonymous.",
    body: "Mentor identities are never disclosed. Your questions are routed anonymously and answers appear in My Questions when ready.",
  },
};

export function defaultMentorConnectSegments(): MentorConnectSegmentCopy[] {
  return MENTOR_SEGMENTS.map((s) => ({
    id: s.id,
    title: s.title,
    blurb: s.blurb,
    track: s.track ?? "both",
  }));
}

/** Built-in segment ids come from mentors.json and are code-owned (not removable in CMS). */
export const BUILT_IN_MENTOR_SEGMENT_IDS: ReadonlySet<string> = new Set(
  MENTOR_SEGMENTS.map((s) => s.id)
);

export function isBuiltInMentorSegmentId(id: string): boolean {
  return BUILT_IN_MENTOR_SEGMENT_IDS.has(id);
}

/**
 * Collision-resistant id for an admin-added segment. The `custom-` prefix plus a
 * timestamp/random suffix keeps it clear of seeded ids (`physical-paper`) and of
 * tracked pseudo/custom ids such as `sales-advisory`.
 */
export function generateMentorSegmentId(title: string, existingIds: string[] = []): string {
  const slug =
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 32) || "segment";
  const stamp = Date.now().toString(36);
  let id = `custom-${slug}-${stamp}-${Math.random().toString(36).slice(2, 7)}`;
  // Defensive: even a timestamp collision must never overwrite another row.
  while (existingIds.includes(id) || id === UNASSIGNED_SEGMENT_ID) {
    id = `custom-${slug}-${stamp}-${Math.random().toString(36).slice(2, 9)}`;
  }
  return id;
}

/**
 * CMS-only segment shells for the segment resolver. Built-ins stay in mentors.json;
 * custom segments live entirely in the `mentor-connect` payload, so they are handed
 * to the resolver as empty shelves that mentors can be assigned to.
 */
export function mentorConnectCustomSegments(copy: MentorConnectSegmentCopy[]): MentorSegment[] {
  return copy
    .filter(
      (s) =>
        Boolean(s?.id) && !isBuiltInMentorSegmentId(s.id) && s.id !== UNASSIGNED_SEGMENT_ID
    )
    .map((s) => ({
      id: s.id,
      num: "•",
      title: s.title,
      blurb: s.blurb,
      track: s.track ?? "both",
      mentors: [],
    }));
}

export const DEFAULT_MENTOR_CONNECT_CONTENT: MentorConnectContent = {
  hero: {
    eyebrow: "Elite Access",
    title: "Mentor Connect",
    subtitle:
      "One question. One mentor. One honest answer. Choose from {mentorCount} anonymous practitioners across {segmentCount} coverage segments. Your session ends once you've finished using all 15 credits and the credits will get reset every month.",
  },
  categories: [],
  segments: defaultMentorConnectSegments(),
  howItWorks: DEFAULT_MENTOR_CONNECT_HOW_IT_WORKS,
  rewardLadder: { rungs: DEFAULT_MENTOR_REWARD_RUNGS },
  application: DEFAULT_MENTOR_APPLY_PAGE_COPY,
};

export function formatMentorConnectSubtitle(
  template: string,
  mentorCount: number,
  segmentCount: number
): string {
  return formatContentPlaceholders(template, { mentorCount, segmentCount });
}
