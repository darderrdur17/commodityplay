"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  ArrowRight, BookOpen, Users,
  Star, Zap,
  MessageSquare, FileText, Map, Target,
  Pencil,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Reveal, StaggerChildren, StaggerItem, AnimatedCounter,
  HeroParticles, GradientOrbs,
} from "@/components/animations";
import { StarterPackModal } from "@/components/landing/starter-pack-modal";
import { ContactModal } from "@/components/landing/contact-modal";
import { SalesLandingPanel } from "@/components/landing/sales-landing-panel";
import { SectionCategoryLabel } from "@/components/landing/section-category-label";
import { MembersStrip } from "@/components/landing/members-strip";
import { ChapterAccordion } from "@/components/landing/chapter-accordion";
import { CaseStudiesSection } from "@/components/landing/case-studies-section";
import { MarketNoteStrip } from "@/components/landing/market-note-strip";
import { EmailSampleDialog } from "@/components/landing/email-sample-dialog";
import { MentorConnectSection } from "@/components/landing/mentor-connect-section";
import { PricingCtaBand } from "@/components/landing/pricing-cta-band";
import {
  LANDING_HERO_TOP,
  LANDING_HERO_BOTTOM,
  HERO_EYEBROW_BASE,
} from "@/lib/layout-constants";
import {
  type LandingContent,
  type LandingFeature,
} from "@/data/landing-content";
import { CAREER_MARKET_NOTE } from "@/data/market-notes";
import { toMarketNoteStripProps, type WeeklyEdgeNote } from "@/lib/content/edge-notes";
import { LANDING_CTA } from "@/lib/landing-cta";
import { starterSignupHref } from "@/lib/signup-routes";

type Track = "career" | "sales";

const ICON_MAP: Record<string, React.ComponentType<{ className?: string; style?: React.CSSProperties }>> = {
  BookOpen, Target, Map, FileText, MessageSquare, Users,
};

interface Props {
  /** Server-merged landing content from getLandingContent() — never re-merge on the client. */
  content: LandingContent;
  edgeNotes: {
    career: WeeklyEdgeNote;
    sales: WeeklyEdgeNote;
  };
  /** Starter Pack infographic titles from getStarterPackContent() — drives the free-pack modal. */
  starterPackItems?: string[];
  /** CMS popup headline. Blank falls back to the auto-count in StarterPackModal. */
  starterPackHeadline?: string;
}

