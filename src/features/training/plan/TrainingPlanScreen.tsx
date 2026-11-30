import { useState } from "react";
import { Link } from "react-router";
import { useAction, useLoad } from "../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { deleteSet, getSets, setExerciseDose, setExerciseName, type TrainingSet } from "./training-plan";
import "./TrainingPlan.css";

/** All sets of the training plan; a set opens to show its exercises, with "Edytuj" and "Usuń". */
export function TrainingPlanScreen() {
  const { load, reload, setData } = useLoad(getSets, []);
  const { action, run, dismiss, busy } = useAction();
  const [openId, setOpenId] = useState<string | null>(null);

  function remove(set: TrainingSet) {
    if (!window.confirm(`Usunąć zestaw „${set.name}”?`)) return;
    run(async () => {
      await deleteSet(set.id);
      setData((sets) => sets.filter((s) => s.id !== set.id));
    });
  }

  return (
    <div className="training-plan">
      <header className="screen-header has-action">
        <div>
          <Link to="/training" className="screen-back">
            ← Trening
          </Link>
          <h1 className="screen-title">Plan treningowy</h1>
          {load.status === "ready" && <p className="screen-count">Zestawy: {load.data.length}</p>}
        </div>
        <Link to="/training/plan/new" className="button is-primary">
          + Nowy zestaw
        </Link>
      </header>

      <ActionStatus action={action} errorText="Nie udało się usunąć." onDismiss={dismiss} />

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać zestawów." message={load.message} onRetry={reload} />}
      {load.status === "ready" && load.data.length === 0 && <p className="screen-empty">Brak zestawów.</p>}

      {load.status === "ready" && load.data.length > 0 && (
        <ul className="training-plan-list">
          {load.data.map((set) => {
            const open = openId === set.id;
            return (
              <li key={set.id} className={`training-plan-set${open ? " is-open" : ""}`}>
                <button
                  type="button"
                  className="training-plan-set-header"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : set.id)}
                >
                  <span className="training-plan-set-name">{set.name}</span>
                  <span className="training-plan-note">Ćwiczenia: {set.exercises.length}</span>
                </button>
                {open && (
                  <div className="training-plan-set-details">
                    <ol className="training-plan-exercises">
                      {set.exercises.map((item, index) => (
                        <li key={index}>
                          <span className="training-plan-exercise-name">{setExerciseName(item)}</span>
                          <span className="training-plan-note">{setExerciseDose(item)}</span>
                        </li>
                      ))}
                    </ol>
                    <div className="actions">
                      <Link to={`/training/plan/${encodeURIComponent(set.id)}`} className="button">
                        Edytuj
                      </Link>
                      <button type="button" className="button" onClick={() => remove(set)} disabled={busy}>
                        Usuń zestaw
                      </button>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
