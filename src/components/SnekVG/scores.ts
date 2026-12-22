import { useEffect, useState } from "react";

export type InputMethod = "keyboard" | "touch";

export interface Score {
  id: string;
  ts: string;
  initials: string;
  score: number;
  input: InputMethod;
  city: string;
  country: string;
}

// Keyboard and touch players each have their own top 10.
export type Boards = Record<InputMethod, Score[]>;

// Loads both boards once. null until they arrive.
export function useScores() {
  const [boards, setBoards] = useState<Boards | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let live = true;
    fetch("/api/snek/scores", { cache: "no-store" })
      .then(res => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((scores: Boards) => live && setBoards(scores))
      .catch(() => live && setLoadFailed(true));
    return () => {
      live = false;
    };
  }, []);

  return { boards, setBoards, loadFailed };
}
