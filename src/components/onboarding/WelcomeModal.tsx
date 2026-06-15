"use client";

export function WelcomeModal({
  onClose,
  onTour,
  onHow,
}: {
  onClose: () => void;
  onTour: () => void;
  onHow: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-seed-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to Watermelon"
    >
      <div className="relative w-full max-w-lg overflow-hidden rounded-3xl bg-white shadow-lift">
        <div className="bg-welcome-header relative p-7 pb-6">
          <button
            onClick={onClose}
            className="absolute right-4 top-4 rounded-lg p-1.5 text-seed-500 hover:bg-white/60 hover:text-seed-700"
            aria-label="Close"
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M6 6l12 12M6 18L18 6" />
            </svg>
          </button>

          <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-[15.5px] font-semibold uppercase tracking-wider text-melon-700 shadow-card">
            <span className="live-dot h-1.5 w-1.5 rounded-full bg-melon-500" />
            Demo mode
          </div>
          <h2 className="font-display text-[30px] font-medium leading-tight tracking-tight text-seed-900">
            Welcome to Watermelon.
          </h2>
          <p className="mt-2 text-[19px] leading-relaxed text-seed-700">
            We help organizations recover authorized service hours that
            would otherwise be lost — keeping families served and
            providers fully booked. Take the 90-second tour, or jump into
            the live demo data.
          </p>
        </div>

        <div className="space-y-3 p-6 pt-2">
          <Bullet
            icon="🍉"
            title="Family service first"
            text="See which families are owed visits this month before their service capacity resets."
          />
          <Bullet
            icon="📍"
            title="Commute-aware matching"
            text="We won't suggest an opening the provider can't realistically reach in time."
          />
          <Bullet
            icon="💬"
            title="Smart Family Offers"
            text="Auto-text eligible families. The first confirmation books the opening."
          />
        </div>

        <div className="flex flex-col-reverse gap-2 border-t border-seed-100 bg-seed-50 px-6 py-4 sm:flex-row sm:justify-between">
          <button
            onClick={onHow}
            className="rounded-xl px-3 py-2.5 text-[18px] font-medium text-seed-700 hover:bg-white"
          >
            How does it work? →
          </button>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="rounded-xl px-3 py-2.5 text-[18px] font-medium text-seed-600 hover:bg-white"
            >
              Skip
            </button>
            <button
              onClick={onTour}
              className="rounded-xl bg-melon-500 px-4 py-2.5 text-[18px] font-semibold text-white shadow-card transition hover:bg-melon-600"
            >
              Take the tour
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Bullet({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-white px-3 py-2.5">
      <span className="text-xl leading-none" aria-hidden>
        {icon}
      </span>
      <div>
        <div className="text-[18px] font-semibold text-seed-900">{title}</div>
        <div className="mt-0.5 text-[17px] leading-snug text-seed-600">{text}</div>
      </div>
    </div>
  );
}
