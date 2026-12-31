import { useState } from "react";
import "../styles/mark-buttons.css";

interface MarkButtonsProps<M> {
  /** What the buttons are for, for screen readers. */
  label: string;
  choices: { mark: M; text: string }[];
  mark: M | null;
  /** Saves the new mark, or returns a message saying why it couldn't. */
  onChange(mark: M | null): Promise<string | null>;
}

/** The owner's marks to choose from. Pressing the chosen one takes it off. */
export function MarkButtons<M extends string>({
  label,
  choices,
  mark,
  onChange,
}: MarkButtonsProps<M>) {
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function change(next: M | null) {
    setSaving(true);
    setProblem(null);
    setProblem(await onChange(next));
    setSaving(false);
  }

  return (
    <div className="mark-buttons" role="group" aria-label={label}>
      {choices.map((choice) => (
        <button
          key={choice.mark}
          type="button"
          aria-pressed={choice.mark === mark}
          disabled={saving}
          onClick={() => change(choice.mark === mark ? null : choice.mark)}
        >
          {choice.text}
        </button>
      ))}
      {problem && <p role="alert">{problem}</p>}
    </div>
  );
}
