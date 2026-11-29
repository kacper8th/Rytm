import { useState } from "react";
import "./NameForm.css";

type NameFormProps = {
  /** Label above the field (Polish), e.g. "Nazwa jadłospisu". */
  label: string;
  initial: string;
  /** Must match the limit of the API that saves the name. */
  maxLength: number;
  /** A save is running: the buttons are blocked, "Zapisz" says "Zapisywanie…". */
  busy: boolean;
  /** Message of a failed save, shown under the form; omit when the screen shows errors itself. */
  error?: string;
  /** Field and buttons in one row (e.g. in a list); otherwise the buttons are under the field. */
  inline?: boolean;
  /** Gets the trimmed name, never empty. */
  onSave: (name: string) => void;
  onCancel: () => void;
};

/** Form that renames one thing: text field, "Zapisz" (also Enter; not for an empty name), "Anuluj". */
export function NameForm({ label, initial, maxLength, busy, error, inline, onSave, onCancel }: NameFormProps) {
  const [name, setName] = useState(initial);
  const trimmed = name.trim();

  return (
    <form
      className={"name-form" + (inline ? " is-inline" : "")}
      onSubmit={(e) => {
        e.preventDefault();
        if (trimmed && !busy) onSave(trimmed);
      }}
    >
      <label className="name-form-field">
        <span>{label}</span>
        <input
          type="text"
          className="input"
          maxLength={maxLength}
          value={name}
          autoFocus
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      <div className="actions">
        <button type="submit" className="button is-primary" disabled={busy || !trimmed}>
          {busy ? "Zapisywanie…" : "Zapisz"}
        </button>
        <button type="button" className="button" disabled={busy} onClick={onCancel}>
          Anuluj
        </button>
      </div>
      {error !== undefined && (
        <p className="status is-error name-form-error" role="alert">
          Nie udało się zapisać. {error}
        </p>
      )}
    </form>
  );
}
