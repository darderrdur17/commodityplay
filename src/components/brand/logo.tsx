import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  PROMINENT_WORDMARK_STANDALONE,
  PROMINENT_WORDMARK_WRAPPER,
} from "@/lib/layout-constants";
import { BRAND_NAME } from "@/lib/brand";

type LogoVariant =
  | "horizontal"
  | "header"
  | "footer"
  | "login"
  | "mark"
  | "white"
  | "wordmark-tagline"
  | "lockup-dark";

const MARK = { src: "/brand/logo-mark.png", width: 184, height: 184 } as const;
/** Legacy blue pill lockup (1_SVG.svg) — auth, onboarding, dark panels */
const PRIMARY_LOCKUP = { src: "/brand/header-logo.svg", width: 2000, height: 344 } as const;
/** Client lockup, symbol + wordmark (~8.08:1) — header only */
const HEADER_LOCKUP = { src: "/brand/brand-word-symbol.svg", width: 1067, height: 132 } as const;
/** Client lockup, wordmark + "THE TRADING KNOWLEDGE" tagline (~4.69:1) — footer only */
const FOOTER_LOCKUP = { src: "/brand/brand-word-tagline.svg", width: 1061, height: 226 } as const;

const SOURCES: Record<Exclude<LogoVariant, "lockup-dark">, { src: string; width: number; height: number }> = {
  horizontal: PRIMARY_LOCKUP,
  header: HEADER_LOCKUP,
  footer: FOOTER_LOCKUP,
  login: PRIMARY_LOCKUP,
  mark: MARK,
  white: PRIMARY_LOCKUP,
  "wordmark-tagline": PRIMARY_LOCKUP,
};

/** Primary nav wordmark — uses layout-constants for site-wide sizing */
const HEADER_WRAPPER_CLASS = PROMINENT_WORDMARK_WRAPPER;

/** Wide pill badge — ~5.8:1 aspect ratio */
const LOCKUP_LOGO_CLASS =
  "h-9 w-auto sm:h-10 md:h-11 max-w-[min(100%,220px)] sm:max-w-[320px] md:max-w-[380px] object-contain object-left";

/**
 * Symbol + wordmark lockup (~8.08:1) — the header mark. Wide and short, so it
 * can sit taller in the 72px nav than it did in the footer: h-8/h-9 (32/36px)
 * render 259/291px wide.
 * Max-widths sit just above those natural widths (270/300px) so they only kick
 * in on very narrow containers instead of shrinking the mark, and stay well
 * inside PROMINENT_WORDMARK_WRAPPER's 320/400/460/520px caps.
 * Deliberately no md step: the header grid gives this mark an `auto` column
 * (nav.tsx `xl:grid-cols-[auto_minmax(0,1fr)_auto]`) and only shows the inline
 * links from xl/1280px up, so the mark must stay 36px (291px wide) — a 40px
 * step (323px) would leave no gap to the links at 1280px.
 */
const HEADER_LOGO_CLASS =
  "h-8 w-auto sm:h-9 max-w-[min(100%,270px)] sm:max-w-[300px] object-contain object-left";

/**
 * Wordmark + "THE TRADING KNOWLEDGE" tagline lockup (~4.69:1) — the footer
 * mark. Taller and narrower than the symbol lockup: h-11/h-12 (44/48px) render
 * 207/225px wide, so the wordmark stays legible above the blurb in the dark
 * footer column (the tagline is inherently small at this size).
 */
const FOOTER_LOGO_CLASS =
  "h-11 w-auto sm:h-12 max-w-[min(100%,210px)] sm:max-w-[230px] object-contain object-left";

const VARIANT_IMAGE_CLASS: Record<Exclude<LogoVariant, "lockup-dark">, string> = {
  header: HEADER_LOGO_CLASS,
  footer: FOOTER_LOGO_CLASS,
  login: LOCKUP_LOGO_CLASS,
  horizontal: LOCKUP_LOGO_CLASS,
  mark: "h-9 w-9 sm:h-10 sm:w-10 object-contain",
  white: LOCKUP_LOGO_CLASS,
  "wordmark-tagline": cn(LOCKUP_LOGO_CLASS, "md:max-w-[420px]"),
};

