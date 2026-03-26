import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./pages/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./app/**/*.{ts,tsx}", "./src/**/*.{ts,tsx}"],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: "2rem",
      screens: {
        "2xl": "1400px",
      },
    },
    extend: {
      fontFamily: {
        sans: ["'IBM Plex Sans'", "system-ui", "sans-serif"],
        heading: ["'Outfit'", "'IBM Plex Sans'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "monospace"],
      },
      colors: {
        border: "rgba(255, 255, 255, 0.08)",
        input: "#1E1E2F",
        ring: "#95E3FF",
        background: "#10101A",
        foreground: "#FFFFFF",
        primary: {
          DEFAULT: "#FFDA33",
          foreground: "#10101A",
        },
        secondary: {
          DEFAULT: "#95E3FF",
          foreground: "#10101A",
        },
        destructive: {
          DEFAULT: "#F4212E",
          foreground: "#FFFFFF",
        },
        success: {
          DEFAULT: "#00BA7C",
          foreground: "#FFFFFF",
        },
        warning: {
          DEFAULT: "#FFDA33",
          foreground: "#10101A",
        },
        pending: "#FFDA33",
        muted: {
          DEFAULT: "#1E1E2F",
          foreground: "#A1A1AA",
        },
        accent: {
          DEFAULT: "#95E3FF",
          foreground: "#10101A",
        },
        popover: {
          DEFAULT: "#1E1E2F",
          foreground: "#FFFFFF",
        },
        card: {
          DEFAULT: "#1A1A2E",
          foreground: "#FFFFFF",
        },
        sidebar: {
          DEFAULT: "#10101A",
          foreground: "#FFFFFF",
          primary: "#FFDA33",
          "primary-foreground": "#10101A",
          accent: "#1E1E2F",
          "accent-foreground": "#FFFFFF",
          border: "rgba(255, 255, 255, 0.08)",
          ring: "#95E3FF",
        },
        // Social platform colors
        tiktok: "#FF0050",
        instagram: "#E1306C",
        youtube: "#FF0000",
        twitter: "#1DA1F2",
        // Design system extras
        glass: {
          DEFAULT: "rgba(55, 59, 87, 0.2)",
          strong: "rgba(55, 59, 87, 0.4)",
        },
      },
      borderRadius: {
        "2xl": "16px",
        "3xl": "24px",
        lg: "1rem",
        md: "0.75rem",
        sm: "0.5rem",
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
          from: { opacity: "0", transform: "translateY(10px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-right": {
          from: { opacity: "0", transform: "translateX(20px)" },
          to: { opacity: "1", transform: "translateX(0)" },
        },
        "pulse-glow": {
          "0%, 100%": { boxShadow: "0 0 20px rgba(255, 218, 51, 0.2)" },
          "50%": { boxShadow: "0 0 40px rgba(255, 218, 51, 0.4)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "float": {
          "0%, 100%": { transform: "translateY(0px)" },
          "50%": { transform: "translateY(-12px)" },
        },
        "shimmer": {
          "0%": { backgroundPosition: "-200% 0" },
          "100%": { backgroundPosition: "200% 0" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.3s ease-out forwards",
        "slide-in-right": "slide-in-right 0.3s ease-out forwards",
        "pulse-glow": "pulse-glow 3s ease-in-out infinite",
        "scale-in": "scale-in 0.2s ease-out forwards",
        "float": "float 6s ease-in-out infinite",
        "shimmer": "shimmer 2s ease-in-out infinite",
      },
      backgroundImage: {
        "diamond-grid": `repeating-linear-gradient(
          0deg, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px
        ), repeating-linear-gradient(
          90deg, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px
        )`,
        "glass-gradient": "linear-gradient(135deg, rgba(55,59,87,0.4) 0%, rgba(30,30,47,0.4) 100%)",
        "glow-primary": "radial-gradient(circle at center, rgba(255, 218, 51, 0.1), transparent 70%)",
        "glow-secondary": "radial-gradient(circle at center, rgba(149, 227, 255, 0.1), transparent 70%)",
      },
      boxShadow: {
        "glass": "0 8px 32px rgba(0, 0, 0, 0.4)",
        "glass-lg": "0 16px 48px rgba(0, 0, 0, 0.5)",
        "glow-primary": "0 0 30px rgba(255, 218, 51, 0.15)",
        "glow-secondary": "0 0 30px rgba(149, 227, 255, 0.15)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;
