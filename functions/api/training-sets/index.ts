import { badRequest, json, type Env } from "../../_lib/http";
import { parseSetBody, referencesError, rowToSet, SET_COLUMNS, type TrainingSet, type TrainingSetRow } from "../../_lib/training-sets";

/** GET /api/training-sets — all sets in the order they were added. */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const rows = await env.DB.prepare(`SELECT ${SET_COLUMNS} FROM training_sets ORDER BY rowid`).all<TrainingSetRow>();
  return json(rows.results.map(rowToSet));
};

/** POST /api/training-sets — body { name, exercises }: adds a new set at the end. Returns the set. */
export const onRequestPost: PagesFunction<Env> = async ({ env, request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be JSON.");
  }
  const parsed = parseSetBody(body);
  if (typeof parsed === "string") return badRequest(parsed);
  const refError = await referencesError(env.DB, parsed.exercises);
  if (refError) return badRequest(refError);

  const set: TrainingSet = { id: crypto.randomUUID(), ...parsed };
  await env.DB.prepare("INSERT INTO training_sets (id, name, exercises, updated_at) VALUES (?, ?, ?, ?)")
    .bind(set.id, set.name, JSON.stringify(set.exercises), new Date().toISOString())
    .run();
  return json(set, 201);
};
