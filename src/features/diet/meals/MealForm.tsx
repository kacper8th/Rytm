import { useState } from "react";
import { capitalize } from "../../../shared/text";
import { MEAL_NAME_MAX, MEAL_TAGS, saveMeal, type Meal, type MealTag } from "./meals";
import "./MealForm.css";

type MealFormProps = {
  meal: Meal;
  /** After a successful save; the saved meal is already in the loaded base. */
  onSaved: () => void;
  onCancel: () => void;
};

type Saving = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

/**
 * Edit form of a meal: name, tags, recipe; "Zapisz" saves the whole meal, "Anuluj" leaves it unchanged.
 * Ingredients and gains are kept as they are.
 */
export function MealForm({ meal, onSaved, onCancel }: MealFormProps) {
  const [name, setName] = useState(meal.name);
  const [tags, setTags] = useState<readonly MealTag[]>(meal.tags);
  const [recipe, setRecipe] = useState(meal.recipe ?? "");
  const [saving, setSaving] = useState<Saving>({ status: "idle" });

  const busy = saving.status === "saving";
  const trimmedName = name.trim();

  function toggleTag(tag: MealTag, on: boolean) {
    // kept in the order of MEAL_TAGS, as the import saves them
    setTags((current) => MEAL_TAGS.filter((t) => (t === tag ? on : current.includes(t))));
  }

  async function save() {
    if (!trimmedName || busy) return;
    setSaving({ status: "saving" });
    try {
      const trimmedRecipe = recipe.trim();
      await saveMeal({ ...meal, name: capitalize(trimmedName), tags: [...tags], recipe: trimmedRecipe || null });
      onSaved();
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

      <label className="field">
        <span>Przepis - tekst albo link</span>
        <textarea className="input" rows={4} value={recipe} onChange={(e) => setRecipe(e.target.value)} />
      </label>

      <div className="actions">
        <button type="submit" className="button is-primary" disabled={busy || !trimmedName}>
          {busy ? "Zapisywanie…" : "Zapisz"}
        </button>
        <button type="button" className="button" disabled={busy} onClick={onCancel}>
          Anuluj
        </button>
      </div>
      {saving.status === "error" && (
        <p className="status is-error" role="alert">
          Nie udało się zapisać. {saving.message}
        </p>
      )}
    </form>
  );
}
