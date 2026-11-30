import type { KeyboardEvent } from "react";
import { findProduct, type Product } from "../products/products";
import { ProductGramsPicker } from "../products/ProductGramsPicker";
import { GAIN_MACROS, type GainMacro } from "./meals";

/** A gain of the form; max and grams as typed. A gain without products does not exist (removed with its last product). */
export type GainRow = { max: string; items: { productId: string; grams: string }[] };

export type GainRows = Partial<Record<GainMacro, GainRow>>;

/** Adding a product to one gain: null = closed. */
export type GainAdding = { key: GainMacro; query: string; product: Product | null; grams: string } | null;

/** Grams typed in a field ("1,5" allowed); NaN when not a number. */
export function parseGrams(text: string): number {
  return text.trim() ? Number(text.replace(",", ".")) : NaN;
}

export const isValidGrams = (grams: number) => Number.isFinite(grams) && grams > 0;

/** Must match the server check of a gain: a whole number 1–100. */
const GAIN_MAX_LIMIT = 100;

export function isValidGainMax(text: string): boolean {
  const max = Number(text.trim());
  return text.trim() !== "" && Number.isInteger(max) && max >= 1 && max <= GAIN_MAX_LIMIT;
}

type MealGainFieldsProps = {
  gains: GainRows;
  onGains: (gains: GainRows) => void;
  /** Product ids of the meal's ingredients, in their order — the only products a gain may use. */
  ingredientIds: readonly string[];
  adding: GainAdding;
  onAdding: (adding: GainAdding) => void;
  disabled: boolean;
};

const productName = (productId: string) => findProduct(productId)?.name ?? "Nieznany produkt";

/** "Przyrosty" part of the meal form: for each macro its max and products of one step (grams per step). */
export function MealGainFields({ gains, onGains, ingredientIds, adding, onAdding, disabled }: MealGainFieldsProps) {
  function setGain(key: GainMacro, gain: GainRow | undefined) {
    const next = { ...gains };
    if (gain && gain.items.length > 0) next[key] = gain;
    else delete next[key];
    onGains(next);
  }

  /** Why the chosen product cannot be added to the gain, or null when it can. */
  function addingProblem(): string | null {
    if (!adding?.product) return null;
    const productId = adding.product.id;
    if (!ingredientIds.includes(productId)) return "Ten produkt nie jest składnikiem dania - najpierw dodaj go do składników.";
    if (gains[adding.key]?.items.some((item) => item.productId === productId)) {
      return "Ten produkt już jest w tym przyroście - zmień jego ilość na liście.";
    }
    return null;
  }

  const problem = addingProblem();
  const canAdd = adding?.product != null && problem === null && isValidGrams(parseGrams(adding.grams));

  function addProduct() {
    if (!adding?.product || !canAdd) return;
    const gain = gains[adding.key];
    setGain(adding.key, {
      max: gain?.max ?? "",
      items: [...(gain?.items ?? []), { productId: adding.product.id, grams: adding.grams }],
    });
    onAdding(null);
  }

  /** Enter in the add fields adds the product instead of submitting the whole form. */
  function onAddKeyDown(e: KeyboardEvent) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    addProduct();
  }

  return (
    <fieldset className="field">
      <legend>Przyrosty</legend>
      <p className="meal-form-hint">Jeden krok dodaje naraz wszystkie produkty przyrostu; kroki od 0 do max.</p>
      {GAIN_MACROS.map(({ key, label }) => {
        const gain = gains[key];
        const isAdding = adding?.key === key;
        const maxInvalid = gain !== undefined && !isValidGainMax(gain.max);
        return (
          <div key={key} className="meal-form-gain">
            <div className="meal-form-gain-head">
              <span className="meal-form-gain-label">{label}</span>
              {gain ? (
                <label className="meal-form-gain-max">
                  Max kroków
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    max={GAIN_MAX_LIMIT}
                    step="1"
                    className={"input" + (maxInvalid ? " is-invalid" : "")}
                    aria-invalid={maxInvalid}
                    value={gain.max}
                    onChange={(e) => setGain(key, { ...gain, max: e.target.value })}
                  />
                </label>
              ) : (
                <span className="meal-form-ingredient-note">brak przyrostu</span>
              )}
            </div>

            {gain && (
              <ul className="meal-form-ingredients">
                {gain.items.map((item) => {
                  const name = productName(item.productId);
                  const invalid = !isValidGrams(parseGrams(item.grams));
                  return (
                    <li key={item.productId} className="meal-form-ingredient">
                      <span className="meal-form-ingredient-name">{name}</span>
                      <span className="meal-form-ingredient-grams">
                        <input
                          type="number"
                          inputMode="decimal"
                          min="0"
                          step="any"
                          className={"input" + (invalid ? " is-invalid" : "")}
                          aria-label={`${label} - gramy na krok: ${name}`}
                          aria-invalid={invalid}
                          value={item.grams}
                          onChange={(e) =>
                            setGain(key, {
                              ...gain,
                              items: gain.items.map((i) => (i.productId === item.productId ? { ...i, grams: e.target.value } : i)),
                            })
                          }
                        />
                        g
                      </span>
                      <button
                        type="button"
                        className="button"
                        onClick={() => setGain(key, { ...gain, items: gain.items.filter((i) => i.productId !== item.productId) })}
                      >
                        Usuń
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {maxInvalid && <p className="status is-error">Max kroków musi być liczbą całkowitą od 1 do {GAIN_MAX_LIMIT}.</p>}
            {gain?.items.some((item) => !isValidGrams(parseGrams(item.grams))) && (
              <p className="status is-error">Ilość na krok musi być większa od 0.</p>
            )}

            {isAdding ? (
              <div className="meal-form-add" onKeyDown={onAddKeyDown}>
                <ProductGramsPicker
                  query={adding.query}
                  onQuery={(query) => onAdding({ ...adding, query })}
                  product={adding.product}
                  onProduct={(product) => onAdding({ ...adding, product })}
                  grams={adding.grams}
                  onGrams={(grams) => onAdding({ ...adding, grams })}
                />
                {problem && <p className="status is-error">{problem}</p>}
                <div className="actions">
                  <button type="button" className="button is-primary" disabled={!canAdd} onClick={addProduct}>
                    Dodaj
                  </button>
                  <button type="button" className="button" onClick={() => onAdding(null)}>
                    Anuluj dodawanie
                  </button>
                </div>
              </div>
            ) : (
              <div className="actions">
                <button
                  type="button"
                  className="button"
                  disabled={disabled || adding !== null}
                  onClick={() => onAdding({ key, query: "", product: null, grams: "" })}
                >
                  Dodaj produkt
                </button>
              </div>
            )}
          </div>
        );
      })}
    </fieldset>
  );
}
