import { describe, expect, it } from "vitest";
import {
  artistSuggestions,
  isNewArtist,
  knownArtists,
  moveRow,
  namesInLines,
} from "./lineup.ts";

const KNOWN = knownArtists([
  "Pale Nettle",
  "The Nettles",
  "Élan",
  "Oak & Ash",
  "???",
]);

describe("artistSuggestions", () => {
  it("puts names that start with what's typed first", () => {
    expect(artistSuggestions(KNOWN, "nett")).toEqual([
      "The Nettles",
      "Pale Nettle",
    ]);
  });

  it("ignores accents, and finds a name that's only symbols", () => {
    expect(artistSuggestions(KNOWN, "ela")).toEqual(["Élan"]);
    expect(artistSuggestions(KNOWN, "??")).toEqual(["???"]);
  });

  it("suggests nothing until something is typed", () => {
    expect(artistSuggestions(KNOWN, " ")).toEqual([]);
  });

  it("stops at eight", () => {
    const many = Array.from({ length: 20 }, (_, i) => `Nettle ${i}`);
    expect(artistSuggestions(knownArtists(many), "nettle")).toHaveLength(8);
  });
});

describe("isNewArtist", () => {
  it("knows an artist spelled another way", () => {
    expect(isNewArtist(KNOWN, "nettles")).toBe(false);
    expect(isNewArtist(KNOWN, "Oak and Ash ")).toBe(false);
  });

  it("spots a misspelling, but not an empty line", () => {
    expect(isNewArtist(KNOWN, "The Netles")).toBe(true);
    expect(isNewArtist(KNOWN, " ")).toBe(false);
  });
});

describe("namesInLines", () => {
  it("takes one artist from each line, skipping blank ones", () => {
    expect(namesInLines("Mara Quill \r\n\r\n  Oak, Ash & Elm\r\n")).toEqual([
      "Mara Quill",
      "Oak, Ash & Elm",
    ]);
  });
});

describe("moveRow", () => {
  it("swaps a row with its neighbour", () => {
    const rows = ["Nettle", "Élan", "Mara Quill"].map((name, id) => ({
      id,
      name,
      seen: true,
    }));
    const names = (moved: typeof rows) => moved.map(({ name }) => name);
    expect(names(moveRow(rows, 2, -1))).toEqual([
      "Nettle",
      "Mara Quill",
      "Élan",
    ]);
    expect(names(moveRow(rows, 0, 1))).toEqual([
      "Élan",
      "Nettle",
      "Mara Quill",
    ]);
  });
});
