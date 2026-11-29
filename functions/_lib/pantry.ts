/**
 * Pantry API helpers — validation and row mapping. See documentation: Modules/Diet/Pantry → Data.
 * Product data lives in the front-end code; the server checks only the shape.
 */

import { isRecord } from "./validation";

export type PantryItem = {
  productId: string;
  grams: number;
  updatedAt: string;
};

export type PantryItemRow = {
  product_id: string;
  grams: number;
  updated_at: string;
};

/** Columns of pantry_items read by rowToPantryItem(). */
export const PANTRY_COLUMNS = "product_id, grams, updated_at";

export function rowToPantryItem(row: PantryItemRow): PantryItem {
  return { productId: row.product_id, grams: row.grams, updatedAt: row.updated_at };
}

/**
 * Copies the product's pantry grams (NULL when it is no longer in the pantry) to current shopping lists — lists whose
 * range has not ended (date_to ≥ today, UTC). Finished lists keep theirs as history. The checked state is not changed.
 * Runs in the same batch as the pantry change, after it.
 */
export function syncCurrentLists(db: D1Database, productId: string): D1PreparedStatement {
  return db
    .prepare(
      `UPDATE shopping_list_items SET pantry_grams = (SELECT grams FROM pantry_items WHERE product_id = ?1)
       WHERE product_id = ?1 AND list_id IN (SELECT id FROM shopping_lists WHERE date_to >= date('now'))`,
    )
    .bind(productId);
}

/** A product id (in a body or in the URL): text of 1–200 characters. */
export const isProductId = (v: unknown): v is string => typeof v === "string" && v.length > 0 && v.length <= 200;
const isGrams = (v: unknown): v is number => typeof v === "number" && v > 0 && v <= 100_000;

/** Checks the body of POST /api/pantry. Returns the clean item or an error message. */
export function parseAddBody(body: unknown): { productId: string; grams: number } | string {
  if (!isRecord(body)) return "Body must be an object.";
  if (!isProductId(body.productId)) return "Invalid productId.";
  if (!isGrams(body.grams)) return "`grams` must be > 0.";
  return { productId: body.productId, grams: body.grams };
}

/** Checks the body of PATCH /api/pantry/:productId. Returns the grams or an error message. */
export function parseEditBody(body: unknown): number | string {
  if (!isRecord(body)) return "Body must be an object.";
  return isGrams(body.grams) ? body.grams : "`grams` must be > 0.";
}
