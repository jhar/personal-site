import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/metadata";
import { entries } from "./scratch/haiku/haikus";

export const dynamic = "force-static";

// Pages for search engines to crawl. /resume is listed because the nav links
// to resume.pdf, so crawlers wouldn't otherwise find the HTML version.
export default function sitemap(): MetadataRoute.Sitemap {
  const haiku = entries.map(({ slug }) => `/scratch/haiku/${slug}`);
  const paths = ["/", "/about", "/projects", "/resume", "/resume.pdf", "/scratch", "/scratch/snake", "/scratch/snake/scores", "/scratch/movies", "/scratch/haiku"];
  return [...paths, ...haiku].map((path) => ({ url: `${SITE_URL}${path}` }));
}
