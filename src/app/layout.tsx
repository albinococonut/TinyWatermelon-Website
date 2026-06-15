import type { Metadata, Viewport } from "next";
import { Fraunces, Inter } from "next/font/google";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

// Editorial serif for page titles + hero headings.
// Optical sizing + soft, slightly geometric character → premium feel.
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz", "SOFT"],
});

// Variable sans for body type. Workhorse.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Watermelon — Visit Recovery Tool",
  description:
    "Visit recovery and service coordination platform for pediatric provider organizations.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#a83e3a",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable}`}>
      <body className="min-h-screen bg-seed-50 font-sans text-seed-900 antialiased">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
