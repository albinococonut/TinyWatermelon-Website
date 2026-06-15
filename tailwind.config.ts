import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        // Watermelon palette — actual watermelon flesh, luxury through restraint.
        // A proper coral-pink (warm, slightly muted to stay refined — never neon).
        melon: {
          50: "#fef2f3",   // soft blush
          100: "#fdddE1",
          200: "#fab7c1",
          300: "#f48c9c",
          400: "#ea6378",
          500: "#dd4a62",  // primary — warm watermelon flesh
          600: "#c1364e",
          700: "#9e2b40",
          800: "#7d2334",
          900: "#561624",
        },
        // Watermelon-rind green — fresh, leafy, slightly desaturated for luxury polish.
        rind: {
          50: "#f0f8f1",
          100: "#d8eedb",
          200: "#b1dcb8",
          300: "#82c489",
          400: "#5cad65",
          500: "#449151",  // primary — fresh rind green
          600: "#347342",
          700: "#2a5c37",
          800: "#22482d",
          900: "#173220",
        },
        // Cool soft grey neutrals — lets the pink + green watermelon palette pop.
        seed: {
          50: "#f6f7f9",   // body background — very light cool grey
          100: "#eef0f4",  // section backgrounds
          200: "#dee1e7",  // borders, dividers
          300: "#c1c6d0",  // muted text, disabled state
          400: "#8d94a2",
          500: "#5d6575",
          600: "#444b5a",
          700: "#363c48",
          800: "#22262e",
          900: "#151820",  // primary text — cool near-black
        },
        // Optional editorial gold accent — used VERY sparingly (e.g. highlight badges)
        gold: {
          50: "#faf3e3",
          100: "#f0dfb0",
          400: "#c89a3f",
          500: "#a87f2c",
          700: "#765a1f",
        },
      },
      fontFamily: {
        // Body — Inter (variable, clean, sized down by next/font in layout.tsx)
        sans: [
          "var(--font-inter)",
          "ui-sans-serif",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
        // Display — Fraunces (variable serif, used on page titles + hero headings)
        serif: [
          "var(--font-fraunces)",
          "ui-serif",
          "Georgia",
          "Cambria",
          "Times New Roman",
          "serif",
        ],
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.25s ease-out forwards",
      },
      borderRadius: {
        // Tighter radii on data surfaces for editorial precision.
        // Soft pieces (hero bands, modals) still get xl/2xl.
        xl: "10px",
        "2xl": "14px",
        "3xl": "22px",
      },
      boxShadow: {
        // Cool neutral shadows tuned for the light grey background.
        card: "0 1px 2px rgba(20, 24, 40, 0.04), 0 1px 3px rgba(20, 24, 40, 0.06)",
        lift: "0 6px 24px rgba(20, 24, 40, 0.08), 0 2px 8px rgba(20, 24, 40, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
