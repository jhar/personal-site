import type { Metadata } from "next";

export const SITE_URL = "https://justinharrison.dev";

export const DESCRIPTION =
  "Justin Harrison is a software engineer in Burbank, CA, working across cloud infrastructure, " +
  "full stack web and mobile, testing, data engineering and creative coding.";

interface PageInfo {
  // Left out on the home page, which is just "Justin Harrison".
  title?: string;
  description?: string;
  path: string;
  // Its own preview image, 1200x630. Pages without one share the site's.
  image?: { url: string; alt: string };
}

// One page's title, description, canonical address and link preview. A page's
// openGraph replaces the layout's whole, image included, so everything is
// spelled out here.
export function pageMetadata({ title, description = DESCRIPTION, path, image: own }: PageInfo): Metadata {
  const image = {
    ...(own ?? { url: "/opengraph-image", alt: "Justin Harrison, software engineer" }),
    width: 1200,
    height: 630,
    type: "image/png",
  };
  const shown = title ?? "Justin Harrison";
  return {
    ...(title && { title }),
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "Justin Harrison",
      locale: "en_US",
      title: shown,
      description,
      url: path,
      images: [image],
    },
    twitter: { card: "summary_large_image", title: shown, description, images: [image] },
  };
}
