/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#171717", // Primary Text
        ink2: "#737373", // Secondary Text
        accent: "#7897BB", // Primary Accent（低饱和蓝）
        page: "#FAFAFA", // Background
        card: "#FFFFFF", // Card Background
        line: "#E5E5E5", // Border
        ok: "#438D72", // Success
        warn: "#C28A46", // Warning
      },
      fontFamily: {
        sans: [
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "PingFang SC",
          "Hiragino Sans GB",
          "Microsoft YaHei",
          "sans-serif",
        ],
      },
      borderRadius: {
        card: "12px",
      },
    },
  },
  plugins: [],
};
