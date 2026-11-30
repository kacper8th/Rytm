import { useState } from "react";
import { Link } from "react-router";
import { useAction, useLoad } from "../../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../../shared/ui/StatusMessages";
import { dateLabel, deleteWeight, getProfile, number } from "../profile";
import { monthLabel } from "../../../../shared/dates";
import { dayLabel, measurementsLabel, weightMonths } from "./weight-history";
import "../Profile.css";
import "./WeightHistory.css";

/** "+0,3", "−0,8", "0". */
const change = new Intl.NumberFormat("pl-PL", { maximumFractionDigits: 1, signDisplay: "exceptZero" });

/** All weight measurements by month (newest first); only the newest month is expanded at first. */
export function WeightHistoryScreen() {
  /** Months the user expanded or collapsed; the newest month is expanded unless collapsed. */
  const [toggled, setToggled] = useState<Set<string>>(new Set());

  const { load, reload, setData } = useLoad(async () => (await getProfile()).weights, []);
  const { action, run, dismiss, busy } = useAction();

  function remove(date: string) {
    if (!window.confirm(`Usunąć pomiar wagi z ${dateLabel(date)}?`)) return;
    run(async () => {
      await deleteWeight(date);
      setData((weights) => weights.filter((w) => w.date !== date));
    });
  }

  function toggle(month: string) {
    setToggled((prev) => {
      const next = new Set(prev);
      if (!next.delete(month)) next.add(month);
      return next;
    });
  }

  const months = load.status === "ready" ? weightMonths(load.data) : [];

  return (
    <div className="profile">
      <header className="screen-header">
        <Link to="/training/profile" className="screen-back">
          ← Profil
        </Link>
        <h1 className="screen-title">Historia wagi</h1>
        {load.status === "ready" && load.data.length > 0 && (
          <p className="profile-hint">Pomiary: {load.data.length}</p>
        )}
      </header>

      <ActionStatus action={action} errorText="Nie udało się usunąć." onDismiss={dismiss} />

      {load.status === "loading" && <p className="screen-empty">Ładowanie…</p>}

      {load.status === "error" && <RetryError text="Nie udało się wczytać pomiarów." message={load.message} onRetry={reload} />}

      {load.status === "ready" && months.length === 0 && <p className="screen-empty">Brak pomiarów.</p>}

      {months.map((m, i) => {
        const expanded = (i === 0) !== toggled.has(m.month);
        return (
          <section key={m.month} className="weight-history-month">
            <button
              type="button"
              className="weight-history-month-header"
              aria-expanded={expanded}
              onClick={() => toggle(m.month)}
            >
              <span className="weight-history-month-name">{monthLabel(m.month)}</span>
              <span className="weight-history-month-meta">
                {measurementsLabel(m.measurements.length)} · śr. {number.format(m.averageKg)} kg
                {m.change !== null && ` · ${change.format(m.change)} kg`}
              </span>
              <span className="weight-history-chevron" aria-hidden="true">
                {expanded ? "▾" : "▸"}
              </span>
            </button>

            {expanded && (
              <ul className="profile-list">
                {m.measurements.map((w) => (
                  <li key={w.date} className="profile-row">
                    <span className="profile-row-main">{dayLabel(w.date)}</span>
                    <span>{number.format(w.weightKg)} kg</span>
                    <span className="weight-history-change">{w.change !== null && change.format(w.change)}</span>
                    <button
                      type="button"
                      className="square-button"
                      disabled={busy}
                      aria-label={`Usuń pomiar z ${dateLabel(w.date)}`}
                      onClick={() => remove(w.date)}
                    >
                      ✕
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        );
      })}
    </div>
  );
}
