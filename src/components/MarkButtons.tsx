import { useState } from "react";
import type { Mark } from "../lib/marks.ts";
import "../styles/mark-buttons.css";

const CHOICES: { mark: Mark; label: string }[] = [
  { mark: "tick", label: "Tick" },
  { mark: "cross", label: "Cross" },
  { mark: "heard", label: "Heard" },
];

interface MarkButtonsProps {
  artistName: string;
  mark: Mark | null;
  /** Saves the new mark, or returns a message saying why it couldn't. */
  onChange(mark: Mark | null): Promise<string | null>;
}

/** The owner's marks for an artist. Pressing the chosen one takes it off. */
export function MarkButtons({ artistName, mark, onChange }: MarkButtonsProps) {
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function change(next: Mark | null) {
    setSaving(true);
    setProblem(null);
    setProblem(await onChange(next));
    setSaving(false);
  }

  return (
    <div
      className="mark-buttons"
      role="group"
      aria-label={`Mark ${artistName}`}
    >
      {CHOICES.map((choice) => (
        <button
          key={choice.mark}
          type="button"
          aria-pressed={choice.mark === mark}
          disabled={saving}
          onClick={() => change(choice.mark === mark ? null : choice.mark)}
        >
          {choice.label}
        </button>
      ))}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
