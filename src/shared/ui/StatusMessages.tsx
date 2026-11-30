import type { ActionState } from "../load-state";

/** Error with "Spróbuj ponownie", e.g. when loading failed: `text` says what failed, `message` comes from the error. */
export function RetryError({ text, message, onRetry }: { text: string; message: string; onRetry: () => void }) {
  return (
    <div className="status is-error" role="alert">
      <span>
        {text} {message}
      </span>
      <button type="button" className="button" onClick={onRetry}>
        Spróbuj ponownie
      </button>
    </div>
  );
}

/** State of a save from useAction(): "Zapisywanie…" while it runs, `errorText` with a retry when it failed. */
export function ActionStatus({ action, errorText }: { action: ActionState; errorText: string }) {
  if (action.status === "saving") return <p className="status">Zapisywanie…</p>;
  if (action.status === "error") return <RetryError text={errorText} message={action.message} onRetry={action.retry} />;
  return null;
}
