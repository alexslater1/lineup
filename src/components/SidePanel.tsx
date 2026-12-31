import { useEffect, useRef, type ReactNode } from "react";
import "../styles/side-panel.css";

interface SidePanelProps {
  label: string;
  onClose(): void;
  children: ReactNode;
}

/** A panel over the right of the page, or all of it on a phone. */
export function SidePanel({ label, onClose, children }: SidePanelProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    // Strict mode runs this twice, and opening an open dialog is an error
    if (!dialog.current?.open) dialog.current?.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="side-panel"
      aria-label={label}
      onClose={onClose}
      onClick={(event) => {
        // The content fills the panel, so only the page behind it gets here
        if (event.target === dialog.current) dialog.current.close();
      }}
    >
      <div>
        <button
          className="close"
          type="button"
          onClick={() => dialog.current?.close()}
        >
          Close
        </button>
        {children}
      </div>
    </dialog>
  );
}
