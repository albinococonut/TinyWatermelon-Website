"use client";

import { useState } from "react";

// A scripted 4-step interactive walkthrough — no real DB writes.
// It tells the recovery story in self-contained UI so the modal works
// even before the user has explored the live app.

type Step = 0 | 1 | 2 | 3;

export function CancellationDemo() {
  const [step, setStep] = useState<Step>(0);

  return (
    <div className="space-y-5">
      {/* Step header / progress */}
      <div className="flex items-center justify-between">
        <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
          A real recovery loop, in 60 seconds
        </div>
        <div className="flex items-center gap-1.5">
          {[0, 1, 2, 3].map((i) => (
            <button
              key={i}
              onClick={() => setStep(i as Step)}
              aria-label={`Go to step ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === step
                  ? "w-8 bg-melon-500"
                  : i < step
                    ? "w-3 bg-melon-200"
                    : "w-3 bg-seed-200"
              }`}
            />
          ))}
        </div>
      </div>

      {/* Stage */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-5">
        {/* Left: explanation */}
        <div className="lg:col-span-2">
          <Pill step={step} />
          <h3 className="mt-3 text-[22px] font-semibold tracking-tight text-seed-900">
            {COPY[step].title}
          </h3>
          <p className="mt-2 text-[18px] leading-relaxed text-seed-600">
            {COPY[step].body}
          </p>

          <div className="mt-4 rounded-2xl bg-melon-50/60 p-3 text-[17px] text-melon-800">
            <div className="text-[15px] font-semibold uppercase tracking-wider text-melon-700">
              {COPY[step].metricLabel}
            </div>
            <div className="mt-0.5 text-[19px] font-semibold">
              {COPY[step].metric}
            </div>
          </div>

          <div className="mt-5 flex gap-2">
            <button
              onClick={() => setStep((Math.max(0, step - 1) as Step))}
              disabled={step === 0}
              className="rounded-xl px-3 py-2 text-[17.5px] font-medium text-seed-700 hover:bg-seed-100 disabled:opacity-40"
            >
              Back
            </button>
            <button
              onClick={() => setStep((Math.min(3, step + 1) as Step))}
              disabled={step === 3}
              className="rounded-xl bg-melon-500 px-4 py-2 text-[17.5px] font-semibold text-white hover:bg-melon-600 disabled:opacity-50"
            >
              {step === 3 ? "Loop complete ✓" : "Next →"}
            </button>
            {step === 3 && (
              <button
                onClick={() => setStep(0)}
                className="rounded-xl px-3 py-2 text-[17.5px] font-medium text-seed-700 hover:bg-seed-100"
              >
                Replay
              </button>
            )}
          </div>
        </div>

        {/* Right: stage UI */}
        <div className="rounded-2xl border border-seed-200 bg-seed-50 p-3 lg:col-span-3">
          <Stage step={step} />
        </div>
      </div>
    </div>
  );
}

const COPY: Record<
  Step,
  { title: string; body: string; metricLabel: string; metric: string; stage: string }
> = {
  0: {
    title: "8:42am — A family cancels",
    body: "Lily's mom texts that she's sick. Without Watermelon, that authorized visit is gone for the month. Watermelon flags the cancellation, frees the provider's time, and starts matching.",
    metricLabel: "At risk",
    metric: "1 visit · 45 min · ≈ $185 of service",
    stage: "cancel",
  },
  1: {
    title: "8:42am — Opening enters the Visit Recovery Queue",
    body: "The freed hour is now visible operationally. Aislinn's afternoon is open at 2:30pm in Pacific Beach. The system computes commute from her prior visit at the school base.",
    metricLabel: "Recoverable",
    metric: "45 min of OT · school-base commute",
    stage: "open",
  },
  2: {
    title: "8:43am — Ranked families appear",
    body: "Watermelon scores eligible families by remaining monthly service capacity, travel time, and family availability. The top three are surfaced — best-fit, not first-fit.",
    metricLabel: "Top family",
    metric: "Mateo A. · 8min drive · 2.5h available in OT",
    stage: "rank",
  },
  3: {
    title: "8:45am — Family confirms via SMS",
    body: "Mateo's mom replies 'YES'. The opening auto-confirms, a calendar invite goes out, and the recovered visit lands on the dashboard.",
    metricLabel: "Recovered",
    metric: "1 visit · ≈ $185 · 3 minutes end-to-end",
    stage: "recovered",
  },
};

function Pill({ step }: { step: Step }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[15.5px] font-semibold uppercase tracking-wider text-melon-700 ring-1 ring-melon-100">
      <span className="live-dot h-1.5 w-1.5 rounded-full bg-melon-500" />
      Step {step + 1} of 4
    </span>
  );
}

