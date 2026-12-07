import type { Config } from "tailwindcss";
import plugin from "tailwindcss/plugin";

const enwayAnimatePlugin = plugin(({ addUtilities, addBase }) => {
  addBase({
    "@keyframes enway-enter": {
      from: {
        opacity: "var(--enway-enter-opacity, 1)",
        transform:
          "translate3d(var(--enway-enter-translate-x, 0), var(--enway-enter-translate-y, 0), 0) scale3d(var(--enway-enter-scale, 1), var(--enway-enter-scale, 1), 1)",
      },
      to: {
        opacity: "1",
        transform: "none",
      },
    },
    "@keyframes enway-exit": {
      from: {
        opacity: "1",
        transform: "translate3d(0, 0, 0) scale3d(1, 1, 1)",
      },
      to: {
        opacity: "var(--enway-exit-opacity, 0)",
        transform:
          "translate3d(var(--enway-exit-translate-x, 0), var(--enway-exit-translate-y, 0), 0) scale3d(var(--enway-exit-scale, 1), var(--enway-exit-scale, 1), 1)",
      },
    },
    ".duration-150": { "--enway-anim-duration": "150ms" },
    ".duration-180": { "--enway-anim-duration": "180ms" },
    ".duration-200": { "--enway-anim-duration": "200ms" },
    ".duration-250": { "--enway-anim-duration": "250ms" },
  });

  addUtilities({
    ".animate-in": {
      animationName: "enway-enter",
      animationDuration: "var(--enway-anim-duration, 240ms)",
      animationTimingFunction: "cubic-bezier(0.16, 1, 0.3, 1)",
      animationFillMode: "backwards",
    },
    ".animate-out": {
      animationName: "enway-exit",
      animationDuration: "var(--enway-anim-duration, 180ms)",
      animationTimingFunction: "cubic-bezier(0.4, 0, 1, 1)",
      animationFillMode: "both",
    },
    ".fade-in": { "--enway-enter-opacity": "0" },
    ".fade-out": { "--enway-exit-opacity": "0" },
    ".zoom-in-95": { "--enway-enter-scale": "0.95" },
    ".zoom-out-95": { "--enway-exit-scale": "0.95" },
    ".slide-in-from-top": { "--enway-enter-translate-y": "-0.5rem" },
    ".slide-in-from-top-2": { "--enway-enter-translate-y": "-0.5rem" },
    ".slide-in-from-top-3": { "--enway-enter-translate-y": "-0.75rem" },
    ".slide-in-from-top-4": { "--enway-enter-translate-y": "-1rem" },
    ".slide-in-from-bottom-2": { "--enway-enter-translate-y": "0.5rem" },
    ".slide-in-from-bottom-3": { "--enway-enter-translate-y": "0.75rem" },
    ".slide-in-from-bottom-4": { "--enway-enter-translate-y": "1rem" },
    ".slide-in-from-bottom-6": { "--enway-enter-translate-y": "1.5rem" },
    ".slide-in-from-right-4": { "--enway-enter-translate-x": "1rem" },
    ".slide-out-to-top-2": { "--enway-exit-translate-y": "-0.5rem" },
    ".slide-out-to-top-3": { "--enway-exit-translate-y": "-0.75rem" },
    ".slide-out-to-bottom-2": { "--enway-exit-translate-y": "0.5rem" },
    ".slide-out-to-bottom-3": { "--enway-exit-translate-y": "0.75rem" },
    ".slide-out-to-bottom-4": { "--enway-exit-translate-y": "1rem" },
    ".slide-out-to-right-4": { "--enway-exit-translate-x": "1rem" },
  });
});

