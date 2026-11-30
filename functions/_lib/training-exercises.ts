/**
 * Training exercises (the exercise base): row mapping.
 * See documentation: Modules/Training/Decisions/Decision 006 - Exercises in the database.
 */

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
