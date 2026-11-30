import { Link } from "react-router";
import { dateLabel } from "../../../shared/dates";
import { useAction, useLoad } from "../../../shared/load-state";
import { ruleLabel } from "../../../shared/recurrence";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { deleteTask, getTasks, type Task } from "../tasks";
import "../Tasks.css";

/** All recurring tasks with their repeat rule; ✕ deletes the whole series with its history. */
export function RecurringTasksScreen() {
  const { load, reload, setData } = useLoad(async () => (await getTasks()).tasks, []);
  const { action, run, busy } = useAction();

  function remove(task: Task) {
    if (!window.confirm(`Usunąć zadanie „${task.title}”? Zniknie też cała historia wykonań.`)) return;
    run(async () => {
      await deleteTask(task.id);
      setData((tasks) => tasks.filter((t) => t.id !== task.id));
    });
  }

  return (
    <div className="tasks">
      <header className="screen-header has-action">
        <div>
          <Link to="/tasks" className="screen-back">
            ← Zadania
          </Link>
          <h1 className="screen-title">Zadania cykliczne</h1>
          {load.status === "ready" && <p className="screen-count">Zadania: {load.data.length}</p>}
        </div>
        <Link to="/tasks/recurring/add" className="button is-primary">
          + Dodaj
        </Link>
      </header>

      <ActionStatus action={action} errorText="Nie udało się usunąć." />

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać zadań." message={load.message} onRetry={reload} />}

      {load.status === "ready" && load.data.length === 0 && <p className="screen-empty">Brak zadań cyklicznych.</p>}

      {load.status === "ready" && load.data.length > 0 && (
        <ul className="tasks-list">
          {load.data.map((task) => (
            <li key={task.id} className="tasks-row">
              <div className="tasks-row-main">
                <span className="tasks-row-title">{task.title}</span>
                <span className="tasks-row-note">
                  {ruleLabel(task)} · od {dateLabel(task.startDate)}
                </span>
              </div>
              <Link
                to={`/tasks/recurring/${encodeURIComponent(task.id)}/edit`}
                className="icon-button"
                aria-label={`Edytuj zadanie ${task.title}`}
              >
                ✎
              </Link>
              <button
                type="button"
                className="icon-button"
                onClick={() => remove(task)}
                disabled={busy}
                aria-label={`Usuń zadanie ${task.title}`}
              >
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
