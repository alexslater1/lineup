import { useState } from "react";
import type { Artist, ChosenPage } from "../lib/gigs.ts";
import { spotifyIdIn } from "../lib/spotify.ts";
import "../styles/page-chooser.css";

interface PageChooserProps {
  artist: Artist;
  /**
   * Saves the page, or goes back to the one found for the artist if it's null.
   * Returns a message if it couldn't.
   */
  onChoose(page: ChosenPage | null): Promise<string | null>;
}

/** Lets the owner put right an artist's Spotify page. */
export function PageChooser({ artist, onChoose }: PageChooserProps) {
  const { name, spotifyId, chosenPage } = artist;
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function close() {
    setOpen(false);
    setProblem(null);
  }

  async function choose(page: ChosenPage | null) {
    setBusy(true);
    setProblem(null);
    const failure = await onChoose(page);
    setBusy(false);
    if (failure) setProblem(failure);
    else close();
  }

  function submit(form: FormData) {
    const chosenId = spotifyIdIn(String(form.get("link")).trim(), "artist");
    if (chosenId) {
      choose({ spotifyId: chosenId });
    } else {
      setProblem(
        "That isn't an artist's page. The link should start with https://open.spotify.com/artist/",
      );
    }
  }

  if (!open) {
    const text = chosenPage
      ? "Change page"
      : spotifyId
        ? "Wrong page?"
        : "Add page";
    return (
      <button
        className="choose-page"
        type="button"
        aria-label={`${text} (${name} on Spotify)`}
        onClick={() => setOpen(true)}
      >
        {text}
      </button>
    );
  }

  return (
    <form
      className="page-chooser"
      onSubmit={(e) => {
        e.preventDefault(); // keeps the link if it can't be saved
        submit(new FormData(e.currentTarget));
      }}
    >
      <label>
        Link to {name} on Spotify
        <input
          name="link"
          inputMode="url"
          autoComplete="off"
          placeholder="https://open.spotify.com/artist/"
          autoFocus
          required
        />
      </label>
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" disabled={busy}>
        Save
      </button>
      {chosenPage?.spotifyId !== null && (
        <button
          type="button"
          disabled={busy}
          onClick={() => choose({ spotifyId: null })}
        >
          Not on Spotify
        </button>
      )}
      {chosenPage && (
        <button type="button" disabled={busy} onClick={() => choose(null)}>
          Undo my choice
        </button>
      )}
      <button type="button" disabled={busy} onClick={close}>
        Cancel
      </button>
    </form>
  );
}
