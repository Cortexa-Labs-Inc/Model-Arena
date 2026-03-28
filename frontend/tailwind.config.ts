import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        sans:    ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        serif:   ["var(--font-playfair)", "Georgia", "serif"],
        display: ["var(--font-playfair)", "Georgia", "serif"],
      },
      colors: {
        arena: {
          50:  "#eeeeff",
          100: "#dddeff",
          200: "#c0c2ff",
          300: "#9a9aff",
          400: "#7069f5",
          500: "#2e26cc",
          600: "#251faa",
          700: "#1c1882",
          800: "#141260",
          900: "#0d0c42",
        },
      },
    },
  },
  plugins: [],
};

export default config;
