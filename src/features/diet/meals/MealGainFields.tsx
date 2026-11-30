import type { KeyboardEvent } from "react";
import { findProduct } from "../products/products";
import { GAIN_MACROS, mealTotals, type GainMacro, type MealIngredient } from "./meals";
import { MACROS_ON_CARD, number, nutrientShort } from "./MealDetails";

/** A gain of the form; max and grams as typed. A gain without products does not exist (removed with its last product). */
export type GainRow = { max: string; items: { productId: string; grams: string }[] };

export type GainRows = Partial<Record<GainMacro, GainRow>>;

/** Adding a product to one gain: null = closed. */
export type GainAdding = { key: GainMacro; productId: string; grams: string } | null;

/** Grams typed in a field ("1,5" allowed); NaN when not a number. */
export function parseGrams(text: string): number {
  return text.trim() ? Number(text.replace(",", ".")) : NaN;
}

export const isValidGrams = (grams: number) => Number.isFinite(grams) && grams > 0;

/** Form rows as ingredients for the live macros; a row with invalid grams or an unknown product counts as 0 (left out). */
export function formIngredients(rows: readonly { productId: string; grams: string }[]): MealIngredient[] {
  return rows.flatMap((row) => {
    const product = findProduct(row.productId);
    const grams = parseGrams(row.grams);
    return product && isValidGrams(grams) ? [{ product, grams }] : [];
  });
}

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

  const canAdd = adding !== null && adding.productId !== "" && isValidGrams(parseGrams(adding.grams));

  function addProduct() {
    if (!adding || !canAdd) return;
    const gain = gains[adding.key];
    setGain(adding.key, {
      max: gain?.max ?? "",
      items: [...(gain?.items ?? []), { productId: adding.productId, grams: adding.grams }],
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
        // a gain product must be an ingredient, so the choice is limited to the ingredients not yet in this gain
        const free = ingredientIds.filter((id) => !gain?.items.some((item) => item.productId === id));
        const isAdding = adding?.key === key;
        const maxInvalid = gain !== undefined && !isValidGainMax(gain.max);
        const step = gain ? mealTotals(formIngredients(gain.items)) : null;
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
            {step && (
              <p className="meal-form-gain-step">
                1 krok: {MACROS_ON_CARD.map((m) => `${nutrientShort(m)} +${number.format(step[m])} g`).join(" · ")}
              </p>
            )}
            {maxInvalid && <p className="status is-error">Max kroków musi być liczbą całkowitą od 1 do {GAIN_MAX_LIMIT}.</p>}
            {gain?.items.some((item) => !isValidGrams(parseGrams(item.grams))) && (
              <p className="status is-error">Ilość na krok musi być większa od 0.</p>
            )}

            {isAdding ? (
              <div className="meal-form-add" onKeyDown={onAddKeyDown}>
                <div className="meal-form-gain-add-fields">
                  <select
                    className="input"
                    aria-label={`${label} - produkt`}
                    value={adding.productId}
                    autoFocus
                    onChange={(e) => onAdding({ ...adding, productId: e.target.value })}
                  >
                    <option value="">Wybierz składnik…</option>
                    {free.map((id) => (
                      <option key={id} value={id}>
                        {productName(id)}
                      </option>
                    ))}
                  </select>
                  <span className="meal-form-ingredient-grams">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      className="input"
                      aria-label={`${label} - gramy na krok`}
                      value={adding.grams}
                      onChange={(e) => onAdding({ ...adding, grams: e.target.value })}
                    />
                    g
                  </span>
                </div>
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
                  disabled={disabled || adding !== null || free.length === 0}
                  onClick={() => onAdding({ key, productId: "", grams: "" })}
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
