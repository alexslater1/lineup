import { useState } from "react";
import { loadExport } from "../data/export.ts";
import { exportName } from "../lib/export.ts";
import "../styles/export-button.css";

/** Downloads a copy of everything the owner has entered. */
export function ExportButton() {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    setFailed(false);
    try {
      saveFile(await loadExport(), exportName(new Date()));
    } catch (error) {
      console.error(error);
      setFailed(true);
    }
    setBusy(false);
  }

  return (
    <div className="export-button">
      <button type="button" disabled={busy} onClick={download}>
        {busy ? "Exporting…" : "Export everything I've entered"}
      </button>
      <p>
        Marks, Spotify pages, gigs added by hand and the diary, in one file.
      </p>
      {failed && (
        <p role="alert">
          Couldn't export everything. Check your connection and try again.
        </p>
      )}
    </div>
  );
}

function saveFile(contents: string, name: string) {
  const url = URL.createObjectURL(
    new Blob([contents], { type: "application/json" }),
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
