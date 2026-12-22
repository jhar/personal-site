// Hooks that feed the reducer: the board's size, keyboard and touch input, and
// the step loop.

import { RefObject, useEffect, useRef } from "react";
import { Action, Direction, size } from "./engine";

type Dispatch = (action: Action) => void;

const KEYS: Record<string, Direction> = {
  w: "up",
  a: "left",
  s: "down",
  d: "right",
  ArrowUp: "up",
  ArrowLeft: "left",
  ArrowDown: "down",
  ArrowRight: "right",
};

// At most this many steps are run per animation frame; a slow frame drops the rest.
const MAX_STEPS_PER_FRAME = 4;

// Typing initials on the scoreboard must not steer, pause or restart the game.
function inScoreboard(target: EventTarget | null) {
  return target instanceof Element && target.closest("[data-scoreboard]") !== null;
}

// The newest callback, for effects that subscribe once.
function useLatest<T>(value: T) {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}

// Measures the SVG, reports its pixel size and gives the reducer a grid that fits.
export function useBoardSize(svgRef: RefObject<SVGSVGElement | null>, dispatch: Dispatch, onSize: (width: number, height: number) => void) {
  const onSizeRef = useLatest(onSize);
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const { width, height } = svg.getBoundingClientRect();
      onSizeRef.current(width, height);
      dispatch({ type: "resize", cols: Math.floor(width / size), rows: Math.floor(height / size) });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, [svgRef, dispatch, onSizeRef]);
}

// WASD or arrows steer, P pauses, R restarts. onSteer runs on every steering key.
export function useKeyboardControls(dispatch: Dispatch, onSteer: () => void) {
  const onSteerRef = useLatest(onSteer);
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      if (inScoreboard(event.target) || event.ctrlKey || event.metaKey || event.altKey) return;
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const direction = KEYS[key];
      if (direction) {
        // Arrow keys would scroll the page.
        event.preventDefault();
        onSteerRef.current();
        dispatch({ type: "turn", direction });
      } else if (event.repeat) {
        // Holding P or R down counts once.
      } else if (key === "p") {
        dispatch({ type: "togglePause" });
      } else if (key === "r") {
        dispatch({ type: "reset" });
      }
    };
    document.addEventListener("keydown", handleKeyPress);
    return () => document.removeEventListener("keydown", handleKeyPress);
  }, [dispatch, onSteerRef]);
}

// How far a finger moves before it counts as a swipe, in pixels.
const SWIPE = 20;
const HOLD_MS = 600;
const DOUBLE_TAP_MS = 300;

// Swipe to steer, tap to start, double-tap to pause, hold still to restart. A
// swipe steers as soon as it's long enough, so one drag can make several turns.
// onSwipe runs on every swipe.
export function useTouchControls(wrapperRef: RefObject<HTMLElement | null>, dispatch: Dispatch, onSwipe: () => void) {
  const onSwipeRef = useLatest(onSwipe);
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    // Where the current swipe is measured from; it moves along with every turn.
    let x = 0, y = 0;
    let lastTapTime = 0;
    let holdTimer: ReturnType<typeof setTimeout> | undefined;
    // Whether this touch has already done something, so lifting it isn't a tap.
    let used = false;

    const handleTouchStart = (e: TouchEvent) => {
      if (inScoreboard(e.target)) return;
      e.preventDefault();
      clearTimeout(holdTimer);
      x = e.touches[0].clientX;
      y = e.touches[0].clientY;
      used = false;
      holdTimer = setTimeout(() => {
        used = true;
        dispatch({ type: "reset" });
      }, HOLD_MS);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (inScoreboard(e.target)) return;
      const dx = e.touches[0].clientX - x;
      const dy = e.touches[0].clientY - y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE) return;
      clearTimeout(holdTimer);
      used = true;
      x += dx;
      y += dy;
      onSwipeRef.current();
      const direction: Direction = Math.abs(dx) > Math.abs(dy)
        ? (dx > 0 ? "right" : "left")
        : (dy > 0 ? "down" : "up");
      dispatch({ type: "turn", direction });
    };

    const handleTouchEnd = (e: TouchEvent) => {
      if (inScoreboard(e.target)) return;
      clearTimeout(holdTimer);
      if (used) return;
      const now = Date.now();
      if (now - lastTapTime < DOUBLE_TAP_MS) {
        dispatch({ type: "togglePause" });
        lastTapTime = 0;
      } else {
        dispatch({ type: "start" });
        lastTapTime = now;
      }
    };

    const handleTouchCancel = () => clearTimeout(holdTimer);

    wrapper.addEventListener("touchstart", handleTouchStart, { passive: false });
    wrapper.addEventListener("touchmove", handleTouchMove, { passive: true });
    wrapper.addEventListener("touchend", handleTouchEnd);
    wrapper.addEventListener("touchcancel", handleTouchCancel);
    return () => {
      clearTimeout(holdTimer);
      wrapper.removeEventListener("touchstart", handleTouchStart);
      wrapper.removeEventListener("touchmove", handleTouchMove);
      wrapper.removeEventListener("touchend", handleTouchEnd);
      wrapper.removeEventListener("touchcancel", handleTouchCancel);
    };
  }, [wrapperRef, dispatch, onSwipeRef]);
}

// Pauses a running game when its tab is hidden.
export function usePauseWhenHidden(dispatch: Dispatch) {
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden) dispatch({ type: "pause" });
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, [dispatch]);
}

// The loop: every animation frame, run however many steps the time since the
// last frame covers. It restarts whenever the step interval changes.
export function useGameLoop(isRunning: boolean, interval: number, dispatch: Dispatch) {
  useEffect(() => {
    if (!isRunning) return;
    let frame = 0;
    let last = performance.now();
    let owed = 0;
    const tick = (now: number) => {
      // A background tab or a long stall counts as one short frame.
      owed += Math.min(now - last, 100);
      last = now;
      const count = Math.min(MAX_STEPS_PER_FRAME, Math.floor(owed / interval));
      if (count > 0) {
        owed = count === MAX_STEPS_PER_FRAME ? 0 : owed - count * interval;
        dispatch({ type: "steps", count });
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [isRunning, interval, dispatch]);
}
