"use client";

import { useOnboarding } from "./OnboardingProvider";

export function TourButton() {
  const { open } = useOnboarding();
  return (
    <button
      onClick={() => open("how")}
      className="fixed bottom-4 right-4 z-30 inline-flex items-center gap-2 rounded-full bg-seed-900 px-3.5 py-2.5 text-[17px] font-semibold text-white shadow-lift transition hover:bg-seed-700 md:bottom-6 md:right-6"
      data-tour="tour-button"
    >
      <span className="text-[18px] leading-none" aria-hidden>
        🍉
      </span>
      How Watermelon works
    </button>
  );
}
