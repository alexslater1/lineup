import { useState } from "react";
import { deleteGig, saveGig } from "../data/gigs.ts";
import { tonight } from "../lib/dates.ts";
import { gigFormValues, readGigForm, type GigEntry } from "../lib/gigEntry.ts";
import { venuesByName, type Gig, type Venue } from "../lib/gigs.ts";
import "../styles/form.css";

interface GigFormProps {
  /** The gig to change, or null to add one. */
  gig: Gig | null;
  venues: Venue[];
  /** Called once it's saved. The form stays busy until this finishes. */
  onSaved(id: number, entry: GigEntry): Promise<void>;
  onDeleted?(): void;
}

/** Adds a gig by hand, or changes or deletes one that was. */
export function GigForm({ gig, venues, onSaved, onDeleted }: GigFormProps) {
  // Made once, so saving again after a lost reply can't add the gig twice
  const [sourceId] = useState(() => gig?.sourceId ?? crypto.randomUUID());
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const values = gig && gigFormValues(gig);
  const choices = venuesByName(venues).filter(
    ({ id, listed }) => listed || id === gig?.venueId,
  );

  async function submit(form: FormData) {
    const entry = readGigForm(form, sourceId);
    if (entry.artists.length === 0) {
      setProblem("Add at least one artist.");
      return;
    }
    setBusy(true);
    setProblem(null);
    const id = await saveGig(entry, gig?.artists ?? []);
    if (id === null) {
      setProblem("Couldn't save that. Check your connection and try again.");
    } else {
      await onSaved(id, entry);
    }
    setBusy(false);
  }

  async function confirmDelete(id: number) {
    if (!window.confirm("Delete this gig, and your mark if it has one?")) {
      return;
    }
    setBusy(true);
    setProblem(null);
    if (await deleteGig(id)) {
      onDeleted?.();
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
      <h2>{gig ? "Edit gig" : "Add a gig"}</h2>
      <label>
        Venue
        <select name="venue" defaultValue={values?.venue ?? ""} required>
          <option value="" disabled>
            Choose a venue
          </option>
          {choices.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Date
        <input
          type="date"
          name="day"
          defaultValue={values?.day}
          min={gig ? undefined : tonight()}
          required
        />
      </label>
      <label>
        Start time, if known
        <input type="time" name="time" defaultValue={values?.time} />
      </label>
      <label>
        Artists, one per line, headliner first
        <textarea
          name="artists"
          rows={4}
          defaultValue={values?.artists}
          required
        />
      </label>
      <label>
        Price in pounds, if known
        <input
          type="number"
          name="price"
          min={0}
          step={0.01}
          inputMode="decimal"
          defaultValue={values?.price}
        />
      </label>
      <label>
        Ticket link, if there is one
        <input
          type="url"
          name="ticketUrl"
          pattern="[Hh][Tt][Tt][Pp][Ss]?://.+"
          title="A web address starting with https://"
          placeholder="https://"
          defaultValue={values?.ticketUrl}
        />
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
