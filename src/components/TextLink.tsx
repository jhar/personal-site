import Link from "next/link";
import type { ComponentProps } from "react";

export const linkStyle = "hover:animate-pulse hover:text-link-hover text-link";

// A link inside text. Paths on this site navigate in the browser; anything else
// (other sites, mailto:, files) is a plain <a>, as is anything marked `native`.
export default function TextLink({ native, href, ...props }: ComponentProps<"a"> & { href: string; native?: boolean }) {
  if (native || !href.startsWith("/")) return <a className={linkStyle} href={href} {...props} />;
  return <Link className={linkStyle} href={href} {...props} />;
}
