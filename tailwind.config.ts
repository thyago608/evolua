import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        popover: {
          DEFAULT: "hsl(var(--popover))",
          foreground: "hsl(var(--popover-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
        sidebar: {
          DEFAULT: "hsl(var(--sidebar-background))",
          foreground: "hsl(var(--sidebar-foreground))",
          primary: "hsl(var(--sidebar-primary))",
          "primary-foreground": "hsl(var(--sidebar-primary-foreground))",
          accent: "hsl(var(--sidebar-accent))",
          "accent-foreground": "hsl(var(--sidebar-accent-foreground))",
          border: "hsl(var(--sidebar-border))",
          ring: "hsl(var(--sidebar-ring))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      keyframes: {
        // Mesmo anel do "response-highlight". Em <tr> o box-shadow não é
        // confiável, então o anel é desenhado com outline (offset negativo).
        "row-highlight": {
          "0%": { outlineColor: "hsl(var(--primary) / 0)", backgroundColor: "hsl(var(--primary) / 0)" },
          "10%": { outlineColor: "hsl(var(--primary) / 0.55)", backgroundColor: "hsl(var(--primary) / 0.05)" },
          "75%": { outlineColor: "hsl(var(--primary) / 0.35)", backgroundColor: "hsl(var(--primary) / 0.05)" },
          "100%": { outlineColor: "hsl(var(--primary) / 0)", backgroundColor: "hsl(var(--primary) / 0)" },
        },
        "response-highlight": {
          "0%": { boxShadow: "0 0 0 0 hsl(var(--primary) / 0)" },
          "15%": { boxShadow: "0 0 0 3px hsl(var(--primary) / 0.55)" },
          "70%": { boxShadow: "0 0 0 3px hsl(var(--primary) / 0.35)" },
          "100%": { boxShadow: "0 0 0 0 hsl(var(--primary) / 0)" },
        },
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
      },
      animation: {
        "row-highlight": "row-highlight 4s ease-out 1 both",
        "response-highlight": "response-highlight 2.4s ease-out 1 both",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
} satisfies Config;
