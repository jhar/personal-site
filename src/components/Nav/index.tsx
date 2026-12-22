"use client";

import { useEffect, useRef, useState } from "react";
import Hamburger from "./Hamburger";
import Mobile from "./Mobile";
import { links } from "./links";
import NavAnchor from "./NavAnchor";

export default function Nav() {
  const [animated, setAnimated] = useState(false);
  const [showPanel, setShowPanel] = useState(false);

  const button = useRef<HTMLButtonElement>(null);

  const toggle = () => {
    setAnimated(true);
    setShowPanel((prev) => !prev);
  };

  useEffect(() => {
    function handleResize() {
      if (matchMedia("(min-width: 56rem)").matches) {
        setShowPanel(false);
      }
    }

    addEventListener("resize", handleResize);
    return () => removeEventListener("resize", handleResize);
  }, []);

  useEffect(() => {
    if (!showPanel) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      setShowPanel(false);
      button.current?.focus();
    }
    addEventListener("keydown", handleKey);
    return () => removeEventListener("keydown", handleKey);
  }, [showPanel]);

  return (
    <header className="box-border font-nav mx-0">
      <div className="flex justify-between text-ink-strong h-32 items-center m-auto max-w-5xl min-w-[230px] w-[86%]">
        <span className="py-1 text-2xl sm:text-3xl [letter-spacing:var(--t-nav-tracking)]">
          JUSTIN HARRISON
        </span>
        <Hamburger ref={button} open={showPanel} controls="mobile-menu" toggle={toggle} />
        <nav aria-label="Main" className="flex-row h-full hidden items-center nav:flex">
          {links.map((l) => (
            <NavAnchor
              key={l.text}
              {...l}
              className="hover:animate-pulse hover:text-link-hover pl-4 text-lg text-nav [letter-spacing:var(--t-nav-tracking)]"
            />
          ))}
        </nav>
      </div>
      <Mobile
        id="mobile-menu"
        animated={animated}
        showPanel={showPanel}
        toggle={toggle}
      />
    </header>
  );
}
