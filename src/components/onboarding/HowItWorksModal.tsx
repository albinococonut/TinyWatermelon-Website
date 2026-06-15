"use client";

import { useState } from "react";
import { CancellationDemo } from "./CancellationDemo";

type Tab = "concepts" | "demo";

export function HowItWorksModal({
  onClose,
  onStartTour,
  startTab = "concepts",
}: {
  onClose: () => void;
  onStartTour?: () => void;
  startTab?: Tab;
}) {
  const [tab, setTab] = useState<Tab>(startTab);

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch justify-center bg-seed-900/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="How Watermelon works"
    >
      <div className="flex w-full flex-col overflow-hidden bg-white shadow-lift sm:max-h-[92vh] sm:w-[min(960px,100%)] sm:rounded-3xl">
        {/* Header */}
        <header className="bg-welcome-header flex shrink-0 items-start justify-between border-b border-seed-100 px-6 py-5">
          <div>
            <div className="text-[15.5px] font-semibold uppercase tracking-wider text-melon-700">
              The product
            </div>
            <h2 className="mt-0.5 font-display text-[30px] font-medium leading-tight tracking-tight text-seed-900">
              How Watermelon Works
            </h2>
            <p className="mt-1 max-w-xl text-[18px] text-seed-600">
              Provider organizations lose 15–25% of authorized service hours to
              cancellations. Watermelon recovers most of them — keeping families
              served and providers fully booked.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-2 text-seed-500 hover:bg-white/70 hover:text-seed-800"
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </header>

        {/* Tabs */}
        <div className="shrink-0 border-b border-seed-100 px-6 pt-3">
          <div className="flex gap-1">
            <TabBtn active={tab === "concepts"} onClick={() => setTab("concepts")}>
              Concepts & impact
            </TabBtn>
            <TabBtn active={tab === "demo"} onClick={() => setTab("demo")}>
              Try the recovery loop
            </TabBtn>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          {tab === "concepts" ? <ConceptsView /> : <CancellationDemo />}
        </div>

        {/* Footer */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-seed-100 bg-seed-50 px-6 py-4">
          <div className="text-[16.5px] text-seed-500">
            Demo Mode · simulated Includ(Ed) providers and San Diego addresses
          </div>
          <div className="flex items-center gap-2">
            {onStartTour && (
              <button
                onClick={onStartTour}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2.5 text-[18px] font-semibold text-seed-700 ring-1 ring-seed-200 transition hover:bg-seed-100"
              >
                <PlayIcon /> Re-run the walkthrough
              </button>
            )}
            <button
              onClick={onClose}
              className="rounded-xl bg-seed-900 px-4 py-2.5 text-[18px] font-semibold text-white hover:bg-seed-700"
            >
              Got it — explore
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}

function PlayIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className={`relative px-3 py-2.5 text-[18px] font-medium transition ${
        active ? "text-seed-900" : "text-seed-500 hover:text-seed-700"
      }`}
    >
      {children}
      {active && (
        <span className="absolute inset-x-2 -bottom-px h-0.5 rounded-full bg-melon-500" />
      )}
    </button>
  );
}

