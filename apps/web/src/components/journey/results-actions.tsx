// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { useEffect, useRef, useState, type ReactElement, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2Icon,
  DownloadIcon,
  InfoIcon,
  LoaderCircleIcon,
  MailIcon,
  RotateCcwIcon,
  SendIcon,
  Share2Icon,
} from "lucide-react";

import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogCornerClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { TraitEmblem } from "@/components/riasec/trait-emblem";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  sendResultsEmail,
  type SendOutcome,
} from "@/lib/results-email/send-results-email";
import { downloadResultsPdf } from "@/lib/results-pdf/download-results-pdf";
import { resultsPdfPassword, resultsTakenOn } from "@/lib/results-pdf/password";
import { buildShareImage } from "@/lib/results-share/build-share-image";
import { QUESTIONS } from "@/lib/riasec/questions";
import { RESULTS_ACTIONS_TEXT_FIL } from "@/lib/riasec/results-fil";
import {
  interestProfile,
  passwordSuffix,
  type InterestProfile,
} from "@/lib/riasec/profile";
import { formatHollandCode, maxScorePerTrait } from "@/lib/riasec/scoring";
import { strandLabel } from "@/lib/riasec/types";
import { useAssessmentStore } from "@/store/useAssessmentStore";

// Every keepsake trigger is the same round outline button: 44px for touch,
// the card ground so it reads over the hero's wash and hexagons.
const iconTrigger = (
  <Button
    variant="outline"
    size="icon-lg"
    className="size-11 rounded-full bg-card"
  />
);

// Keepsake actions (PRD FR-8, FR-12) as icon-only buttons beside the career
// look: password-protected PDF, email, and share. The label is the accessible
// name and the tooltip, so nothing is lost by dropping the visible text.
// Retake lives in the site navbar instead (RetakeDialog below), the same spot
// as Start over during the quiz.
export function ResultsKeepsakeActions() {
  return (
    <TooltipProvider>
      <div className="flex items-center gap-2">
        <DownloadPdfDialog />
        <EmailResultsDialog />
        <ShareResultsDialog />
      </div>
    </TooltipProvider>
  );
}

// The navbar's quiet icon button, matching Start over in the Focus Mode bar.
const navTrigger = (
  <Button
    variant="ghost"
    size="icon"
    className="text-muted-foreground hover:text-foreground"
  />
);

function IconTooltip({
  trigger,
  children,
}: {
  trigger: ReactElement;
  children: ReactNode;
}) {
  return (
    <Tooltip>
      <TooltipTrigger render={trigger} />
      <TooltipContent>{children}</TooltipContent>
    </Tooltip>
  );
}

// What the PDF password ends in, in words (PRD FR-7.3).
function passwordHintEn(result: InterestProfile): string {
  if (result.status === "all" || result.status === "none") {
    return `Your nickname, then ${passwordSuffix(result)}.`;
  }
  return result.status === "clear"
    ? "Your nickname, then your RIASEC code letters."
    : "Your nickname, then the letters shown on your results.";
}

