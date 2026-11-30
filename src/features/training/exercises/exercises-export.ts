import { toCsv, type CsvCell } from "../../../shared/csv";
import { getEquipment, getExercises, getExerciseTypes, getMuscleGroups, type Variant } from "./exercises";

/**
 * Export of the exercise base to CSV — columns as in the documentation: Modules/Training/Exercises → Export.
 * Muscle groups, equipment and the type by their names in the app; the import reads the same columns.
 */
export const EXERCISE_COLUMNS = [
  "ID",
  "nazwa ćwiczenia",
  "typ",
  "opis",
  "główne partie",
  "pomocnicze partie",
  "sprzęt zawsze potrzebny",
  "sprzęt do wyboru",
  "warianty",
] as const;

/** Separator of the items of a list in one cell. */
export const LIST_SEPARATOR = ";";

/** Names of the listed ids, in the order of the list: "klatka piersiowa; barki". */
function names(ids: readonly string[], items: readonly { id: string; name: string }[]): string {
  return ids.map((id) => items.find((item) => item.id === id)?.name ?? id).join(`${LIST_SEPARATOR} `);
}

/** "Pauza [pause]; Tempo [3f2a…]" — the id in brackets keeps the variant's links when the file is imported. */
export function variantsCell(variants: readonly Variant[]): string {
  return variants.map((v) => `${v.name} [${v.id}]`).join(`${LIST_SEPARATOR} `);
}

/** The CSV file of all exercises, in the order of the base. */
export function exportExercises(): string {
  const groups = getMuscleGroups();
  const equipment = getEquipment();
  const rows = getExercises().map((exercise): CsvCell[] => [
    exercise.id,
    exercise.name,
    names([exercise.type], getExerciseTypes()),
    exercise.description,
    names(exercise.main, groups),
    names(exercise.supporting, groups),
    names(exercise.equipment, equipment),
    names(exercise.equipmentOptions, equipment),
    variantsCell(exercise.variants),
  ]);
  return toCsv(EXERCISE_COLUMNS, rows);
}
