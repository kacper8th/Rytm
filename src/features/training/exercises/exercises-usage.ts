import { getSets, type TrainingSet } from "../plan/training-plan";
import { equipmentName, type Exercise } from "./exercises";

/**
 * Where training sets use an exercise — such an exercise cannot be deleted, and a used variant or equipment option
 * cannot be removed from it. Kept apart from exercises.ts, because training-plan.ts imports exercises.ts.
 * Loads the sets from the server (the Exercises screen does not keep them). Messages are Polish, one per set and item.
 */
export async function exerciseBlockers(before: Exercise, after: Exercise | null): Promise<string[]> {
  return blockersIn(await getSets(), before, after);
}

/** A change of one exercise: `after` null = deleted. */
export type ExerciseChange = { before: Exercise; after: Exercise | null };

/** exerciseBlockers() for many changes (the import), the sets loaded once; one list of messages per change. */
export async function exercisesBlockers(changes: readonly ExerciseChange[]): Promise<string[][]> {
  if (changes.length === 0) return [];
  const sets = await getSets();
  return changes.map(({ before, after }) => blockersIn(sets, before, after));
}

function blockersIn(sets: readonly TrainingSet[], before: Exercise, after: Exercise | null): string[] {
  const blockers = new Set<string>();
  for (const set of sets) {
    for (const item of set.exercises) {
      if (item.exerciseId !== before.id) continue;
      if (!after) {
        blockers.add(`Ćwiczenie jest w zestawie „${set.name}”.`);
        continue;
      }
      if (item.variantId !== null && !after.variants.some((v) => v.id === item.variantId)) {
        const name = before.variants.find((v) => v.id === item.variantId)?.name ?? item.variantId;
        blockers.add(`Wariant „${name}” jest w zestawie „${set.name}”.`);
      }
      if (item.equipmentId !== null && !(after.equipmentOptions as readonly string[]).includes(item.equipmentId)) {
        const name = equipmentName(item.equipmentId) ?? item.equipmentId;
        blockers.add(`Sprzęt do wyboru „${name}” jest w zestawie „${set.name}”.`);
      }
    }
  }
  return [...blockers];
}
