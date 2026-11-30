import { Link, useNavigate, useParams } from "react-router";
import { useLoad } from "../../../shared/load-state";
import { RetryError } from "../../../shared/ui/StatusMessages";
import { SetForm } from "./SetForm";
import { createSet, getSets, saveSet } from "./training-plan";
import "./TrainingPlan.css";

/** New set (/training/plan/new) or edit of a saved set (/training/plan/:id). */
export function SetFormScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  // undefined = new set; null = no set with this id
  const { load, reload } = useLoad(
    async () => (id === undefined ? undefined : ((await getSets()).find((s) => s.id === id) ?? null)),
    [id],
  );
  const set = load.status === "ready" ? load.data : undefined;
  const isNew = id === undefined;

  return (
    <div className="training-plan">
      <header className="screen-header">
        <div>
          <Link to="/training/plan" className="screen-back">
            ← Plan treningowy
          </Link>
          <h1 className="screen-title">{isNew ? "Nowy zestaw" : "Edycja zestawu"}</h1>
        </div>
      </header>

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać zestawu." message={load.message} onRetry={reload} />}
      {set === null && <p className="screen-empty">Nie znaleziono zestawu - mógł zostać usunięty.</p>}

      {load.status === "ready" && set !== null && (
        <SetForm
          initial={set}
          onSave={async (changed) => {
            if (set) await saveSet(set.id, changed);
            else await createSet(changed);
            navigate("/training/plan");
          }}
          onCancel={() => navigate("/training/plan")}
        />
      )}
    </div>
  );
}
