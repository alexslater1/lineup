import { load } from "cheerio";
import { isPlaceholder, LAST_AND } from "./title.ts";

const LONGEST_NAME = 40;
const LONGEST_BILLING = 200; // anything longer is about the band

// "Night Owls presents PALE KITES plus support from NIGHT BUS live at The Hall",
// but not "they have received support from the BBC"
const NAMED =
  /(?:^|\.\s+|\b(?:plus|with)\s+)(?:very\s+)?(?:special\s+)?(?:supports?|guests?)\b(?:\s+from)?(?:\s+with)?\s*:?\s+(?!\s|live\b|plus\b)(.+?)(?:\s+(?:plus\s+supports?|live)\b|\.\s|\.?$)/i;

// "Plus guests...", with their names in the next paragraph
const NAMED_NEXT =
  /^(?:(?:plus|with|\+)\s+)(?:special\s+)?(?:supports?|guests?)[\s.…:]*$/i;

const BETWEEN_NAMES = /\s*[,+|/]\s*(?:and\s+)?/;

/** The lines of each paragraph in a description, without the empty ones. */
export function paragraphsIn(html: string): string[][] {
  const page = load(html.replace(/\s+/g, " "));
  page("style, script").remove();
  page("br").replaceWith("\n");
  return page("p, h1, h2, h3, h4")
    .toArray()
    .map((paragraph) =>
      page(paragraph)
        .text()
        .split("\n")
        .map((line) => line.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0);
}

/** The support acts that a gig's description names, if it's clear who they are. */
export function supportIn(paragraphs: string[][]): string[] {
  const next = paragraphs.findIndex((lines) => NAMED_NEXT.test(lines.at(-1)!));
  if (next >= 0) return namesIn(paragraphs[next + 1] ?? []);
  for (const line of paragraphs.flat()) {
    const names = line.length <= LONGEST_BILLING && line.match(NAMED)?.[1];
    if (names) return namesIn([names]);
  }
  return [];
}

/** The acts on a line that a page keeps for them: "Support: Night Bus + Moth". */
export function actsInSupport(line: string): string[] {
  return namesIn([line.replace(/^(?:plus|supports?)\b:?\s*/i, "")]);
}

function namesIn(lines: string[]): string[] {
  const names = lines
    .flatMap((line) => line.split(BETWEEN_NAMES))
    .flatMap((part) => part.split(LAST_AND))
    .map((name) => name.trim())
    .filter((name) => !isPlaceholder(name));
  return names.every((name) => name.length <= LONGEST_NAME) ? names : [];
}