const CONCEPTS: {
  emoji: string;
  title: string;
  short: string;
  before: { label: string; lines: string[] };
  after: { label: string; lines: string[] };
}[] = [
  {
    emoji: "👨‍👩‍👧",
    title: "Family service access first",
    short:
      "Every cancellation is a family losing access to a visit they're authorized for. Recovered visits = families served.",
    before: {
      label: "Without Watermelon",
      lines: [
        "Family cancels Tuesday's visit.",
        "Opening disappears from the schedule.",
        "Family loses access to the service they're authorized for.",
      ],
    },
    after: {
      label: "With Watermelon",
      lines: [
        "Opening stays in the Visit Recovery Queue.",
        "Eligible family sees an offer in 2 minutes.",
        "Family confirms, visit happens, service delivered.",
      ],
    },
  },
  {
    emoji: "📉",
    title: "Service capacity expires monthly",
    short:
      "Monthly service capacity resets at month-end. Missed visits today become permanently lost service hours tomorrow.",
    before: {
      label: "Without Watermelon",
      lines: [
        "5h/mo of OT — 2h delivered, 1h cancelled, 2h booked.",
        "Coordinator doesn't see the 1h hole in the month's capacity.",
        "Month ends. That hour is gone — family loses care, organization loses revenue.",
      ],
    },
    after: {
      label: "With Watermelon",
      lines: [
        "Capacity gaps surface on the dashboard immediately.",
        "These families jump to the top of recovery matching.",
        "Cancellation gets re-delivered before the month closes.",
      ],
    },
  },
  {
    emoji: "🪑",
    title: "Open provider capacity",
    short:
      "A provider cancellation isn't lost — it's freed time another family needs.",
    before: {
      label: "Without Watermelon",
      lines: [
        "Provider out Thursday afternoon.",
        "Three families still need visits this month — nobody knows.",
        "The hour goes undelivered. Schedule looks lighter.",
      ],
    },
    after: {
      label: "With Watermelon",
      lines: [
        "The hour publishes to the Visit Recovery Queue automatically.",
        "Eligible families ranked by urgency and travel.",
        "First confirmation books the visit.",
      ],
    },
  },
  {
    emoji: "🎯",
    title: "Best-fit family matching",
    short:
      "Watermelon matches openings to the right family — not just any family.",
    before: {
      label: "Without Watermelon",
      lines: [
        "Coordinator calls families in alphabetical order.",
        "Skips those who 'probably won't say yes'.",
        "First-fit, not best-fit.",
      ],
    },
    after: {
      label: "With Watermelon",
      lines: [
        "Ranked by expiring service hours × travel × family availability.",
        "Top candidates shown with confidence signals.",
        "Best-fit, faster, with one tap.",
      ],
    },
  },
  {
    emoji: "🚗",
    title: "Commute-aware scheduling",
    short:
      "We never suggest an opening the provider can't physically reach in time.",
    before: {
      label: "Without Watermelon",
      lines: [
        "Opening offered at 3:30 in Carmel Valley.",
        "Provider's prior visit ends 3:00 in OB.",
        "Provider is 25 min late. Family frustrated.",
      ],
    },
    after: {
      label: "With Watermelon",
      lines: [
        "Drive computed from prior visit's location.",
        "Opening is auto-filtered out — never offered.",
        "Reachable matches surfaced instead, with slack-time shown.",
      ],
    },
  },
  {
    emoji: "💬",
    title: "Smart Family Offers",
    short:
      "Two-way text loop replaces 20 minutes of phone tag per cancellation.",
    before: {
      label: "Without Watermelon",
      lines: [
        "Coordinator calls 4 families one at a time.",
        "Voicemail × 3, one busy line.",
        "Opening still empty an hour later.",
      ],
    },
    after: {
      label: "With Watermelon",
      lines: [
        "Personalized offers go to every eligible family at once.",
        "First confirmation locks the opening; others get an automatic 'already filled' note.",
        "Reminder text fires 1 hour before the visit.",
      ],
    },
  },
];

function ConceptsView() {
  return (
    <div className="grid grid-cols-1 gap-3 sm:gap-4 md:grid-cols-2">
      {CONCEPTS.map((c) => (
        <article
          key={c.title}
          className="overflow-hidden rounded-2xl border border-seed-200 bg-white"
        >
          <div className="border-b border-seed-100 p-4">
            <div className="flex items-start gap-3">
              <span className="text-2xl leading-none" aria-hidden>
                {c.emoji}
              </span>
              <div>
                <h3 className="text-[19px] font-semibold tracking-tight text-seed-900">
                  {c.title}
                </h3>
                <p className="mt-1 text-[17px] leading-snug text-seed-600">
                  {c.short}
                </p>
              </div>
            </div>
          </div>
          <div className="grid grid-cols-1 divide-y divide-seed-100 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <BeforeAfter side="before" data={c.before} />
            <BeforeAfter side="after" data={c.after} />
          </div>
        </article>
      ))}
    </div>
  );
}

function BeforeAfter({
  side,
  data,
}: {
  side: "before" | "after";
  data: { label: string; lines: string[] };
}) {
  const isAfter = side === "after";
  return (
    <div className={`p-4 ${isAfter ? "bg-rind-50/40" : "bg-seed-50"}`}>
      <div
        className={`mb-2 inline-flex items-center gap-1.5 text-[15px] font-semibold uppercase tracking-wider ${
          isAfter ? "text-rind-700" : "text-seed-500"
        }`}
      >
        {isAfter ? (
          <>
            <span>✓</span> {data.label}
          </>
        ) : (
          <>
            <span>—</span> {data.label}
          </>
        )}
      </div>
      <ul className="space-y-1.5 text-[17px] leading-snug text-seed-700">
        {data.lines.map((l, i) => (
          <li key={i} className="flex gap-1.5">
            <span className={`mt-1.5 h-1 w-1 shrink-0 rounded-full ${isAfter ? "bg-rind-500" : "bg-seed-400"}`} />
            <span>{l}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