interface LogoProps {
  variant?: LogoVariant;
  href?: string | false;
  className?: string;
  imageClassName?: string;
  priority?: boolean;
  /** Show tagline under the lockup (dark backgrounds only) */
  showTagline?: boolean;
}

/** Icon + wordmark — login / dark panels when PNG lockup is not used */
function LogoLockupDark({
  className,
  showTagline = false,
  priority = false,
}: {
  className?: string;
  showTagline?: boolean;
  priority?: boolean;
}) {
  return (
    <span className={cn("inline-flex flex-col gap-2.5", className)}>
      <Image
        src={PRIMARY_LOCKUP.src}
        alt={BRAND_NAME}
        width={PRIMARY_LOCKUP.width}
        height={PRIMARY_LOCKUP.height}
        priority={priority}
        unoptimized
        className={LOCKUP_LOGO_CLASS}
      />
      {showTagline && (
        <span className="text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.22em] text-white/80">
          Break in. Move up. Stay sharp.
        </span>
      )}
    </span>
  );
}

export function Logo({
  variant = "horizontal",
  href = "/",
  className,
  imageClassName,
  priority = false,
  showTagline = false,
}: LogoProps) {
  if (variant === "lockup-dark") {
    const lockup = (
      <LogoLockupDark className={className} showTagline={showTagline} priority={priority} />
    );
    if (!href) return lockup;
    return (
      <Link href={href} className="inline-flex shrink-0">
        {lockup}
      </Link>
    );
  }

  const { src, width, height } = SOURCES[variant];
  const image = (
    <Image
      src={src}
      alt={BRAND_NAME}
      width={width}
      height={height}
      priority={priority}
      sizes={
        variant === "footer"
          ? "(max-width: 640px) 210px, 230px"
          : variant === "wordmark-tagline"
            ? "(max-width: 640px) 280px, 360px"
            : variant === "header"
              ? "(max-width: 640px) 270px, 300px"
              : "(max-width: 768px) 320px, 520px"
      }
      unoptimized={src.endsWith(".svg")}
      className={cn(VARIANT_IMAGE_CLASS[variant], imageClassName)}
    />
  );
  const img =
    variant === "header" || variant === "white" ? (
      <span className={variant === "header" ? HEADER_WRAPPER_CLASS : PROMINENT_WORDMARK_STANDALONE}>{image}</span>
    ) : (
      image
    );

  if (!href) {
    return <span className={cn("inline-flex items-center", className)}>{img}</span>;
  }

  return (
    <Link href={href} className={cn("inline-flex items-center shrink-0", className)} suppressHydrationWarning>
      {img}
    </Link>
  );
}

export function BrandSearchPrefix({
  className,
  size = 22,
  dark = false,
}: {
  className?: string;
  size?: number;
  dark?: boolean;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-center flex-shrink-0",
        dark ? "pl-3 pr-2" : "pl-3 pr-2 border-r border-border",
        className
      )}
    >
      <Image
        src="/brand/logo-mark.png"
        alt=""
        width={size}
        height={size}
        className="object-contain"
        style={{ width: size, height: size }}
        aria-hidden
      />
    </div>
  );
}

interface BrandedSearchInputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: "light" | "dark";
  wrapperClassName?: string;
}

export function BrandedSearchInput({
  variant = "light",
  wrapperClassName,
  className,
  ...props
}: BrandedSearchInputProps) {
  const isDark = variant === "dark";

  return (
    <div
      className={cn(
        "flex items-stretch overflow-hidden rounded-lg border",
        isDark ? "border-white/25 bg-white/10 max-w-lg" : "border-border bg-white",
        wrapperClassName
      )}
    >
      <BrandSearchPrefix dark={isDark} />
      <input
        {...props}
        className={cn(
          "flex-1 min-w-0 bg-transparent text-sm focus:outline-none focus:ring-0",
          isDark
            ? "py-3 pr-4 text-white placeholder:text-white/40"
            : "h-10 py-2 pr-4 text-gray-900 placeholder:text-muted-fg",
          className
        )}
      />
    </div>
  );
}
