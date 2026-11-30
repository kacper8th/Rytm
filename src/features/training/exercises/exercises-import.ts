import { parseCsv } from "../../../shared/csv";
import {
  checkHeader,
  countSummary,
  failedCheck,
  IdResolver,
  ImportLog,
  shortList,
  type ImportCheck,
} from "../../../shared/import";
import { capitalize, normalize } from "../../../shared/text";
import {
  EXERCISE_DESCRIPTION_MAX,
  EXERCISE_NAME_MAX,
  EXERCISES_SAVE_MAX,
  getEquipment,
  getExercises,
  getExerciseTypes,
  getMuscleGroups,
  loadExercises,
  saveExercises,
  VARIANT_RESERVED,
  VARIANTS_MAX,
  type Exercise,
  type Variant,
} from "./exercises";
import { EXERCISE_COLUMNS, LIST_SEPARATOR } from "./exercises-export";
import { exercisesBlockers, type ExerciseChange } from "./exercises-usage";

/**
 * Import of an exercises CSV file (the export's format). See documentation: Modules/Training/Exercises → Import.
 * One row = one exercise; rules of the ID column: Modules/Diet/Decision 005 → Import, except that a known id need
 * not be a UUID (the exercises moved from code keep ids like "squat").
 */
export async function checkExercisesFile(text: string): Promise<ImportCheck> {
  const [header, ...rows] = parseCsv(text);
  const headerError = checkHeader(header, EXERCISE_COLUMNS);
  if (headerError) return failedCheck([headerError]);
  if (rows.length === 0) return failedCheck(["Plik nie ma wierszy z ćwiczeniami."]);
  if (rows.length > EXERCISES_SAVE_MAX) {
    return failedCheck([`Plik ma ${rows.length} ćwiczeń - jeden import zapisuje najwyżej ${EXERCISES_SAVE_MAX}.`]);
  }

  const base = getExercises();
  const baseById = new Map(base.map((e) => [e.id, e]));
  const log = new ImportLog();
  const ids = new IdResolver(new Set(baseById.keys()));
  const exercises: Exercise[] = [];
  const rowOf = new Map<string, number>();

  rows.forEach((cells, index) => {
    const row = index + 2;
    if (cells.length !== EXERCISE_COLUMNS.length) {
      log.error(row, `oczekiwano ${EXERCISE_COLUMNS.length} kolumn, jest ${cells.length}.`);
      return;
    }
    const cell = (i: number) => cells[i].trim();
    const error = (message: string) => log.error(row, message);

    const name = capitalize(cell(1));
    if (!name) error("pusta nazwa ćwiczenia.");
    else if (name.length > EXERCISE_NAME_MAX) error(`nazwa ćwiczenia jest dłuższa niż ${EXERCISE_NAME_MAX} znaków.`);

    const types = idsByName(cell(2), getExerciseTypes(), "typ", error);
    const type = types.length === 1 ? types[0] : undefined;
    if (cell(2) === "") error("pusty typ.");
    if (types.length > 1) error("„typ” - podaj jeden typ.");
    const description = cell(3) || null;
    if (description && description.length > EXERCISE_DESCRIPTION_MAX) {
      error(`opis jest dłuższy niż ${EXERCISE_DESCRIPTION_MAX} znaków.`);
    }

    const main = idsByName(cell(4), getMuscleGroups(), EXERCISE_COLUMNS[4], error);
    const supporting = idsByName(cell(5), getMuscleGroups(), EXERCISE_COLUMNS[5], error);
    const equipment = idsByName(cell(6), getEquipment(), EXERCISE_COLUMNS[6], error);
    const equipmentOptions = idsByName(cell(7), getEquipment(), EXERCISE_COLUMNS[7], error);
    if (cell(4) === "") error("„główne partie” - podaj co najmniej jedną partię.");
    if (supporting.some((g) => main.includes(g))) error("ta sama partia jest główna i pomocnicza.");
    if (equipmentOptions.length === 1) error("„sprzęt do wyboru” - podaj co najmniej dwa elementy albo zostaw puste.");
    if (equipmentOptions.some((e) => equipment.includes(e))) error("ten sam sprzęt jest zawsze potrzebny i do wyboru.");
    if (cell(6) === "" && cell(7) === "") error("podaj sprzęt zawsze potrzebny albo sprzęt do wyboru.");

    // one row = one exercise, so an empty ID always means a new exercise (the row number keeps them apart)
    const id = ids.resolve(cell(0), `row-${row}`, log, row);
    const variants = parseVariants(cell(8), id ? baseById.get(id) : undefined, error);
    if (!id || type === undefined) return;
    if (rowOf.has(id)) {
      error(`ID ${id} jest już w wierszu ${rowOf.get(id)}.`);
      return;
    }
    rowOf.set(id, row);
    exercises.push({
      id,
      name,
      type: type as Exercise["type"],
      description,
      main: main as Exercise["main"],
      supporting: supporting as Exercise["supporting"],
      equipment: equipment as Exercise["equipment"],
      equipmentOptions: equipmentOptions as Exercise["equipmentOptions"],
      variants,
    });
  });

  if (log.errors.length > 0) return failedCheck(log.errors);

  // changes the training sets do not allow: an update that removes a used variant or equipment option stops the
  // import (also "Dopisz"); a used exercise that "Zastąp" would delete blocks only the replace
  const updates: ExerciseChange[] = exercises.flatMap((after) => {
    const before = baseById.get(after.id);
    return before ? [{ before, after }] : [];
  });
  const deleted = base.filter((e) => !rowOf.has(e.id));
  const blockers = await exercisesBlockers([...updates, ...deleted.map((before) => ({ before, after: null }))]);
  updates.forEach(({ after }, i) => {
    for (const message of blockers[i]) {
      log.error(rowOf.get(after!.id)!, `${lowerFirst(message)} Plik usuwa go z ćwiczenia.`);
    }
  });
  if (log.errors.length > 0) return failedCheck(log.errors);
  const replaceBlockers = deleted.flatMap((before, i) =>
    blockers[updates.length + i].map((message) => `${before.name}: ${lowerFirst(message)}`),
  );

  const summary = countSummary(
    exercises.map((e) => e.id),
    (id) => ids.isKnown(id),
  );
  return {
    errors: [],
    warnings: log.warnings,
    summary,
    replace: {
      summary: `${summary}, usunięte: ${deleted.length}`,
      deleted: deleted.length,
      blockers: shortList(replaceBlockers),
      affected: [],
    },
    save: (mode) => saveExercises(exercises, mode),
    afterSave: () => loadExercises(true),
  };
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

/** Items of a list cell: split by the separator, trimmed, empty items left out. */
function listItems(text: string): string[] {
  return text
    .split(LIST_SEPARATOR)
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

/** Ids of the names in a list cell (case and Polish letters ignored); unknown or repeated names are errors. */
function idsByName(
  text: string,
  items: readonly { id: string; name: string }[],
  column: string,
  error: (message: string) => void,
): string[] {
  const result: string[] = [];
  for (const name of listItems(text)) {
    const found = items.find((item) => normalize(item.name) === normalize(name));
    if (!found) {
      error(`„${column}” - nieznane „${name}”. Dozwolone: ${items.map((item) => item.name).join(", ")}.`);
    } else if (result.includes(found.id)) {
      error(`„${column}” - „${found.name}” jest dwa razy.`);
    } else {
      result.push(found.id);
    }
  }
  return result;
}

/** "Name [id]": the id is kept as it is (also an unknown one, e.g. from an older export). */
const WITH_ID = /^(.*?)\s*\[([^[\]]*)\]$/;

/**
 * Variants of a "warianty" cell. Without "[id]" a variant of the exercise in the base with the same name (case
 * ignored) keeps its id, otherwise it gets a new UUID.
 */
function parseVariants(text: string, before: Exercise | undefined, error: (message: string) => void): Variant[] {
  const variants: Variant[] = [];
  for (const item of listItems(text)) {
    const match = WITH_ID.exec(item);
    const name = (match ? match[1] : item).trim();
    const givenId = match ? match[2].trim() : null;
    if (VARIANT_RESERVED.test(name)) {
      error(`wariant „${item}” - nazwa nie może zawierać ; [ ], a id zapisz jako „Nazwa [id]”.`);
      continue;
    }
    if (name === "") {
      error(`wariant „${item}” nie ma nazwy.`);
      continue;
    }
    if (name.length > EXERCISE_NAME_MAX) error(`wariant „${name}” - nazwa dłuższa niż ${EXERCISE_NAME_MAX} znaków.`);
    if (givenId !== null && (givenId === "" || givenId.length > 100)) {
      error(`wariant „${name}” - id w nawiasach musi mieć 1-100 znaków (bez nawiasów = nowy wariant).`);
      continue;
    }
    const id =
      givenId ??
      before?.variants.find((v) => v.name.toLowerCase() === name.toLowerCase())?.id ??
      crypto.randomUUID();
    if (variants.some((v) => v.name.toLowerCase() === name.toLowerCase())) {
      error(`wariant „${name}” jest dwa razy.`);
    } else if (variants.some((v) => v.id === id)) {
      error(`wariant „${name}” - id ${id} ma już inny wariant tego ćwiczenia.`);
    } else {
      variants.push({ id, name });
    }
  }
  if (variants.length > VARIANTS_MAX) error(`więcej niż ${VARIANTS_MAX} wariantów.`);
  return variants;
}
