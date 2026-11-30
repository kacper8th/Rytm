import { Link, useNavigate, useParams } from "react-router";
import { useLoad } from "../../../shared/load-state";
import { RetryError } from "../../../shared/ui/StatusMessages";
import { CounterForm } from "./CounterForm";
import { getHabits, updateHabit } from "../habits";
import "../Habits.css";


/** Edit form of one counter: name and the start date of the current run. */
export function EditCounterScreen() {
  const { id } = useParams();
  const navigate = useNavigate();

  // null = no counter with this id
  const { load, reload } = useLoad(async () => (await getHabits()).find((h) => h.id === id && h.kind === "counter") ?? null, [id]);
  const counter = load.status === "ready" ? load.data : undefined;

  return (
    <div className="habits">
      <header className="screen-header">
        <div>
          <Link to="/habits/counters" className="screen-back">
            ← Liczniki
          </Link>
          <h1 className="screen-title">Edycja licznika</h1>
        </div>
      </header>

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać licznika." message={load.message} onRetry={reload} />}
      {counter === null && <p className="screen-empty">Nie znaleziono licznika - mógł zostać usunięty.</p>}

      {counter && (
        <>
          {counter.runCount > 1 && (
            <p className="screen-count">Zmiana startu przesuwa też koniec poprzedniej serii.</p>
          )}
          <CounterForm
            initial={counter}
            onSave={async (changed) => {
              await updateHabit(counter.id, changed);
              navigate("/habits/counters");
            }}
          />
        </>
      )}
    </div>
  );
}
