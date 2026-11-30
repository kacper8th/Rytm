import { isUuid } from "./diet-base";
import { isId, isRecord } from "./validation";

/**
 * Training exercises (the exercise base): row mapping, checks of saved exercises and of the training sets that use them.
 * See documentation: Modules/Training/Exercises, Modules/Training/Decisions/Decision 006 - Exercises in the database.
 */

/** Must match MUSCLE_GROUPS in src/features/training/exercises/exercises.data.ts. */
const MUSCLE_GROUP_IDS = new Set([
  "chest",
  "shoulders",
  "back",
  "lower-back",
  "biceps",
  "triceps",
  "forearms",
  "abs",
  "glutes",
  "quads",
  "hamstrings",
  "calves",
]);
/** Must match EQUIPMENT in src/features/training/exercises/exercises.data.ts. */
const EQUIPMENT_IDS = new Set(["bodyweight", "pull-up-bar", "kettlebell", "dumbbells", "barbell", "bench", "bands"]);
/** Must match EXERCISE_TYPES in src/features/training/exercises/exercises.data.ts. */
const TYPE_IDS = new Set(["strength", "skill"]);

/** Limits — must match the ones in src/features/training/exercises/exercises.ts. */
const NAME_MAX = 100;
const DESCRIPTION_MAX = 500;
const VARIANTS_MAX = 20;
const ITEMS_MAX = 200;

export type Variant = { id: string; name: string };

export type Exercise = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  main: string[];
  supporting: string[];
  equipment: string[];
  equipmentOptions: string[];
  variants: Variant[];
};

export type ExerciseRow = {
  id: string;
  name: string;
  type: string;
  description: string | null;
  main: string;
  supporting: string;
  equipment: string;
  equipment_options: string;
  variants: string;
};

export const EXERCISE_COLUMNS = "id, name, type, description, main, supporting, equipment, equipment_options, variants";

export const rowToExercise = (row: ExerciseRow): Exercise => ({
  id: row.id,
  name: row.name,
  type: row.type,
  description: row.description,
  main: JSON.parse(row.main) as string[],
  supporting: JSON.parse(row.supporting) as string[],
  equipment: JSON.parse(row.equipment) as string[],
  equipmentOptions: JSON.parse(row.equipment_options) as string[],
  variants: JSON.parse(row.variants) as Variant[],
});

const isText = (v: unknown, max: number): v is string =>
  typeof v === "string" && v.trim() === v && v.length > 0 && v.length <= max;

/** Characters a variant name or id cannot have: the CSV export writes variants as "Name [id]; Name [id]". */
const VARIANT_RESERVED = /[;[\]]/;

/** An array of ids from `allowed`, each once; or an error. */
function idList(v: unknown, allowed: ReadonlySet<string>, field: string): string[] | string {
  if (!Array.isArray(v)) return `${field} must be an array.`;
  const ids: string[] = [];
  for (const id of v) {
    if (typeof id !== "string" || !allowed.has(id)) return `${field}: unknown id ${String(id)}.`;
    if (ids.includes(id)) return `${field}: ${id} appears twice.`;
    ids.push(id);
  }
  return ids;
}

function parseVariants(v: unknown): Variant[] | string {
  if (!Array.isArray(v) || v.length > VARIANTS_MAX) return `variants must be an array of at most ${VARIANTS_MAX} items.`;
  const variants: Variant[] = [];
  for (const item of v) {
    if (!isRecord(item) || !isId(item.id) || !isText(item.name, NAME_MAX)) {
      return `variants: {id: text of 1–100 characters, name: text of 1–${NAME_MAX} characters} expected.`;
    }
    if (VARIANT_RESERVED.test(item.id) || VARIANT_RESERVED.test(item.name)) {
      return `variants: id and name cannot contain ";", "[" or "]".`;
    }
    if (variants.some((x) => x.id === item.id)) return `variants: id ${item.id} appears twice.`;
    if (variants.some((x) => x.name.toLowerCase() === (item.name as string).toLowerCase())) {
      return `variants: name ${item.name} appears twice.`;
    }
    variants.push({ id: item.id, name: item.name });
  }
  return variants;
}

/**
 * One exercise, or an error. `existing` = ids already in the base: a new exercise must have a UUID, a known one keeps
 * its id (the exercises moved from code have ids like "squat").
 */
