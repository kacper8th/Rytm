import { badRequest, json, type Env } from "../../_lib/http";
import {
  EXERCISE_COLUMNS,
  parseExercises,
  rowToExercise,
  usedInSets,
  type ExerciseRow,
} from "../../_lib/training-exercises";

/** GET /api/training-exercises — the whole exercise base, in insert order (rowid). */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const rows = await env.DB.prepare(`SELECT ${EXERCISE_COLUMNS} FROM training_exercises ORDER BY rowid`).all<ExerciseRow>();
  return json(rows.results.map(rowToExercise));
};

/**
 * PUT /api/training-exercises — body { items: [Exercise], mode: "add" }: a known id updates the exercise, a new id
 * (a UUID) adds it at the end. Not when a training set uses a variant or an equipment option the change removes
 * (error 400). All in one statement. Returns { added, updated }.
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
  const items = parseExercises(body, existing);
  if (typeof items === "string") return badRequest(items);

  const usedError = await usedInSets(env.DB, new Map(items.map((e) => [e.id, e])));
  if (usedError) return badRequest(usedError);

  // One statement for all items (D1 limits queries per request); WHERE true lets SQLite read ON CONFLICT after SELECT.
  await env.DB.prepare(
    `INSERT INTO training_exercises (id, name, type, description, main, supporting, equipment, equipment_options, variants, updated_at)
     SELECT json_extract(value, '$.id'), json_extract(value, '$.name'), json_extract(value, '$.type'),
            json_extract(value, '$.description'), json(json_extract(value, '$.main')),
            json(json_extract(value, '$.supporting')), json(json_extract(value, '$.equipment')),
            json(json_extract(value, '$.equipmentOptions')), json(json_extract(value, '$.variants')), ?
     FROM json_each(?) WHERE true
     ON CONFLICT (id) DO UPDATE SET name = excluded.name, type = excluded.type, description = excluded.description,
       main = excluded.main, supporting = excluded.supporting, equipment = excluded.equipment,
       equipment_options = excluded.equipment_options, variants = excluded.variants, updated_at = excluded.updated_at`,
  )
    .bind(new Date().toISOString(), JSON.stringify(items))
    .run();

  const updated = items.filter((e) => existing.has(e.id)).length;
  return json({ added: items.length - updated, updated });
};
