import { useState } from "react";
import { Link, useNavigate } from "react-router";
import type { Product } from "../products/products";
import { ProductGramsPicker } from "../products/ProductGramsPicker";
import { addToPantry } from "./pantry";
import "../meals/MealsScreen.css";
import "../week-plan/WeekPlanScreen.css";
import "../week-plan/shopping-list/ShoppingList.css";
import "../week-plan/shopping-list/manual-items/ManualItems.css";

type Save = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

/** Adds a product from Products with grams to the pantry, then returns to it. As the add screen of Manual items, without own items. */
export function AddPantryItemScreen() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [product, setProduct] = useState<Product | null>(null);
  const [grams, setGrams] = useState("");
  const [save, setSave] = useState<Save>({ status: "idle" });

  const gramsValue = Number(grams.replace(",", "."));
  const canAdd = save.status !== "saving" && product !== null && gramsValue > 0;

  async function add() {
    if (!product) return;
    setSave({ status: "saving" });
    try {
      await addToPantry(product.id, gramsValue);
      navigate("/diet/pantry", { replace: true });
    } catch (error) {
      setSave({ status: "error", message: (error as Error).message });
    }
  }

  return (
    <div className="shopping">
      <header className="screen-header">
        <Link to="/diet/pantry" className="screen-back">
          ← Magazyn
        </Link>
        <h1 className="screen-title">Dodaj produkt</h1>
      </header>

      <ProductGramsPicker
        query={query}
        onQuery={setQuery}
        product={product}
        onProduct={setProduct}
        grams={grams}
        onGrams={setGrams}
      />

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
        <Link to="/diet/pantry" className="button">
          Anuluj
        </Link>
      </div>
    </div>
  );
}
