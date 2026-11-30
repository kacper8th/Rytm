import { badRequest, json, notFound, type Env } from "../../../_lib/http";
import { rowToMeal, rowToMealPlan, usedInBase, type MealPlanRow, type MealRow } from "../../../_lib/diet-base";
import { isUuid } from "../../../_lib/validation";

/**
 * DELETE /api/diet-base/products/:id — deletes the product; not when a meal or a meal plan still uses it (error 400).
 * Pantry items, shopping list items and week plan days keep the product's id; they show it as missing. Returns { id }.
 */
export const onRequestDelete: PagesFunction<Env, "id"> = async ({ env, params }) => {
  const id = params.id;
  if (!isUuid(id)) return badRequest("Product id must be a UUID.");

  const [meals, plans] = await Promise.all([
    env.DB.prepare("SELECT id, name, tags, recipe, ingredients, gains FROM diet_meals").all<MealRow>(),
    env.DB.prepare("SELECT id, variant_id, name, items FROM diet_meal_plans").all<MealPlanRow>(),
  ]);
  const usedError = usedInBase(new Set([id]), new Set(), meals.results.map(rowToMeal), plans.results.map(rowToMealPlan));
  if (usedError) return badRequest(usedError);

  const result = await env.DB.prepare("DELETE FROM diet_products WHERE id = ?").bind(id).run();
  if (!result.meta.changes) return notFound("Product not found.");

  return json({ id });
};
