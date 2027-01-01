import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type KeyboardEvent,
} from "react";
import { loadArtistNames } from "../data/artists.ts";
import {
  artistSuggestions,
  isNewArtist,
  knownArtists,
  moveRow,
  namesInLines,
  type KnownArtist,
  type LineupRow,
} from "../lib/lineup.ts";
import "../styles/lineup-editor.css";

interface LineupEditorProps {
  /** Who is on the bill to start with, headliner first. */
  artists: { name: string; seen?: boolean }[];
  /** Whether to ask who was missed, which only makes sense for a past gig. */
  asksSeen?: boolean;
}

/**
 * The part of a gig's form that lists its artists, each in an "artist" field.
 * Ticking "Didn't see" adds a "missed" field with their place, from 0.
 */
export function LineupEditor({ artists, asksSeen }: LineupEditorProps) {
  const [rows, setRows] = useState<LineupRow[]>(() =>
    (artists.length > 0 ? artists : [{ name: "" }]).map(
      ({ name, seen = true }, id) => ({ id, name, seen }),
    ),
  );
  const nextId = useRef(rows.length);
  // The row to put the cursor in when it appears
  const [addedId, setAddedId] = useState<number | null>(null);
  const [known, setKnown] = useState<KnownArtist[] | null>(null);

  useEffect(() => {
    // Any name can be typed, so the form still works without these
    loadArtistNames().then(
      (names) => setKnown(knownArtists(names)),
      console.error,
    );
  }, []);

  function newRow(name: string): LineupRow {
    return { id: nextId.current++, name, seen: true };
  }

  function addAt(index: number) {
    const added = newRow("");
    setRows(rows.toSpliced(index, 0, added));
    setAddedId(added.id);
  }

  function change(index: number, changes: Partial<LineupRow>) {
    setRows(rows.with(index, { ...rows[index], ...changes }));
  }

  function addOnEnter(event: KeyboardEvent, index: number) {
    if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
    event.preventDefault(); // it would save the form
    if (rows[index].name.trim()) addAt(index + 1);
  }

  /** Gives each line of a pasted line-up its own row. */
  function pasteLines(event: ClipboardEvent, index: number) {
    const names = namesInLines(event.clipboardData.getData("text"));
    if (names.length < 2) return;
    event.preventDefault();
    const replaced = rows[index].name.trim() ? 0 : 1;
    setRows(
      rows.toSpliced(index + 1 - replaced, replaced, ...names.map(newRow)),
    );
  }

  return (
    <fieldset className="lineup-editor">
      <legend>Artists, headliner first</legend>
      <ol>
        {rows.map(({ id, name, seen }, index) => (
          <li key={id} className={seen ? undefined : "missed"}>
            <ArtistInput
              label={index === 0 ? "Headliner" : `Artist ${index + 1}`}
              name={name}
              known={known}
              autoFocus={id === addedId}
              onChange={(name) => change(index, { name })}
              onKeyDown={(event) => addOnEnter(event, index)}
              onPaste={(event) => pasteLines(event, index)}
            />
            <button
              type="button"
              aria-label={`Move ${name || "this artist"} up`}
              disabled={index === 0}
              onClick={() => setRows(moveRow(rows, index, -1))}
            >
              ↑
            </button>
            <button
              type="button"
              aria-label={`Move ${name || "this artist"} down`}
              disabled={index === rows.length - 1}
              onClick={() => setRows(moveRow(rows, index, 1))}
            >
              ↓
            </button>
            <button
              type="button"
              aria-label={`Remove ${name || "this artist"}`}
              onClick={() => setRows(rows.toSpliced(index, 1))}
            >
              ×
            </button>
            <div className="about">
              {index === 0 && <span>Headliner</span>}
              {known && isNewArtist(known, name) && (
                <span className="new">New artist, so check the spelling</span>
              )}
              {asksSeen && (
                <label>
                  <input
                    type="checkbox"
                    name="missed"
                    aria-label={`Didn't see ${name || "this artist"}`}
                    value={index}
                    checked={!seen}
                    onChange={(event) =>
                      change(index, { seen: !event.target.checked })
                    }
                  />
                  Didn't see
                </label>
              )}
            </div>
          </li>
        ))}
      </ol>
      <button className="add" type="button" onClick={() => addAt(rows.length)}>
        Add an artist
      </button>
    </fieldset>
  );
}

interface ArtistInputProps {
  label: string;
  name: string;
  /** Null until they've loaded. */
  known: KnownArtist[] | null;
  autoFocus: boolean;
  onChange(name: string): void;
  onKeyDown(event: KeyboardEvent): void;
  onPaste(event: ClipboardEvent): void;
}

function ArtistInput({
  label,
  name,
  known,
  onChange,
  ...input
}: ArtistInputProps) {
  const listId = useId();
  return (
    <>
      <input
        {...input}
        name="artist"
        aria-label={label}
        list={listId}
        autoComplete="off"
        value={name}
        onChange={(event) => onChange(event.target.value)}
      />
      <datalist id={listId}>
        {artistSuggestions(known ?? [], name).map((suggestion) => (
          <option key={suggestion} value={suggestion} />
        ))}
      </datalist>
    </>
  );
}
