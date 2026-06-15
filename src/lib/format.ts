// Tiny formatting helpers (TZ-stable for SD pacific, no live clock).
import type { CSSProperties } from "react";

export function fmtTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

export function fmtWeekdayShort(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { weekday: "short" });
}

export function fmtWeekdayLong(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { weekday: "long" });
}

export function fmtMonthDay(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function fmtCurrency(n: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(n);
}

export function fmtPhone(p: string): string {
  return p;
}

export function relativeFromNow(iso: string, now: Date = new Date()): string {
  const target = new Date(iso).getTime();
  const diff = target - now.getTime();
  const min = Math.round(diff / 60_000);
  if (Math.abs(min) < 1) return "just now";
  if (min > 0 && min < 60) return `in ${min} min`;
  if (min < 0 && min > -60) return `${-min} min ago`;
  const hr = Math.round(min / 60);
  if (Math.abs(hr) < 24) return hr > 0 ? `in ${hr}h` : `${-hr}h ago`;
  const day = Math.round(hr / 24);
  return day > 0 ? `in ${day}d` : `${-day}d ago`;
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

export function avatarStyle(hue: number): CSSProperties {
  return {
    background: `linear-gradient(135deg, hsl(${hue} 70% 88%) 0%, hsl(${(hue + 25) % 360} 65% 75%) 100%)`,
    color: `hsl(${hue} 35% 28%)`,
  };
}
