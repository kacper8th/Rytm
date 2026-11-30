import type { ActionState } from "../load-state";

type RetryErrorProps = {
  /** What failed, e.g. "Nie udało się wczytać zadań." */
  text: string;
  /** From the error. */
  message: string;
  onRetry: () => void;
  /** Given = a "Zamknij" button that hides the error. */
  onDismiss?: () => void;
};

/** Error with "Spróbuj ponownie" (and optionally "Zamknij"), e.g. when loading or a save failed. */
export function RetryError({ text, message, onRetry, onDismiss }: RetryErrorProps) {
  return (
    <div className="status is-error" role="alert">
      <span>
        {text} {message}
      </span>
      <button type="button" className="button" onClick={onRetry}>
        Spróbuj ponownie
      </button>
      {onDismiss && (
        <button type="button" className="button" onClick={onDismiss}>
          Zamknij
        </button>
      )}
    </div>
  );
}

/**
 * State of a save from useAction(): "Zapisywanie…" while it runs, `errorText` with a retry when it failed
 * (and "Zamknij" when `onDismiss` is given, e.g. useAction's dismiss).
 */
export function ActionStatus({ action, errorText, onDismiss }: { action: ActionState; errorText: string; onDismiss?: () => void }) {
  if (action.status === "saving") return <p className="status">Zapisywanie…</p>;
  if (action.status === "error") {
    return <RetryError text={errorText} message={action.message} onRetry={action.retry} onDismiss={onDismiss} />;
  }
  return null;
}
