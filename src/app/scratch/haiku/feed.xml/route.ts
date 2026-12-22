import { SITE_URL } from "@/lib/metadata";
import { entries } from "../haikus";

// RSS feed of the haiku, written at build time.
export const dynamic = "force-static";

const escape = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

// RSS needs a full date; one known only by month or year gets its first day.
function rssDate(date: string) {
  const [year, month = 1, day = 1] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12)).toUTCString();
}

export function GET() {
  const items = entries.map(({ slug, lines, date, image }) => {
    const url = `${SITE_URL}/scratch/haiku/${slug}`;
    const picture = image ? `<p><img src="${SITE_URL}${image.src}" alt="${escape(image.alt)}"></p>` : "";
    const html = `<p>${lines.map(escape).join("<br>")}</p>${picture}`;
    return `    <item>
      <title>${escape(lines[0])}</title>
      <link>${url}</link>
      <guid>${url}</guid>
      <pubDate>${rssDate(date)}</pubDate>
      <description>${escape(html)}</description>
    </item>`;
  });
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Haiku by Justin Harrison</title>
    <link>${SITE_URL}/scratch/haiku</link>
    <atom:link href="${SITE_URL}/scratch/haiku/feed.xml" rel="self" type="application/rss+xml"/>
    <description>Haiku by Justin Harrison.</description>
    <language>en-us</language>
${items.join("\n")}
  </channel>
</rss>
`;
  return new Response(xml, { headers: { "content-type": "application/rss+xml; charset=utf-8" } });
}
