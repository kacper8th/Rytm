import { useState, type KeyboardEvent } from "react";
import { capitalize } from "../../../shared/text";
import { findProduct, type Product } from "../products/products";
import { ProductGramsPicker } from "../products/ProductGramsPicker";
import {
  GAIN_MACROS,
  MEAL_NAME_MAX,
  MEAL_TAGS,
  mealTotals,
  plansOverGainMax,
  saveMeal,
  type GainMacro,
  type Meal,
  type MealGain,
  type MealTag,
} from "./meals";
import { MACROS_ON_CARD, number, nutrientShort } from "./MealDetails";
import {
  formIngredients,
  isValidGainMax,
  isValidGrams,
  MealGainFields,
  parseGrams,
  type GainAdding,
  type GainRows,
} from "./MealGainFields";
import "./MealForm.css";

type MealFormProps = {
  /** The meal to edit; missing = a new meal (new id, no tags, no gains). */
  meal?: Meal;
  /** After a successful save; the saved meal is already in the loaded base. */
  onSaved: (meal: Meal) => void;
  onCancel: () => void;
};

type Saving = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

/** An ingredient row of the form; grams as typed. */
type IngredientRow = { productId: string; grams: string };

/** Gains of the form as saved; call only when every gain is valid. */
function toMealGains(rows: GainRows): Partial<Record<GainMacro, MealGain>> {
  const gains: Partial<Record<GainMacro, MealGain>> = {};
  for (const { key } of GAIN_MACROS) {
    const row = rows[key];
    if (!row) continue;
    gains[key] = {
      max: Number(row.max.trim()),
      items: row.items.map((item) => ({ productId: item.productId, grams: parseGrams(item.grams) })),
    };
  }
  return gains;
}

/**
 * Edit form of a meal: name, tags, recipe, ingredients (grams, remove, add) and gains (max, products of a step);
 * "Zapisz" saves the whole meal, "Anuluj" leaves it unchanged. An ingredient used in a gain cannot be removed
 * until it is removed from the gain.
 */
