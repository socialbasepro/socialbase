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
        sans: ["Inter", "system-ui", "sans-serif"],
        heading: ["Satoshi", "Inter", "system-ui", "sans-serif"],
      },
      colors: {
        border: "#2F3336",
        input: "#202327",
        ring: "#1D9BF0",
        background: "#000000",
        foreground: "#F7F9F9",
        primary: {
          DEFAULT: "#1D9BF0",
          foreground: "#FFFFFF",
        },
        secondary: {
          DEFAULT: "#EFF3F4",
          foreground: "#0F1419",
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
          DEFAULT: "#FFD400",
          foreground: "#000000",
        },
        pending: "#FFD400",
        muted: {
          DEFAULT: "#2F3336",
          foreground: "#71767B",
        },
        accent: {
          DEFAULT: "#7856FF",
          foreground: "#FFFFFF",
        },
        popover: {
          DEFAULT: "#16181C",
          foreground: "#F7F9F9",
        },
        card: {
          DEFAULT: "#16181C",
          foreground: "#F7F9F9",
        },
        sidebar: {
          DEFAULT: "#000000",
          foreground: "#F7F9F9",
          primary: "#1D9BF0",
          "primary-foreground": "#FFFFFF",
          accent: "#16181C",
          "accent-foreground": "#F7F9F9",
          border: "#2F3336",
          ring: "#1D9BF0",
        },
        // Social platform colors
        tiktok: "#FF0050",
        instagram: "#E1306C",
        youtube: "#FF0000",
        twitter: "#1D9BF0",
      },
      borderRadius: {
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
          "0%, 100%": { boxShadow: "0 0 20px rgba(29, 155, 240, 0.3)" },
          "50%": { boxShadow: "0 0 30px rgba(29, 155, 240, 0.5)" },
        },
        "scale-in": {
          from: { opacity: "0", transform: "scale(0.95)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        "bounce-subtle": {
          "0%, 100%": { transform: "translateY(0)" },
          "50%": { transform: "translateY(-3px)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.3s ease-out forwards",
        "slide-in-right": "slide-in-right 0.3s ease-out forwards",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
        "scale-in": "scale-in 0.2s ease-out forwards",
        "bounce-subtle": "bounce-subtle 0.5s ease-in-out",
      },
      backgroundImage: {
        "noise": "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='noiseFilter'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.65' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23noiseFilter)' opacity='0.03'/%3E%3C/svg%3E\")",
        "glow-primary": "radial-gradient(circle at center, rgba(29, 155, 240, 0.15), transparent 70%)",
      },
    },
  },
  plugins: [require("tailwindcss-animate"), require("@tailwindcss/typography")],
} satisfies Config;
