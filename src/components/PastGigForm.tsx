import { useEffect, useState } from "react";
import { deleteDiaryGig, saveDiaryGig } from "../data/diary.ts";
import { loadVenues } from "../data/gigs.ts";
import { tonight } from "../lib/dates.ts";
import {
  readDiaryForm,
  readReview,
  venueSuggestions,
  type DiaryGig,
} from "../lib/diary.ts";
import "../styles/form.css";

const RATINGS = [10, 9, 8, 7, 6, 5, 4, 3, 2, 1];

interface PastGigFormProps {
  /** The gig to change, or null to add one. */
  gig: DiaryGig | null;
  /** Every gig in the diary, for suggesting their venues. */
  gigs: DiaryGig[];
  /** Called once it's saved. The form stays busy until this finishes. */
  onSaved(): Promise<void>;
  onDeleted(): void;
}

/** Adds a gig to the diary, or rates, corrects or deletes one that's there. */
export function PastGigForm({
  gig,
  gigs,
  onSaved,
  onDeleted,
}: PastGigFormProps) {
  // Made once, so saving again after a lost reply can't add the gig twice
  const [sourceId] = useState(
    () => gig?.sourceId ?? `by-hand:${crypto.randomUUID()}`,
  );
  const [calendarVenues, setCalendarVenues] = useState<string[]>([]);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Any venue can be typed, so the form still works without these
    loadVenues().then(
      (venues) => setCalendarVenues(venues.map(({ name }) => name)),
      console.error,
    );
  }, []);

  async function submit(form: FormData) {
    const entry = readDiaryForm(form, sourceId);
    if (entry.artists.length === 0 && !entry.title) {
      setProblem("Add at least one artist, or a festival's name.");
      return;
    }
    setBusy(true);
    setProblem(null);
    if (await saveDiaryGig(entry, readReview(form))) {
      await onSaved();
    } else {
      setProblem("Couldn't save that. Check your connection and try again.");
    }
    setBusy(false);
  }

  async function confirmDelete(id: number) {
    if (
      !window.confirm(
        "Delete this gig from the diary, with any rating and note? This can't be undone.",
      )
    ) {
      return;
    }
    setBusy(true);
    setProblem(null);
    if (await deleteDiaryGig(id)) {
      onDeleted();
      return;
    }
    setProblem("Couldn't delete that. Check your connection and try again.");
    setBusy(false);
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault(); // keeps what was typed if it can't be saved
        submit(new FormData(e.currentTarget));
      }}
    >
      <h2>{gig ? "Edit past gig" : "Add a past gig"}</h2>
      <label>
        Date
        <input
          type="date"
          name="night"
          defaultValue={gig?.night}
          min="1950-01-01" // typing 25 for the year gives 0025
          max={tonight()}
          required
        />
      </label>
      <label>
        Venue
        <input
          name="venue"
          list="venue-suggestions"
          autoComplete="off"
          pattern=".*\S.*"
          title="The venue's name"
          defaultValue={gig?.venue}
          required
        />
      </label>
      <datalist id="venue-suggestions">
        {venueSuggestions([
          ...gigs.map(({ venue }) => venue),
          ...calendarVenues,
        ]).map((name) => (
          <option key={name} value={name} />
        ))}
      </datalist>
      <label>
        City, if known
        <input name="city" defaultValue={gig?.city ?? ""} />
      </label>
      <label>
        Festival name, if it was one
        <input name="title" defaultValue={gig?.title ?? ""} />
      </label>
      <label>
        Artists, one per line, headliner first
        <textarea
          name="artists"
          rows={6}
          defaultValue={gig?.artists.map(({ name }) => name).join("\n")}
        />
      </label>
      <label>
        Rating
        <select name="rating" defaultValue={gig?.rating ?? ""}>
          <option value="">Not rated</option>
          {RATINGS.map((rating) => (
            <option key={rating} value={rating}>
              {rating}/10
            </option>
          ))}
        </select>
      </label>
      <label>
        Note, which only you can see
        <textarea name="note" rows={4} defaultValue={gig?.note ?? ""} />
      </label>
      {problem && <p role="alert">{problem}</p>}
      <button type="submit" disabled={busy}>
        {gig ? "Save changes" : "Add gig"}
      </button>
      {gig && (
        <button
          className="delete"
          type="button"
          disabled={busy}
          onClick={() => confirmDelete(gig.id)}
        >
          Delete gig
        </button>
      )}
    </form>
  );
}
