const SEPARATOR =
  /\s+\+\s*|\s+w\/\s*|\s*\/\/\s*|\s+(?:feat\.?|ft\.?|featuring)\s+/i;

// The tour, or where it is: "Pale Kites - Autumn Tour", "Pale Kites | London"
const AFTER_NAME = /\s+[-–—|]\s+.*$|:\s.*$/;
const IN_LONDON = /\s+(?:live\s+in|comes\s+to|in)\s+london!?$/i;

// "Special guests", "supports TBC", "more TBA": acts still to be announced
const PLACEHOLDER =
  /^(?:(?:very\s+)?special\s+guests?|guests?|supports?(?:\s+acts?)?|headliner|more|friends)?\s*(?:tb[ac])?$/i;

/** Whether a name on a bill only stands in for an act to be announced. */
export function isPlaceholder(name: string): boolean {
  return PLACEHOLDER.test(name);
}

/** The acts named in a title, for listings that don't give them separately. */
export function actsInTitle(title: string): string[] {
  const acts = title
    .trim()
    .split(SEPARATOR)
    .map((part) => part.replace(AFTER_NAME, "").replace(IN_LONDON, "").trim())
    .filter((act) => !isPlaceholder(act));
  return acts.length > 0 ? acts : [title.trim()];
}
