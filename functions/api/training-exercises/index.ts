import { json, type Env } from "../../_lib/http";
import { EXERCISE_COLUMNS, rowToExercise, type ExerciseRow } from "../../_lib/training-exercises";

/** GET /api/training-exercises — the whole exercise base, in insert order (rowid). */
export const onRequestGet: PagesFunction<Env> = async ({ env }) => {
  const rows = await env.DB.prepare(`SELECT ${EXERCISE_COLUMNS} FROM training_exercises ORDER BY rowid`).all<ExerciseRow>();
  return json(rows.results.map(rowToExercise));
};
