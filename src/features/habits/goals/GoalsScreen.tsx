import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { useAction, useLoad } from "../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { addDays, dateLabel, toIsoDate } from "../../../shared/dates";
import { PeriodNav } from "../../../shared/ui/PeriodNav";
import { EntryControls } from "../EntryControls";
import { addEntry, deleteEntry, getEntries, getHabits, type Entry, type Habit } from "../habits";
import {
  dateFromParam,
  entriesIn,
  formatAmount,
  goalState,
  habitRange,
  loadRange,
  periodLabel,
  showsOn,
  sumOf,
} from "../periods";
import "../Habits.css";

type Data = { habits: Habit[]; entries: Entry[] };

const STATE_LABELS = { done: "zaliczone", open: "w trakcie", missed: "niezaliczone" } as const;

/**
 * Day screen of Goals: goals of the shown day with their progress, and controls to add and correct entries.
 * A goal with a repeat rule is shown only on the days of its rule; a goal with a period shows its period's sum.
 */
export function GoalsScreen() {
  const [params, setParams] = useSearchParams();
  const today = toIsoDate(new Date());
  const date = dateFromParam(params.get("date"), today);
  const range = loadRange(date);

  const { load, reload, setData } = useLoad(async (): Promise<Data> => {
    const [habits, entries] = await Promise.all([getHabits(), getEntries(range.from, range.to)]);
    return { habits, entries };
  }, [range.from, range.to]);
  const { action, run, busy } = useAction();

  const data = load.status === "ready" ? load.data : null;

  const goals = useMemo(() => {
    if (!data) return null;
    return data.habits
      .filter((h) => h.kind === "goal" && showsOn(h, date))
      .map((goal) => {
        const goalRange = habitRange(goal, date);
        const sum = sumOf(entriesIn(data.entries, goal.id, goalRange));
        return {
          goal,
          sum,
          state: goalState(sum, goal.target ?? 0, goalRange, today),
          dayEntries: entriesIn(data.entries, goal.id, { from: date, to: date }),
        };
      });
  }, [data, date, today]);
  const hasGoals = data?.habits.some((h) => h.kind === "goal") ?? false;

  function setDate(next: string) {
    setParams(next === today ? {} : { date: next }, { replace: true });
  }

  /** Runs a change on the server, then applies it to the loaded entries. */
  function save(change: () => Promise<(entries: Entry[]) => Entry[]>) {
    run(async () => {
      const apply = await change();
      setData((data) => ({ ...data, entries: apply(data.entries) }));
    });
  }

  const add = (goal: Habit, amount: number) =>
    save(async () => {
      const entry = await addEntry(goal.id, date, amount);
      return (entries) => [...entries, entry];
    });

  const remove = (entry: Entry) =>
    save(async () => {
      await deleteEntry(entry.id);
      return (entries) => entries.filter((e) => e.id !== entry.id);
    });

  return (
    <div className="habits">
      <header className="screen-header has-action">
        <div>
          <Link to="/habits" className="screen-back">
            ← Nawyki
          </Link>
          <h1 className="screen-title">Cele</h1>
        </div>
        <div className="actions">
          <Link to="/habits/goals/list" className="button">
            Lista celów
          </Link>
          <Link to="/habits/goals/add" className="button is-primary">
            + Dodaj
          </Link>
        </div>
      </header>

      <PeriodNav
        unit="day"
        label={dateLabel(date) + (date === today ? " · dziś" : "")}
        onPrevious={() => setDate(addDays(date, -1))}
        onNext={() => setDate(addDays(date, 1))}
        nextDisabled={date >= today}
        onReset={date === today ? undefined : () => setDate(today)}
      />

      <ActionStatus action={action} errorText="Nie udało się zapisać." />

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać celów." message={load.message} onRetry={reload} />}

      {goals && !hasGoals && (
        <p className="screen-empty">
          Brak celów. <Link to="/habits/goals/add">Dodaj cel</Link>.
        </p>
      )}
      {goals && hasGoals && goals.length === 0 && <p className="screen-empty">Brak celów na ten dzień.</p>}

      {goals && goals.length > 0 && (
        <ul className="habits-cards">
          {goals.map(({ goal, sum, state, dayEntries }) => {
            const target = goal.target ?? 0;
            return (
              <li key={goal.id} className={`habits-card is-${state}`}>
                <div className="habits-card-head">
                  <span className="habits-card-name">{goal.name}</span>
                  <span className="habits-card-state">{STATE_LABELS[state]}</span>
                </div>
                <div className="habits-progress-text">
                  <strong>
                    {formatAmount(sum)} / {formatAmount(target)}
                  </strong>{" "}
                  {goal.unit}
                  {goal.period && goal.period !== "day" && (
                    <span className="habits-row-note"> · {periodLabel(goal.period, date)}</span>
                  )}
                </div>
                <div className="habits-progress" aria-hidden="true">
                  <div className="habits-progress-bar" style={{ width: `${Math.min(sum / target, 1) * 100}%` }} />
                </div>
                <EntryControls
                  habit={goal}
                  entries={dayEntries}
                  disabled={busy}
                  onAdd={(amount) => add(goal, amount)}
                  onDelete={remove}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
