import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: { "2xl": "1400px" },
    },
    extend: {
      fontFamily: {
        sans: ["'Outfit'", "system-ui", "sans-serif"],
        heading: ["'Outfit'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      colors: {
        border: "transparent",
        input: "#1a1a1a",
        ring: "#FFDA33",
        background: "#0A0A0A",
        foreground: "#FFFFFF",
        primary: {
          DEFAULT: "#FFDA33",
          foreground: "#0A0A0A",
        },
        secondary: {
          DEFAULT: "#2a2a2a",
          foreground: "#FFFFFF",
        },
        destructive: {
          DEFAULT: "#FF3B30",
          foreground: "#FFFFFF",
        },
        success: {
          DEFAULT: "#34C759",
          foreground: "#FFFFFF",
        },
        warning: {
          DEFAULT: "#FFDA33",
          foreground: "#0A0A0A",
        },
        pending: "#666666",
        muted: {
          DEFAULT: "#1a1a1a",
          foreground: "#999999",
        },
        accent: {
          DEFAULT: "#1a1a1a",
          foreground: "#FFFFFF",
        },
        popover: {
          DEFAULT: "#1a1a1a",
          foreground: "#FFFFFF",
        },
        card: {
          DEFAULT: "#1a1a1a",
          foreground: "#FFFFFF",
        },
        sidebar: {
          DEFAULT: "#0A0A0A",
          foreground: "#FFFFFF",
          primary: "#FFDA33",
          "primary-foreground": "#0A0A0A",
          accent: "#1a1a1a",
          "accent-foreground": "#FFFFFF",
          border: "transparent",
          ring: "#FFDA33",
        },
        tiktok: "#FF0050",
      },
      borderRadius: {
        "2xl": "20px",
        "3xl": "28px",
        lg: "14px",
        md: "10px",
        sm: "8px",
        full: "9999px",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          from: { opacity: "0", transform: "translateY(12px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 20px rgba(255, 218, 51, 0.15)" },
          "50%": { boxShadow: "0 0 50px rgba(255, 218, 51, 0.3)" },
        },
        "float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-8px)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.4s ease-out forwards",
        "pulse-glow": "pulse-glow 3s ease-in-out infinite",
        "float": "float 6s ease-in-out infinite",
      },
      boxShadow: {
        "float": "0 8px 30px rgba(0, 0, 0, 0.5)",
        "float-lg": "0 16px 50px rgba(0, 0, 0, 0.6)",
        "float-hover": "0 20px 60px rgba(0, 0, 0, 0.7)",
        "glow": "0 0 40px rgba(255, 218, 51, 0.12)",
        "glow-strong": "0 0 60px rgba(255, 218, 51, 0.2)",
        "inner-light": "inset 0 1px 0 rgba(255,255,255,0.05)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;
