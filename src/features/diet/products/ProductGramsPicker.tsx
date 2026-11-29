import { useMemo, type ReactNode } from "react";
import { getProducts, productMatches, type Product } from "./products";
import "../meals/MealsScreen.css";
import "./ProductGramsPicker.css";
import "../DietList.css";

/** Search results shown at most — the query narrows them down. */
const MAX_RESULTS = 30;

type ProductGramsPickerProps = {
  /** Kept by the screen, so "Zmień" returns to the same results. */
  query: string;
  onQuery: (query: string) => void;
  /** null = searching; a product = chosen, the grams field is shown. */
  product: Product | null;
  onProduct: (product: Product | null) => void;
  /** Text of the grams field, as typed. */
  grams: string;
  onGrams: (grams: string) => void;
  /** Last row of the results (a whole <li>), e.g. "add as an own item"; when given, "Brak produktów." is not shown. */
  extraResult?: ReactNode;
};

/**
 * Choosing a product from Products with an amount in grams, for the add screens of the Diet sub-modules:
 * search (at most MAX_RESULTS results), then the chosen product with "Zmień" and the grams field.
 */
export function ProductGramsPicker({ query, onQuery, product, onProduct, grams, onGrams, extraResult }: ProductGramsPickerProps) {
  const results = useMemo(
    () => (query.trim() ? getProducts().filter((p) => productMatches(p, query)).slice(0, MAX_RESULTS) : []),
    [query],
  );

  if (product) {
    return (
      <div className="product-grams">
        <div className="product-grams-chosen">
          <span className="diet-row-name">{product.name}</span>
          <button type="button" className="button" onClick={() => onProduct(null)}>
            Zmień
          </button>
        </div>
        <label className="product-grams-field">
          <span className="diet-sort-label">Ilość (g)</span>
          <input
            type="number"
            inputMode="decimal"
            min="0"
            className="diet-select"
            value={grams}
            autoFocus
            onChange={(e) => onGrams(e.target.value)}
          />
        </label>
      </div>
    );
  }

  return (
    <>
      <input
        type="search"
        className="diet-search"
        placeholder="Szukaj produktu…"
        value={query}
        autoFocus
        onChange={(e) => onQuery(e.target.value)}
      />
      {query.trim() && (
        <ul className="diet-rows">
          {results.map((p) => (
            <li key={p.id} className="diet-row">
              <button type="button" className="diet-row-summary" onClick={() => onProduct(p)}>
                <span className="diet-row-name">{p.name}</span>
                <span className="diet-row-macros">{[p.brand, p.category].filter(Boolean).join(" · ")}</span>
              </button>
            </li>
          ))}
          {extraResult ?? (results.length === 0 && <li className="meals-empty">Brak produktów.</li>)}
        </ul>
      )}
    </>
  );
}
