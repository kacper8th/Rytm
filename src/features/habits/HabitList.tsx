import { Link } from "react-router";
import { useAction, useLoad } from "../../shared/load-state";
import { ActionStatus, RetryError } from "../../shared/ui/StatusMessages";
import { dateLabel } from "../../shared/dates";
import { ruleLabel } from "../../shared/recurrence";
import { deleteHabit, getHabits, goalRule, type Habit } from "./habits";
import { formatAmount, PERIOD_ADVERBS } from "./periods";
import "./Habits.css";

type Kind = "goal" | "limit";

/** Polish texts of the list, by kind. */
const TEXTS: Record<Kind, { path: string; back: string; title: string; count: string; empty: string; one: string; loadError: string }> = {
  goal: {
    path: "/habits/goals",
    back: "Cele",
    title: "Lista celów",
    count: "Cele",
    empty: "Brak celów.",
    one: "cel",
    loadError: "Nie udało się wczytać celów.",
  },
  limit: {
    path: "/habits/limits",
    back: "Limity",
    title: "Lista limitów",
    count: "Limity",
    empty: "Brak limitów.",
    one: "limit",
    loadError: "Nie udało się wczytać limitów.",
  },
};

/** The schedule and target, e.g. "≥ 2000 ml · codziennie", "≥ 3 razy w tygodniu", "≤ 4 szt. w miesiącu". */
export function habitLabel(habit: Habit): string {
  const target = `${habit.kind === "limit" ? "≤" : "≥"} ${formatAmount(habit.target ?? 0)} ${habit.unit ?? ""}`;
  const rule = goalRule(habit);
  if (rule) return `${target} · ${ruleLabel(rule)}`;
  return habit.period ? `${target} ${PERIOD_ADVERBS[habit.period]}` : target;
}

/** All goals or all limits, by name; ✎ edits, ✕ deletes the habit with its entries. Shared by Goals and Limits. */
export function HabitList({ kind }: { kind: Kind }) {
  const texts = TEXTS[kind];

  const { load, reload, setData } = useLoad(async () => (await getHabits()).filter((h) => h.kind === kind), [kind]);
  const { action, run, busy } = useAction();

  function remove(habit: Habit) {
    if (!window.confirm(`Usunąć ${texts.one} „${habit.name}”? Zniknie też cała historia wpisów.`)) return;
    run(async () => {
      await deleteHabit(habit.id);
      setData((habits) => habits.filter((h) => h.id !== habit.id));
    });
  }

  return (
    <div className="habits">
      <header className="screen-header has-action">
        <div>
          <Link to={texts.path} className="screen-back">
            ← {texts.back}
          </Link>
          <h1 className="screen-title">{texts.title}</h1>
          {load.status === "ready" && (
            <p className="screen-count">
              {texts.count}: {load.data.length}
            </p>
          )}
        </div>
        <Link to={`${texts.path}/add`} className="button is-primary">
          + Dodaj
        </Link>
      </header>

      <ActionStatus action={action} errorText="Nie udało się usunąć." />

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text={texts.loadError} message={load.message} onRetry={reload} />}

      {load.status === "ready" && load.data.length === 0 && <p className="screen-empty">{texts.empty}</p>}

      {load.status === "ready" && load.data.length > 0 && (
        <ul className="habits-list">
          {load.data.map((habit) => (
            <li key={habit.id} className="habits-row">
              <div className="habits-row-main">
                <span className="habits-row-title">{habit.name}</span>
                <span className="habits-row-note">
                  {habitLabel(habit)} · od {dateLabel(habit.startDate)}
                </span>
              </div>
              <Link
                to={`${texts.path}/${encodeURIComponent(habit.id)}/edit`}
                className="icon-button"
                aria-label={`Edytuj ${texts.one} ${habit.name}`}
              >
                ✎
              </Link>
              <button
                type="button"
                className="icon-button"
                onClick={() => remove(habit)}
                disabled={busy}
                aria-label={`Usuń ${texts.one} ${habit.name}`}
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
