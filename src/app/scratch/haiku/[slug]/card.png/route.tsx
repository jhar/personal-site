import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { Scene } from "@/components/HaikuArt";
import { entries, formatDate } from "../../haikus";

// The link preview of one haiku: its lines over its own background, rendered at
// build time to /scratch/haiku/<slug>/card.png.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return entries.map(({ slug }) => ({ slug }));
}

const CREAM = "#f8f9e3";
const INK = "#3a3a35";

export async function GET(_: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const haiku = entries.find((h) => h.slug === slug)!;
  const fonts = join(process.cwd(), "assets/fonts");
  const [bodoni, jost, picture] = await Promise.all([
    readFile(join(fonts, "BodoniModa-Medium.ttf")),
    readFile(join(fonts, "Jost-Medium.ttf")),
    haiku.image && readFile(join(process.cwd(), "public", haiku.image.src), "base64"),
  ]);

  // The image renderer takes an SVG as a file, not as elements. Next refuses a
  // plain import of react-dom/server here.
  const { renderToStaticMarkup } = await import("react-dom/server");
  const art = renderToStaticMarkup(
    <svg xmlns="http://www.w3.org/2000/svg" width="1200" height="840" viewBox="0 0 1000 700">
      <Scene name={haiku.art} />
    </svg>,
  );

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: CREAM, color: INK, padding: "0 100px" }}>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- drawn into a PNG */}
        <img
          src={`data:image/svg+xml;base64,${Buffer.from(art).toString("base64")}`}
          width={1200}
          height={840}
          // As wide as the card, so taller than it: centred, like the page's.
          style={{ position: "absolute", left: 0, top: -105, opacity: 0.3 }}
        />
        <div style={{ display: "flex", flexDirection: "column", flexGrow: 1 }}>
          {haiku.lines.map((line) => (
            <div key={line} style={{ fontFamily: "Bodoni Moda", fontSize: picture ? 52 : 64, lineHeight: 1.7, whiteSpace: "nowrap" }}>
              {line}
            </div>
          ))}
          <div style={{ fontFamily: "Jost", fontSize: 22, letterSpacing: "0.25em", textTransform: "uppercase", marginTop: 44 }}>
            {`Justin Harrison · ${formatDate(haiku.date)}`}
          </div>
        </div>
        {/* eslint-disable-next-line jsx-a11y/alt-text -- drawn into a PNG */}
        {picture && <img src={`data:image/jpeg;base64,${picture}`} height={340} />}
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [
        { name: "Bodoni Moda", data: bodoni, weight: 500, style: "normal" },
        { name: "Jost", data: jost, weight: 500, style: "normal" },
      ],
    },
  );
}
