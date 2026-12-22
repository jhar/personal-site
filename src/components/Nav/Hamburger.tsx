interface HamburgerProps {
  open: boolean;
  controls: string;
  toggle: () => void;
  ref: React.Ref<HTMLButtonElement>;
}

export default function Hamburger({ open, controls, toggle, ref }: HamburgerProps) {
  return (
    <button
      type="button"
      ref={ref}
      className="block cursor-pointer p-2 -mr-2 nav:hidden w-10"
      aria-label="Menu"
      aria-expanded={open}
      aria-controls={controls}
      onClick={toggle}
    >
      <svg
        aria-hidden="true"
        className="fill-ink-strong"
        fill="currentColor"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 50 50"
        width="100%"
      >
        <path d="M 0 7.5 L 0 12.5 L 50 12.5 L 50 7.5 Z M 0 22.5 L 0 27.5 L 50 27.5 L 50 22.5 Z M 0 37.5 L 0 42.5 L 50 42.5 L 50 37.5 Z" />
      </svg>
    </button>
  );
}