export function MealForm({ meal, onSaved, onCancel }: MealFormProps) {
  // a new meal keeps its id between attempts, so a retry after an error saves the same meal
  const [id] = useState(() => meal?.id ?? crypto.randomUUID());
  const [name, setName] = useState(meal?.name ?? "");
  const [tags, setTags] = useState<readonly MealTag[]>(meal?.tags ?? []);
  const [recipe, setRecipe] = useState(meal?.recipe ?? "");
  const [ingredients, setIngredients] = useState<IngredientRow[]>(
    () => meal?.ingredients.map((item) => ({ productId: item.productId, grams: String(item.grams) })) ?? [],
  );
  const [saving, setSaving] = useState<Saving>({ status: "idle" });

  // adding an ingredient: null = closed
  const [adding, setAdding] = useState<{ query: string; product: Product | null; grams: string } | null>(null);

  const [gains, setGains] = useState<GainRows>(() => {
    const rows: GainRows = {};
    for (const { key } of GAIN_MACROS) {
      const gain = meal?.gains[key];
      if (gain) rows[key] = { max: String(gain.max), items: gain.items.map((i) => ({ productId: i.productId, grams: String(i.grams) })) };
    }
    return rows;
  });
  const [addingGain, setAddingGain] = useState<GainAdding>(null);
  const gainProducts = new Set(GAIN_MACROS.flatMap(({ key }) => gains[key]?.items.map((item) => item.productId) ?? []));

  // live macros of the base meal (no gain steps), for the bar at the bottom of the form
  const totals = mealTotals(formIngredients(ingredients));

  const busy = saving.status === "saving";
  const trimmedName = name.trim();
  const ingredientsValid = ingredients.length > 0 && ingredients.every((row) => isValidGrams(parseGrams(row.grams)));
  const gainsValid = GAIN_MACROS.every(({ key }) => {
    const gain = gains[key];
    return !gain || (isValidGainMax(gain.max) && gain.items.every((item) => isValidGrams(parseGrams(item.grams))));
  });
  // saved meal plans must still fit the new max of each gain (checked again by the server); only when the maxes are valid
  const stepConflicts =
    meal && gainsValid ? plansOverGainMax({ ...meal, gains: toMealGains(gains) }) : [];
  const canSave =
    !busy && trimmedName !== "" && ingredientsValid && gainsValid && stepConflicts.length === 0 && adding === null && addingGain === null;

  const addingDuplicate = adding?.product ? ingredients.some((row) => row.productId === adding.product!.id) : false;
  const canAdd = adding?.product != null && !addingDuplicate && isValidGrams(parseGrams(adding.grams));

  function toggleTag(tag: MealTag, on: boolean) {
    // kept in the order of MEAL_TAGS, as the import saves them
    setTags((current) => MEAL_TAGS.filter((t) => (t === tag ? on : current.includes(t))));
  }

  function setRowGrams(productId: string, grams: string) {
    setIngredients((rows) => rows.map((row) => (row.productId === productId ? { ...row, grams } : row)));
  }

  function removeRow(productId: string) {
    setIngredients((rows) => rows.filter((row) => row.productId !== productId));
  }

  function addIngredient() {
    if (!adding?.product || !canAdd) return;
    const { product, grams } = adding;
    setIngredients((rows) => [...rows, { productId: product.id, grams }]);
    setAdding(null);
  }

  /** Enter in the add fields adds the ingredient instead of submitting the whole form. */
  function onAddKeyDown(e: KeyboardEvent) {
    if (e.key !== "Enter") return;
    e.preventDefault();
    addIngredient();
  }

  async function save() {
    if (!canSave) return;
    setSaving({ status: "saving" });
    try {
      const trimmedRecipe = recipe.trim();
      const saved: Meal = {
        id,
        name: capitalize(trimmedName),
        tags: [...tags],
        recipe: trimmedRecipe || null,
        ingredients: ingredients.map((row) => ({ productId: row.productId, grams: parseGrams(row.grams) })),
        gains: toMealGains(gains),
      };
      await saveMeal(saved);
      onSaved(saved);
    } catch (error) {
      setSaving({ status: "error", message: (error as Error).message });
    }
  }

  return (
    <form
      className="meal-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="field">
        <span>Nazwa</span>
        <input type="text" value={name} maxLength={MEAL_NAME_MAX} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>

      <fieldset className="field">
        <legend>Pora posiłku</legend>
        <div className="meal-form-tags">
          {MEAL_TAGS.map((tag) => (
            <label key={tag} className="meal-form-tag">
              <input type="checkbox" checked={tags.includes(tag)} onChange={(e) => toggleTag(tag, e.target.checked)} />
              {capitalize(tag)}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="field">
        <legend>Składniki</legend>
        {ingredients.length === 0 ? (
          <p className="meal-form-empty">Brak składników - dodaj co najmniej jeden.</p>
        ) : (
          <ul className="meal-form-ingredients">
            {ingredients.map((row) => {
              const productName = findProduct(row.productId)?.name ?? "Nieznany produkt";
              const inGain = gainProducts.has(row.productId);
              const invalid = !isValidGrams(parseGrams(row.grams));
              return (
                <li key={row.productId} className="meal-form-ingredient">
                  <span className="meal-form-ingredient-name">{productName}</span>
                  <span className="meal-form-ingredient-grams">
                    <input
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="any"
                      className={"input" + (invalid ? " is-invalid" : "")}
                      aria-label={`Ilość (g): ${productName}`}
                      aria-invalid={invalid}
                      value={row.grams}
                      onChange={(e) => setRowGrams(row.productId, e.target.value)}
                    />
                    g
                  </span>
                  {inGain ? (
                    <span className="meal-form-ingredient-note">w przyroście</span>
                  ) : (
                    <button type="button" className="button" onClick={() => removeRow(row.productId)}>
                      Usuń
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {ingredients.some((row) => !isValidGrams(parseGrams(row.grams))) && (
          <p className="status is-error">Ilość każdego składnika musi być większa od 0.</p>
        )}

        {adding ? (
          <div className="meal-form-add" onKeyDown={onAddKeyDown}>
            <ProductGramsPicker
              query={adding.query}
              onQuery={(query) => setAdding({ ...adding, query })}
              product={adding.product}
              onProduct={(product) => setAdding({ ...adding, product })}
              grams={adding.grams}
              onGrams={(grams) => setAdding({ ...adding, grams })}
            />
            {addingDuplicate && (
              <p className="status is-error">Ten produkt już jest w daniu - zmień jego ilość na liście.</p>
            )}
            <div className="actions">
              <button type="button" className="button is-primary" disabled={!canAdd} onClick={addIngredient}>
                Dodaj
              </button>
              <button type="button" className="button" onClick={() => setAdding(null)}>
                Anuluj dodawanie
              </button>
            </div>
          </div>
        ) : (
          <div className="actions">
            <button type="button" className="button" disabled={busy} onClick={() => setAdding({ query: "", product: null, grams: "" })}>
              Dodaj składnik
            </button>
          </div>
        )}
      </fieldset>

      <MealGainFields
        gains={gains}
        onGains={setGains}
        ingredientIds={ingredients.map((row) => row.productId)}
        adding={addingGain}
        onAdding={setAddingGain}
        disabled={busy}
      />
      {stepConflicts.length > 0 && (
        <div className="status is-error" role="alert">
          <p>Zapisane jadłospisy mają więcej kroków przyrostu, niż pozwala nowy max - zmień je najpierw albo zwiększ max:</p>
          <ul>
            {stepConflicts.map((c) => (
              <li key={`${c.variant}|${c.plan}|${c.key}`}>
                „{c.plan}” ({c.variant}) - {GAIN_MACROS.find((m) => m.key === c.key)!.label.toLowerCase()}: {c.steps} kroków, max {c.max}
              </li>
            ))}
          </ul>
        </div>
      )}

      <label className="field">
        <span>Przepis - tekst albo link</span>
        <textarea className="input" rows={4} value={recipe} onChange={(e) => setRecipe(e.target.value)} />
      </label>

      <div className="actions">
        <button type="submit" className="button is-primary" disabled={!canSave}>
          {busy ? "Zapisywanie…" : "Zapisz"}
        </button>
        <button type="button" className="button" disabled={busy} onClick={onCancel}>
          Anuluj
        </button>
      </div>
      {(adding || addingGain) && <p className="status">Najpierw dodaj produkt albo anuluj dodawanie.</p>}
      {saving.status === "error" && (
        <p className="status is-error" role="alert">
          Nie udało się zapisać. {saving.message}
        </p>
      )}

      <div className="meal-form-totals" aria-live="polite">
        <span className="meal-form-totals-label">Danie bez przyrostu</span>
        <span className="meal-form-totals-values">
          <span>{number.format(totals.kcal)} kcal</span>
          {MACROS_ON_CARD.map((m) => (
            <span key={m}>
              {nutrientShort(m)} {number.format(totals[m])} g
            </span>
          ))}
        </span>
      </div>
    </form>
  );
}
