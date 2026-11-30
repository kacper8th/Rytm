import { Link, useNavigate, useParams } from "react-router";
import { useLoad } from "../../../shared/load-state";
import { RetryError } from "../../../shared/ui/StatusMessages";
import { RecurringTaskForm } from "./RecurringTaskForm";
import { getTasks, updateTask } from "../tasks";
import "../Tasks.css";

/** Edit form of one recurring task; done occurrences are kept. */
export function EditRecurringTaskScreen() {
  const { id } = useParams();
  const navigate = useNavigate();
  // null = no task with this id
  const { load, reload } = useLoad(async () => (await getTasks()).tasks.find((t) => t.id === id) ?? null, [id]);
  const task = load.status === "ready" ? load.data : undefined;

  return (
    <div className="tasks">
      <header className="screen-header">
        <div>
          <Link to="/tasks/recurring" className="screen-back">
            ← Zadania cykliczne
          </Link>
          <h1 className="screen-title">Edycja zadania</h1>
        </div>
      </header>

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać zadania." message={load.message} onRetry={reload} />}
      {task === null && <p className="screen-empty">Nie znaleziono zadania - mogło zostać usunięte.</p>}

      {task && (
        <>
          <p className="screen-count">Zmiana reguły nie usuwa historii wykonań.</p>
          <RecurringTaskForm
            initial={task}
            onSave={async (changed) => {
              await updateTask(task.id, changed);
              navigate("/tasks/recurring");
            }}
          />
        </>
      )}
    </div>
  );
}
