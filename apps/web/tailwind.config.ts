import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}", "./lib/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#151515",
        paper: "#f7f5ef",
        line: "#ded9ce",
        moss: "#556b2f",
        rust: "#b4532a"
      }
    }
  },
  plugins: []
};

export default config;
