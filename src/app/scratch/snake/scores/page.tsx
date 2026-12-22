import Page from "@/components/Page";
import HighScores from "@/components/SnekVG/HighScores";
import TextLink from "@/components/TextLink";
import { pageMetadata } from "@/lib/metadata";

export const metadata = pageMetadata({
  title: "Snek-VG high scores",
  description: "The top 10 Snek-VG scores for keyboard and touch.",
  path: "/scratch/snake/scores",
});

export default function Scores() {
  return (
    <Page>
      <h1 className="mb-6 text-2xl">Snek-VG high scores</h1>
      <HighScores />
      <p className="mt-10"><TextLink href="/scratch/snake">Play</TextLink></p>
    </Page>
  );
}
