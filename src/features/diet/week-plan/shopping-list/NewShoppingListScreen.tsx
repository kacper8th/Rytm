import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { useLoad } from "../../../../shared/load-state";
import { RetryError } from "../../../../shared/ui/StatusMessages";
import { createShoppingList, defaultRange, itemsToBuy, loadRangeItems, rangeError } from "./shopping-list";
import "./ShoppingList.css";
import "../../DietList.css";

type Save = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

const dateParam = (value: string | null) => (value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null);

/** A new list for a date range; `?from=&to=` (from Week plan) presets the range, otherwise today – Sunday. */
export function NewShoppingListScreen() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [from, setFrom] = useState(() => dateParam(params.get("from")) ?? defaultRange().from);
  const [to, setTo] = useState(() => dateParam(params.get("to")) ?? defaultRange().to);
  const [save, setSave] = useState<Save>({ status: "idle" });

  const error = rangeError(from, to);

  // An invalid range is not loaded (null).
  const { load: preview, reload } = useLoad(async () => (error ? null : loadRangeItems(from, to)), [from, to, error]);

  const range = !error && preview.status === "ready" ? preview.data : null;
  const toBuy = range ? itemsToBuy(range.items).length : 0;
  const pantryCount = range ? range.items.length - toBuy : 0;
  const canCreate = range !== null && range.plannedDays > 0 && range.items.length > 0 && save.status !== "saving";

  async function create() {
    if (!range) return;
    setSave({ status: "saving" });
    try {
      const id = await createShoppingList(from, to, range.plannedDays, range.items);
      navigate(`/diet/shopping-lists/${id}`, { replace: true });
    } catch (e) {
      setSave({ status: "error", message: (e as Error).message });
    }
  }

  return (
    <div className="shopping">
      <header className="screen-header">
        <Link to="/diet/shopping-lists" className="screen-back">
          ← Listy zakupów
        </Link>
        <h1 className="screen-title">Nowa lista zakupów</h1>
      </header>

      <div className="shopping-range">
        <label className="diet-field-row">
          <span className="diet-sort-label">od</span>
          <input type="date" className="diet-select" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>
        <label className="diet-field-row">
          <span className="diet-sort-label">do</span>
          <input type="date" className="diet-select" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {error ? (
        <p className="status is-error">{error}</p>
      ) : (
        <>
          {preview.status === "loading" && <p className="status">Ładowanie planu…</p>}
          {preview.status === "error" && <RetryError text="Nie udało się wczytać planu." message={preview.message} onRetry={reload} />}
          {range && (
            <p className="diet-target">
              Zaplanowane: {range.plannedDays}/{range.rangeDays} dni · produkty: {toBuy}
              {pantryCount > 0 && <> · w magazynie: {pantryCount}</>}
              {range.missing > 0 && <span className="shopping-missing"> · pominięte (brak w bazie): {range.missing}</span>}
            </p>
          )}
          {range && range.plannedDays === 0 && <p className="screen-empty">Brak zaplanowanych dni w tym zakresie.</p>}
        </>
      )}

      {save.status === "saving" && <p className="status">Zapisywanie…</p>}
      {save.status === "error" && (
        <p className="status is-error" role="alert">
          Nie udało się zapisać. {save.message}
        </p>
      )}

      <div className="actions">
        <button type="button" className="button is-primary" disabled={!canCreate} onClick={() => void create()}>
          Utwórz listę
        </button>
        <Link to="/diet/shopping-lists" className="button">
          Anuluj
        </Link>
      </div>
    </div>
  );
}
