import { readFile } from "node:fs/promises";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { expect, it } from "vitest";
import * as resume from "./resume";

// The PDF breaks lines and spaces words its own way, and draws some hyphens as
// other characters.
const squash = (text: string) => text.normalize("NFKC").replace(/[‐‑‒–—]/g, "-").replace(/\s+/g, "");

// Every text on /resume; links are named differently in the PDF.
function texts(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return value && typeof value === "object" ? Object.values(value).flatMap(texts) : [];
}

it("says the same as resume.pdf", async () => {
  const pdf = await getDocument({ data: new Uint8Array(await readFile("public/resume.pdf")) }).promise;
  let found = "";
  for (let n = 1; n <= pdf.numPages; n++) {
    const { items } = await (await pdf.getPage(n)).getTextContent();
    found += squash(items.map((item) => ("str" in item ? item.str : "")).join(""));
  }
  const { contact, ...rest } = resume;
  const missing = [...texts(rest), ...contact.map((c) => c.text)].filter((text) => !found.includes(squash(text)));
  expect(missing).toEqual([]);
});
