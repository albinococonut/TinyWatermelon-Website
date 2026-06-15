"use client";

import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { WelcomeModal } from "./WelcomeModal";
import { HowItWorksModal } from "./HowItWorksModal";
import { Spotlight } from "./Spotlight";

type Mode = "closed" | "welcome" | "tour" | "how" | "demo";

interface OnboardingCtx {
  mode: Mode;
  open: (mode: Exclude<Mode, "closed">) => void;
  close: () => void;
}

const Ctx = createContext<OnboardingCtx | null>(null);

const SEEN_KEY = "watermelon-onboarding-seen-v1";

export function OnboardingProvider({ children }: { children: React.ReactNode }) {
  const [mode, setMode] = useState<Mode>("closed");

  useEffect(() => {
    const seen = typeof window !== "undefined" && window.localStorage.getItem(SEEN_KEY);
    if (!seen) {
      // Open welcome shortly after mount so the page paints first.
      const t = setTimeout(() => setMode("welcome"), 350);
      return () => clearTimeout(t);
    }
  }, []);

  const open = useCallback((m: Exclude<Mode, "closed">) => setMode(m), []);
  const close = useCallback(() => {
    setMode("closed");
    if (typeof window !== "undefined") window.localStorage.setItem(SEEN_KEY, "1");
  }, []);

  return (
    <Ctx.Provider value={{ mode, open, close }}>
      {children}
      {mode === "welcome" && (
        <WelcomeModal
          onClose={close}
          onTour={() => setMode("tour")}
          onHow={() => setMode("how")}
        />
      )}
      {mode === "tour" && <Spotlight onClose={close} onOpenHow={() => setMode("how")} />}
      {(mode === "how" || mode === "demo") && (
        <HowItWorksModal
          onClose={close}
          onStartTour={() => setMode("tour")}
          startTab={mode === "demo" ? "demo" : "concepts"}
        />
      )}
    </Ctx.Provider>
  );
}

export function useOnboarding(): OnboardingCtx {
  const v = useContext(Ctx);
  if (!v) throw new Error("useOnboarding must be inside OnboardingProvider");
  return v;
}
