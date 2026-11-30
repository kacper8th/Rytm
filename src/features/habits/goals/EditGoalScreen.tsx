import { Link, useNavigate, useParams } from "react-router";
import { useLoad } from "../../../shared/load-state";
import { RetryError } from "../../../shared/ui/StatusMessages";
import { HabitForm } from "../HabitForm";
import { getHabits, updateHabit } from "../habits";
import "../Habits.css";


/** Edit form of one goal; entries are kept and judged by the new target. */
export function EditGoalScreen() {
  const { id } = useParams();
  const navigate = useNavigate();

  // null = no goal with this id
  const { load, reload } = useLoad(async () => (await getHabits()).find((h) => h.id === id && h.kind === "goal") ?? null, [id]);
  const goal = load.status === "ready" ? load.data : undefined;

  return (
    <div className="habits">
      <header className="screen-header">
        <div>
          <Link to="/habits/goals/list" className="screen-back">
            ← Lista celów
          </Link>
          <h1 className="screen-title">Edycja celu</h1>
        </div>
      </header>

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać celu." message={load.message} onRetry={reload} />}
      {goal === null && <p className="screen-empty">Nie znaleziono celu - mógł zostać usunięty.</p>}

      {goal && (
        <>
          <p className="screen-count">Wpisy zostają. Nowy cel obowiązuje też dla wcześniejszych dni.</p>
          <HabitForm
            kind="goal"
            initial={goal}
            onSave={async (changed) => {
              await updateHabit(goal.id, changed);
              navigate("/habits/goals/list");
            }}
          />
        </>
      )}
    </div>
  );
}
