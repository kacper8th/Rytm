import { Fragment, useEffect, useState, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { areExercisesLoaded, exercisesLoadCount, loadExercises, subscribeExercises } from "./exercises";
import "./ExercisesGate.css";

/**
 * Shows a screen that uses the exercise base only when it is loaded: "Ładowanie…" first, an error with retry when
 * the server does not answer.
 */
export function ExercisesGate({ children }: { children: ReactNode }) {
  const loadCount = useSyncExternalStore(subscribeExercises, exercisesLoadCount);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (areExercisesLoaded()) return;
    let cancelled = false;
    setError(null);
    loadExercises().catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  // a new load shows the screen anew, so nothing keeps data from before
  if (areExercisesLoaded()) return <Fragment key={loadCount}>{children}</Fragment>;
  if (error) {
    return (
      <div className="exercises-gate is-error" role="alert">
        <span>Nie udało się wczytać ćwiczeń. {error}</span>
        <button type="button" className="button" onClick={() => setAttempt((n) => n + 1)}>
          Spróbuj ponownie
        </button>
      </div>
    );
  }
  return <p className="exercises-gate">Ładowanie…</p>;
}

/** A screen shown inside ExercisesGate — used for the screens in training/screens.ts (the module registry's routes). */
export function withExercises(Screen: ComponentType) {
  return function ExercisesScreenGate() {
    return (
      <ExercisesGate>
        <Screen />
      </ExercisesGate>
    );
  };
}
