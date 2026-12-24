import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class", '[data-theme="night"]'],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      // ─── PulseFlow design tokens ───────────────────────────────────────────
      colors: {
        canvas:    "var(--pf-canvas)",
        surface:   "var(--pf-surface)",
        ink:       "var(--pf-ink)",
        ink2:      "var(--pf-ink2)",     // secondary text
        action:    "var(--pf-action)",
        "action-fg": "var(--pf-action-fg)",
        urgent:    "var(--pf-urgent)",
        emergency: "var(--pf-emergency)",
        line:      "var(--pf-line)",
        success:   "var(--pf-success)",
      },
      fontFamily: {
        sans: [
          "Noto Sans",
          "Noto Sans Gujarati",
          "Noto Sans Devanagari",
          "system-ui",
          "sans-serif",
        ],
      },
      fontSize: {
        // Minimum 16px body text as per blueprint
        base: ["16px", { lineHeight: "1.6" }],
        sm:   ["14px", { lineHeight: "1.5" }],
        xs:   ["13px", { lineHeight: "1.5" }],
        lg:   ["18px", { lineHeight: "1.5" }],
        xl:   ["20px", { lineHeight: "1.4" }],
        "2xl": ["24px", { lineHeight: "1.3" }],
        "3xl": ["28px", { lineHeight: "1.25" }],
      },
      spacing: {
        // Minimum 40px touch/click targets
        "touch": "40px",
      },
      borderRadius: {
        DEFAULT: "6px",
        md: "8px",
        lg: "12px",
        xl: "16px",
      },
      boxShadow: {
        card:   "0 1px 3px 0 rgb(0 0 0 / 0.08), 0 1px 2px -1px rgb(0 0 0 / 0.06)",
        panel:  "0 4px 12px 0 rgb(0 0 0 / 0.08)",
        dialog: "0 20px 40px 0 rgb(0 0 0 / 0.16)",
      },
      animation: {
        "fade-in":    "fadeIn 150ms ease-out",
        "slide-in":   "slideIn 200ms ease-out",
        "pulse-once": "pulseOnce 600ms ease-in-out",
      },
      keyframes: {
        fadeIn: {
          "0%":   { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideIn: {
          "0%":   { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseOnce: {
          "0%, 100%": { opacity: "1" },
          "50%":      { opacity: "0.5" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
