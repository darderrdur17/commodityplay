"use client";

import { useEffect, useRef, useState } from "react";
import { useSession } from "next-auth/react";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LANDING_CTA } from "@/lib/landing-cta";
import { useEscapeToClose } from "@/lib/use-escape-to-close";

/**
 * "Get an email sample" dialog. A free account is required: signed-in visitors
 * use their account email, while anonymous visitors are invited to sign up.
 * This only sends an example note. It does not subscribe anyone to marketing
 * email and does not change access.
 */
export function EmailSampleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: session } = useSession();
  const accountEmail = session?.user?.email?.trim() ?? "";
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [signupCallback, setSignupCallback] = useState("/");
  const sendRef = useRef<HTMLButtonElement>(null);
  const signupRef = useRef<HTMLAnchorElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    setSignupCallback(`${window.location.pathname}${window.location.search}`);
  }, []);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement as HTMLElement | null;
    // Focus the first actionable control once the dialog is in the DOM.
    window.setTimeout(() => {
      if (accountEmail) sendRef.current?.focus({ preventScroll: true });
      else signupRef.current?.focus({ preventScroll: true });
    }, 0);
    return () => {
      restoreFocusRef.current?.focus?.({ preventScroll: true });
    };
  }, [open, accountEmail]);

  function handleClose() {
    if (loading) return;
    onClose();
    setError("");
    window.setTimeout(() => setSuccess(""), 300);
  }

  useEscapeToClose(open, handleClose);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // The route uses the session email only; an anonymous visitor never reaches
    // this handler because the form is not rendered for them.
    if (!accountEmail) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/career/email-sample", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not send the sample. Please try again.");
        return;
      }
      setSuccess(data.message || "Sample sent — check your inbox.");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-primary-800/50 backdrop-blur-sm"
      onClick={handleClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="email-sample-title"
        aria-describedby="email-sample-description"
        className="relative w-full max-w-md rounded-2xl bg-white p-7 shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close email sample dialog"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-muted-fg hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>

        <h2 id="email-sample-title" className="font-serif text-xl font-bold text-gray-900 pr-8">
          Get an email sample
        </h2>
        <p id="email-sample-description" className="mt-2 text-sm text-muted-fg leading-relaxed">
          We&apos;ll send one example of the weekly market note to your inbox. A free account is
          needed to request a sample.
        </p>

        {success ? (
          <div className="mt-5 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-800" role="status" aria-live="polite">
            {success}
          </div>
        ) : accountEmail ? (
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <p className="rounded-lg bg-secondary px-3 py-2.5 text-sm text-gray-800">
              Sending to your account email: <strong>{accountEmail}</strong>
            </p>
            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700" role="alert" aria-live="assertive">
                {error}
              </p>
            )}
            <Button
              ref={sendRef}
              type="submit"
              loading={loading}
              className={LANDING_CTA}
              disabled={loading}
            >
              Send me the sample
            </Button>
          </form>
        ) : (
          <div className="mt-5 rounded-lg border border-primary-line bg-primary-soft p-4 text-sm text-gray-800">
            <p>Create a free account to request a sample.</p>
            <a
              ref={signupRef}
              href={`/signup?callbackUrl=${encodeURIComponent(signupCallback)}`}
              onClick={handleClose}
              className="mt-2 inline-block font-semibold text-primary-400 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              Sign up for free
            </a>
          </div>
        )}

        <div className="mt-4 text-right">
          <button type="button" onClick={handleClose} className="text-sm font-medium text-primary-400 hover:underline">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
