import { useState, type FormEvent } from "react";
import { Link } from "react-router";
import { useLoad } from "../../../shared/load-state";
import { RetryError } from "../../../shared/ui/StatusMessages";
import { getSettings, saveSettings, type HomeRange, type Settings } from "../habits";
import "../Habits.css";


const RANGE_OPTIONS: { value: HomeRange; label: string }[] = [
  { value: "day", label: "Dziś" },
  { value: "days", label: "Najbliższe dni (dziś i kolejne)" },
  { value: "week", label: "Ten tydzień (pn–nd)" },
  { value: "month", label: "Ten miesiąc" },
];

/** Settings of the Habits card on Home, shared by all devices: its range of days and "show all". */
export function SettingsScreen() {

  const { load, reload } = useLoad(getSettings, []);

  return (
    <div className="habits">
      <header className="screen-header">
        <div>
          <Link to="/habits" className="screen-back">
            ← Nawyki
          </Link>
          <h1 className="screen-title">Ustawienia</h1>
        </div>
      </header>

      {load.status === "loading" && <p className="status">Wczytywanie…</p>}
      {load.status === "error" && <RetryError text="Nie udało się wczytać ustawień." message={load.message} onRetry={reload} />}
      {load.status === "ready" && <SettingsForm initial={load.data} />}
    </div>
  );
}

function SettingsForm({ initial }: { initial: Settings }) {
  const [range, setRange] = useState<HomeRange>(initial.homeRange);
  const [daysText, setDaysText] = useState(String(initial.homeDays));
  const [showAll, setShowAll] = useState(initial.homeShowAll);
  const [state, setState] = useState<{ status: "idle" | "saving" | "saved" } | { status: "error"; message: string }>({
    status: "idle",
  });

  const days = /^\d+$/.test(daysText.trim()) ? Number(daysText) : NaN;
  const daysValid = days >= 2 && days <= 31;
  const error = range === "days" && !daysValid ? "Liczba dni: 2–31." : null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (error) return;
    setState({ status: "saving" });
    try {
      await saveSettings({ homeRange: range, homeDays: daysValid ? days : initial.homeDays, homeShowAll: showAll });
      setState({ status: "saved" });
    } catch (e) {
      setState({ status: "error", message: (e as Error).message });
    }
  }

  return (
    <form className="habits-form" onSubmit={submit}>
      <p className="screen-count">Co pokazuje karta Nawyki na ekranie głównym. Ustawienia są wspólne dla telefonu i komputera.</p>

      <fieldset className="field">
        <legend>Zakres dni</legend>
        {RANGE_OPTIONS.map((option) => (
          <label key={option.value} className="habits-choice">
            <input type="radio" name="homeRange" checked={range === option.value} onChange={() => setRange(option.value)} />
            {option.label}
          </label>
        ))}
      </fieldset>

      {range === "days" && (
        <label className="field">
          <span>Ile dni (razem z dziś)</span>
          <input type="text" inputMode="numeric" value={daysText} onChange={(e) => setDaysText(e.target.value)} />
        </label>
      )}

      <label className="habits-choice">
        <input type="checkbox" checked={showAll} onChange={(e) => setShowAll(e.target.checked)} />
        Pokaż wszystkie nawyki (bez względu na zakres)
      </label>

      <p className="habits-row-note">
        W zakresie są: nawyki dzienne, cele w wybrane dni przypadające w tych dniach, a od tygodnia (lub 7 dni)
        tygodniowe i od miesiąca (lub 28 dni) miesięczne. Liczniki są zawsze.
      </p>

      {error && (
        <p className="status is-error" role="alert">
          {error}
        </p>
      )}
      {state.status === "error" && (
        <p className="status is-error" role="alert">
          Nie udało się zapisać. {state.message}
        </p>
      )}
      {state.status === "saved" && <p className="status">Zapisano.</p>}

      <button type="submit" className="button is-primary" disabled={error !== null || state.status === "saving"}>
        {state.status === "saving" ? "Zapisywanie…" : "Zapisz"}
      </button>
    </form>
  );
}
