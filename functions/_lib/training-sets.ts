import { EXERCISE_COLUMNS, referenceError, rowToExercise, type ExerciseRow } from "./training-exercises";
import { isId, isInt, isRecord } from "./validation";

/**
 * Training plan sets: checks of request bodies and row mapping.
 * parseSetBody checks the shape; referencesError checks exercise, variant and equipment ids against the exercise base.
 * Limits must match the ones in src/features/training/plan/training-plan.ts.
 */

const NAME_MAX = 100;
const EXERCISES_MAX = 30;
const SETS_MAX = 20;
const REPS_MAX = 200;
const SECONDS_MAX = 3600;
const REST_MAX = 600;
const WEIGHT_MAX = 500;

/** One exercise of a set; exactly one of reps and seconds is a number. */
export type SetExercise = {
  exerciseId: string;
  sets: number;
  reps: number | null;
  /** Time of one set. */
  seconds: number | null;
  variantId: string | null;
  equipmentId: string | null;
  restSeconds: number | null;
  weightKg: number | null;
};

export type TrainingSet = { id: string; name: string; exercises: SetExercise[] };

export type TrainingSetRow = { id: string; name: string; exercises: string };

export const SET_COLUMNS = "id, name, exercises";

export const rowToSet = (row: TrainingSetRow): TrainingSet => ({
  id: row.id,
  name: row.name,
  exercises: JSON.parse(row.exercises) as SetExercise[],
});

const isOptionalId = (v: unknown): v is string | null => v === null || isId(v);

/** More than 0, at most WEIGHT_MAX kg, at most 2 decimal places. */
const isWeight = (v: unknown): v is number =>
  typeof v === "number" && v > 0 && v <= WEIGHT_MAX && Math.abs(v * 100 - Math.round(v * 100)) < 1e-9;

function parseExercise(v: unknown, position: number): SetExercise | string {
  const at = `Exercise ${position}:`;
  if (!isRecord(v)) return `${at} must be an object.`;
  const { exerciseId, sets, reps, seconds, variantId, equipmentId, restSeconds, weightKg } = v;
  if (!isId(exerciseId)) return `${at} exerciseId must be a text of 1–100 characters.`;
  if (!isInt(sets, 1, SETS_MAX)) return `${at} sets must be a whole number 1–${SETS_MAX}.`;
  if (!(reps === null || isInt(reps, 1, REPS_MAX))) return `${at} reps must be null or a whole number 1–${REPS_MAX}.`;
  if (!(seconds === null || isInt(seconds, 1, SECONDS_MAX))) {
    return `${at} seconds must be null or a whole number 1–${SECONDS_MAX}.`;
  }
  if ((reps === null) === (seconds === null)) return `${at} exactly one of reps and seconds must be given.`;
  if (!isOptionalId(variantId)) return `${at} variantId must be null or a text of 1–100 characters.`;
  if (!isOptionalId(equipmentId)) return `${at} equipmentId must be null or a text of 1–100 characters.`;
  if (!(restSeconds === null || isInt(restSeconds, 0, REST_MAX))) {
    return `${at} restSeconds must be null or a whole number 0–${REST_MAX}.`;
  }
  if (!(weightKg === null || isWeight(weightKg))) {
    return `${at} weightKg must be null or a number over 0, at most ${WEIGHT_MAX}, with at most 2 decimal places.`;
  }
  return { exerciseId, sets, reps, seconds, variantId, equipmentId, restSeconds, weightKg };
}

/** Body { name, exercises } of a new or saved set, or an error. */
export function parseSetBody(body: unknown): Omit<TrainingSet, "id"> | string {
  if (!isRecord(body)) return "Body must be { name, exercises }.";
  const name = typeof body.name === "string" ? body.name.trim() : "";
  if (name.length < 1 || name.length > NAME_MAX) return `name must be a text of 1–${NAME_MAX} characters.`;
  if (!Array.isArray(body.exercises) || body.exercises.length < 1 || body.exercises.length > EXERCISES_MAX) {
    return `exercises must be an array of 1–${EXERCISES_MAX} items.`;
  }
  const exercises: SetExercise[] = [];
  for (const [index, item] of body.exercises.entries()) {
    const exercise = parseExercise(item, index + 1);
    if (typeof exercise === "string") return exercise;
    exercises.push(exercise);
  }
  return { name, exercises };
}

/** Whether every exercise of the set exists, with its variant and equipment option: the first error, or null. */
export async function referencesError(db: D1Database, exercises: readonly SetExercise[]): Promise<string | null> {
  const ids = [...new Set(exercises.map((e) => e.exerciseId))];
  const { results } = await db
    .prepare(`SELECT ${EXERCISE_COLUMNS} FROM training_exercises WHERE id IN (SELECT value FROM json_each(?))`)
    .bind(JSON.stringify(ids))
    .all<ExerciseRow>();
  const byId = new Map(results.map((row) => [row.id, rowToExercise(row)]));
  for (const [index, item] of exercises.entries()) {
    const error = referenceError(item, byId.get(item.exerciseId));
    if (error) return `Exercise ${index + 1}: ${error}`;
  }
  return null;
}
