import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useAction, useLoad } from "../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { dateLabel, toIsoDate } from "../../../shared/dates";
import { deleteHabit, getHabits, restartCounter, undoRestart, type Habit } from "../habits";
import { runLabel } from "../periods";
import "../Habits.css";


/**
 * All counters, by name, with the days of the current run. Restart (on a picked date, today by default), undo of the
 * last restart, ✎ edits, ✕ deletes the counter with its history.
 */
export function CountersScreen() {
  const today = toIsoDate(new Date());
  /** The counter whose restart form is open. */
  const [restarting, setRestarting] = useState<string | null>(null);

  const { load, reload, refresh } = useLoad(async () => (await getHabits()).filter((h) => h.kind === "counter"), []);
  const { action, run, busy } = useAction();

  /** Runs a change on the server, then loads the counters again. */
  function save(change: () => Promise<void>) {
    run(async () => {
      await change();
      setRestarting(null);
      refresh();
    });
  }

  function undo(counter: Habit) {
    if (!window.confirm(`Cofnąć ostatni restart licznika „${counter.name}”? Wróci poprzednia seria.`)) return;
    save(() => undoRestart(counter.id));
  }

  function remove(counter: Habit) {
    if (!window.confirm(`Usunąć licznik „${counter.name}”? Zniknie też cała historia serii.`)) return;
    save(() => deleteHabit(counter.id));
  }

  return (
    <div className="habits">
      <header className="screen-header has-action">
        <div>
          <Link to="/habits" className="screen-back">
            ← Nawyki
          </Link>
          <h1 className="screen-title">Liczniki</h1>
        </div>
        <Link to="/habits/counters/add" className="button is-primary">
          + Dodaj
        </Link>
      </header>

      <ActionStatus action={action} errorText="Nie udało się zapisać." />

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać liczników." message={load.message} onRetry={reload} />}

      {load.status === "ready" && load.data.length === 0 && (
        <p className="screen-empty">
          Brak liczników. <Link to="/habits/counters/add">Dodaj licznik</Link>.
        </p>
      )}

      {load.status === "ready" && load.data.length > 0 && (
        <ul className="habits-cards">
          {load.data.map((counter) => {
            const start = counter.runStart ?? counter.startDate;
            return (
              <li key={counter.id} className="habits-card">
                <div className="habits-card-head">
                  <span className="habits-card-name">{counter.name}</span>
                  <span className="habits-card-actions">
                    <Link
                      to={`/habits/counters/${encodeURIComponent(counter.id)}/edit`}
                      className="icon-button"
                      aria-label={`Edytuj licznik ${counter.name}`}
                    >
                      ✎
                    </Link>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => remove(counter)}
                      disabled={busy}
                      aria-label={`Usuń licznik ${counter.name}`}
                    >
                      ✕
                    </button>
                  </span>
                </div>
                <div className="habits-counter-days">{runLabel(start, today)}</div>
                <div className="habits-row-note">od {dateLabel(start)}</div>

                {start > today ? null : restarting === counter.id ? (
                  <RestartForm
                    start={start}
                    today={today}
                    disabled={busy}
                    onRestart={(date) => save(async () => void (await restartCounter(counter.id, date)))}
                    onCancel={() => setRestarting(null)}
                  />
                ) : (
                  <div className="actions">
                    <button type="button" className="button" disabled={busy} onClick={() => setRestarting(counter.id)}>
                      Restart
                    </button>
                    {counter.runCount > 1 && (
                      <button type="button" className="button" disabled={busy} onClick={() => undo(counter)}>
                        Cofnij restart
                      </button>
                    )}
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

/** Restart with a date: today by default, not before the start of the current run, not in the future. */
function RestartForm(props: {
  start: string;
  today: string;
  disabled: boolean;
  onRestart: (date: string) => void;
  onCancel: () => void;
}) {
  const [date, setDate] = useState(props.today);
  const valid = date >= props.start && date <= props.today;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (valid) props.onRestart(date);
  }

  return (
    <form className="habits-entry-form" onSubmit={submit}>
      <input
        type="date"
        value={date}
        min={props.start}
        max={props.today}
        onChange={(e) => setDate(e.target.value)}
        aria-label="Data restartu"
      />
      <button type="submit" className="button is-primary" disabled={props.disabled || !valid}>
        Restartuj
      </button>
      <button type="button" className="button" onClick={props.onCancel}>
        Anuluj
      </button>
    </form>
  );
}
