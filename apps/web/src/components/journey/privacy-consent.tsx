// Copyright (c) 2026 EdTech. All rights reserved.
"use client";

import { Fragment, useCallback, useState } from "react";
import { ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";

// The Terms and Conditions and Data Privacy Policy the PRD requires (Data
// Privacy Act of 2012, RA 10173), written in plain words. Lists every piece of
// data AlignEd handles: the profile and session kept on the device (see
// `partialize` in the assessment store, the sound preference and the theme),
// the saved-results record (grade, strand, age, RIASEC scores and code, date,
// no name, nickname or answers; see
// supabase/migrations/0003 to 0007), the site-wide tests-taken counter, the
// private admin page, the email route (PDF only), the in-memory
// abuse limiters, and PostHog analytics.
// Change the code and this changes too: keep claims accurate.
// v3.1: the career-look photo is no longer sent with the results email.
// v3.2: no "Delete saved copy" button and no results-ID lookup exist, so the
// text no longer promises them; saved records expire after a year.
// v3.3: the admin page no longer shows results IDs.
// v3.4: no school field, and the results ID is no longer printed on the PDF.
// The consent box can require both tabs scrolled to the end before it ticks
// (see REQUIRE_READ_BEFORE_CONSENT, currently off).
// v3.5: no results ID, school guidance staff or typed-strand claim in the
// text, and the Filipino translation is gone (the notice is English only).
// v3.6: no statement-language claim (Filipino is held back); the email
// section says what reaches the server and that Gmail keeps a Sent copy;
// expired records are purged when the admin page or export opens; the admin
// spreadsheet export, the random record number, overseas services, and the
// limits of the rights (no way to find one student's nameless record) are
// stated; Start over/Retake keep the theme and sound choices.
export const PRIVACY_POLICY_VERSION = "v3.6";

// First standalone version: split out of the combined notice above at v3.0.
// v1.1: the "keep your results ID private" rule went with the ID on the PDF.
// v1.2: unticking the box no longer claims to take back a record already
// saved; it only stops a save before the results.
export const TERMS_VERSION = "v1.2";

// On: the box (and the dialog's "I agree") stays locked until both tabs have
// been scrolled to the end. Ticking early opens the notice on the first
// unread document. Set to false to let the box tick without reading.
export const REQUIRE_READ_BEFORE_CONSENT = true;

export const PRIVACY_CONTACT_EMAIL = "aligned.result.support@gmail.com";

// Wrap a phrase in **double asterisks** to bold it. Only the key points get it.
export type PolicyItem =
  | { type: "para"; text: string }
  | { type: "list"; items: string[] }
  | { type: "subheading"; text: string };

export interface PolicySection {
  heading: string;
  items: PolicyItem[];
}

const PRIVACY_POLICY_SECTIONS: PolicySection[] = [
  {
    heading: "Who runs AlignEd",
    items: [
      {
        type: "para",
        text: "AlignEd is run by the Polytechnic University of the Philippines, Santa Maria Campus. We decide what data AlignEd uses and why.",
      },
      {
        type: "para",
        text: `Questions or requests about your data? You or your parent or guardian can email us at **${PRIVACY_CONTACT_EMAIL}**.`,
      },
    ],
  },
  {
    heading: "All the data we collect",
    items: [
      {
        type: "para",
        text: "**AlignEd has no accounts and never asks for your real name.** Below is every kind of data AlignEd handles, and where it goes.",
      },
      { type: "subheading", text: "What you type in" },
      {
        type: "list",
        items: [
          "your nickname (1 to 8 letters);",
          "your age;",
          "your grade level (11 or 12);",
          "your SHS strand (if yours is not listed, you can pick Others and type it); and",
          "your tick showing you agree to these Terms.",
        ],
      },
      { type: "subheading", text: "What AlignEd makes while you use it" },
      {
        type: "list",
        items: [
          "your answers (Yes or No) to the 42 statements;",
          "your six RIASEC interest scores and your three-letter code;",
          "your place in the assessment, the time of your last activity, and the time you finished;",
          "a random record number for your saved results (it is not shown to you and carries no name); and",
          "your choices for theme (Vivid or Dark) and sound.",
        ],
      },
      { type: "subheading", text: "Only if you choose to" },
      {
        type: "list",
        items: [
          "your **email address**, if you ask us to email your results; and",
          "a **career look photo** from your camera, if you take one.",
        ],
      },
      { type: "subheading", text: "What is collected automatically" },
      {
        type: "list",
        items: [
          "**Website visit data** (when analytics is on): the pages you open, when, and your browser and device type. Your IP address is also received, and it may be used to guess your general area.",
          "**Your IP address, briefly.** Our server scrambles it (a one-way hash) and keeps it only in memory, to stop people from spamming the service.",
          "**Standard server logs** (such as IP address and time of a visit) that our hosting provider may keep for its own technical and security needs.",
          "**A tests-taken counter**: one number for the whole site that goes up each time someone finishes. It has no names or IDs.",
        ],
      },
      { type: "subheading", text: "Where each one goes" },
      {
        type: "list",
        items: [
          "**Stays on your device only:** your answers, theme, sound choice, session timing, any strand you type under Others (it also prints in your own PDF), and any career look photo you take. Your nickname also stays on your device, unless you email your results (see below).",
          "**Saved on our server (no name):** your grade level, SHS strand (only the word Others if you typed your own), age, six scores, three-letter code, date, and a random record number.",
          "**Only if you email your results:** your email address, nickname, grade level, scores, and code go to our server to build and send the PDF. Our server does not keep them, but a copy of the sent email stays in AlignEd's Gmail account (see \"If you email your results\").",
          "**Sent to our analytics provider:** website visit data, if analytics is on.",
        ],
      },
      { type: "subheading", text: "What we do not collect" },
      {
        type: "para",
        text: "**We do not collect** your full name, home address, phone number, or password, and we do not make accounts. **Your nickname, individual answers, email address, and photo are never saved in our database.** Please do not type any of those private details into AlignEd.",
      },
      {
        type: "para",
        text: "Your age, grade, and strand are personal. We treat them with care even though they carry no name.",
      },
    ],
  },
  {
    heading: "Why we use your data",
    items: [
      { type: "subheading", text: "To give you your results" },
      {
        type: "para",
        text: "Your answers are scored on your device to find your interest scores in six areas: Realistic, Investigative, Artistic, Social, Enterprising, and Conventional. Then we show you careers and college programs that fit.",
      },
      { type: "subheading", text: "For program statistics" },
      {
        type: "para",
        text: "The saved records (grade level, strand, age, and scores, with no name) help us see which interests, strands, and age groups AlignEd reaches. This helps us improve AlignEd and understand what students need in career guidance.",
      },
      {
        type: "para",
        text: "**We do not show ads, we do not sell your data, and we do not use it for anything else.**",
      },
    ],
  },
  {
    heading: "Where your data is stored and who can see it",
    items: [
      { type: "subheading", text: "On your device while you take the assessment" },
      {
        type: "para",
        text: "Your nickname, age, grade, strand, answers, and scores are kept in your browser on the device you are using. This lets AlignEd remember your place without an account. Your theme and sound choices are kept there too.",
      },
      { type: "subheading", text: "On our server after you finish" },
      {
        type: "para",
        text: "When you reach your results, we save one small record in our database. It holds your **grade level, SHS strand, age, six scores, three-letter code, and date**, plus a random record number.",
      },
      {
        type: "para",
        text: "**It does not hold your name, nickname, email, photo, or answers.** We still treat it as protected data, because we cannot promise it is impossible to link to a person.",
      },
      { type: "subheading", text: "Who can see it" },
      {
        type: "list",
        items: [
          "AlignEd program administrators, through a private page that shows saved records (no names) and lets them download the records as a spreadsheet; and",
          "the services that run AlignEd, only as needed to keep it working: Supabase (database), Google Gmail (sends the emails you ask for), PostHog (website statistics, when on), and our website hosting provider.",
        ],
      },
      {
        type: "para",
        text: "Some of these services keep data on servers outside the Philippines, such as in the United States.",
      },
      {
        type: "para",
        text: "Everyone with access may use the data only for the reasons in this notice, and must keep it safe.",
      },
    ],
  },
  {
    heading: "How long we keep your data",
    items: [
      { type: "subheading", text: "On your device" },
      {
        type: "para",
        text: "**Your session is erased after 30 minutes of no activity.** You can erase it right away with **Start over** during the assessment, or **Retake** on the results page. Do this on a shared or school computer so the next person cannot see your answers.",
      },
      {
        type: "para",
        text: "Your theme and sound choices are not part of the session. They stay in your browser until you clear its site data.",
      },
      { type: "subheading", text: "On our server" },
      {
        type: "para",
        text: "Saved records expire one year after they are made. Expired records are hidden at once and deleted the next time a program administrator opens the private page.",
      },
      {
        type: "para",
        text: "We do not keep data longer than we need it for the reasons in this notice.",
      },
    ],
  },
  {
    heading: "If you email your results",
    items: [
      {
        type: "para",
        text: "Emailing your results is optional, and we ask for your agreement separately.",
      },
      {
        type: "list",
        items: [
          "To build the PDF, your nickname, grade level, scores, and code are sent to our server with your email address. **Our server uses them once to send your results, then forgets them.** None of it is added to your saved record.",
          "The email is sent from AlignEd's Gmail account, so **a copy of the sent email (your address and the PDF) stays in that account's Sent folder**. Only the AlignEd program team can open it.",
          "The results PDF is protected with a password.",
          "We will not use your address for ads or marketing.",
          "To block spam, our server keeps a scrambled (one-way hash) version of your address and your IP in memory for a short time. It cannot be turned back into your address.",
        ],
      },
    ],
  },
  {
    heading: "Website statistics",
    items: [
      {
        type: "para",
        text: "When analytics is on, we use PostHog to count visits: which pages are opened, when, and on what kind of browser or device. It stores a random ID in your browser, not a cookie.",
      },
      {
        type: "para",
        text: "**Analytics never receives your nickname, answers, or results.** It is not loaded on the private admin page. If we ever add other tracking or cookies, we will tell you first and give you a choice where the law requires it.",
      },
    ],
  },
  {
    heading: "How we keep your data safe",
    items: [
      {
        type: "para",
        text: "We use sensible technical and organizational protections against loss, misuse, and unauthorized access. Only people and systems that need the server data can reach it.",
      },
      {
        type: "para",
        text: "No online service is perfectly safe, but we work to keep the risks low.",
      },
    ],
  },
  {
    heading: "Your rights",
    items: [
      {
        type: "para",
        text: "Under the Data Privacy Act of 2012 (RA 10173), you have the right to:",
      },
      {
        type: "list",
        items: [
          "know how your data is used;",
          "ask to see the data we hold about you;",
          "ask us to fix wrong data;",
          "object to some uses of your data;",
          "ask us to delete or block your data;",
          "take back your agreement, where the use depends on it;",
          "get a copy of your data in a usable form;",
          "claim damages where the law allows; and",
          "**complain to the National Privacy Commission** if you think your rights were broken.",
        ],
      },
      {
        type: "para",
        text: `To use these rights, email **${PRIVACY_CONTACT_EMAIL}**. Your answers and profile on your device are removed with **Start over** or **Retake**.`,
      },
      {
        type: "para",
        text: "**Your saved record has no name and no number you can see, so we cannot tell which record is yours.** This means we cannot show, fix, or delete one student's saved record. We can still answer your questions, and delete a sent email from our Gmail account if you give us the address it went to.",
      },
    ],
  },
];

const TERMS_SECTIONS: PolicySection[] = [
  {
    heading: "What your results mean",
    items: [
      {
        type: "para",
        text: "**Your results are guidance only.** They do not decide your grades, school admission, job, or whether you can take a course. They are not a final answer on what you must choose. Talk with a guidance counselor, teacher, or family before you decide.",
      },
    ],
  },
  {
    heading: "Students under 18",
    items: [
      {
        type: "para",
        text: "Many students who use AlignEd are minors. **If you are under 18, a parent or legal guardian should read this Data Privacy Policy and Terms and Conditions with you.** They give their consent for you to take the assessment by **ticking the box and selecting I agree** on the profile step. Your school or program may also need its own separate agreement before you start, where the law requires it. We explain how data is used in words students can understand.",
      },
    ],
  },
  {
    heading: "Terms and Conditions",
    items: [
      {
        type: "para",
        text: "By using AlignEd, you agree to these rules:",
      },
      {
        type: "list",
        items: [
          "**AlignEd is free career guidance.** It is not a test you can pass or fail, and it does not decide your future.",
          "**Answer honestly** so your results fit you.",
          "**Do not type private details** such as your full name, address, phone number, or passwords.",
          "**Do not misuse AlignEd.** No spamming the email feature, no trying to break or overload the service, and no trying to get into the admin page.",
          "AlignEd may change, pause, or be unavailable at times. We do our best to keep results accurate, but they can be wrong, so use them together with advice from people you trust.",
        ],
      },
    ],
  },
  {
    heading: "Changes to these terms",
    items: [
      {
        type: "para",
        text: "If we change how your data is collected, used, shared, or kept, or change these terms, we will update this notice and its version number. Where the law requires, we will tell you or your parent or guardian before the change starts.",
      },
    ],
  },
  {
    heading: "Agreeing to these terms",
    items: [
      {
        type: "para",
        text: "Please read this notice before you start. **Ticking the box means you have read and agree to these Terms and Conditions and the Data Privacy Policy.** You can take back your agreement by unticking the box on the profile step before you finish. Once you reach your results, your nameless record is already saved and cannot be picked out to remove.",
      },
      {
        type: "para",
        text: "**If you are under 18, a parent or legal guardian should read this notice and tick the box themselves** to give their consent before you begin. Your school or program may also need its own separate agreement, where the law requires it.",
      },
    ],
  },
];

// Turns **bold** markers in policy text into <strong>. Only key points are
// marked, so the weight carries meaning instead of becoming noise.
function renderInline(text: string) {
  return text.split("**").map((part, i) =>
    i % 2 === 1 ? (
      <strong key={i} className="font-semibold text-foreground">
        {part}
      </strong>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  );
}

// Renders one document's sections. Shared by both tabs below, and by both
// the profile step's consent dialog and the footer's read-only dialog, so
// each document can only ever say one thing.
function renderSections(sections: readonly PolicySection[]) {
  return sections.map((section) => (
    <div key={section.heading} className="flex flex-col gap-2">
      <h3 className="font-heading text-base font-bold text-foreground">
        {section.heading}
      </h3>
      {section.items.map((item, i) => {
        if (item.type === "subheading") {
          return (
            <p key={i} className="text-sm font-semibold text-foreground">
              {item.text}
            </p>
          );
        }
        if (item.type === "list") {
          return (
            <ul
              key={i}
              className="list-disc space-y-0.5 pl-5 text-sm text-muted-foreground"
            >
              {item.items.map((li, j) => (
                <li key={j}>{renderInline(li)}</li>
              ))}
            </ul>
          );
        }
        return (
          <p key={i} className="text-sm text-pretty text-muted-foreground">
            {renderInline(item.text)}
          </p>
        );
      })}
    </div>
  ));
}

// The two documents as separate tabs, shared by the profile step's consent
// dialog and the footer's read-only dialog, so the notice can only ever say
// one thing. One checkbox and one "I agree" still cover both tabs.
// "You must read ..." naming only the documents still unread.
function mustReadMessage(read: { privacy: boolean; terms: boolean }) {
  const missing = [
    read.privacy ? null : "Data Privacy Policy",
    read.terms ? null : "Terms and Conditions",
  ].filter(Boolean);
  return `You must read the ${missing.join(" and the ")} to the end before you agree.`;
}

// The small note above "I agree" while the gate is still shut, naming the
// next document to finish.
function scrollNote(read: { privacy: boolean; terms: boolean }) {
  if (!read.privacy) {
    return "Scroll to the end of the Data Privacy Policy, then the Terms and Conditions, to agree.";
  }
  return "Now scroll to the end of the Terms and Conditions to agree.";
}

// A scrolling panel that reports once its last line has been reached. A panel
// that is not tall enough to scroll counts as read as soon as it shows.
function ReadRegion({
  onRead,
  children,
}: {
  /** `scrolled` is true when the student scrolled there, false on mount. */
  onRead?: ((scrolled: boolean) => void) | undefined;
  children: React.ReactNode;
}) {
  const check = useCallback(
    (el: HTMLElement | null, scrolled: boolean) => {
      if (!el || !onRead) return;
      if (el.scrollHeight - el.scrollTop - el.clientHeight <= 8) onRead(scrolled);
    },
    [onRead],
  );
  return (
    <div
      ref={(el) => check(el, false)}
      onScroll={(e) => check(e.currentTarget, true)}
      className="flex max-h-[50vh] flex-col gap-5 overflow-y-auto pb-6"
    >
      {children}
    </div>
  );
}

function PolicyTabs({
  defaultTab = "privacy",
  onRead,
}: {
  defaultTab?: "privacy" | "terms";
  /** Called when a tab has been scrolled to its end. */
  onRead?: (tab: "privacy" | "terms") => void;
}) {
  const [tab, setTab] = useState<"privacy" | "terms">(defaultTab);
  // Reaching the end of the Data Privacy Policy moves on to the Terms.
  // (A panel too short to scroll counts as read but does not jump on its own.)
  const readPrivacy = useCallback(
    (scrolled: boolean) => {
      onRead?.("privacy");
      if (scrolled) setTab("terms");
    },
    [onRead],
  );
  const readTerms = useCallback(() => onRead?.("terms"), [onRead]);
  return (
    <Tabs
      value={tab}
      onValueChange={(value) => setTab(value === "terms" ? "terms" : "privacy")}
      className="p-6 pb-0"
    >
      <TabsList>
        <TabsTrigger value="privacy">Data Privacy Policy</TabsTrigger>
        <TabsTrigger value="terms">Terms and Conditions</TabsTrigger>
      </TabsList>
      <TabsContent value="privacy">
        <ReadRegion onRead={onRead ? readPrivacy : undefined}>
          {renderSections(PRIVACY_POLICY_SECTIONS)}
        </ReadRegion>
      </TabsContent>
      <TabsContent value="terms">
        <ReadRegion onRead={onRead ? readTerms : undefined}>
          {renderSections(TERMS_SECTIONS)}
        </ReadRegion>
      </TabsContent>
    </Tabs>
  );
}

interface PrivacyConsentProps {
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
  /** Shown once the student has tried to continue without agreeing. */
  showHint: boolean;
}

// Consent gate for the profile step: a checkbox the student must tick, with
// the full notice a tap away. With REQUIRE_READ_BEFORE_CONSENT on, ticking
// before both documents are read opens the notice instead, on the first
// unread tab.
export function PrivacyConsent({
  accepted,
  onAcceptedChange,
  showHint,
}: PrivacyConsentProps) {
  const [open, setOpen] = useState(false);
  // The tab the dialog opens on, chosen each time it opens.
  const [startTab, setStartTab] = useState<"privacy" | "terms">("privacy");
  // Each document must be scrolled to its end before the box can be ticked.
  // Per visit only: an already-ticked box (restored session) stays ticked.
  const [read, setRead] = useState({ privacy: false, terms: false });
  const markRead = useCallback(
    (tab: "privacy" | "terms") =>
      setRead((prev) => (prev[tab] ? prev : { ...prev, [tab]: true })),
    [],
  );
  const hasRead =
    !REQUIRE_READ_BEFORE_CONSENT || (read.privacy && read.terms);
  // Set when the student tries to agree before reading both documents.
  const [triedUnread, setTriedUnread] = useState(false);
  const unreadNote = triedUnread && !hasRead ? mustReadMessage(read) : null;
  // Opens the notice on the first document still unread.
  const openNotice = () => {
    setStartTab(REQUIRE_READ_BEFORE_CONSENT && read.privacy && !read.terms ? "terms" : "privacy");
    setOpen(true);
  };
  // Ticks only after both documents are read; unticking is always allowed.
  // Ticking early takes the student straight to the notice.
  const tryAccept = (next: boolean) => {
    if (next && !accepted && !hasRead) {
      setTriedUnread(true);
      openNotice();
      return;
    }
    onAcceptedChange(next);
  };
  const invalid = showHint && !accepted;

  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-2xl border bg-card p-5",
        invalid ? "border-destructive" : "border-border",
      )}
    >
      <h2 className="flex items-center gap-2 text-base font-semibold text-foreground">
        <ShieldCheck className="size-5 text-stage-profile-strong" aria-hidden />
        Data Privacy Policy and Terms and Conditions
      </h2>
      <p className="text-sm text-muted-foreground">
        <strong className="font-semibold text-foreground">
          No account and no real name needed.
        </strong>{" "}
        Your session erases from this device after 30 minutes. Only your
        grade, strand, age, and interest scores are saved,{" "}
        <strong className="font-semibold text-foreground">with no name</strong>,
        for program statistics.
      </p>

      <label className="flex items-start gap-3 text-sm text-foreground">
        <Checkbox
          checked={accepted}
          onCheckedChange={(checked) => tryAccept(checked === true)}
          aria-describedby={
            [unreadNote ? "privacy-read-note" : null, invalid ? "privacy-hint" : null]
              .filter(Boolean)
              .join(" ") || undefined
          }
          className="mt-0.5"
        />
        <span>
          I have read and agree to the{" "}
          <button
            type="button"
            onClick={openNotice}
            className="inline cursor-pointer rounded-sm font-semibold text-stage-profile-strong underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            Data Privacy Policy and Terms and Conditions
            <span aria-hidden className="ml-0.5 [text-decoration:none]">
              <span className="text-destructive">*</span>
            </span>
          </button>
        </span>
      </label>

      {unreadNote && (
        <p
          id="privacy-read-note"
          className="text-sm font-semibold text-destructive"
          role="alert"
        >
          {unreadNote}
        </p>
      )}

      {invalid && (
        <p
          id="privacy-hint"
          className="text-sm font-semibold text-destructive"
          role="alert"
        >
          Agree to the Terms and Conditions to continue.
        </p>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-xl gap-0 p-0">
          <DialogHeader className="border-b border-border p-6 pr-14">
            <DialogTitle className="text-xl">
              Data Privacy Policy & Terms and Conditions
            </DialogTitle>
            <DialogDescription>
              {`Data Privacy Policy ${PRIVACY_POLICY_VERSION} and Terms and Conditions ${TERMS_VERSION}. Please read both before you start the assessment.`}
            </DialogDescription>
          </DialogHeader>

          <PolicyTabs defaultTab={startTab} onRead={markRead} />

          {/* Polite live region: the note updates as each document is read. */}
          <p
            id="privacy-scroll-note"
            aria-live="polite"
            className={cn(
              "border-t border-border px-6 pt-4 text-sm text-muted-foreground",
              hasRead && "sr-only",
            )}
          >
            {hasRead ? "You have read both documents. You can agree now." : scrollNote(read)}
          </p>

          <DialogFooter
            className={cn("p-6", hasRead ? "border-t border-border" : "pt-4")}
          >
            <Button
              variant="outline"
              className="rounded-full"
              onClick={() => setOpen(false)}
            >
              Close
            </Button>
            <Button
              className="rounded-full bg-stage-profile font-semibold text-stage-profile-foreground hover:bg-stage-profile/85"
              disabled={!hasRead}
              aria-describedby={hasRead ? undefined : "privacy-scroll-note"}
              onClick={() => {
                if (!hasRead) return;
                onAcceptedChange(true);
                setOpen(false);
              }}
            >
              I agree
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}

// Read-only dialog for anyone outside the consent flow (the footer's two
// links): each shows only its own document, no tab switcher and no mention
// of the other one, because a visitor who opened "Terms and Conditions"
// should not be shown the Data Privacy Policy on the way in (or the reverse).
export function PrivacyPolicyDialog({
  trigger,
  children,
  defaultTab,
}: {
  trigger: React.ReactElement;
  children: React.ReactNode;
  /** Which single document this dialog shows. */
  defaultTab: "privacy" | "terms";
}) {
  const isPrivacy = defaultTab === "privacy";
  const sections = isPrivacy ? PRIVACY_POLICY_SECTIONS : TERMS_SECTIONS;

  return (
    <Dialog>
      <DialogTrigger render={trigger}>{children}</DialogTrigger>
      <DialogContent className="max-w-xl gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border p-6 pr-14">
          <DialogTitle className="text-xl">
            {isPrivacy ? "Data Privacy Policy" : "Terms and Conditions"}
          </DialogTitle>
          <DialogDescription>
            {isPrivacy
              ? `Data Privacy Policy ${PRIVACY_POLICY_VERSION}.`
              : `Terms and Conditions ${TERMS_VERSION}.`}
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto overscroll-contain p-6">
          {renderSections(sections)}
        </div>

        <DialogFooter className="shrink-0 border-t border-border p-6">
          <DialogClose render={<Button variant="outline" className="rounded-full" />}>
            Close
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
