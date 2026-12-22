import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  // Import only the icons in use from the icon library
  experimental: { optimizePackageImports: ["@icon-park/react"] },
  images: { unoptimized: true },
};

export default nextConfig;
