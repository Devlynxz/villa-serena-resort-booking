import type { MetadataRoute } from "next";
import { isDemo } from "@/server/demo";

export default function sitemap(): MetadataRoute.Sitemap {
  if (isDemo()) return [];
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${base}/book`, changeFrequency: "daily", priority: 0.8 },
  ];
}
