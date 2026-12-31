import type { Status } from "../lib/marks.ts";
import "../styles/toggle.css";

const CHOICES: { status: Status | null; text: string }[] = [
  { status: null, text: "All" },
  { status: "unjudged", text: "Not judged yet" },
];

const OWNER_CHOICES: typeof CHOICES = [
  ...CHOICES,
  { status: "interested", text: "Interested" },
  { status: "going", text: "Going" },
];

interface StatusFilterProps {
  /** The status to show, or null for every gig. */
  status: Status | null;
  /** Whether to offer the gig marks, which visitors can't see. */
  withGigMarks: boolean;
  onChange(status: Status | null): void;
}

export function StatusFilter({
  status,
  withGigMarks,
  onChange,
}: StatusFilterProps) {
  const choices = withGigMarks ? OWNER_CHOICES : CHOICES;
  return (
    <div className="toggle" role="group" aria-label="Gigs to show">
      {choices.map((choice) => (
        <button
          key={choice.text}
          type="button"
          aria-pressed={choice.status === status}
          onClick={() => onChange(choice.status)}
        >
          {choice.text}
        </button>
      ))}
    </div>
  );
}
