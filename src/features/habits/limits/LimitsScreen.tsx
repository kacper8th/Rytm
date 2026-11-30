import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { useAction, useLoad } from "../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { addDays, dateLabel, toIsoDate } from "../../../shared/dates";
import { PeriodNav } from "../../../shared/ui/PeriodNav";
import { EntryControls } from "../EntryControls";
import { addEntry, deleteEntry, getEntries, getHabits, type Entry, type Habit } from "../habits";
import {
  byAdded,
  dateFromParam,
  entriesIn,
  formatAmount,
  habitRange,
  limitState,
  loadRange,
  periodLabel,
  PERIOD_ADVERBS,
  showsOn,
  sumOf,
} from "../periods";
import "../Habits.css";

type Data = { habits: Habit[]; entries: Entry[] };

/**
 * Period screen of Limits: each limit with its sum in the period the shown day belongs to (a daily limit that day,
 * a monthly limit the whole month) and how much is left. Entries are added on the shown day; "undo last" and the
 * list of entries cover the whole shown period.
 */
export function LimitsScreen() {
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

  const limits = useMemo(() => {
    if (!data) return null;
    return data.habits
      .filter((h) => h.kind === "limit" && showsOn(h, date))
      .map((limit) => {
        const periodEntries = entriesIn(data.entries, limit.id, habitRange(limit, date)).sort(byAdded);
        const sum = sumOf(periodEntries);
        return { limit, sum, state: limitState(sum, limit.target ?? 0), periodEntries };
      });
  }, [data, date]);
  const hasLimits = data?.habits.some((h) => h.kind === "limit") ?? false;

  function setDate(next: string) {
    setParams(next === today ? {} : { date: next }, { replace: true });
  }

  function save(change: () => Promise<(entries: Entry[]) => Entry[]>) {
    run(async () => {
      const apply = await change();
      setData((data) => ({ ...data, entries: apply(data.entries) }));
    });
  }

  const add = (limit: Habit, amount: number) =>
    save(async () => {
      const entry = await addEntry(limit.id, date, amount);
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
          <h1 className="screen-title">Limity</h1>
        </div>
        <div className="actions">
          <Link to="/habits/limits/list" className="button">
            Lista limitów
          </Link>
          <Link to="/habits/limits/add" className="button is-primary">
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
      {load.status === "error" && <RetryError text="Nie udało się wczytać limitów." message={load.message} onRetry={reload} />}

      {limits && !hasLimits && (
        <p className="screen-empty">
          Brak limitów. <Link to="/habits/limits/add">Dodaj limit</Link>.
        </p>
      )}
      {limits && hasLimits && limits.length === 0 && <p className="screen-empty">Brak limitów na ten dzień.</p>}

      {limits && limits.length > 0 && (
        <ul className="habits-cards">
          {limits.map(({ limit, sum, state, periodEntries }) => {
            const target = limit.target ?? 0;
            const period = limit.period ?? "day";
            return (
              <li key={limit.id} className={`habits-card is-${state}`}>
                <div className="habits-card-head">
                  <span className="habits-card-name">{limit.name}</span>
                  <span className="habits-card-state">
                    {state === "exceeded" ? "przekroczony" : `zostało ${formatAmount(target - sum)} ${limit.unit}`}
                  </span>
                </div>
                <div className="habits-progress-text">
                  <strong>
                    {formatAmount(sum)} / {formatAmount(target)}
                  </strong>{" "}
                  {limit.unit} {PERIOD_ADVERBS[period]}
                  {period !== "day" && <span className="habits-row-note"> · {periodLabel(period, date)}</span>}
                </div>
                <div className="habits-progress" aria-hidden="true">
                  <div
                    className="habits-progress-bar"
                    style={{ width: `${target > 0 ? Math.min(sum / target, 1) * 100 : sum > 0 ? 100 : 0}%` }}
                  />
                </div>
                <EntryControls
                  habit={limit}
                  entries={periodEntries}
                  disabled={busy}
                  onAdd={(amount) => add(limit, amount)}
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
