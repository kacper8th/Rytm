import { Link, useNavigate, useParams } from "react-router";
import { useLoad } from "../../../shared/load-state";
import { RetryError } from "../../../shared/ui/StatusMessages";
import { HabitForm } from "../HabitForm";
import { getHabits, updateHabit } from "../habits";
import "../Habits.css";


/** Edit form of one limit; entries are kept and judged by the new limit. */
export function EditLimitScreen() {
  const { id } = useParams();
  const navigate = useNavigate();

  // null = no limit with this id
  const { load, reload } = useLoad(async () => (await getHabits()).find((h) => h.id === id && h.kind === "limit") ?? null, [id]);
  const limit = load.status === "ready" ? load.data : undefined;

  return (
    <div className="habits">
      <header className="screen-header">
        <div>
          <Link to="/habits/limits/list" className="screen-back">
            ← Lista limitów
          </Link>
          <h1 className="screen-title">Edycja limitu</h1>
        </div>
      </header>

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać limitu." message={load.message} onRetry={reload} />}
      {limit === null && <p className="screen-empty">Nie znaleziono limitu - mógł zostać usunięty.</p>}

      {limit && (
        <>
          <p className="screen-count">Wpisy zostają. Nowy limit obowiązuje też dla wcześniejszych okresów.</p>
          <HabitForm
            kind="limit"
            initial={limit}
            onSave={async (changed) => {
              await updateHabit(limit.id, changed);
              navigate("/habits/limits/list");
            }}
          />
        </>
      )}
    </div>
  );
}
