import type { MetadataRoute } from "next";

export const dynamic = "force-static";

/** PWA 应用清单：名称/图标/主题色存于 data/site.json 与 data/pwa.json */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "忧愈 YOUYU · 治愈忧虑",
    short_name: "忧愈",
    description:
      "忧愈：个人专属 AI 知识库与情感陪伴空间——承载心理学、主播成长与人生思考，既疗愈自己，也陪伴他人。",
    start_url: "/",
    display: "standalone",
    background_color: "#0a0a0c",
    theme_color: "#0a0a0c",
    lang: "zh-CN",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
