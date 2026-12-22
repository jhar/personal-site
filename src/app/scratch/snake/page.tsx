import { pageMetadata } from "@/lib/metadata";
import SnekVG from "@/components/SnekVG";

export const metadata = pageMetadata({ title: "Snake", path: "/scratch/snake" });

export default function Snake() {
  return (
    <>
      <h1 className="sr-only">Snek-VG</h1>
      <SnekVG />
    </>
  );
}