export function LandingPageClient({ content, edgeNotes, starterPackItems, starterPackHeadline }: Props) {
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const isAdmin = session?.user?.role === "ADMIN";
  const [activeTrack, setActiveTrack] = useState<Track>("career");
  const [modalOpen, setModalOpen] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [emailSampleOpen, setEmailSampleOpen] = useState(false);

  useEffect(() => {
    const track = searchParams.get("track");
    if (track === "sales" || track === "career") {
      setActiveTrack(track);
    }
  }, [searchParams]);

  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (!hash) return;
    const timer = window.setTimeout(() => {
      const el = document.getElementById(hash);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeTrack]);

  // getLandingContent() already merges CMS edits with repo defaults on the server.
  const career = content.career;
  const tierColors: Record<string, string> = { Pro: "#3280ff", Elite: "#B45309" };
  const whatsInside = content.whatsInside;
  const chapterCoverage = content.chapterCoverage;
  const caseStudySample = content.caseStudySample;
  const testimonials = content.testimonials;
  const sales = content.sales;
  const pricingCtaBand = content.pricingCtaBand;

  return (
    <>
      {isAdmin && (
        <Link
          href={`/admin?tab=content&track=${activeTrack}`}
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 rounded-full bg-gray-900 text-white text-sm font-semibold px-4 py-2.5 shadow-xl hover:bg-gray-800 transition-colors"
        >
          <Pencil className="w-4 h-4" /> Edit this page
        </Link>
      )}

      {activeTrack === "sales" ? (
        <SalesLandingPanel
          content={sales}
          testimonials={content.salesTestimonials}
          membersStrip={content.salesMembersStrip}
          edgeNote={edgeNotes.sales}
          onOpenModal={() => setModalOpen(true)}
          onOpenContactModal={() => setContactOpen(true)}
          starterPackItems={starterPackItems}
          pricingCtaBand={pricingCtaBand}
          salesFeatures={content.salesFeatures}
          mentorSection={content.mentorSection}
        />
      ) : (
        <>
          {/* Career Hero — eyebrow stays outside Reveal; overflow-x only so top padding is not clipped */}
          <section className={`relative bg-navy section-dark overflow-x-hidden ${LANDING_HERO_TOP} ${LANDING_HERO_BOTTOM}`}>
            <GradientOrbs />
            <HeroParticles count={16} />
            <div
              className="absolute inset-0 opacity-[0.04]"
              style={{
                backgroundImage: `linear-gradient(rgba(255,255,255,0.5) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.5) 1px, transparent 1px)`,
                backgroundSize: "60px 60px",
              }}
            />
            <div className="relative z-10 page-container">
              <div className="max-w-3xl">
                <p
                  className={cn(
                    HERO_EYEBROW_BASE,
                    "border border-accent/30 bg-accent/10 text-accent not-prose"
                  )}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-accent shrink-0" aria-hidden />
                  {career.eyebrow}
                </p>
                <Reveal>
                  <h1 className="font-serif text-[clamp(32px,6.5vw,68px)] font-bold leading-[1.04] tracking-tight text-white mb-6">
                    {career.headline}{" "}
                    <span className="text-accent italic">{career.headlineAccent}</span>
                  </h1>
                  <p className="text-white/65 text-base sm:text-lg font-light leading-relaxed max-w-2xl mb-8 sm:mb-10">
                    {career.description}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 sm:gap-4">
                    {/* Free signup links to the real /signup flow — the Starter Pack
                        pop-up it used to open only captured an email and never made
                        an account. Owner request, 11 Oct 2026. */}
                    <Link href={starterSignupHref("career")} className="w-full sm:w-auto">
                      <Button
                        size="xl"
                        variant="primary-dark"
                        className={cn("group shadow-xl shadow-black/20 w-full sm:w-auto", LANDING_CTA)}
                      >
                        {career.ctaPrimary}
                        <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                      </Button>
                    </Link>
                    <Link href="/starter-pack" className="w-full sm:w-auto">
                      <Button
                        size="xl"
                        variant="outline-dark"
                        className={cn("w-full sm:w-auto", LANDING_CTA)}
                      >
                        {career.ctaSecondary}
                      </Button>
                    </Link>
                  </div>
                </Reveal>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 sm:gap-8 mt-12 sm:mt-14 pt-10 border-t border-white/10 max-w-4xl">
                {career.heroStats.map((stat, i) => (
                  <Reveal key={`${stat.label}-${i}`} delay={0.2 + i * 0.08}>
                    <div className="text-left sm:text-center">
                      <p className="font-serif text-2xl sm:text-3xl font-bold text-white">
                        <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                      </p>
                      <p className="text-white/50 text-xs font-medium mt-1 max-w-[160px] sm:mx-auto">{stat.label}</p>
                    </div>
                  </Reveal>
                ))}
              </div>
            </div>
          </section>

          <MembersStrip label={content.careerMembersStrip.label} companies={content.careerMembersStrip.companies} variant="light" />

          {/* What's Inside */}
          <section className="py-16 sm:py-24 page-container">
            <Reveal className="text-center mb-14">
              <SectionCategoryLabel>What&apos;s Inside</SectionCategoryLabel>
              <h2 className="font-serif text-[clamp(28px,4vw,44px)] font-bold tracking-tight text-gray-900 mb-4 leading-[1.1] normal-case">
                {whatsInside.titleLine1}
                <br />
                <span className="text-primary-400 italic normal-case">{whatsInside.titleLine2}</span>
              </h2>
              <p className="text-muted-fg text-base sm:text-lg max-w-3xl mx-auto leading-relaxed">
                {whatsInside.description}
              </p>
            </Reveal>
            <StaggerChildren staggerDelay={0.08} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {whatsInside.features.map((f: LandingFeature) => {
                const Icon = ICON_MAP[f.icon] || BookOpen;
                const color = f.tier ? tierColors[f.tier] : "#3280ff";
                return (
                  <StaggerItem key={f.title}>
                    <div className="card-hover group h-full rounded-xl border border-border bg-white p-6 flex flex-col gap-4">
                      <div className="flex items-start justify-between">
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${color}12` }}>
                          <Icon className="w-5 h-5" style={{ color }} />
                        </div>
                        {f.tier && (
                          <Badge variant={f.tier === "Elite" ? "elite" : "pro"} size="sm">{f.tier}</Badge>
                        )}
                      </div>
                      <div className="flex-1">
                        <h3 className="font-serif font-semibold text-gray-900 mb-2">{f.title}</h3>
                        <p className="text-sm text-muted-fg leading-relaxed">{f.desc}</p>
                      </div>
                    </div>
                  </StaggerItem>
                );
              })}
            </StaggerChildren>
          </section>

          {/* Chapter Coverage — accordion */}
          <section className="py-16 sm:py-24 bg-secondary border-y border-border">
            <div className="page-container">
              <Reveal className="text-center mb-10 sm:mb-14 max-w-3xl mx-auto">
                <SectionCategoryLabel>{chapterCoverage.eyebrow}</SectionCategoryLabel>
                <h2 className="font-serif text-[clamp(28px,4vw,44px)] font-bold tracking-tight text-gray-900 mb-4 leading-[1.1]">
                  {chapterCoverage.title}{" "}
                  <span className="text-primary-400 italic">{chapterCoverage.titleAccent}</span>
                </h2>
                <p className="text-muted-fg text-base sm:text-lg leading-relaxed">
                  {chapterCoverage.description}
                </p>
              </Reveal>
              <div className="w-full min-w-0">
                <ChapterAccordion chapters={chapterCoverage.chapters} />
              </div>
              {chapterCoverage.footerNote.trim() ? (
                <p className="mt-8 text-center text-xs text-muted-fg">
                  {chapterCoverage.footerNote}
                </p>
              ) : null}
            </div>
          </section>

          <MarketNoteStrip
            {...toMarketNoteStripProps(edgeNotes.career, CAREER_MARKET_NOTE.topics, {
              variant: "tags",
              // The CMS owns the label and href; `#email-sample` is the sentinel
              // that turns the CTA into an action instead of a dead hash link.
              ...(edgeNotes.career.ctaLink?.trim() === "#email-sample"
                ? { ctaOnClick: () => setEmailSampleOpen(true) }
                : {}),
            })}
            sectionClassName="bg-primary-soft"
          />

          <CaseStudiesSection content={caseStudySample} />

          {/* Pricing section removed (PR1 / T02) — pricing now lives on /pricing.
              The old dashed placeholder is replaced by the real Mentor Connect
              section. The in-page #pricing anchor and its consumers all point at
              /pricing now (see src/lib/pricing-routes.ts). */}
          <MentorConnectSection
            content={content.mentorSection}
            track="career"
            onOpenContact={() => setContactOpen(true)}
          />

          {/* Testimonials */}
          <section className="py-16 sm:py-24 page-container">
            <Reveal className="text-center mb-14">
              {testimonials.eyebrow ? (
                <SectionCategoryLabel>{testimonials.eyebrow}</SectionCategoryLabel>
              ) : (
                <div className="flex items-center justify-center gap-1 mb-4">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} className="w-5 h-5 text-amber-400 fill-amber-400" />
                  ))}
                </div>
              )}
              <h2 className="font-serif text-[clamp(28px,4vw,44px)] font-bold tracking-tight text-gray-900">
                {testimonials.title}
              </h2>
            </Reveal>
            <StaggerChildren className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {testimonials.items.map((t) => (
                <StaggerItem key={t.id} className="h-full">
                  <div className="card-hover rounded-xl border border-border bg-white p-6 h-full flex flex-col gap-4">
                    <p className="text-gray-700 text-sm leading-relaxed flex-1 italic">&ldquo;{t.quote}&rdquo;</p>
                    <div className="flex items-center gap-3 pt-2 border-t border-border">
                      <div
                        className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold"
                        style={{ background: t.avatarColor ?? "#3280ff" }}
                      >
                        {t.avatarLetter ?? t.name[0]}
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-gray-800">{t.name}</p>
                        <p className="text-xs text-muted-fg">{t.role}</p>
                      </div>
                    </div>
                  </div>
                </StaggerItem>
              ))}
            </StaggerChildren>
          </section>

          {/* Centered "choose a plan" band. Moved BELOW the testimonials at the
              owner's request (11 Oct 2026) — it previously sat directly above
              them, between Mentor Connect and the social proof. */}
          <PricingCtaBand
            eyebrow={pricingCtaBand.eyebrow}
            title={pricingCtaBand.title}
            description={pricingCtaBand.description}
            button={pricingCtaBand.button}
          />

          {/* CTA — flush against footer (no white gap) */}
          <section className={`bg-primary-800 section-dark ${LANDING_HERO_TOP} ${LANDING_HERO_BOTTOM} relative overflow-hidden`}>
            <GradientOrbs />
            <div className="relative z-10 page-container text-center">
              <Reveal>
                <h2 className="font-serif text-[clamp(28px,5vw,52px)] font-bold tracking-tight text-white mb-5">
                  {career.finalCtaTitle}{" "}
                  <span className="text-accent italic font-normal">{career.finalCtaAccent}</span>
                </h2>
                {/* Optional image, uploaded from the admin (Career Hero → "Bottom
                    CTA image"). Owner request, 11 Oct 2026. Renders nothing at all
                    until an image is chosen, so the band is unchanged by default. */}
                {career.finalCtaImageAssetId ? (
                  <img
                    src={`/api/content/assets/${career.finalCtaImageAssetId}`}
                    alt=""
                    aria-hidden
                    className="mx-auto mb-8 w-full max-w-3xl rounded-2xl border border-white/15 object-cover shadow-2xl shadow-black/30"
                    loading="lazy"
                  />
                ) : null}
                {/* Both labels are CMS-editable (Career Hero → "Bottom CTA
                    buttons"). They were previously `career.ctaPrimary` + a
                    hardcoded "Contact Us", which meant the closing band could not
                    be reworded without also rewording the hero. */}
                <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mt-8">
                  <Link href={starterSignupHref("career")} className="w-full sm:w-auto">
                    <Button
                      size="xl"
                      variant="primary-dark"
                      className={cn("shadow-xl w-full sm:w-auto", LANDING_CTA)}
                    >
                      {career.finalCtaPrimary} <ArrowRight className="w-5 h-5" />
                    </Button>
                  </Link>
                  <Button
                    size="xl"
                    variant="outline-dark"
                    className={cn("w-full sm:w-auto", LANDING_CTA)}
                    onClick={() => setContactOpen(true)}
                  >
                    {career.finalCtaSecondary}
                  </Button>
                </div>
              </Reveal>
            </div>
          </section>
        </>
      )}

      <StarterPackModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        items={starterPackItems}
        headline={starterPackHeadline || undefined}
      />
      <ContactModal open={contactOpen} onClose={() => setContactOpen(false)} />
      <EmailSampleDialog open={emailSampleOpen} onClose={() => setEmailSampleOpen(false)} />
    </>
  );
}
