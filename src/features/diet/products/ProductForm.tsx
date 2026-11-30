import { useId, useState } from "react";
import { parseDecimal } from "../../../shared/csv";
import { capitalize } from "../../../shared/text";
import {
  getProductCategories,
  NUTRIENT_GROUPS,
  NUTRIENTS,
  PRODUCT_TEXT_MAX,
  saveProduct,
  type NutrientKey,
  type Product,
} from "./products";
import "./ProductForm.css";

type ProductFormProps = {
  /** The product to edit; missing = a new product (new id). */
  product?: Product;
  /** After a successful save; the saved product is already in the loaded base. */
  onSaved: (product: Product) => void;
  onCancel: () => void;
};

type Saving = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

/** A nutrient value as typed: "" = empty, a number ≥ 0 (comma or dot), anything else is invalid. */
function fieldValue(text: string): number | null | "invalid" {
  if (text.trim() === "") return null;
  return parseDecimal(text) ?? "invalid";
}

/**
 * Edit form of a product: name, category (with suggestions of the existing categories), brand and all nutrients
 * per 100 g. The rules are the same as in the import: required nutrients must have a value, an empty optional one
 * means "no data" (null), "1,5" reads as 1.5, the name starts with a capital letter.
 */
export function ProductForm({ product, onSaved, onCancel }: ProductFormProps) {
  const categoriesId = useId();
  // a new product keeps its id between attempts, so a retry after an error saves the same product
  const [id] = useState(() => product?.id ?? crypto.randomUUID());
  const [name, setName] = useState(product?.name ?? "");
  const [category, setCategory] = useState(product?.category ?? "");
  const [brand, setBrand] = useState(product?.brand ?? "");
  const [values, setValues] = useState<Record<NutrientKey, string>>(() => {
    const initial = {} as Record<NutrientKey, string>;
    for (const n of NUTRIENTS) {
      const value = product?.nutrients[n.key];
      initial[n.key] = value === null || value === undefined ? "" : String(value).replace(".", ",");
    }
    return initial;
  });
  const [saving, setSaving] = useState<Saving>({ status: "idle" });

  const busy = saving.status === "saving";
  // text that is not a number is marked at once; an empty required field only blocks "Zapisz" (the hint says it is required)
  const invalidKeys = new Set(NUTRIENTS.filter((n) => fieldValue(values[n.key]) === "invalid").map((n) => n.key));
  const missingRequired = NUTRIENTS.some((n) => n.required && fieldValue(values[n.key]) === null);
  const canSave = !busy && name.trim() !== "" && category.trim() !== "" && invalidKeys.size === 0 && !missingRequired;

  async function save() {
    if (!canSave) return;
    setSaving({ status: "saving" });
    try {
      const nutrients = {} as Record<NutrientKey, number | null>;
      for (const n of NUTRIENTS) nutrients[n.key] = fieldValue(values[n.key]) as number | null;
      const saved: Product = {
        id,
        name: capitalize(name.trim()),
        category: category.trim(),
        brand: brand.trim() || null,
        nutrients: nutrients as Product["nutrients"],
      };
      await saveProduct(saved);
      onSaved(saved);
    } catch (error) {
      setSaving({ status: "error", message: (error as Error).message });
    }
  }

  return (
    <form
      className="product-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="field">
        <span>Nazwa</span>
        <input type="text" value={name} maxLength={PRODUCT_TEXT_MAX} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Kategoria</span>
        <input
          type="text"
          value={category}
          maxLength={PRODUCT_TEXT_MAX}
          list={categoriesId}
          onChange={(e) => setCategory(e.target.value)}
        />
        <datalist id={categoriesId}>
          {getProductCategories().map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </label>
      <label className="field">
        <span>Firma - opcjonalnie</span>
        <input type="text" value={brand} maxLength={PRODUCT_TEXT_MAX} onChange={(e) => setBrand(e.target.value)} />
      </label>

      <p className="product-form-hint">
        Wartości na 100 g. Pola z * są wymagane; puste pole witaminy lub minerału = brak danych.
      </p>
      {NUTRIENT_GROUPS.map(({ group, label }) => (
        <fieldset key={group} className="field">
          <legend>{label}</legend>
          <div className="product-form-nutrients">
            {NUTRIENTS.filter((n) => n.group === group).map((n) => {
              const invalid = invalidKeys.has(n.key);
              return (
                <label key={n.key} className="product-form-nutrient">
                  <span className="product-form-nutrient-name">{n.label}</span>
                  <span className="product-form-nutrient-value">
                    <input
                      type="text"
                      inputMode="decimal"
                      className={"input" + (invalid ? " is-invalid" : "")}
                      aria-invalid={invalid}
                      placeholder={n.required ? undefined : "b.d."}
                      value={values[n.key]}
                      onChange={(e) => setValues((current) => ({ ...current, [n.key]: e.target.value }))}
                    />
                    <span className="product-form-unit">
                      {n.unit}
                      {n.required && " *"}
                    </span>
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      ))}
      {invalidKeys.size > 0 && (
        <p className="status is-error">Każda wartość musi być liczbą 0 lub większą, np. 12,5.</p>
      )}

      <div className="actions">
        <button type="submit" className="button is-primary" disabled={!canSave}>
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
