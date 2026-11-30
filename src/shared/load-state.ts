import { useCallback, useEffect, useRef, useState, type DependencyList } from "react";

/** State of data a screen loads from the API. */
export type LoadState<T> = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; data: T };

/** State of a save started by the user: running, failed (with a retry of the same save) or none. */
export type ActionState = { status: "idle" } | { status: "saving" } | { status: "error"; message: string; retry: () => void };

/**
 * Loads data when the screen opens and again whenever a value in `deps` changes; a result that arrives after a newer
 * load started (or after the screen closed) is dropped.
 * reload() loads again with "loading" shown (e.g. "Spróbuj ponownie"); refresh() loads again and keeps the loaded data
 * on screen until the new data arrives (e.g. after a save); setData() changes the loaded data after a save, without a
 * new load.
 * `load` is read only when `deps` change, so every value it uses must be in `deps`.
 */
export function useLoad<T>(load: () => Promise<T>, deps: DependencyList) {
  const [state, setState] = useState<LoadState<T>>({ status: "loading" });
  const [reloadCount, setReloadCount] = useState(0);
  /** Set by refresh(): the next load keeps the loaded data on screen. */
  const keepData = useRef(false);

  useEffect(() => {
    let cancelled = false;
    const keep = keepData.current;
    keepData.current = false;
    setState((prev) => (keep && prev.status === "ready" ? prev : { status: "loading" }));
    load().then(
      (data) => !cancelled && setState({ status: "ready", data }),
      (error: Error) => !cancelled && setState({ status: "error", message: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [...deps, reloadCount]);

  const reload = useCallback(() => setReloadCount((n) => n + 1), []);
  const refresh = useCallback(() => {
    keepData.current = true;
    setReloadCount((n) => n + 1);
  }, []);
  /** Changes the data only while it is loaded. */
  const setData = useCallback(
    (update: (data: T) => T) => setState((prev) => (prev.status === "ready" ? { status: "ready", data: update(prev.data) } : prev)),
    [],
  );
  return { load: state, reload, refresh, setData };
}

/**
 * Runs saves started by the user: "saving" while one runs, then back to "idle", or "error" with a retry that runs the
 * same save again. `busy` is true while a save runs (controls that start a save are disabled then).
 */
export function useAction() {
  const [action, setAction] = useState<ActionState>({ status: "idle" });

  const run = useCallback((save: () => Promise<void>) => {
    const attempt = async () => {
      setAction({ status: "saving" });
      try {
        await save();
        setAction({ status: "idle" });
      } catch (error) {
        setAction({ status: "error", message: (error as Error).message, retry: () => void attempt() });
      }
    };
    void attempt();
  }, []);
  /** Hides a failed save without retrying it. */
  const dismiss = useCallback(() => setAction({ status: "idle" }), []);

  return { action, run, dismiss, busy: action.status === "saving" };
}