const config: Config = {
  darkMode: "class",
  content: [
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        surface: {
          DEFAULT: "rgb(var(--surface) / <alpha-value>)",
          2: "rgb(var(--surface-2) / <alpha-value>)",
          3: "rgb(var(--surface-3) / <alpha-value>)",
        },
        border: {
          DEFAULT: "rgb(var(--border) / <alpha-value>)",
          strong: "rgb(var(--border-strong) / <alpha-value>)",
        },
        fg: {
          DEFAULT: "rgb(var(--fg) / <alpha-value>)",
          muted: "rgb(var(--fg-muted) / <alpha-value>)",
          subtle: "rgb(var(--fg-subtle) / <alpha-value>)",
        },
        primary: {
          DEFAULT: "rgb(var(--primary) / <alpha-value>)",
          hover: "rgb(var(--primary-hover) / <alpha-value>)",
          fg: "rgb(var(--primary-fg) / <alpha-value>)",
          soft: "rgb(var(--primary-soft) / <alpha-value>)",
          "soft-fg": "rgb(var(--primary-soft-fg) / <alpha-value>)",
        },
        accent: {
          violet: "rgb(var(--accent-violet) / <alpha-value>)",
          "violet-strong": "rgb(var(--accent-violet-strong) / <alpha-value>)",
          "violet-soft": "rgb(var(--accent-violet-soft) / <alpha-value>)",
          coral: "rgb(var(--accent-coral) / <alpha-value>)",
          "coral-strong": "rgb(var(--accent-coral-strong) / <alpha-value>)",
          "coral-soft": "rgb(var(--accent-coral-soft) / <alpha-value>)",
          lime: "rgb(var(--accent-lime) / <alpha-value>)",
          "lime-strong": "rgb(var(--accent-lime-strong) / <alpha-value>)",
          "lime-soft": "rgb(var(--accent-lime-soft) / <alpha-value>)",
          sky: "rgb(var(--accent-sky) / <alpha-value>)",
          "sky-strong": "rgb(var(--accent-sky-strong) / <alpha-value>)",
          "sky-soft": "rgb(var(--accent-sky-soft) / <alpha-value>)",
        },
        success: {
          DEFAULT: "rgb(var(--success) / <alpha-value>)",
          soft: "rgb(var(--success-soft) / <alpha-value>)",
        },
        danger: {
          DEFAULT: "rgb(var(--danger) / <alpha-value>)",
          soft: "rgb(var(--danger-soft) / <alpha-value>)",
        },
        warning: {
          DEFAULT: "rgb(var(--warning) / <alpha-value>)",
          soft: "rgb(var(--warning-soft) / <alpha-value>)",
        },
        info: {
          DEFAULT: "rgb(var(--info) / <alpha-value>)",
          soft: "rgb(var(--info-soft) / <alpha-value>)",
        },
        hl: {
          yellow: "var(--hl-yellow)",
          green: "var(--hl-green)",
        },
        overlay: "var(--overlay)",
        background: "rgb(var(--bg) / <alpha-value>)",
        foreground: "rgb(var(--fg) / <alpha-value>)",
      },
      backgroundImage: {
        brand: "var(--grad-brand)",
        "brand-wide": "var(--grad-brand-wide)",
        warm: "var(--grad-warm)",
        fresh: "var(--grad-fresh)",
        lime: "var(--grad-lime)",
        mesh: "var(--grad-mesh)",
      },
      fontFamily: {
        sans: ["var(--font-sans)"],
        reading: ["var(--font-reading)"],
        mono: ["var(--font-mono)"],
      },
      borderRadius: {
        sm: "8px",
        md: "12px",
        lg: "16px",
        xl: "20px",
      },
      boxShadow: {
        1: "0 1px 3px rgb(var(--shadow-color) / 0.06), 0 1px 2px rgb(var(--shadow-color) / 0.04)",
        2: "0 6px 18px -6px rgb(var(--shadow-color) / 0.14), 0 2px 6px -2px rgb(var(--shadow-color) / 0.06)",
        pop: "0 18px 42px -12px rgb(var(--shadow-color) / 0.28), 0 4px 12px -4px rgb(var(--shadow-color) / 0.12)",
        brand: "var(--shadow-brand)",
        "brand-lg": "var(--shadow-brand-lg)",
        coral: "var(--shadow-coral)",
        sky: "var(--shadow-sky)",
        subtle: "0 1px 3px rgb(var(--shadow-color) / 0.06)",
        card: "0 2px 6px rgb(var(--shadow-color) / 0.05), 0 6px 16px -6px rgb(var(--primary) / 0.08)",
        "card-hover": "var(--shadow-brand)",
        float: "0 18px 42px -12px rgb(var(--shadow-color) / 0.28)",
        pill: "0 3px 10px -3px rgb(var(--primary) / 0.2)",
      },
      zIndex: {
        base: "0",
        sticky: "20",
        nav: "30",
        dropdown: "40",
        backdrop: "50",
        sheet: "55",
        modal: "60",
        selection: "65",
        popover: "70",
        toast: "80",
        blocking: "90",
      },
      transitionDuration: {
        180: "180ms",
        250: "250ms",
      },
      transitionTimingFunction: {
        spring: "cubic-bezier(0.16, 1, 0.3, 1)",
        "bounce-subtle": "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translate3d(0, 12px, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "fade-down": {
          "0%": { opacity: "0", transform: "translate3d(0, -10px, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "fade-only": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-in-right": {
          "0%": { opacity: "0", transform: "translate3d(18px, 0, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "q-slide-next": {
          "0%": { opacity: "0", transform: "translate3d(24px, 0, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "q-slide-prev": {
          "0%": { opacity: "0", transform: "translate3d(-24px, 0, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "tab-fade-in": {
          "0%": { opacity: "0", transform: "translate3d(0, 6px, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "slide-up-sheet": {
          "0%": { opacity: "0", transform: "translate3d(0, 28px, 0)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
        },
        "slide-down-sheet": {
          "0%": { opacity: "1", transform: "translate3d(0, 0, 0)" },
          "100%": { opacity: "0", transform: "translate3d(0, 28px, 0)" },
        },
        "modal-in": {
          "0%": { opacity: "0", transform: "translate3d(0, 10px, 0) scale3d(0.96, 0.96, 1)" },
          "100%": { opacity: "1", transform: "translate3d(0, 0, 0) scale3d(1, 1, 1)" },
        },
        "modal-out": {
          "0%": { opacity: "1", transform: "translate3d(0, 0, 0) scale3d(1, 1, 1)" },
          "100%": { opacity: "0", transform: "translate3d(0, 8px, 0) scale3d(0.96, 0.96, 1)" },
        },
        pop: {
          "0%": { transform: "scale3d(0.92, 0.92, 1)" },
          "55%": { transform: "scale3d(1.04, 1.04, 1)" },
          "100%": { transform: "scale3d(1, 1, 1)" },
        },
        "nudge-correct": {
          "0%": { transform: "scale3d(1, 1, 1)" },
          "40%": { transform: "scale3d(1.022, 1.022, 1)" },
          "70%": { transform: "scale3d(0.995, 0.995, 1)" },
          "100%": { transform: "scale3d(1, 1, 1)" },
        },
        shake: {
          "0%, 100%": { transform: "translate3d(0, 0, 0)" },
          "20%": { transform: "translate3d(-6px, 0, 0)" },
          "45%": { transform: "translate3d(5px, 0, 0)" },
          "70%": { transform: "translate3d(-3px, 0, 0)" },
          "88%": { transform: "translate3d(2px, 0, 0)" },
        },
        "float-slow": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale3d(1, 1, 1)" },
          "50%": { transform: "translate3d(14px, -18px, 0) scale3d(1.06, 1.06, 1)" },
        },
        "float-slow-alt": {
          "0%, 100%": { transform: "translate3d(0, 0, 0) scale3d(1, 1, 1)" },
          "50%": { transform: "translate3d(-16px, 14px, 0) scale3d(0.95, 0.95, 1)" },
        },
        "progress-grow": {
          "0%": { transform: "scaleX(0)" },
          "100%": { transform: "scaleX(1)" },
        },
        "badge-bounce": {
          "0%": { opacity: "0", transform: "scale3d(0.65, 0.65, 1) rotate(-8deg)" },
          "65%": { opacity: "1", transform: "scale3d(1.1, 1.1, 1) rotate(3deg)" },
          "100%": { opacity: "1", transform: "scale3d(1, 1, 1) rotate(0deg)" },
        },
      },
      animation: {
        "fade-up": "fade-up 300ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "fade-down": "fade-down 220ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "fade-only": "fade-only 200ms ease-out backwards",
        "slide-in-right": "slide-in-right 260ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "q-slide-next": "q-slide-next 210ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "q-slide-prev": "q-slide-prev 210ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "tab-fade-in": "tab-fade-in 170ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "slide-up-sheet": "slide-up-sheet 260ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "slide-down-sheet": "slide-down-sheet 180ms ease-in both",
        "modal-in": "modal-in 220ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "modal-out": "modal-out 160ms ease-in both",
        pop: "pop 240ms cubic-bezier(0.34, 1.56, 0.64, 1) backwards",
        "nudge-correct": "nudge-correct 300ms cubic-bezier(0.34, 1.56, 0.64, 1) backwards",
        shake: "shake 300ms cubic-bezier(0.36, 0.07, 0.19, 0.97) backwards",
        "float-slow": "float-slow 12s ease-in-out infinite",
        "float-slow-alt": "float-slow-alt 15s ease-in-out infinite",
        "progress-grow": "progress-grow 520ms cubic-bezier(0.16, 1, 0.3, 1) backwards",
        "badge-bounce": "badge-bounce 420ms cubic-bezier(0.34, 1.56, 0.64, 1) backwards",
      },
    },
  },
  plugins: [enwayAnimatePlugin],
};
export default config;
