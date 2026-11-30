import { badRequest, json, notFound, type Env } from "../../../_lib/http";
import { rowToMealPlan, usedInBase, type MealPlanRow } from "../../../_lib/diet-base";
import { isUuid } from "../../../_lib/validation";

/**
 * DELETE /api/diet-base/meals/:id — deletes the meal; not when a meal plan still uses it (error 400). Week plan days are
 * copies of plan items and keep the meal's id; they show it as missing. Returns { id }.
 */
export const onRequestDelete: PagesFunction<Env, "id"> = async ({ env, params }) => {
  const id = params.id;
  if (!isUuid(id)) return badRequest("Meal id must be a UUID.");

  const planRows = await env.DB.prepare("SELECT id, variant_id, name, items FROM diet_meal_plans").all<MealPlanRow>();
  const usedError = usedInBase(new Set(), new Set([id]), [], planRows.results.map(rowToMealPlan));
  if (usedError) return badRequest(usedError);

  const result = await env.DB.prepare("DELETE FROM diet_meals WHERE id = ?").bind(id).run();
  if (!result.meta.changes) return notFound("Meal not found.");

  return json({ id });
};
