/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Plus Jakarta Sans"', '"Inter"', "system-ui", "sans-serif"],
      },
      colors: {
        obsidian: "#060813",
        midnight: "#0B0F1F",
        surface: "#11162B",
        surfaceElevated: "#171D38",
        violetAccent: "#8B5CF6",
        electricBlue: "#3B82F6",
      },
      boxShadow: {
        glow: "0 0 30px -8px rgba(139, 92, 246, 0.45)",
        blueGlow: "0 0 30px -8px rgba(59, 130, 246, 0.35)",
      },
    },
  },
  plugins: [],
};
