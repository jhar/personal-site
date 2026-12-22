"use client";

import ScoreTable from "./ScoreTable";
import { InputMethod, useScores } from "./scores";

const BOARDS: { input: InputMethod; title: string }[] = [
  { input: "keyboard", title: "Keyboard" },
  { input: "touch", title: "Touch" },
];

// Both boards, for /scratch/snake/scores.
export default function HighScores() {
  const { boards, loadFailed } = useScores();
  if (loadFailed) return <p>Couldn&apos;t load the scoreboard.</p>;
  if (!boards) return <p>Loading scores…</p>;
  return (
    <div className="grid gap-x-16 gap-y-10 md:grid-cols-2">
      {BOARDS.map(({ input, title }) => (
        <section key={input}>
          <h2 className="border-b border-rule mb-3 pb-1 text-lg">{title}</h2>
          {boards[input].length > 0
            ? <ScoreTable input={input} scores={boards[input]} />
            : <p>No {input} scores yet.</p>}
        </section>
      ))}
    </div>
  );
}
