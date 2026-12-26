import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets us write Tailwind classes in our components.
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
