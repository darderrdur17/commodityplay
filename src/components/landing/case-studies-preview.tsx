"use client";

import Link from "next/link";
import { ArrowRight, ChevronDown, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { CaseStudyPreviewCard } from "@/data/landing-content";
import { caseStudyCategoryPreviewStyle } from "@/lib/case-study-category-style";
import { isCaseStudyComingSoon } from "@/lib/content/case-studies-payload";
import { cn } from "@/lib/utils";
import { LANDING_CTA } from "@/lib/landing-cta";

interface Props {
  cards: CaseStudyPreviewCard[];
  categoryTags: string[];
  disclaimer: string;
  viewMoreHref?: string;
}

export function CaseStudiesPreview({
  cards,
  categoryTags,
  disclaimer,
  viewMoreHref = "/case-studies",
}: Props) {
  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5 lg:gap-6">
        {cards.map((card) => {
          const style = caseStudyCategoryPreviewStyle(card.category, card.track);
          const comingSoon = isCaseStudyComingSoon(card);
          return (
            <article
              key={card.slug}
              className={`rounded-2xl border p-6 flex flex-col h-full shadow-[0_2px_16px_rgba(8,48,160,0.05)] ${
                comingSoon
                  ? "border-dashed border-border bg-secondary/20"
                  : "border-border bg-white hover:shadow-[0_8px_28px_rgba(8,48,160,0.08)] transition-shadow"
              }`}
            >
              <div className="flex flex-wrap items-center gap-2 mb-4">
                <span
                  className="inline-flex px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wide"
                  style={{ backgroundColor: style.bg, color: style.text }}
                >
                  {card.category}
                </span>
                {comingSoon ? (
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-muted-fg">
                    Coming soon
                  </span>
                ) : (
                  <span className="text-[11px] font-semibold text-green-600">Full breakdown</span>
                )}
              </div>
              <details className="group mb-3">
                <summary className="flex items-start justify-between gap-2 cursor-pointer list-none [&::-webkit-details-marker]:hidden focus-visible:outline-2 focus-visible:outline-offset-2">
                  <h3 className="font-serif text-lg font-bold text-gray-900 leading-snug">
                    {card.title}
                  </h3>
                  <ChevronDown
                    className="w-4 h-4 mt-1 shrink-0 text-muted-fg transition-transform group-open:rotate-180"
                    aria-hidden
                  />
                </summary>
                <p className="mt-2 text-sm text-muted-fg italic leading-relaxed">{card.catchLine}</p>
              </details>
              {!comingSoon ? (
                <p className="text-sm text-gray-600 leading-relaxed line-clamp-3 flex-1">{card.excerpt}</p>
              ) : (
                <p className="text-sm text-muted-fg leading-relaxed flex-1">Available on Case Studies soon.</p>
              )}
              <div className="flex items-center justify-between mt-6 pt-4 border-t border-border">
                <span className="inline-flex items-center gap-1.5 text-xs text-muted-fg">
                  <Clock className="w-3.5 h-3.5" />
                  {card.readMinutes} min
                </span>
                {comingSoon ? (
                  <span className="text-sm font-semibold text-muted-fg">Coming soon</span>
                ) : (
                  <Link
                    href={`/case-studies/${card.slug}`}
                    className="inline-flex items-center gap-1 text-sm font-semibold text-primary-400 hover:text-primary-800 transition-colors"
                  >
                    Read <ArrowRight className="w-4 h-4" />
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <div className="flex flex-col items-center gap-6 mt-10 sm:mt-12">
        <Link href={viewMoreHref}>
          <Button variant="outline" size="lg" className={cn("px-8", LANDING_CTA)}>
            View more <ArrowRight className="w-4 h-4" />
          </Button>
        </Link>
        <p className="text-xs text-muted-fg text-center tracking-wide">
          {categoryTags.join(" • ")}
        </p>
        <p className="text-[11px] text-muted-fg/80 text-center max-w-3xl leading-relaxed">
          {disclaimer}
        </p>
      </div>
    </div>
  );
}
