import type { Config } from "tailwindcss";
export default {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { gold: { 50: "#faf5ea", 100: "#f2e6c8", 300: "#dcb86a", 500: "#c08a2e", 600: "#a87220", 700: "#8a5b17" }, cream: "#fbf8f1", ink: "#3b2f20" },
      fontFamily: { serif: ["Cormorant Garamond", "Georgia", "serif"] },
    },
  },
  plugins: [],
} satisfies Config;