export function parseExercise(v: unknown, existing: ReadonlySet<string>): Exercise | string {
  if (!isRecord(v)) return "Exercise must be an object.";
  const { id, name, type, description } = v;
  if (!isId(id)) return "id must be a text of 1–100 characters.";
  const at = `Exercise ${id}:`;
  if (!existing.has(id) && !isUuid(id)) return `${at} a new exercise needs a UUID.`;
  if (!isText(name, NAME_MAX)) return `${at} name must be a trimmed text of 1–${NAME_MAX} characters.`;
  if (typeof type !== "string" || !TYPE_IDS.has(type)) return `${at} unknown type.`;
  if (!(description === null || isText(description, DESCRIPTION_MAX))) {
    return `${at} description must be null or a trimmed text of 1–${DESCRIPTION_MAX} characters.`;
  }
  const main = idList(v.main, MUSCLE_GROUP_IDS, `${at} main`);
  if (typeof main === "string") return main;
  if (main.length === 0) return `${at} main needs at least one muscle group.`;
  const supporting = idList(v.supporting, MUSCLE_GROUP_IDS, `${at} supporting`);
  if (typeof supporting === "string") return supporting;
  if (supporting.some((g) => main.includes(g))) return `${at} a muscle group is both main and supporting.`;
  const equipment = idList(v.equipment, EQUIPMENT_IDS, `${at} equipment`);
  if (typeof equipment === "string") return equipment;
  const equipmentOptions = idList(v.equipmentOptions, EQUIPMENT_IDS, `${at} equipmentOptions`);
  if (typeof equipmentOptions === "string") return equipmentOptions;
  if (equipmentOptions.length === 1) return `${at} equipmentOptions must be empty or have at least two items.`;
  if (equipmentOptions.some((e) => equipment.includes(e))) return `${at} equipment is both needed and an option.`;
  if (equipment.length === 0 && equipmentOptions.length === 0) return `${at} needs equipment or equipment options.`;
  const variants = parseVariants(v.variants);
  if (typeof variants === "string") return `${at} ${variants}`;
  return { id, name, type, description, main, supporting, equipment, equipmentOptions, variants };
}

export type SaveMode = "add" | "replace";

/**
 * Body { items: [Exercise], mode: "add" | "replace" }, or an error. "add" comes from the edit form and the import,
 * "replace" (delete the exercises not in items) only from the import.
 */
export function parseExercises(body: unknown, existing: ReadonlySet<string>): { items: Exercise[]; mode: SaveMode } | string {
  if (!isRecord(body)) return "Body must be { items, mode }.";
  const mode = body.mode ?? "add";
  if (mode !== "add" && mode !== "replace") return '`mode` must be "add" or "replace".';
  if (!Array.isArray(body.items) || body.items.length < 1 || body.items.length > ITEMS_MAX) {
    return `items must be an array of 1–${ITEMS_MAX} exercises.`;
  }
  const items: Exercise[] = [];
  for (const item of body.items) {
    const exercise = parseExercise(item, existing);
    if (typeof exercise === "string") return exercise;
    if (items.some((x) => x.id === exercise.id)) return `Exercise ${exercise.id} appears twice.`;
    items.push(exercise);
  }
  return { items, mode };
}

/** What a training set refers to; the shape of SetExercise in training-sets.ts. */
export type ExerciseReference = { exerciseId: string; variantId: string | null; equipmentId: string | null };

/**
 * Whether a set's exercise refers to the exercise correctly: the variant is one of its variants, the equipment one of
 * its options (both may be null). An error, or null.
 */
export function referenceError(ref: ExerciseReference, exercise: Exercise | undefined): string | null {
  if (!exercise) return `Unknown exercise ${ref.exerciseId}.`;
  if (ref.variantId !== null && !exercise.variants.some((v) => v.id === ref.variantId)) {
    return `Exercise ${exercise.id} has no variant ${ref.variantId}.`;
  }
  if (ref.equipmentId !== null && !exercise.equipmentOptions.includes(ref.equipmentId)) {
    return `Exercise ${exercise.id} has no equipment option ${ref.equipmentId}.`;
  }
  return null;
}

/**
 * Sets that would break if these exercises were saved (a used variant or equipment option removed) or deleted:
 * the first error, or null. `exercises` maps an exercise id to its new state, undefined = deleted.
 */
export async function usedInSets(db: D1Database, exercises: ReadonlyMap<string, Exercise | undefined>): Promise<string | null> {
  const { results } = await db.prepare("SELECT id, exercises FROM training_sets").all<{ id: string; exercises: string }>();
  for (const set of results) {
    for (const ref of JSON.parse(set.exercises) as ExerciseReference[]) {
      if (!exercises.has(ref.exerciseId)) continue;
      const error = referenceError(ref, exercises.get(ref.exerciseId));
      if (error) return `Set ${set.id} would break: ${error}`;
    }
  }
  return null;
}