// Retake from the results navbar (an icon with a tooltip, which needs a
// TooltipProvider above it; the site header has one), or as a plain button
// inside a result that has no ordered code (PRD FR-4.6).
export function RetakeDialog({
  variant = "icon",
}: {
  variant?: "icon" | "button";
}) {
  const router = useRouter();
  const reset = useAssessmentStore((state) => state.reset);
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const t = fil ? RESULTS_ACTIONS_TEXT_FIL.retake : null;

  const handleRetake = () => {
    reset();
    router.push("/assessment/profile");
  };

  return (
    <AlertDialog>
      {variant === "button" ? (
        <AlertDialogTrigger
          render={
            <Button
              variant="outline"
              size="lg"
              className="rounded-full bg-card"
            />
          }
        >
          <RotateCcwIcon className="size-4" aria-hidden />
          Retake the assessment
        </AlertDialogTrigger>
      ) : (
        <IconTooltip
          trigger={
            <AlertDialogTrigger
              render={navTrigger}
              aria-label="Retake assessment"
            >
              <RotateCcwIcon className="size-4" aria-hidden />
            </AlertDialogTrigger>
          }
        >
          {t ? t.tooltip : "Retake assessment"}
        </IconTooltip>
      )}
      <AlertDialogContent lang={fil ? "fil" : undefined}>
        {/* First in focus order, so the harmless control gets focus. */}
        <AlertDialogCornerClose label={t ? t.close : "Close"} />
        <AlertDialogHeader className="pr-10">
          <AlertDialogTitle>
            {t ? t.title : "Retake the assessment?"}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t
              ? t.description
              : "This clears your profile, answers, and current results. You will start fresh from the profile setup. Save your PDF first if you want to keep a copy."}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogClose
            render={
              <Button
                variant="destructive"
                size="lg"
                onClick={handleRetake}
              />
            }
          >
            {t ? t.confirm : "Clear and retake"}
          </AlertDialogClose>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// Password-protected results PDF. Built and encrypted in the browser, so
// results never leave the device. The dialog shows the password before
// downloading: the student cannot open the file without it.
function DownloadPdfDialog() {
  const profile = useAssessmentStore((state) => state.profile);
  const scores = useAssessmentStore((state) => state.scores);
  const completedAt = useAssessmentStore((state) => state.completedAt);
  const lastUpdated = useAssessmentStore((state) => state.lastUpdated);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const takenOn = resultsTakenOn(completedAt, lastUpdated);
  // The letters on the results (or ALL / NONE) end the password (PRD FR-7.3).
  const result = interestProfile(scores, maxScorePerTrait(QUESTIONS));
  const password = resultsPdfPassword(profile.nickname, result);

  const download = async () => {
    setBusy(true);
    setFailed(false);
    try {
      await downloadResultsPdf({
        nickname: profile.nickname,
        gradeLevel: profile.gradeLevel,
        strand: strandLabel(profile.strand),
        age: profile.age,
        scores,
        maxScore: maxScorePerTrait(QUESTIONS),
        takenOn,
        password,
      });
    } catch (error) {
      console.warn("Results PDF could not be created:", error);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog>
      <IconTooltip
        trigger={
          <DialogTrigger render={iconTrigger} aria-label="Download PDF">
            <DownloadIcon className="size-5" aria-hidden />
          </DialogTrigger>
        }
      >
        Download PDF. This screen clears after 30 minutes.
      </IconTooltip>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Download your results PDF</DialogTitle>
          <DialogDescription>
            This screen clears from this device after 30 minutes, so save a
            copy to keep everything. Your PDF is locked with a password, so
            only you can open it. Keep this password somewhere safe.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-1.5 rounded-2xl bg-muted p-4">
          <p className="text-sm font-medium text-muted-foreground">
            Your password
          </p>
          <p
            className="font-mono text-2xl font-bold tracking-wider break-all text-foreground"
            data-testid="pdf-password"
          >
            {password}
          </p>
          <p className="text-sm text-muted-foreground">
            {passwordHintEn(result)}{" "}
            Password is CASE-SENSITIVE.
          </p>
        </div>
        {failed && (
          <p className="text-sm font-medium text-destructive" role="alert">
            The PDF could not be created. Please try again.
          </p>
        )}
        <DialogFooter>
          <Button
            size="lg"
            onClick={download}
            disabled={busy}
            className="rounded-full"
          >
            {busy ? (
              <LoaderCircleIcon className="size-4 animate-spin" />
            ) : (
              <DownloadIcon className="size-4" />
            )}
            {busy ? "Creating PDF…" : "Download PDF"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Share image (PRD FR-12). Built when the dialog opens rather than on the
// Share tap: browsers refuse navigator.share once too long has passed since
// the tap, and the preview shows the student exactly what they would post.
function ShareResultsDialog() {
  const scores = useAssessmentStore((state) => state.scores);
  const language = useAssessmentStore((state) => state.language);
  const fil = language === "fil";
  const t = fil ? RESULTS_ACTIONS_TEXT_FIL.share : null;
  // All Yes / all No: the card carries the paragraph, not a code or badges.
  const result = interestProfile(scores, maxScorePerTrait(QUESTIONS));
  const hasBadges = result.status !== "all" && result.status !== "none";
  const [image, setImage] = useState<{ file: File; url: string } | null>(null);
  // The browser's name for what went wrong, shown so a phone screenshot says
  // why: phones have no console to read.
  const [failure, setFailure] = useState<string | null>(null);
  const latestBuild = useRef(0);
  // The card draws these same emblems, so it can never drift from the page.
  const badges = useRef<HTMLDivElement>(null);

  useEffect(() => {
    return () => {
      if (image) URL.revokeObjectURL(image.url);
    };
  }, [image]);

  const build = async () => {
    const thisBuild = ++latestBuild.current;
    setImage(null);
    setFailure(null);
    try {
      const file = await buildShareImage(
        result,
        [
          ...(badges.current?.querySelectorAll<SVGSVGElement>(":scope > svg") ??
            []),
        ],
        language,
      );
      if (thisBuild !== latestBuild.current) return;
      setImage({ file, url: URL.createObjectURL(file) });
    } catch (error) {
      if (thisBuild !== latestBuild.current) return;
      console.warn("Share image could not be created:", error);
      setFailure(error instanceof Error ? error.name : "Unknown");
    }
  };

  const canShare =
    image !== null &&
    typeof navigator !== "undefined" &&
    navigator.canShare?.({ files: [image.file] }) === true;

  const share = async () => {
    if (!image) return;
    try {
      await navigator.share({
        files: [image.file],
        title:
          result.status === "clear"
            ? fil
              ? "Ang Aking Holland Code sa AlignEd"
              : "My AlignEd Holland Code"
            : fil
              ? "Ang Aking Resulta sa AlignEd"
              : "My AlignEd results",
      });
    } catch {
      // Closing the share menu rejects; there is nothing to report.
    }
  };

  return (
    <Dialog
      onOpenChange={(open) => {
        if (open) void build();
      }}
    >
      <div ref={badges} className="hidden" aria-hidden>
        {hasBadges &&
          result.shown.map((letter) => (
            <TraitEmblem key={letter} letter={letter} />
          ))}
      </div>
      <IconTooltip
        trigger={
          <DialogTrigger render={iconTrigger} aria-label="Share my results">
            <Share2Icon className="size-5" aria-hidden />
          </DialogTrigger>
        }
      >
        {t ? t.tooltip : "Share my results"}
      </IconTooltip>
      <DialogContent lang={fil ? "fil" : undefined}>
        <DialogHeader>
          <DialogTitle>{t ? t.title : "Share my results"}</DialogTitle>
          <DialogDescription>
            {result.status === "clear"
              ? t
                ? t.description
                : "This picture shows your Holland Code and nothing about who you are. You choose whether to post it and where."
              : t
                ? t.descriptionUniform
                : "This picture shows your RIASEC results and nothing about who you are. You choose whether to post it and where."}
          </DialogDescription>
        </DialogHeader>
        {failure ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-sm font-medium text-destructive" role="alert">
              {t ? t.buildFailed : "The image could not be created. Please try again."}
            </p>
            <p className="font-mono text-xs text-muted-foreground">{failure}</p>
            <Button
              variant="outline"
              size="lg"
              onClick={() => void build()}
              className="rounded-full bg-card"
            >
              <RotateCcwIcon className="size-4" />
              {t ? t.tryAgain : "Try again"}
            </Button>
          </div>
        ) : image ? (
          // eslint-disable-next-line @next/next/no-img-element -- local blob URL
          <img
            src={image.url}
            alt={
              result.status === "clear"
                ? `Your results picture, showing Holland Code ${formatHollandCode(result.code ?? [])}`
                : "Your results picture, showing your RIASEC results summary"
            }
            className="mx-auto w-full max-w-72 rounded-2xl border border-border"
          />
        ) : (
          <Skeleton
            className="mx-auto aspect-square w-full max-w-72 rounded-2xl"
            aria-label={t ? t.creating : "Creating your picture"}
          />
        )}
        {image && (
          <DialogFooter>
            <Button
              size="lg"
              variant={canShare ? "outline" : "default"}
              className="rounded-full"
              nativeButton={false}
              render={<a href={image.url} download={image.file.name} />}
            >
              <DownloadIcon className="size-4" />
              {t ? t.save : "Save image"}
            </Button>
            {canShare && (
              <Button size="lg" onClick={share} className="rounded-full">
                <Share2Icon className="size-4" />
                {t ? t.shareButton : "Share"}
              </Button>
            )}
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}

const EMAIL_ERRORS: Record<Exclude<SendOutcome, "sent">, string> = {
  rate_limited:
    "Too many emails have been sent from here recently. Please try again later, or use Download PDF.",
  invalid:
    "That email address couldn't be used. Please check it and try again.",
  failed:
    "We couldn't send the email just now. Please try again, or use Download PDF to keep a copy.",
  not_configured:
    "Email isn't set up on this site yet. Use Download PDF to keep a copy.",
};

// Email export (PRD FR-8): validation and consent here; the app's
// /api/send-results route emails the same password-protected PDF as
// Download PDF, and never stores the address.
function EmailResultsDialog() {
  const profile = useAssessmentStore((state) => state.profile);
  const scores = useAssessmentStore((state) => state.scores);
  const completedAt = useAssessmentStore((state) => state.completedAt);
  const lastUpdated = useAssessmentStore((state) => state.lastUpdated);
  const fil = useAssessmentStore((state) => state.language) === "fil";
  const t = fil ? RESULTS_ACTIONS_TEXT_FIL.email : null;
  const takenOn = resultsTakenOn(completedAt, lastUpdated);
  const result = interestProfile(scores, maxScorePerTrait(QUESTIONS));
  const password = resultsPdfPassword(profile.nickname, result);
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(false);
  // Honeypot: hidden from people and screen readers, so only bots fill it.
  const [website, setWebsite] = useState("");
  const [sending, setSending] = useState(false);
  const [outcome, setOutcome] = useState<SendOutcome | null>(null);

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const send = async () => {
    if (!emailValid || !consent || sending) return;
    setSending(true);
    setOutcome(null);
    const result = await sendResultsEmail({
      email: email.trim(),
      consent,
      website,
      nickname: profile.nickname,
      gradeLevel: profile.gradeLevel,
      scores,
      maxScore: maxScorePerTrait(QUESTIONS),
      takenOn,
    });
    setSending(false);
    setOutcome(result);
  };

  // Reopening starts fresh, so a past success or error never lingers.
  const reset = (open: boolean) => {
    if (open) return;
    setOutcome(null);
    setSending(false);
  };

  return (
    <Dialog onOpenChange={reset}>
      <IconTooltip
        trigger={
          <DialogTrigger render={iconTrigger} aria-label="Email me my results">
            <MailIcon className="size-5" aria-hidden />
          </DialogTrigger>
        }
      >
        {t ? t.tooltip : "Email me my results"}
      </IconTooltip>
      <DialogContent lang={fil ? "fil" : undefined}>
        <DialogHeader>
          <DialogTitle>{t ? t.title : "Email my results"}</DialogTitle>
          <DialogDescription>
            {t
              ? t.description
              : "We'll send your results as a PDF locked with a password."}
          </DialogDescription>
        </DialogHeader>

        {/* The one thing the student must act on, so it is the loudest:
            without this password the emailed PDF will not open. */}
        <div className="flex flex-col gap-1.5 rounded-2xl bg-muted p-4">
          <p className="text-sm font-semibold text-foreground">
            {t ? t.passwordLabel : "Password to open your PDF"}
          </p>
          <p className="font-mono text-2xl font-bold tracking-wider break-all text-foreground">
            {password}
          </p>
          <p className="text-sm font-semibold text-foreground">
            {t ? t.passwordSave : "Save it now. It isn't in the email."}
          </p>
          <p className="text-xs text-muted-foreground">
            {result.status === "clear" && t
              ? t.passwordHint
              : result.status === "all" || result.status === "none"
                ? t
                  ? t.passwordHintUniform(passwordSuffix(result))
                  : `Your nickname, then ${passwordSuffix(result)}. Case-sensitive.`
                : `${passwordHintEn(result)} Case-sensitive.`}
          </p>
        </div>

        {outcome === "sent" ? (
          <div
            className="flex items-start gap-3 rounded-2xl bg-muted p-4"
            role="status"
          >
            <CheckCircle2Icon className="mt-0.5 size-5 shrink-0 text-primary-strong" />
            <p className="text-base text-foreground">
              {t ? (
                t.sent(email.trim())
              ) : (
                <>
                  Sent! Check{" "}
                  <strong className="break-all">{email.trim()}</strong> for
                  your results PDF. It may take a minute.
                </>
              )}
            </p>
          </div>
        ) : (
          <form
            className="flex flex-col gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="results-email"
                className="text-sm font-semibold text-foreground"
              >
                {t ? t.emailLabel : "Email address"}
              </label>
              {/* The shared Input capitalizes placeholders for the nickname
                  field; an address reads wrong in capitals. */}
              <Input
                id="results-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="you@example.com"
                aria-invalid={email.length > 0 && !emailValid}
                className="h-11 rounded-xl text-base placeholder:normal-case md:text-base"
              />
              {email.length > 0 && !emailValid && (
                <p
                  className="text-sm font-medium text-destructive"
                  role="alert"
                >
                  {t ? t.emailInvalid : "Enter a valid email address."}
                </p>
              )}
            </div>
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden
              value={website}
              onChange={(event) => setWebsite(event.target.value)}
              className="absolute -left-2499.75 size-px opacity-0"
            />
            <label className="flex items-start gap-3 text-sm text-foreground">
              <Checkbox
                checked={consent}
                onCheckedChange={(checked) => setConsent(checked === true)}
                className="mt-0.5"
              />
              <span>
                {t
                  ? t.consent
                  : "I consent to AlignEd sending my results to this address once, in line with the Data Privacy Act of 2012."}
              </span>
            </label>
            {outcome && (
              <p className="text-sm font-medium text-destructive" role="alert">
                {t ? t.errors[outcome] : EMAIL_ERRORS[outcome]}
              </p>
            )}
            <DialogFooter>
              <Button
                type="submit"
                size="lg"
                disabled={!emailValid || !consent || sending}
                className="rounded-full"
              >
                {sending ? (
                  <LoaderCircleIcon className="size-4 animate-spin" />
                ) : (
                  <SendIcon className="size-4" />
                )}
                {sending ? (t ? t.sending : "Sending…") : t ? t.send : "Send my results"}
              </Button>
            </DialogFooter>
          </form>
        )}

        {/* Fine print, kept small. The spam tip shows before and after
            sending, so students know where to look before they decide the
            email never came. */}
        <div className="flex flex-col gap-1.5 border-t border-border pt-3 text-xs text-muted-foreground">
          <p className="flex items-start gap-1.5">
            <InfoIcon className="mt-px size-3.5 shrink-0" aria-hidden />
            <span lang="en">
              Not in your inbox after a few minutes? Check your Spam or Junk
              folder, and mark it as Not spam so you can open the PDF.
            </span>
          </p>
          <p>
            {t
              ? t.privacyNote
              : "We send one copy and don't keep your address. To stop spam, we keep only a scrambled code of it for a day."}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
