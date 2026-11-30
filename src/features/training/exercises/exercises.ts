import { request } from "../../../shared/api";
import type { ImportMode, ImportResult } from "../../../shared/ui/ImportButton";
import { EQUIPMENT, EXERCISE_TYPES, MUSCLE_GROUPS } from "./exercises.data";

/**
 * Exercises — the exercise base, stored in D1 (/api/training-exercises); muscle groups, equipment and types are
 * fixed lists in exercises.data.ts. The base is loaded once per app session; after that getExercises / findExercise
 * read it synchronously. Screens that use it are shown inside ExercisesGate, which loads it first.
 * See documentation: Modules/Training/Exercises, Modules/Training/Decisions/Decision 006 - Exercises in the database.
 */

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];
export type MuscleGroupId = MuscleGroup["id"];

export type Equipment = (typeof EQUIPMENT)[number];
export type EquipmentId = Equipment["id"];

export type ExerciseType = (typeof EXERCISE_TYPES)[number];
export type ExerciseTypeId = ExerciseType["id"];

/** Another way of doing the exercise; muscle groups and equipment come from the exercise. */
export type Variant = {
  /** Unique within its exercise; saved data refers to the exercise id + this id. */
  id: string;
  /** Name shown in the interface (Polish). */
  name: string;
};

export type Exercise = {
  /** Stable — saved data refers to an exercise by this id, so it never changes. */
  id: string;
  /** Name shown in the interface (Polish). */
  name: string;
  type: ExerciseTypeId;
  /** Short reminder of the technique, 1–3 sentences (Polish); null when none. */
  description: string | null;
  /** At least one group. */
  main: MuscleGroupId[];
  supporting: MuscleGroupId[];
  /** The exercise uses all of them. */
  equipment: EquipmentId[];
  /** The exercise uses one of them; none or at least two. An exercise has at least one of the two equipment lists. */
  equipmentOptions: EquipmentId[];
  variants: Variant[];
};

/** Limits — must match the ones in functions/_lib/training-exercises.ts. */
export const EXERCISE_NAME_MAX = 100;
export const EXERCISE_DESCRIPTION_MAX = 500;
export const VARIANTS_MAX = 20;
/** Most exercises one save sends (ITEMS_MAX on the server). */
export const EXERCISES_SAVE_MAX = 200;
/** Characters a variant name or id cannot have: the CSV export writes variants as "Name [id]; Name [id]". */
export const VARIANT_RESERVED = /[;[\]]/;

/** An empty value means "all". */
export type ExerciseFilters = {
  muscleGroup: MuscleGroupId | "";
  equipment: EquipmentId | "";
  type: ExerciseTypeId | "";
};

let exercises: Exercise[] | null = null;
let byId = new Map<string, Exercise>();
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

/** Number of loads from the server — ExercisesGate shows the screen anew after a load. */
let loadCount = 0;
export const exercisesLoadCount = () => loadCount;
export function subscribeExercises(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const areExercisesLoaded = () => exercises !== null;

/** Number of the latest load started, and of the latest one put into the base. */
let startedLoads = 0;
let appliedLoad = 0;

/**
 * Loads the base from the server; `force` loads it again. When loads overlap, a response older than the one already
 * in the base is ignored.
 */
export function loadExercises(force = false): Promise<void> {
  if (exercises && !force) return Promise.resolve();
  if (loading && !force) return loading;
  const number = ++startedLoads;
  const current: Promise<void> = request("/api/training-exercises")
    .then((response) => response.json() as Promise<Exercise[]>)
    .then((loaded) => {
      if (number < appliedLoad) return;
      appliedLoad = number;
      exercises = loaded;
      byId = new Map(loaded.map((exercise) => [exercise.id, exercise]));
      loadCount++;
      listeners.forEach((listener) => listener());
    })
    .finally(() => {
      if (loading === current) loading = null;
    });
  loading = current;
  return current;
}

/** The loaded base, in the order of the server. Only used inside ExercisesGate, so it is always loaded there. */
export function getExercises(): readonly Exercise[] {
  if (!exercises) throw new Error("Exercises not loaded — the screen must be inside ExercisesGate.");
  return exercises;
}

/** undefined = no exercise with this id (e.g. a saved set refers to an exercise removed from the base). */
export function findExercise(id: string): Exercise | undefined {
  return byId.get(id);
}

/**
 * Saves a new or changed exercise (PUT /api/training-exercises) and puts it into the loaded base; a new one goes to
 * the end of the base order. The server refuses a change that removes a variant or an equipment option used in a set.
 */
export async function saveExercise(exercise: Exercise): Promise<void> {
  await saveExercises([exercise], "add");
  const current = exercises ?? [];
  exercises = byId.has(exercise.id)
    ? current.map((e) => (e.id === exercise.id ? exercise : e))
    : [...current, exercise];
  byId = new Map(exercises.map((e) => [e.id, e]));
}

/**
 * Import: saves the exercises (a known id updates, a new id adds; "replace" also deletes the exercises not in the
 * list) — PUT /api/training-exercises. The base is not changed here; the import loads it again after the save.
 */
export async function saveExercises(items: readonly Exercise[], mode: ImportMode): Promise<ImportResult> {
  const response = await request("/api/training-exercises", {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ items, mode }),
  });
  return (await response.json()) as ImportResult;
}

/** Deletes the exercise (DELETE /api/training-exercises/:id) and removes it from the loaded base. */
export async function deleteExercise(exerciseId: string): Promise<void> {
  await request(`/api/training-exercises/${encodeURIComponent(exerciseId)}`, { method: "DELETE" });
  exercises = (exercises ?? []).filter((e) => e.id !== exerciseId);
  byId = new Map(exercises.map((e) => [e.id, e]));
}

/** Name of the equipment, or null for an unknown id. */
export function equipmentName(id: string): string | null {
  return EQUIPMENT.find((item) => item.id === id)?.name ?? null;
}

export function getMuscleGroups(): readonly MuscleGroup[] {
  return MUSCLE_GROUPS;
}

export function getEquipment(): readonly Equipment[] {
  return EQUIPMENT;
}

export function getExerciseTypes(): readonly ExerciseType[] {
  return EXERCISE_TYPES;
}

/** All filters must match; each filter accepts every list of its kind (main and supporting, needed and optional). */
export function exerciseMatches(exercise: Exercise, filters: ExerciseFilters): boolean {
  const { muscleGroup, equipment, type } = filters;
  if (muscleGroup && ![...exercise.main, ...exercise.supporting].includes(muscleGroup)) return false;
  if (equipment && ![...exercise.equipment, ...exercise.equipmentOptions].includes(equipment)) return false;
  if (type && exercise.type !== type) return false;
  return true;
}
