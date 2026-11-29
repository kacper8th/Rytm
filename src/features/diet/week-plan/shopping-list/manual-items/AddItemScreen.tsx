import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import type { Product } from "../../../products/products";
import { ProductGramsPicker } from "../../../products/ProductGramsPicker";
import { dateRangeLabel } from "../../../../../shared/dates";
import { getShoppingList, type ShoppingList } from "../shopping-list";
import { addOwnItem, addProduct } from "./manual-items";
import "../../../meals/MealsScreen.css";
import "../../WeekPlanScreen.css";
import "../ShoppingList.css";
import "./ManualItems.css";

type Choice = { kind: "none" } | { kind: "product"; product: Product } | { kind: "own" };

type Save = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

/** Adds a product from Products (grams) or an own item (name + amount) to an existing list, then returns to it. */
export function AddItemScreen() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const listUrl = `/diet/shopping-lists/${id}`;
  const [list, setList] = useState<ShoppingList | null>(null);
  const [query, setQuery] = useState("");
  const [choice, setChoice] = useState<Choice>({ kind: "none" });
  const [grams, setGrams] = useState("");
  const [ownName, setOwnName] = useState("");
  const [amount, setAmount] = useState("");
  const [save, setSave] = useState<Save>({ status: "idle" });

  // Only for the header (range); adding works without it.
  useEffect(() => {
    let cancelled = false;
    getShoppingList(id).then(
      (loaded) => !cancelled && setList(loaded),
      () => undefined,
    );
    return () => {
      cancelled = true;
    };
  }, [id]);

  const gramsValue = Number(grams.replace(",", "."));
  const canAdd =
    save.status !== "saving" &&
    ((choice.kind === "product" && gramsValue > 0) || (choice.kind === "own" && ownName.trim() !== ""));

  async function add() {
    setSave({ status: "saving" });
    try {
      if (choice.kind === "product") await addProduct(id, choice.product, gramsValue);
      else await addOwnItem(id, ownName.trim(), amount.trim());
      navigate(listUrl, { replace: true });
    } catch (error) {
      setSave({ status: "error", message: (error as Error).message });
    }
  }

  function chooseOwn() {
    setOwnName(query.trim());
    setChoice({ kind: "own" });
  }

  return (
    <div className="shopping">
      <header className="screen-header">
        <Link to={listUrl} className="screen-back">
          ← Lista zakupów
        </Link>
        <h1 className="screen-title">Dodaj produkt</h1>
        {list && <p className="screen-count">{dateRangeLabel(list.from, list.to)}</p>}
      </header>

      {choice.kind !== "own" && (
        <ProductGramsPicker
          query={query}
          onQuery={setQuery}
          product={choice.kind === "product" ? choice.product : null}
          onProduct={(product) => setChoice(product ? { kind: "product", product } : { kind: "none" })}
          grams={grams}
          onGrams={setGrams}
          extraResult={
            <li className="meals-item manual-own-option">
              <button type="button" className="meals-item-summary" onClick={chooseOwn}>
                <span className="meals-item-name">Dodaj jako własną pozycję: „{query.trim()}”</span>
                <span className="meals-item-macros">poza bazą produktów - trafi do grupy „Inne”</span>
              </button>
            </li>
          }
        />
      )}

      {choice.kind === "own" && (
        <div className="manual-form">
          <label className="manual-field">
            <span className="meals-sort-label">Nazwa</span>
            <input className="meals-sort-select" value={ownName} onChange={(e) => setOwnName(e.target.value)} />
          </label>
          <label className="manual-field">
            <span className="meals-sort-label">Ilość</span>
            <input
              className="meals-sort-select"
              placeholder="np. 2 szt., 1 op. (opcjonalnie)"
              value={amount}
              autoFocus
              onChange={(e) => setAmount(e.target.value)}
            />
          </label>
          <button type="button" className="button manual-back" onClick={() => setChoice({ kind: "none" })}>
            ← Wróć do wyszukiwania
          </button>
        </div>
      )}

      {save.status === "saving" && <p className="status">Zapisywanie…</p>}
      {save.status === "error" && (
        <div className="status is-error" role="alert">
          <span>Nie udało się dodać. {save.message}</span>
          <button type="button" className="button" onClick={() => void add()}>
            Spróbuj ponownie
          </button>
        </div>
      )}

      <div className="actions manual-actions">
        <button type="button" className="button is-primary" disabled={!canAdd} onClick={() => void add()}>
          Dodaj
        </button>
        <Link to={listUrl} className="button">
          Anuluj
        </Link>
      </div>
    </div>
  );
}
