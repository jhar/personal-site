import TextLink from "@/components/TextLink";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "Scratch", path: "/scratch" });

export default function Scratch() {
  return (
    <div className="absolute top-32 left-0 right-0 bottom-11">
      <h1 className="sr-only">Scratch</h1>
      <img
        alt=""
        className="fixed h-screen inset-0 object-cover opacity-20 overflow-visible pointer-events-none w-screen"
        src="/frame_1.svg"
      />
      <div className="h-full max-w-5xl pb-20 mx-auto w-[86%]">
        <p className="text-ink-strong mb-6">
          If you want to amuse yourself,{" "}
          <TextLink
            href="/scratch/snake"
          >
            here
          </TextLink>{" "}
          is a Snake game I first wrote in vanilla JavaScript around 2019, then ported
          to Preact, and then ported again to React with Claude&apos;s help. Every version
          has drawn the game in SVG. Keyboard and touch players each get{" "}
          <TextLink
            href="/scratch/snake/scores"
          >
            a scoreboard
          </TextLink>
          .
        </p>
        <p className="text-ink-strong mb-6">
          <TextLink
            native
            href="/hello_world.html"
          >
            This is just some nonsense.
          </TextLink>
        </p>
        <p className="text-ink-strong mb-6">
          Here are the{" "}
          <TextLink
            href="/scratch/movies"
          >
            movies I&apos;ve watched lately
          </TextLink>
          , pulled from my Letterboxd RSS feed by a Python Cloudflare Worker that parses
          it into JSON and caches it for 15 minutes, in memory and in a D1 database, so
          Letterboxd only gets asked a few times an hour.
        </p>
        <p className="text-ink-strong mb-6">
          I have a minor history of writing haiku,{" "}
          <TextLink
            href="/scratch/haiku"
          >
            this
          </TextLink>{" "}
          is not all of them.
        </p>
        <p className="text-ink-strong">
          This site is Next.js, exported as static files and served by Cloudflare Workers,
          with that Python Worker and D1 database behind the API. Terraform manages the
          infrastructure, and GitHub Actions tests every change before deploying it. The{" "}
          <TextLink
            href="https://github.com/jhar/personal-site"
            target="_blank"
          >
            source
          </TextLink>{" "}
          is on GitHub.
        </p>
      </div>
    </div>
  );
}
