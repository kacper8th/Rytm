import { request } from "../../../shared/api";
import type { ImportResult } from "../../../shared/ui/ImportButton";
import { matchesWords } from "../../../shared/text";
import { dietBase, removeProductFromBase, setProductInBase } from "../diet-base";

/**
 * Products — part of the Diet base in the database (see ../diet-base.ts).
 * See documentation: Modules/Diet/Products, Modules/Diet/Decision 005 - Diet data in the database.
 */

export type NutrientGroup = "macro" | "vitamin" | "mineral";

export type Nutrient = {
  key: string;
  /** Name shown in the interface (Polish). */
  label: string;
  /** Short name for narrow places, e.g. table headers. */
  short: string;
  unit: "g" | "mg" | "µg" | "kcal";
  group: NutrientGroup;
  /** true = every product must have a value; false = may be empty ("no data", null). */
  required: boolean;
};

/** All nutrients in display order. Keys must match the nutrient lists in functions/_lib/diet-base.ts. */
export const NUTRIENTS = [
  { key: "kcal", label: "Kalorie", short: "kcal", unit: "kcal", group: "macro", required: true },
  { key: "protein", label: "Białko", short: "B", unit: "g", group: "macro", required: true },
  { key: "fat", label: "Tłuszcz", short: "T", unit: "g", group: "macro", required: true },
  { key: "carbs", label: "Węglowodany", short: "W", unit: "g", group: "macro", required: true },
  { key: "fiber", label: "Błonnik", short: "Bł", unit: "g", group: "macro", required: true },
  { key: "vitaminA", label: "Witamina A", short: "A", unit: "µg", group: "vitamin", required: false },
  { key: "vitaminD", label: "Witamina D", short: "D", unit: "µg", group: "vitamin", required: false },
  { key: "vitaminE", label: "Witamina E", short: "E", unit: "mg", group: "vitamin", required: false },
  { key: "vitaminK", label: "Witamina K", short: "K", unit: "µg", group: "vitamin", required: false },
  { key: "vitaminC", label: "Witamina C", short: "C", unit: "mg", group: "vitamin", required: false },
  { key: "vitaminB1", label: "Witamina B1", short: "B1", unit: "mg", group: "vitamin", required: false },
  { key: "vitaminB2", label: "Witamina B2", short: "B2", unit: "mg", group: "vitamin", required: false },
  { key: "vitaminB3", label: "Witamina B3", short: "B3", unit: "mg", group: "vitamin", required: false },
  { key: "vitaminB6", label: "Witamina B6", short: "B6", unit: "mg", group: "vitamin", required: false },
  { key: "vitaminB9", label: "Witamina B9 (foliany)", short: "B9", unit: "µg", group: "vitamin", required: false },
  { key: "vitaminB12", label: "Witamina B12", short: "B12", unit: "µg", group: "vitamin", required: false },
  { key: "iron", label: "Żelazo", short: "Fe", unit: "mg", group: "mineral", required: false },
  { key: "calcium", label: "Wapń", short: "Ca", unit: "mg", group: "mineral", required: false },
  { key: "magnesium", label: "Magnez", short: "Mg", unit: "mg", group: "mineral", required: false },
  { key: "zinc", label: "Cynk", short: "Zn", unit: "mg", group: "mineral", required: false },
  { key: "potassium", label: "Potas", short: "K", unit: "mg", group: "mineral", required: false },
  { key: "iodine", label: "Jod", short: "I", unit: "µg", group: "mineral", required: false },
] as const satisfies readonly Nutrient[];

export type NutrientKey = (typeof NUTRIENTS)[number]["key"];
export type RequiredNutrientKey = Extract<(typeof NUTRIENTS)[number], { required: true }>["key"];
export type OptionalNutrientKey = Exclude<NutrientKey, RequiredNutrientKey>;

export const NUTRIENT_GROUPS: { group: NutrientGroup; label: string }[] = [
  { group: "macro", label: "Makroskładniki" },
  { group: "vitamin", label: "Witaminy" },
  { group: "mineral", label: "Minerały" },
];

export type Product = {
  /** Stable id (UUID), given when the product is created. */
  id: string;
  name: string;
  /** Category from the spreadsheet, e.g. "warzywa". */
  category: string;
  brand: string | null;
  /** Values per 100 g. Optional nutrients are null when there is no data. */
  nutrients: Record<RequiredNutrientKey, number> & Record<OptionalNutrientKey, number | null>;
};

/** Data to check, found when the base is loaded. */
export type ProductWarning = {
  productId: string;
  /** kcal differs from 4·carbs + 4·protein + 9·fat. */
  type: "kcal";
  kcal: number;
  estimatedKcal: number;
};

/** The only way screens get products (from the loaded Diet base). */
export function getProducts(): readonly Product[] {
  return dietBase().products;
}

/** The product with this id, or undefined when it is not in the base. */
export function findProduct(id: string): Product | undefined {
  return dietBase().productsById.get(id);
}

/** Amount per 100 g for calculations (e.g. meals) — "no data" counts as 0. */
export function nutrientAmount(product: Product, key: NutrientKey): number {
  return product.nutrients[key] ?? 0;
}

/** Search: every word of the query must appear in the name, brand or category. Used by Products and Shopping list. */
export function productMatches(product: Product, query: string): boolean {
  return matchesWords(`${product.name} ${product.brand ?? ""} ${product.category}`, query);
}

/** kcal differing from 4·carbs + 4·protein + 9·fat by more than this is shown in "Do sprawdzenia". */
const KCAL_TOLERANCE = { absolute: 25, relative: 0.15 };

export function getProductWarnings(): ProductWarning[] {
  return getProducts().flatMap((product): ProductWarning[] => {
    const { kcal, carbs, protein, fat } = product.nutrients;
    const estimatedKcal = 4 * carbs + 4 * protein + 9 * fat;
    const allowed = Math.max(KCAL_TOLERANCE.absolute, KCAL_TOLERANCE.relative * kcal);
    return Math.abs(estimatedKcal - kcal) > allowed
      ? [{ productId: product.id, type: "kcal", kcal, estimatedKcal: Math.round(estimatedKcal) }]
      : [];
  });
}

/** Must match NAME_MAX in functions/_lib/diet-base.ts (name, category and brand). */
export const PRODUCT_TEXT_MAX = 200;

/** Categories of all products, sorted — suggestions in the product form. */
export function getProductCategories(): string[] {
  return [...new Set(getProducts().map((p) => p.category))].sort(new Intl.Collator("pl").compare);
}

/**
 * Edit in the app: saves one product (a known id replaces it, a new id adds it) and puts it into the loaded base —
 * PUT /api/diet-base/products with mode "add", so the server checks it as in an import.
 */
export async function saveProduct(product: Product): Promise<void> {
  await saveProducts([product], "add");
  setProductInBase(product);
}

/** Deletes the product (DELETE /api/diet-base/products/:id) and removes it from the loaded base. */
export async function deleteProduct(productId: string): Promise<void> {
  await request(`/api/diet-base/products/${encodeURIComponent(productId)}`, { method: "DELETE" });
  removeProductFromBase(productId);
}

/**
 * Import: saves the products (a known id updates, a new id adds; "replace" also deletes the products not in the list)
 * — PUT /api/diet-base/products.
 */
export async function saveProducts(products: readonly Product[], mode: "add" | "replace"): Promise<ImportResult> {
  const response = await request("/api/diet-base/products", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items: products, mode }),
  });
  return (await response.json()) as ImportResult;
}
