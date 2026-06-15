"use client";

import { useEffect, useLayoutEffect, useState, useCallback, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";

interface Step {
  anchor: string; // data-tour="..." selector
  route?: string; // navigate to this route first if present
  title: string;
  body: string;
  // Optional sample SMS bubble rendered below the body — used to show
  // real product copy on dispatch / messaging steps.
  sample?: { label: string; text: string };
  preferred?: "top" | "bottom" | "right" | "left";
}

const STEPS: Step[] = [
  {
    anchor: "headline-kpis",
    route: "/",
    title: "Service & Revenue Recovery, at a glance",
    body:
      "Four metrics every morning: authorized service hours still recoverable this month, openings ready to confirm, what's at risk before month-end, and what was lost last month.",
    preferred: "bottom",
  },
  {
    anchor: "hours-at-risk",
    route: "/",
    title: "Service hours at risk",
    body:
      "Families whose monthly service capacity hasn't been fully delivered or scheduled yet — those hours reset to zero at month end. Watermelon surfaces them first so visits still happen.",
    preferred: "left",
  },
  {
    anchor: "marketplace-preview",
    route: "/",
    title: "Open provider capacity",
    body:
      "A cancellation frees provider time. Watermelon publishes the opening to the Visit Recovery Queue immediately so we can match a family who still needs a visit this month.",
    preferred: "top",
  },
  {
    anchor: "utilization",
    route: "/",
    title: "Provider utilization",
    body:
      "Track how each provider is tracking against their weekly target — recover capacity before week's end.",
    preferred: "left",
  },
  {
    anchor: "today-schedule",
    route: "/schedule",
    title: "Live weekly schedule",
    body:
      "Every visit for the week with drive-time math between visits. Cancellations and openings are flagged inline so nothing slips through.",
    preferred: "top",
  },
  {
    anchor: "open-marketplace-cta",
    route: "/",
    title: "The Visit Recovery Queue",
    body:
      "Where cancellations become recovered visits. Click to see ranked families with commute-aware matching.",
    preferred: "bottom",
  },
  {
    anchor: "mp-first-slot",
    route: "/marketplace",
    title: "Every opening, every eligible family",
    body:
      "For each open provider hour, Watermelon ranks the families who could realistically take it — scored on urgency, family availability, and drive time.",
    preferred: "bottom",
  },
  {
    anchor: "mp-commute",
    title: "Commute-aware scheduling",
    body:
      "If the provider has a prior visit, we compute the drive from there. If not, from the school base on Cass St. We won't suggest matches a provider can't reach in time.",
    preferred: "right",
  },
  {
    anchor: "mp-dispatch",
    title: "Smart Family Offer",
    body:
      "Auto-text every eligible family in one go. The first confirmed family books the opening — everyone else gets an automatic 'already filled' follow-up. That's the recovery loop.",
    sample: {
      label: "Sample family offer · HIPAA-safe",
      text:
        "Includ(Ed): A make-up appointment is available tomorrow at 3:00 PM.\nTap to view and claim: wmln.app/o/k7d2",
    },
    preferred: "left",
  },
];

export function Spotlight({
  onClose,
  onOpenHow,
}: {
  onClose: () => void;
  onOpenHow: () => void;
}) {
  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<DOMRect | null>(null);
  const [ready, setReady] = useState(false);
  const [tipSize, setTipSize] = useState<{ w: number; h: number }>({ w: 340, h: 220 });
  const tipRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  const step = STEPS[index];

  // Navigate to required route then wait for anchor to mount.
  //
  // IMPORTANT: only re-fire on `index` change, NOT on pathname. If pathname
  // is in the deps, this effect re-runs every time Next.js settles the new
  // route — racing with the useLayoutEffect below that has already found the
  // new anchor and set ready=true. Result was a stuck blurred overlay after
  // any cross-route step transition.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    setReady(false);
    setRect(null);
    if (step.route && pathname !== step.route) {
      router.push(step.route);
    }
  }, [index]);

  useLayoutEffect(() => {
    let raf = 0;
    let attempts = 0;
    const find = () => {
      const el = document.querySelector<HTMLElement>(`[data-tour="${step.anchor}"]`);
      if (el) {
        const r = el.getBoundingClientRect();
        setRect(r);
        setReady(true);
        // Make sure the element is visible in viewport.
        if (r.top < 0 || r.bottom > window.innerHeight - 40) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          // Recompute after scroll
          setTimeout(() => {
            const r2 = el.getBoundingClientRect();
            setRect(r2);
          }, 320);
        }
      } else if (attempts++ < 50) {
        raf = requestAnimationFrame(find);
      } else {
        // Anchor not found — show centered tooltip
        setReady(true);
      }
    };
    raf = requestAnimationFrame(find);
    const onResize = () => find();
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [step.anchor, pathname]);

  const next = useCallback(() => {
    if (index < STEPS.length - 1) setIndex(index + 1);
    else onClose();
  }, [index, onClose]);

  const prev = useCallback(() => {
    if (index > 0) setIndex(index - 1);
  }, [index]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight" || e.key === "Enter") next();
      if (e.key === "ArrowLeft") prev();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, onClose]);

  // Measure the tooltip's actual rendered size so we can position
  // accurately — content can be taller than the initial 220 estimate.
  useLayoutEffect(() => {
    if (!ready) return;
    const el = tipRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width && r.height && (r.width !== tipSize.w || r.height !== tipSize.h)) {
      setTipSize({ w: r.width, h: r.height });
    }
  }, [ready, index, rect, tipSize.w, tipSize.h]);

  if (!ready) {
    return (
      <div className="fixed inset-0 z-40 bg-seed-900/30 backdrop-blur-[1px]" aria-hidden />
    );
  }

  // Compute tooltip position with viewport-aware fallbacks.
  // Uses MEASURED tooltip size so tall content (multi-line bodies,
  // progress dots, footer buttons) is never clipped.
  const PAD = 8;
  const MARGIN = 12; // viewport edge padding
  const tipWidth = tipSize.w || 340;
  const tipHeight = tipSize.h || 220;
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;

  // Clamp into viewport with margin
  const clamp = (val: number, min: number, max: number) =>
    Math.max(min, Math.min(max, val));
  const maxLeft = vw - tipWidth - MARGIN;
  const maxTop = vh - tipHeight - MARGIN;

  // Default: center-of-viewport (used when there's no anchor)
  let tipLeft = (vw - tipWidth) / 2;
  let tipTop = (vh - tipHeight) / 2;

  if (rect) {
    const placement = step.preferred ?? "bottom";

    // Track room above / below / left / right of the anchor
    const roomBelow = vh - rect.bottom - PAD;
    const roomAbove = rect.top - PAD;
    const roomRight = vw - rect.right - PAD;
    const roomLeft = rect.left - PAD;

    // Tooltip needs roughly tipHeight + MARGIN of room
    const needsV = tipHeight + MARGIN;
    const needsH = tipWidth + MARGIN;

    if (placement === "bottom" || placement === "top") {
      // Center horizontally to anchor, clamped to viewport
      tipLeft = clamp(
        rect.left + rect.width / 2 - tipWidth / 2,
        MARGIN,
        maxLeft,
      );
      if (placement === "bottom" && roomBelow >= needsV) {
        tipTop = rect.bottom + PAD;
      } else if (roomAbove >= needsV) {
        tipTop = rect.top - PAD - tipHeight;
      } else if (roomBelow >= needsV) {
        tipTop = rect.bottom + PAD;
      } else {
        // Anchor too tall for above/below — dock to side or corner
        if (roomRight >= needsH) {
          tipLeft = clamp(rect.right + PAD, MARGIN, maxLeft);
          tipTop = clamp(rect.top, MARGIN, maxTop);
        } else if (roomLeft >= needsH) {
          tipLeft = clamp(rect.left - PAD - tipWidth, MARGIN, maxLeft);
          tipTop = clamp(rect.top, MARGIN, maxTop);
        } else {
          // No good fit — dock top-right of viewport
          tipLeft = maxLeft;
          tipTop = MARGIN;
        }
      }
    } else {
      // left / right preference — vertical center to anchor, clamped
      tipTop = clamp(
        rect.top + rect.height / 2 - tipHeight / 2,
        MARGIN,
        maxTop,
      );
      if (placement === "right" && roomRight >= needsH) {
        tipLeft = rect.right + PAD;
      } else if (roomLeft >= needsH) {
        tipLeft = rect.left - PAD - tipWidth;
      } else if (roomBelow >= needsV) {
        tipLeft = clamp(rect.left, MARGIN, maxLeft);
        tipTop = clamp(rect.bottom + PAD, MARGIN, maxTop);
      } else if (roomAbove >= needsV) {
        tipLeft = clamp(rect.left, MARGIN, maxLeft);
        tipTop = clamp(rect.top - PAD - tipHeight, MARGIN, maxTop);
      } else {
        // Dock top-right
        tipLeft = maxLeft;
        tipTop = MARGIN;
      }
    }

    // Final hard clamp — never let the tooltip go off-screen.
    tipLeft = clamp(tipLeft, MARGIN, maxLeft);
    tipTop = clamp(tipTop, MARGIN, maxTop);
  } else {
    tipLeft = clamp(tipLeft, MARGIN, maxLeft);
    tipTop = clamp(tipTop, MARGIN, maxTop);
  }

  // Spotlight cutout via SVG mask
  const ringR = 10;
  const cutout =
    rect && {
      x: rect.left - 8,
      y: rect.top - 8,
      w: rect.width + 16,
      h: rect.height + 16,
    };

  return (
    <div className="fixed inset-0 z-40" aria-modal="true" role="dialog">
      {/* Backdrop with cutout */}
      <svg className="absolute inset-0 h-full w-full" aria-hidden>
        <defs>
          <mask id="spot-mask">
            <rect x="0" y="0" width="100%" height="100%" fill="white" />
            {cutout && (
              <rect
                x={cutout.x}
                y={cutout.y}
                width={cutout.w}
                height={cutout.h}
                rx={ringR}
                ry={ringR}
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          x="0"
          y="0"
          width="100%"
          height="100%"
          fill="rgba(15, 16, 20, 0.55)"
          mask="url(#spot-mask)"
        />
        {cutout && (
          <rect
            x={cutout.x}
            y={cutout.y}
            width={cutout.w}
            height={cutout.h}
            rx={ringR}
            ry={ringR}
            fill="none"
            stroke="rgba(239, 68, 88, 0.9)"
            strokeWidth="2"
            className="pointer-events-none"
          />
        )}
      </svg>

      {/* Tooltip */}
      <div
        ref={tipRef}
        className="absolute flex w-[340px] flex-col rounded-2xl bg-white p-5 shadow-lift ring-1 ring-seed-200"
        style={{
          left: tipLeft,
          top: tipTop,
          maxHeight: `calc(100vh - 24px)`,
        }}
      >
        {/* Header — pinned */}
        <div className="flex shrink-0 items-center justify-between">
          <div className="inline-flex items-center gap-1.5 text-[15.5px] font-semibold uppercase tracking-wider text-melon-600">
            <span className="h-1.5 w-1.5 rounded-full bg-melon-500" />
            Step {index + 1} of {STEPS.length}
          </div>
          <button
            onClick={onClose}
            aria-label="Skip tour"
            className="rounded-lg p-1 text-seed-500 hover:bg-seed-100"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>
        </div>

        {/* Body — scrolls if content + sample exceeds available height */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          <h3 className="mt-2 text-[20px] font-semibold tracking-tight text-seed-900">
            {step.title}
          </h3>
          <p className="mt-1.5 text-[18px] leading-relaxed text-seed-600">{step.body}</p>
          {step.sample && (
            <div className="mt-3 rounded-xl bg-seed-50 p-3">
              <div className="mb-1.5 text-[15px] font-semibold uppercase tracking-wider text-seed-500">
                {step.sample.label}
              </div>
              <div className="rounded-2xl rounded-bl-md bg-seed-900 px-3 py-2 text-[17px] leading-snug text-white">
                {step.sample.text}
              </div>
            </div>
          )}
        </div>

        {/* Progress dots — pinned */}
        <div className="mt-4 flex shrink-0 items-center gap-1.5">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`h-1 rounded-full ${
                i === index ? "w-6 bg-melon-500" : i < index ? "w-3 bg-melon-200" : "w-3 bg-seed-200"
              }`}
            />
          ))}
        </div>

        <div className="mt-4 flex shrink-0 items-center justify-between gap-2">
          <button
            onClick={onOpenHow}
            className="text-[17px] font-medium text-seed-500 hover:text-seed-700"
          >
            See full overview
          </button>
          <div className="flex gap-2">
            <button
              onClick={prev}
              disabled={index === 0}
              className="rounded-lg px-3 py-2 text-[17.5px] font-medium text-seed-600 hover:bg-seed-100 disabled:opacity-40"
            >
              Back
            </button>
            <button
              onClick={next}
              className="rounded-lg bg-melon-500 px-3.5 py-2 text-[17.5px] font-semibold text-white hover:bg-melon-600"
            >
              {index === STEPS.length - 1 ? "Done" : "Next →"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
