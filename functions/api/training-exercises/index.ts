import { badRequest, json, type Env } from "../../_lib/http";
import {
  EXERCISE_COLUMNS,
  parseExercises,
  rowToExercise,
  usedInSets,
  type Exercise,
  type ExerciseRow,
} from "../../_lib/training-exercises";

/** GET /api/training-exercises — the whole exercise base, in insert order (rowid). */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const rows = await env.DB.prepare(`SELECT ${EXERCISE_COLUMNS} FROM training_exercises ORDER BY rowid`).all<ExerciseRow>();
  return json(rows.results.map(rowToExercise));
};

/**
 * PUT /api/training-exercises — body { items: [Exercise], mode: "add" | "replace" }: a known id updates the exercise,
 * a new id (a UUID) adds it at the end. "add" keeps the exercises not in items; "replace" (CSV import) deletes them.
 * Not when a training set uses a deleted exercise, or a variant or an equipment option the change removes (error 400).
 * All in one batch. Returns { added, updated, deleted }.
 */
export const onRequestPut: PagesFunction<Env> = async ({ env, request }) => {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return badRequest("Body must be JSON.");
  }
  const { results } = await env.DB.prepare("SELECT id FROM training_exercises").all<{ id: string }>();
  const existing = new Set(results.map((r) => r.id));
  const parsed = parseExercises(body, existing);
  if (typeof parsed === "string") return badRequest(parsed);
  const { items, mode } = parsed;
  const inBody = new Set(items.map((e) => e.id));
  const deleted = mode === "replace" ? [...existing].filter((id) => !inBody.has(id)) : [];

  const changes = new Map<string, Exercise | undefined>(items.map((e) => [e.id, e]));
  for (const id of deleted) changes.set(id, undefined);
  const usedError = await usedInSets(env.DB, changes);
  if (usedError) return badRequest(usedError);

  await env.DB.batch([
    // One statement for all items (D1 limits queries per request); WHERE true lets SQLite read ON CONFLICT after SELECT.
    env.DB.prepare(
      `INSERT INTO training_exercises (id, name, type, description, main, supporting, equipment, equipment_options, variants, updated_at)
       SELECT json_extract(value, '$.id'), json_extract(value, '$.name'), json_extract(value, '$.type'),
              json_extract(value, '$.description'), json(json_extract(value, '$.main')),
              json(json_extract(value, '$.supporting')), json(json_extract(value, '$.equipment')),
              json(json_extract(value, '$.equipmentOptions')), json(json_extract(value, '$.variants')), ?
       FROM json_each(?) WHERE true
       ON CONFLICT (id) DO UPDATE SET name = excluded.name, type = excluded.type, description = excluded.description,
         main = excluded.main, supporting = excluded.supporting, equipment = excluded.equipment,
         equipment_options = excluded.equipment_options, variants = excluded.variants, updated_at = excluded.updated_at`,
    ).bind(new Date().toISOString(), JSON.stringify(items)),
    env.DB.prepare("DELETE FROM training_exercises WHERE id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(deleted)),
  ]);

  const updated = items.filter((e) => existing.has(e.id)).length;
  return json({ added: items.length - updated, updated, deleted: deleted.length });
};
