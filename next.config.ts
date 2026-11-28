import type { NextConfig } from "next";
const config: NextConfig = {
  output: "export",
  devIndicators: false,
  turbopack: {
    rules: { "*.css": { loaders: ["@tailwindcss/turbopack"], as: "*.css" } },
  },
};
export default config;
