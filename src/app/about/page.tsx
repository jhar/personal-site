import Page from "@/components/Page";
import TextLink from "@/components/TextLink";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({ title: "About", path: "/about" });

export default function About() {
  return (
    <Page>
      <h1 className="sr-only">About</h1>
      <p className="mb-8">
        I&apos;m a software engineer experienced with cloud infrastructure, dev ops,
        full stack development for web and mobile, E2E and integration testing,
        data engineering, and creative coding. I&apos;m based out of Burbank, CA.
      </p>
      <p className="mb-8">
        My academic background is in cognitive science and conceptual art. In a
        past life, I wanted to be a neuroscientist who helped study the{" "}
        <TextLink
          href="https://www.researchgate.net/publication/233556531_The_Science_of_Art_A_Neurological_Theory_of_Aesthetic_Experience"
          target="_blank"
        >
          neurological foundations of visual art
        </TextLink>.
      </p>
      <p className="mb-2">
        Outside of work, I rotate through a handful of hobbies and interests,
        including:
      </p>
      <ul className="list-disc list-inside mb-8">
        <li>Games (Switch 2, 3DS, PS5, PC)</li>
        <li>Movies (AMC A-List, Kanopy, Paramount+, THE LIBRARY)</li>
        <li>Monastic rabbit holes (lately Merton, Chödrön, Krishnamurti, Chopra, Becker, and Kierkegaard)</li>
        <li>
          Physical practice (lately just hybrid strength training methodology with walking and light yoga and boxing)
        </li>
        <li>
          Watching Crunchyroll (Kaiju No. 8 and Frieren) although not as fast as I&apos;d like.
        </li>
        <li>
          UFC and boxing. Old episodes of TUF tickle me pink.
        </li>
        <li>
          Udemy courses.
        </li>
      </ul>

      <p className="mb-8">
        I recently shipped{" "}
        <TextLink
          href="https://opfitness.app"
          target="_blank"
        >
          OP Fitness
        </TextLink>. I&apos;ve never enjoyed fitness or strength training logging apps because I always
        felt that they couldn&apos;t adequately model complex training approaches, and that you would
        end up adjusting around the app instead of the other way around. OP (onus progressivum) is meant to be
        as flexible as possible in that respect, and also formalizes a variety of novel approaches to PR tracking
        and progressive overload that I&apos;d previously managed through a scattered collection of scripts, spreadsheets,
        Discord, and calculator usage.
      </p>

      <h2 className="mb-2 text-lg">Gym bests*</h2>
      {/* Drawn by OP Fitness from my log (Account → Placard there picks the lifts): the
          narrow drawing on a phone, the wide one otherwise. */}
      <picture>
        <source media="(max-width: 600px)" srcSet="https://opfitness.app/api/public/placard/CzdiC8DPlDH_qiGNB81VU6iH_fFlz_ZS.svg?layout=narrow" />
        <img
          className="mb-2 block h-auto w-full max-w-[720px]"
          src="https://opfitness.app/api/public/placard/CzdiC8DPlDH_qiGNB81VU6iH_fFlz_ZS.svg"
          alt="My best lifts: the heaviest load and highest estimated max for each"
          loading="lazy"
        />
      </picture>
      <span className="text-xs">
        * I&apos;m working with a lower extremity disability that skews upper/lower
        ratio from what you might expect.
      </span>
    </Page>
  );
}
