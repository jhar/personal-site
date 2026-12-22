import Page from "@/components/Page";
import TextLink from "@/components/TextLink";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Projects",
  description: "Things Justin Harrison has built: OP Fitness, Snek-VG and this site.",
  path: "/projects",
});

function Project({ name, links, children }: { name: string; links: { text: string; href: string }[]; children: React.ReactNode }) {
  return (
    <section className="max-w-3xl mb-12">
      <h2 className="border-b border-rule mb-3 pb-1 text-xl text-ink-strong">{name}</h2>
      <div className="space-y-3">{children}</div>
      <p className="mt-3 space-x-6">
        {links.map((l) => (
          <TextLink key={l.href} href={l.href} target={l.href.startsWith("/") ? undefined : "_blank"}>
            {l.text}
          </TextLink>
        ))}
      </p>
    </section>
  );
}

export default function Projects() {
  return (
    <Page>
      <h1 className="sr-only">Projects</h1>
      <Project name="OP Fitness" links={[{ text: "opfitness.app", href: "https://opfitness.app" }]}>
        <p>
          A strength training log for complex approaches that other apps make you work around. OP
          stands for onus progressivum.
        </p>
        <p>
          It formalizes several approaches to PR tracking and progressive overload that I used to
          manage with scripts, spreadsheets, Discord and a calculator.
        </p>
      </Project>
      <Project
        name="Snek-VG"
        links={[{ text: "Play", href: "/scratch/snake" }, { text: "High scores", href: "/scratch/snake/scores" }]}
      >
        <p>
          A Snake game drawn entirely in SVG. I first wrote it in vanilla JavaScript around 2019,
          then ported it to Preact, and then to React.
        </p>
        <p>
          The rules are one pure reducer on a grid. Some grubs start a frenzy, some run away and
          some only look like food. Keyboard and touch players each have a scoreboard.
        </p>
      </Project>
      <Project name="This site" links={[{ text: "Source", href: "https://github.com/jhar/personal-site" }]}>
        <p>
          Next.js, exported as static files and served by Cloudflare Workers, with a small Python
          Worker and a D1 database behind the API.
        </p>
        <p>
          Terraform manages the infrastructure. GitHub Actions tests every change, deploys it to
          staging, and waits for my approval before production.
        </p>
      </Project>
    </Page>
  );
}
