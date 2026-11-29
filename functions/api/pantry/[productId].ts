import { badRequest, json, notFound, type Env } from "../../_lib/http";
import { isProductId, PANTRY_COLUMNS, parseEditBody, rowToPantryItem, syncCurrentLists, type PantryItemRow } from "../../_lib/pantry";

/**
 * PATCH /api/pantry/:productId — body { grams }: changes the grams of a pantry product; in the same save the grams are
 * copied to current shopping lists. Returns the item.
 */
export const onRequestPatch: PagesFunction<Env, "productId"> = async ({ env, params, request }) => {
  if (!isProductId(params.productId)) return badRequest("Invalid productId.");
  const productId = params.productId;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be JSON.");
  }
  const grams = parseEditBody(body);
  if (typeof grams === "string") return badRequest(grams);

  const [result, , saved] = await env.DB.batch([
    env.DB.prepare("UPDATE pantry_items SET grams = ?, updated_at = ? WHERE product_id = ?").bind(
      grams,
      new Date().toISOString(),
      productId,
    ),
    syncCurrentLists(env.DB, productId),
    env.DB.prepare(`SELECT ${PANTRY_COLUMNS} FROM pantry_items WHERE product_id = ?`).bind(productId),
  ]);
  if (!result.meta.changes) return notFound("Product not in the pantry.");

  return json(rowToPantryItem((saved.results as PantryItemRow[])[0]));
};

/**
 * DELETE /api/pantry/:productId — removes a product from the pantry; in the same save it is removed from the pantry
 * grams of current shopping lists.
 */
export const onRequestDelete: PagesFunction<Env, "productId"> = async ({ env, params }) => {
  if (!isProductId(params.productId)) return badRequest("Invalid productId.");
  const productId = params.productId;
  const [result] = await env.DB.batch([
    env.DB.prepare("DELETE FROM pantry_items WHERE product_id = ?").bind(productId),
    syncCurrentLists(env.DB, productId),
  ]);
  if (!result.meta.changes) return notFound("Product not in the pantry.");

  return new Response(null, { status: 204 });
};
