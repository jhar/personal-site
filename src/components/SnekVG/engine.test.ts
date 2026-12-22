import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  deviantChance,
  Direction,
  FRENZY_MS,
  Game,
  inFrenzy,
  JUKE_ENERGY,
  JUKE_POINTS,
  level,
  MAX_LEVEL,
  newGame,
  reduce,
  stepInterval,
  SUS_PENALTY,
} from "./engine";

const COLS = 20;
const ROWS = 15;

// A running game heading right from (5, 5), with its grub out of the way.
function game(over: Partial<Game> = {}): Game {
  return {
    ...newGame(100, 0, COLS, ROWS),
    started: true,
    direction: "right",
    head: { x: 5, y: 5 },
    body: [3, 4, 5].map((x, id) => ({ x, y: 5, id: -id - 1 })),
    grub: { x: 0, y: 14 },
    ...over,
  };
}
const steps = (g: Game, count = 1) => reduce(g, { type: "steps", count });
const turn = (g: Game, direction: Direction) => reduce(g, { type: "turn", direction });
const at = (x: number, y = 5) => ({ x, y });
// Every roll and position the engine picks comes from Math.random. Tests get the
// same sequence every run, or one fixed value from roll().
beforeEach(() => {
  let seed = 1;
  vi.spyOn(Math, "random").mockImplementation(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
});
const roll = (value: number) => vi.spyOn(Math, "random").mockReturnValue(value);

afterEach(() => vi.restoreAllMocks());

describe("moving", () => {
  it("steps forward and keeps its length", () => {
    const g = steps(game(), 4);
    expect(g.head).toEqual(at(9));
    expect(g.body).toHaveLength(3);
  });

  it("comes back in on the opposite edge", () => {
    expect(steps(game({ head: at(COLS - 1), body: [] })).head).toEqual(at(0));
  });

  it("ignores reversing, and queues at most two turns", () => {
    expect(turn(game(), "left").turns).toEqual([]);
    const g = turn(turn(turn(game(), "up"), "left"), "down");
    expect(g.turns).toEqual(["up", "left"]);
    expect(steps(g, 2).head).toEqual(at(4, 4));
  });

  it("ends the game when it hits itself, but not its vacated tail", () => {
    const square = [at(5, 6), at(6, 6), at(6, 5), at(5, 5)].map((c, id) => ({ ...c, id: -id - 1 }));
    // Going down from (5, 5) moves onto (5, 6), the tail.
    const long = game({ body: square, eaten: 2, turns: ["down"] });
    expect(steps(long).over).toBe(true);
    expect(steps({ ...long, eaten: 1 }).over).toBe(false);
  });
});

describe("eating", () => {
  it("grows by one and scores one for a grub, and drops another", () => {
    roll(0.99);
    const g = steps(game({ grub: at(6) }));
    expect([g.score, g.eaten]).toEqual([1, 1]);
    expect(g.grub).not.toBeNull();
    expect(g.grub).not.toEqual(at(6));
  });

  it("removes the disco grub when the regular one is eaten instead", () => {
    roll(0.99);
    expect(steps(game({ grub: at(6), disco: at(1, 1) })).disco).toBeNull();
  });

  it("takes points for a sus grub, never below zero", () => {
    const sus = { ...at(6), tell: null, lastTell: null, tellUntil: 0, nextTellAt: 1e9 };
    expect(steps(game({ sus, score: 10 })).score).toBe(10 - SUS_PENALTY);
    expect(steps(game({ sus, score: 1 })).score).toBe(0);
  });

  it("scores a caught juke grub", () => {
    const juke = { ...at(6), energy: 0, nextMoveAt: 0 };
    expect(steps(game({ grub: null, juke, score: 5 })).score).toBe(5 + JUKE_POINTS);
  });
});

describe("deviant grubs", () => {
  // Eats a grub with the given roll; at score 0 each kind has an 8% slice.
  const after = (value: number, eaten = 10) => {
    roll(value);
    return steps(game({ grub: at(6), eaten, score: 0 }));
  };

  it("drops a juke alone, never with a regular grub", () => {
    const g = after(0.01);
    expect(g.juke?.energy).toBe(JUKE_ENERGY);
    expect([g.grub, g.disco, g.sus]).toEqual([null, null, null]);
  });

  it("drops disco or sus next to a regular grub, never both", () => {
    const disco = after(0.12);
    expect([disco.grub, disco.disco].every(Boolean)).toBe(true);
    expect([disco.sus, disco.juke]).toEqual([null, null]);
    const sus = after(0.2);
    expect([sus.grub, sus.sus].every(Boolean)).toBe(true);
    expect([sus.disco, sus.juke]).toEqual([null, null]);
  });

  it("waits for a few regular grubs first", () => {
    const g = after(0.01, 0);
    expect(g.juke).toBeNull();
    expect(g.grub).not.toBeNull();
  });

  it("gets likelier with the score, up to a cap", () => {
    expect(deviantChance(0)).toBeCloseTo(0.08);
    expect(deviantChance(60)).toBeCloseTo(0.2);
    expect(deviantChance(500)).toBeCloseTo(0.2);
  });
});

describe("frenzy", () => {
  it("starts with a disco grub, which is worth nothing itself, and ends", () => {
    let g = steps(game({ disco: at(6) }));
    expect(inFrenzy(g)).toBe(true);
    expect(g.score).toBe(0);
    expect(g.bonuses.length).toBeGreaterThan(0);
    g = steps({ ...g, clock: g.clock + FRENZY_MS, frenzyCaught: true });
    expect(inFrenzy(g)).toBe(false);
    expect(g.bonuses).toEqual([]);
    // One segment for the whole frenzy, if anything was caught.
    expect(g.eaten).toBe(1);
  });
});

describe("speed", () => {
  it("goes up a level every five grubs, to a limit", () => {
    expect(level(game({ eaten: 4 }))).toBe(1);
    expect(level(game({ eaten: 5 }))).toBe(2);
    const fastest = game({ eaten: 1000 });
    expect(level(fastest)).toBe(MAX_LEVEL);
    // Level 1 is 6% slower than the original speed; the top is twice the original.
    expect(stepInterval(fastest)).toBeCloseTo(100 * 0.94 * 0.5);
  });
});

describe("starting, pausing and resizing", () => {
  it("only moves while running", () => {
    const paused = reduce(game(), { type: "pause" });
    expect(paused.paused).toBe(true);
    expect(steps(paused)).toBe(paused);
    expect(reduce(paused, { type: "pause" })).toBe(paused);
    expect(reduce(paused, { type: "togglePause" }).paused).toBe(false);
  });

  it("doesn't pause a game that hasn't started", () => {
    const fresh = newGame(100, 0, COLS, ROWS);
    expect(reduce(fresh, { type: "pause" })).toBe(fresh);
  });

  it("restarts from scratch as a new round", () => {
    const g = reduce(game({ score: 9, eaten: 9, over: true }), { type: "reset" });
    expect([g.score, g.eaten, g.over, g.round, g.started]).toEqual([0, 0, false, 1, true]);
  });

  it("pulls everything back onto a smaller board", () => {
    const g = reduce(game({ head: at(19, 14), grub: at(18, 14) }), { type: "resize", cols: 10, rows: 8 });
    expect(g.head).toEqual(at(9, 7));
    expect(g.grub).toEqual(at(9, 7));
  });
});
