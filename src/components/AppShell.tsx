"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { OnboardingProvider } from "./onboarding/OnboardingProvider";
import { TourButton } from "./onboarding/TourButton";

const nav = [
  { href: "/", label: "Visit Recovery Dashboard", icon: DashIcon },
  { href: "/marketplace", label: "Visit Recovery Queue", icon: MarketIcon, badgeKey: "marketplace" },
  { href: "/schedule", label: "Schedule", icon: CalendarIcon },
  { href: "/therapists", label: "Providers", icon: TeamIcon },
  { href: "/children", label: "Families & Children", icon: ChildIcon },
  { href: "/messages", label: "Family Messages", icon: ChatIcon },
  { href: "/me", label: "Provider Day View", icon: PhoneIcon },
  { href: "/settings", label: "Settings", icon: GearIcon },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  return (
    <OnboardingProvider>
    <div className="flex min-h-screen flex-col md:flex-row">
      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-seed-200 bg-white px-4 py-3 md:hidden">
        <Link href="/" className="flex items-center" aria-label="Watermelon home">
          <img
            src="/watermelon-logo.png"
            alt="Watermelon · Therapy Scheduler"
            className="h-9 w-auto"
          />
        </Link>
        <button
          onClick={() => setOpen(!open)}
          aria-label="Toggle menu"
          className="rounded-lg p-2 text-seed-700 hover:bg-seed-100"
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            {open ? (
              <path d="M6 6l12 12M6 18L18 6" />
            ) : (
              <path d="M4 7h16M4 12h16M4 17h16" />
            )}
          </svg>
        </button>
      </header>

      {/* Sidebar */}
      <aside
        className={`${
          open ? "block" : "hidden"
        } border-b border-seed-200 bg-white md:sticky md:top-0 md:block md:h-screen md:w-64 md:shrink-0 md:border-b-0 md:border-r`}
      >
        <div className="hidden flex-col items-start gap-1 px-6 py-5 md:flex">
          <img
            src="/watermelon-logo.png"
            alt="Watermelon · Therapy Scheduler"
            className="h-16 w-auto"
          />
          <div className="text-xs text-seed-500">Visit Recovery Tool</div>
        </div>

        <nav className="px-3 pb-4 md:pb-0">
          {nav.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setOpen(false)}
                className={`mt-1 flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-melon-50 text-melon-700"
                    : "text-seed-700 hover:bg-seed-100"
                }`}
              >
                <Icon className={`h-[18px] w-[18px] ${active ? "text-melon-500" : "text-seed-500"}`} />
                <span className="flex-1">{item.label}</span>
                {item.label === "Visit Recovery Queue" && (
                  <span className="flex items-center gap-1.5 text-[14.5px] font-semibold uppercase tracking-wider text-melon-600">
                    <span className="live-dot h-1.5 w-1.5 rounded-full bg-melon-500" /> Live
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="hidden border-t border-seed-100 px-6 py-4 md:block">
          <div className="rounded-xl bg-seed-50 p-3">
            <div className="flex items-center gap-2 text-[15.5px] font-semibold uppercase tracking-wider text-seed-500">
              <span className="h-1.5 w-1.5 rounded-full bg-rind-500" /> Demo Mode
            </div>
            <p className="mt-1 text-xs text-seed-600">
              Simulated Includ(Ed) providers & San Diego addresses. No real PHI.
            </p>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1">{children}</main>
      <TourButton />
    </div>
    </OnboardingProvider>
  );
}

function DashIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M3 12l9-8 9 8" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5 10v10h14V10" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
function MarketIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M3 6h18l-1.5 9h-15z" strokeLinejoin="round" />
      <circle cx="9" cy="20" r="1.3" />
      <circle cx="17" cy="20" r="1.3" />
    </svg>
  );
}
function CalendarIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="3.5" y="5" width="17" height="15" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" strokeLinecap="round" />
    </svg>
  );
}
function TeamIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="9" cy="9" r="3" />
      <circle cx="17" cy="11" r="2.2" />
      <path d="M3 19c.8-3 3.2-4.5 6-4.5s5.2 1.5 6 4.5" strokeLinecap="round" />
      <path d="M15 19c.5-2 2-3 4-3" strokeLinecap="round" />
    </svg>
  );
}
function ChildIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="8" r="3" />
      <path d="M5 20c1-4 4-6 7-6s6 2 7 6" strokeLinecap="round" />
    </svg>
  );
}
function ChatIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <path d="M4 6.5A2.5 2.5 0 0 1 6.5 4h11A2.5 2.5 0 0 1 20 6.5v8a2.5 2.5 0 0 1-2.5 2.5H10l-4 3v-3H6.5A2.5 2.5 0 0 1 4 14.5v-8z" strokeLinejoin="round" />
    </svg>
  );
}
function PhoneIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 18h2" strokeLinecap="round" />
    </svg>
  );
}
function GearIcon({ className = "" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
      <circle cx="12" cy="12" r="3" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1" strokeLinecap="round" />
    </svg>
  );
}
