import { useEffect, useState } from "react";
import { Link } from "react-router";
import { dateRangeLabel } from "../../../../shared/dates";
import { listShoppingLists, type ShoppingListSummary } from "./shopping-list";
import "../../meals/MealsScreen.css";
import "../WeekPlanScreen.css";
import "./ShoppingList.css";
import "../../DietList.css";

type Load = { status: "loading" } | { status: "error"; message: string } | { status: "ready"; lists: ShoppingListSummary[] };

/** Saved shopping lists, newest first. */
export function ShoppingListsScreen() {
  const [load, setLoad] = useState<Load>({ status: "loading" });
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoad({ status: "loading" });
    listShoppingLists().then(
      (lists) => !cancelled && setLoad({ status: "ready", lists }),
      (error: Error) => !cancelled && setLoad({ status: "error", message: error.message }),
    );
    return () => {
      cancelled = true;
    };
  }, [reloadCount]);

  return (
    <div className="shopping">
      <header className="screen-header">
        <Link to="/diet" className="screen-back">
          ← Dieta
        </Link>
        <h1 className="screen-title">Listy zakupów</h1>
      </header>

      <div className="actions shopping-actions">
        <Link to="/diet/shopping-lists/new" className="button is-primary">
          Nowa lista
        </Link>
      </div>

      {load.status === "loading" && <p className="meals-empty">Ładowanie…</p>}

      {load.status === "error" && (
        <div className="status is-error" role="alert">
          <span>Nie udało się wczytać list. {load.message}</span>
          <button type="button" className="button" onClick={() => setReloadCount((n) => n + 1)}>
            Spróbuj ponownie
          </button>
        </div>
      )}

      {load.status === "ready" &&
        (load.lists.length === 0 ? (
          <p className="meals-empty">Brak list zakupów.</p>
        ) : (
          <ul className="diet-rows">
            {load.lists.map((list) => (
              <li key={list.id} className="diet-row">
                <Link to={`/diet/shopping-lists/${list.id}`} className="diet-row-summary shopping-link">
                  <span className="diet-row-name">{dateRangeLabel(list.from, list.to)}</span>
                  <span className="diet-row-macros">
                    <span>{list.items} prod.</span>
                    <span className={list.checked === list.items ? "shopping-done" : undefined}>
                      kupione {list.checked}/{list.items}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ))}
    </div>
  );
}
