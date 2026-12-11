import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "rgb(var(--navy-deep-rgb, 4 14 23) / <alpha-value>)",
          900: "rgb(var(--primary-navy-rgb, 7 27 43) / <alpha-value>)",
          800: "rgb(var(--secondary-navy-rgb, 16 43 61) / <alpha-value>)",
          700: "rgb(var(--navy-border-rgb, 24 59 84) / <alpha-value>)",
        },
        emerald: {
          brand: "var(--emerald-brand, #008F5A)", // Primary Brand Color from design / live theme
          hover: "var(--emerald-hover, #007A4D)",
          deep: "var(--deep-green, #006B45)",
          light: "var(--emerald-light, #E8F5F0)",
        },
        softBg: "var(--soft-background, #F5F7F6)",
        surface: "var(--surface-color, #FFFFFF)",
        editorialBorder: "#E4E9E7",
        editorialText: {
          primary: "#14202A",
          secondary: "#66717A",
          muted: "#8A96A0",
        },
      },
      fontFamily: {
        serif: [
          'var(--nj-font-heading, "Playfair Display", Georgia, Cambria, "Times New Roman", Times, serif)',
        ],
        sans: [
          'var(--nj-font-body, "Inter", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif)',
        ],
        mono: [
          'var(--nj-font-mono, "JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace)',
        ],
      },
    },
  },
  plugins: [],
};
export default config;
