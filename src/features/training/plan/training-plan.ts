import { request } from "../../../shared/api";
import { equipmentName, findExercise } from "../exercises/exercises";

/**
 * Training plan — the owner's own sets of exercises (user data, via /api/training-sets).
 * See documentation: Modules/Training/Training plan.
 */

/** Limits; must match functions/_lib/training-sets.ts. */
export const SET_NAME_MAX = 100;
export const SET_EXERCISES_MAX = 30;
export const SETS_MAX = 20;
export const REPS_MAX = 200;
export const SECONDS_MAX = 3600;
export const REST_MAX = 600;
export const WEIGHT_MAX = 500;

/** Shown for an exercise of a set that is no longer in the exercise base. */
export const UNKNOWN_EXERCISE = "Nieznane ćwiczenie";

/** One exercise of a set; exactly one of reps and seconds is a number. */
export type SetExercise = {
  /** Id from the exercise base (Exercises). */
  exerciseId: string;
  sets: number;
  reps: number | null;
  /** Time of one set. */
  seconds: number | null;
  /** One of the exercise's variants. */
  variantId: string | null;
  /** One of the exercise's equipment options. */
  equipmentId: string | null;
  restSeconds: number | null;
  /** Empty = no external load. */
  weightKg: number | null;
};

export type TrainingSet = { id: string; name: string; exercises: SetExercise[] };
export type NewTrainingSet = Omit<TrainingSet, "id">;

const setUrl = (id: string) => `/api/training-sets/${encodeURIComponent(id)}`;

export async function getSets(): Promise<TrainingSet[]> {
  const response = await request("/api/training-sets");
  return (await response.json()) as TrainingSet[];
}

export async function createSet(set: NewTrainingSet): Promise<TrainingSet> {
  const response = await request("/api/training-sets", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(set),
  });
  return (await response.json()) as TrainingSet;
}

/** Replaces the name and all exercises of the set. */
export async function saveSet(id: string, set: NewTrainingSet): Promise<TrainingSet> {
  const response = await request(setUrl(id), {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(set),
  });
  return (await response.json()) as TrainingSet;
}

export async function deleteSet(id: string): Promise<void> {
  await request(setUrl(id), { method: "DELETE" });
}

/** Seconds as "45 s", "2 min" or "1 min 30 s". */
export function secondsLabel(seconds: number): string {
  const min = Math.floor(seconds / 60);
  const sec = seconds % 60;
  if (min === 0) return `${sec} s`;
  return sec === 0 ? `${min} min` : `${min} min ${sec} s`;
}

/** Weight with a decimal comma, e.g. "12,5 kg". */
export function weightLabel(kg: number): string {
  return `${String(kg).replace(".", ",")} kg`;
}

/** Name of the exercise with its variant and equipment, e.g. "Pompki (na kolanach) · hantle". */
export function setExerciseName(item: SetExercise): string {
  const exercise = findExercise(item.exerciseId);
  if (!exercise) return UNKNOWN_EXERCISE;
  const variant = exercise.variants?.find((v) => v.id === item.variantId);
  const equipment = item.equipmentId ? equipmentName(item.equipmentId) : null;
  return [variant ? `${exercise.name} (${variant.name})` : exercise.name, equipment].filter(Boolean).join(" · ");
}

/** Sets, reps or time, weight and rest, e.g. "3 × 10 · 20 kg · przerwa 1 min". */
export function setExerciseDose(item: SetExercise): string {
  const amount = item.reps !== null ? String(item.reps) : secondsLabel(item.seconds ?? 0);
  return [
    `${item.sets} × ${amount}`,
    item.weightKg !== null ? weightLabel(item.weightKg) : null,
    item.restSeconds !== null ? `przerwa ${secondsLabel(item.restSeconds)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
}
