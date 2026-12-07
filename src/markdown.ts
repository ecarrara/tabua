// How a note looks while it is edited: Markdown's marks are styled in place
// (the text stays as typed), and the names calculations use are colored.

import type { EditorDecoration } from "nsh/base";
import type { LineResult } from "./engine/engine";

export const FONT_SIZE = 15;
export const LINE_HEIGHT = 26;
const HEADING_SIZES = [24, 20, 17, 15, 15, 15];

function span(line: number, start: number, end: number, rest: Omit<EditorDecoration, "range">): EditorDecoration {
  return { range: { start: { line, column: start }, end: { line, column: end } }, ...rest };
}

export function decorate(text: string, results: LineResult[]): EditorDecoration[] {
  const out: EditorDecoration[] = [];
  const lines = text.split("\n");
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    const heading = /^(\s*#{1,6}\s+)(.*)$/.exec(line);
    if (heading) {
      const fontSize = HEADING_SIZES[heading[1].trim().length - 1];
      out.push(span(i, 0, heading[1].length, { fontSize, class: "text-muted-foreground/50 font-bold" }));
      if (heading[2]) out.push(span(i, heading[1].length, line.length, { fontSize, class: "font-bold" }));
      continue;
    }

    const comment = line.indexOf("//");
    const end = comment >= 0 ? comment : line.length;
    if (comment >= 0) out.push(span(i, comment, line.length, { class: "text-muted-foreground italic" }));

    const marker = /^(\s*)([-*+]|\d+[.)])(\s+)(\[[ xX]\])?/.exec(line);
    if (marker && marker[0].length <= end) {
      const start = marker[1].length;
      out.push(span(i, start, start + marker[2].length, { class: "text-muted-foreground" }));
      if (marker[4]) {
        const box = marker[0].length - marker[4].length;
        out.push(span(i, box, marker[0].length, { class: "text-muted-foreground" }));
      }
    }

    const result = results[i];
    if (result?.kind === "calc") {
      // A label before the calculation ("Rent: 1,200") reads as text.
      const labelStart = marker ? marker[0].length : 0;
      if (result.from > labelStart) out.push(span(i, labelStart, result.from, { class: "text-muted-foreground" }));
      for (const name of result.names) out.push(span(i, name.start, name.end, { class: "text-variable" }));
      continue;
    }

    // Prose: **bold** and `code`.
    for (const m of line.slice(0, end).matchAll(/\*\*[^*]+\*\*|`[^`]+`/g)) {
      const start = m.index;
      const stop = start + m[0].length;
      if (m[0].startsWith("`")) out.push(span(i, start, stop, { class: "bg-muted text-muted-foreground" }));
      else out.push(span(i, start, stop, { class: "font-bold" }));
    }
  }
  return out;
}
