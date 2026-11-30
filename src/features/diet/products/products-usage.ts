import { getMealPlanVariants } from "../meal-plans/meal-plans";
import { getMeals } from "../meals/meals";
import { findProduct } from "./products";

/**
 * Where meals and meal plans use products — such products cannot be deleted (by the delete button or an import that
 * replaces products). Kept apart from products.ts, because meals.ts imports products.ts.
 */
export function productBlockers(productIds: ReadonlySet<string>): string[] {
  const name = (id: string) => findProduct(id)?.name ?? id;
  const blockers: string[] = [];
  for (const meal of getMeals()) {
    const used = [...meal.ingredients, ...Object.values(meal.gains).flatMap((g) => g.items)];
    for (const id of new Set(used.map((i) => i.productId).filter((id) => productIds.has(id)))) {
      blockers.push(`Produkt „${name(id)}” jest w daniu „${meal.name}”.`);
    }
  }
  for (const variant of getMealPlanVariants()) {
    for (const plan of variant.plans) {
      for (const item of plan.items) {
        if (item.kind === "product" && productIds.has(item.productId)) {
          blockers.push(`Produkt „${name(item.productId)}” jest w jadłospisie „${plan.name}” (${variant.name}).`);
        }
      }
    }
  }
  return blockers;
}