function Stage({ step }: { step: Step }) {
  return (
    <div className="space-y-2.5">
      {/* Cancellation card */}
      <StageRow
        active={step >= 0}
        emphasis={step === 0}
        kind="cancel"
        title="Lily C. · OT with Aislinn"
        time="Today · 2:30pm — 45 min · Pacific Beach"
        right={
          step === 0 ? (
            <span className="rounded-md bg-amber-50 px-2 py-1 text-[15.5px] font-semibold text-amber-700">
              ← Cancelled (child sick)
            </span>
          ) : (
            <span className="rounded-md bg-melon-50 px-2 py-1 text-[15.5px] font-semibold text-melon-700">
              In recovery queue
            </span>
          )
        }
      />

      {/* Open marketplace slot — appears at step >=1 */}
      {step >= 1 && (
        <div className="rounded-2xl bg-white p-3 ring-1 ring-melon-200">
          <div className="flex items-center justify-between">
            <div className="text-[15.5px] font-semibold uppercase tracking-wider text-melon-700">
              Opening in Visit Recovery Queue
            </div>
            <div className="text-[15.5px] text-seed-500">
              Commute: from school · 6 min · light
            </div>
          </div>
          <div className="mt-2 text-[18px] font-medium text-seed-900">
            Aislinn M. · OT · 2:30–3:15pm
          </div>
          <div className="text-[16.5px] text-seed-500">Pacific Beach</div>
        </div>
      )}

      {/* Candidate list — appears at step >=2 */}
      {step >= 2 && (
        <div className="rounded-2xl bg-white p-3 ring-1 ring-seed-200">
          <div className="mb-2 flex items-center justify-between">
            <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
              Ranked families
            </div>
            <span className="text-[15.5px] text-seed-500">3 reachable</span>
          </div>
          <ul className="space-y-2">
            <Candidate
              rank={1}
              highlight={step >= 2}
              accepted={step === 3}
              name="Mateo A."
              meta="2.5h available in OT · 22d to month end · Pacific Beach"
              drive="8 min · 1.2 mi"
              avail="In window"
              score={92}
            />
            <Candidate
              rank={2}
              name="Henry P."
              meta="1.5h available in OT · 18d to month end · Pacific Beach"
              drive="4 min · 0.6 mi"
              avail="Needs confirm"
              score={78}
            />
            <Candidate
              rank={3}
              name="Maya K."
              meta="2h available in OT · 5d to month end · Pacific Beach"
              drive="11 min · 1.8 mi"
              avail="In window"
              score={71}
              warn="Heavy traffic — leave buffer"
            />
          </ul>
        </div>
      )}

      {/* SMS exchange + recovered — appears at step 3 */}
      {step >= 3 && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <div className="rounded-2xl bg-white p-3 ring-1 ring-seed-200">
            <div className="flex items-center justify-between">
              <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
                SMS · family (PHI-free)
              </div>
              <span className="rounded-md bg-rind-50 px-1.5 py-0.5 text-[14px] font-semibold text-rind-700">
                HIPAA-safe
              </span>
            </div>
            <div className="mt-2 space-y-1.5">
              <Bubble out>
                Includ(Ed): A make-up appointment is available tomorrow at 3:00 PM.
                {"\n"}Tap to view and claim: wmln.app/o/k7d2
              </Bubble>
              <Bubble>Just claimed it!</Bubble>
              <Bubble out>
                Includ(Ed): Confirmed! We'll send a reminder 1 hour before the visit.
              </Bubble>
            </div>
            <p className="mt-2 text-[15px] text-seed-500">
              No child name, discipline, provider name, or address in the SMS — all visit details revealed only after the family authenticates via the link.
            </p>
          </div>
          <div className="flex flex-col gap-2.5">
            <div className="rounded-2xl bg-rind-50 p-3 ring-1 ring-rind-200">
              <div className="text-[15.5px] font-semibold uppercase tracking-wider text-rind-700">
                Recovered
              </div>
              <div className="mt-1 text-2xl font-semibold text-rind-700">$185</div>
              <div className="text-[16.5px] text-rind-700/80">
                Mateo A. · OT 2:30pm · auto-confirmed
              </div>
            </div>
            <div className="rounded-2xl bg-white p-3 ring-1 ring-seed-200">
              <div className="text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
                Loop time
              </div>
              <div className="mt-1 text-[19px] font-semibold text-seed-900">
                ~3 minutes
              </div>
              <div className="text-[16.5px] text-seed-500">
                Cancellation → ranked families → confirmed visit
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function StageRow({
  active,
  emphasis,
  kind,
  title,
  time,
  right,
}: {
  active: boolean;
  emphasis: boolean;
  kind: "cancel";
  title: string;
  time: string;
  right: React.ReactNode;
}) {
  return (
    <div
      className={`flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 transition ${
        emphasis ? "ring-melon-300" : "ring-seed-200"
      } ${active ? "opacity-100" : "opacity-40"}`}
    >
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-amber-600">
        ⚠
      </span>
      <div className="min-w-0 flex-1">
        <div className="truncate text-[18px] font-semibold text-seed-900">
          {title}
        </div>
        <div className="text-[16.5px] text-seed-500">{time}</div>
      </div>
      {right}
    </div>
  );
}

function Candidate({
  rank,
  highlight,
  accepted,
  name,
  meta,
  drive,
  avail,
  score,
  warn,
}: {
  rank: number;
  highlight?: boolean;
  accepted?: boolean;
  name: string;
  meta: string;
  drive: string;
  avail: string;
  score: number;
  warn?: string;
}) {
  return (
    <li
      className={`rounded-xl border p-2.5 transition ${
        accepted
          ? "border-rind-300 bg-rind-50"
          : highlight && rank === 1
            ? "border-melon-200 bg-melon-50/40"
            : "border-seed-200 bg-white"
      }`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-md bg-seed-100 text-[15px] font-semibold text-seed-700">
          {rank}
        </span>
        <span className="text-[17.5px] font-semibold text-seed-900">{name}</span>
        {accepted && (
          <span className="rounded-md bg-rind-100 px-1.5 py-0.5 text-[15px] font-semibold text-rind-800">
            ✓ Accepted
          </span>
        )}
        {!accepted && avail === "In window" && (
          <span className="rounded-md bg-rind-50 px-1.5 py-0.5 text-[15px] font-semibold text-rind-700">
            In parent window
          </span>
        )}
        {!accepted && avail !== "In window" && (
          <span className="rounded-md bg-amber-50 px-1.5 py-0.5 text-[15px] font-semibold text-amber-700">
            Needs confirmation
          </span>
        )}
        <span className="ml-auto rounded-md bg-melon-50 px-1.5 py-0.5 text-[15px] font-semibold text-melon-700">
          Score {score}
        </span>
      </div>
      <div className="mt-1 text-[16.5px] text-seed-500">{meta}</div>
      <div className="mt-1 text-[16px] text-seed-600">🚗 {drive}</div>
      {warn && (
        <div className="mt-1 text-[15.5px] text-amber-700">⚠ {warn}</div>
      )}
    </li>
  );
}

function Bubble({
  out,
  children,
}: {
  out?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`flex ${out ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[90%] whitespace-pre-line rounded-2xl px-3 py-2 text-[17px] leading-snug ${
          out
            ? "rounded-br-md bg-seed-900 text-white"
            : "rounded-bl-md bg-melon-50 text-seed-900 ring-1 ring-melon-100"
        }`}
      >
        {children}
      </div>
    </div>
  );
}
