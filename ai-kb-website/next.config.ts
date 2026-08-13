import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: "export", // 静态导出，部署到 Cloudflare Pages
  images: { unoptimized: true },
};

export default nextConfig;
