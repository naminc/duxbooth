import type { MetadataRoute } from "next";
import { routes } from "@/lib/metadata";
export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((path) => ({
    url: new URL(path, "https://booth.stackdux.com").href,
  }));
}
