import { useState, type FormEvent } from "react";
import { parseDecimal } from "../../../shared/csv";
import { matchesWords } from "../../../shared/text";
import { equipmentName, findExercise, getExercises, type Exercise } from "../exercises/exercises";
import {
  REPS_MAX,
  REST_MAX,
  SECONDS_MAX,
  SET_EXERCISES_MAX,
  SET_NAME_MAX,
  SETS_MAX,
  UNKNOWN_EXERCISE,
  WEIGHT_MAX,
  type NewTrainingSet,
  type SetExercise,
  type TrainingSet,
} from "./training-plan";

/** At most this many exercises are shown in the search results. */
const RESULTS_MAX = 30;
const NAME_ERROR = "Wpisz nazwę zestawu.";

/** One exercise of the form, with the fields as typed. */
type Row = {
  /** Stable React key while rows move; unique also after a module reload. */
  key: string;
  exerciseId: string;
  sets: string;
  mode: "reps" | "time";
  reps: string;
  seconds: string;
  variantId: string;
  equipmentId: string;
  rest: string;
  weight: string;
};

const text = (n: number | null) => (n === null ? "" : String(n));

function rowFrom(item: SetExercise): Row {
  return {
    key: crypto.randomUUID(),
    exerciseId: item.exerciseId,
    sets: String(item.sets),
    mode: item.reps !== null ? "reps" : "time",
    reps: text(item.reps),
    seconds: text(item.seconds),
    variantId: item.variantId ?? "",
    equipmentId: item.equipmentId ?? "",
    rest: text(item.restSeconds),
    weight: text(item.weightKg).replace(".", ","),
  };
}

/** A new row: a skill exercise starts with time, others with repetitions. */
function newRow(exercise: Exercise): Row {
  const skill = exercise.type === "skill";
  return {
    key: crypto.randomUUID(),
    exerciseId: exercise.id,
    sets: "3",
    mode: skill ? "time" : "reps",
    reps: skill ? "" : "10",
    seconds: skill ? "30" : "",
    variantId: "",
    equipmentId: "",
    rest: "",
    weight: "",
  };
}

/** Whole number in [min, max] typed in a field, or null. */
function parseWhole(value: string, min: number, max: number): number | null {
  const trimmed = value.trim();
  if (!/^\d+$/.test(trimmed)) return null;
  const n = Number(trimmed);
  return n >= min && n <= max ? n : null;
}

function parseRow(row: Row, position: number): SetExercise | string {
  const at = `Ćwiczenie ${position}:`;
  const sets = parseWhole(row.sets, 1, SETS_MAX);
  if (sets === null) return `${at} serie - liczba całkowita 1-${SETS_MAX}.`;
  let reps: number | null = null;
  let seconds: number | null = null;
  if (row.mode === "reps") {
    reps = parseWhole(row.reps, 1, REPS_MAX);
    if (reps === null) return `${at} powtórzenia - liczba całkowita 1-${REPS_MAX}.`;
  } else {
    seconds = parseWhole(row.seconds, 1, SECONDS_MAX);
    if (seconds === null) return `${at} czas serii - liczba sekund 1-${SECONDS_MAX}.`;
  }
  let restSeconds: number | null = null;
  if (row.rest.trim()) {
    restSeconds = parseWhole(row.rest, 0, REST_MAX);
    if (restSeconds === null) return `${at} przerwa - liczba sekund 0-${REST_MAX} albo puste pole.`;
  }
  let weightKg: number | null = null;
  if (row.weight.trim()) {
    weightKg = parseDecimal(row.weight);
    const twoDecimals = weightKg !== null && Math.abs(weightKg * 100 - Math.round(weightKg * 100)) < 1e-9;
    if (weightKg === null || weightKg <= 0 || weightKg > WEIGHT_MAX || !twoDecimals) {
      return `${at} ciężar - liczba większa od 0, najwyżej ${WEIGHT_MAX} kg, do 2 miejsc po przecinku, albo puste pole.`;
    }
  }
  return {
    exerciseId: row.exerciseId,
    sets,
    reps,
    seconds,
    variantId: row.variantId || null,
    equipmentId: row.equipmentId || null,
    restSeconds,
    weightKg,
  };
}

/** The form as a set, or the first error to show (Polish). */
function validate(name: string, rows: Row[]): NewTrainingSet | string {
  const trimmed = name.trim();
  if (!trimmed) return NAME_ERROR;
  if (rows.length === 0) return "Dodaj co najmniej jedno ćwiczenie.";
  const exercises: SetExercise[] = [];
  for (const [index, row] of rows.entries()) {
    const item = parseRow(row, index + 1);
    if (typeof item === "string") return item;
    exercises.push(item);
  }
  return { name: trimmed, exercises };
}

/**
 * Form of a set — used for a new set and to edit one. `initial` fills the fields (edit); `onSave` saves and leaves
 * the screen, or throws an error that the form shows.
 */
export function SetForm({
  initial,
  onSave,
  onCancel,
}: {
  initial?: TrainingSet;
  onSave: (set: NewTrainingSet) => Promise<void>;
  onCancel: () => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [rows, setRows] = useState<Row[]>(() => initial?.exercises.map(rowFrom) ?? []);
  const [query, setQuery] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const result = validate(name, rows);
  const error = typeof result === "string" ? result : null;
  // The empty name is not shown as an error before the user types anything; the save button stays disabled.
  const shownError = error === NAME_ERROR && name === "" ? null : error;
  const full = rows.length >= SET_EXERCISES_MAX;
  const results = query.trim() ? getExercises().filter((e) => matchesWords(e.name, query)).slice(0, RESULTS_MAX) : [];

  function update(key: string, change: Partial<Row>) {
    setRows((list) => list.map((row) => (row.key === key ? { ...row, ...change } : row)));
  }

  function move(index: number, by: -1 | 1) {
    setRows((list) => {
      const next = [...list];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });
  }

  function add(exercise: Exercise) {
    // Created outside the updater, which React may run twice.
    const row = newRow(exercise);
    setRows((list) => [...list, row]);
    setQuery("");
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (typeof result === "string") return;
    setSaving(true);
    setSaveError(null);
    try {
      await onSave(result);
    } catch (e) {
      setSaveError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <form className="training-plan-form" onSubmit={submit}>
      <label className="field">
        <span>Nazwa</span>
        <input
          type="text"
          value={name}
          maxLength={SET_NAME_MAX}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!initial}
        />
      </label>

      {rows.length > 0 && (
        <ol className="training-plan-rows">
          {rows.map((row, index) => (
            <ExerciseRow
              key={row.key}
              row={row}
              position={index + 1}
              isFirst={index === 0}
              isLast={index === rows.length - 1}
              onChange={(change) => update(row.key, change)}
              onMove={(by) => move(index, by)}
              onRemove={() => setRows((list) => list.filter((r) => r.key !== row.key))}
            />
          ))}
        </ol>
      )}

      <div className="training-plan-add">
        <label className="field">
          <span>Dodaj ćwiczenie</span>
          <input
            type="text"
            value={query}
            placeholder={full ? `Najwyżej ${SET_EXERCISES_MAX} ćwiczeń w zestawie` : "Szukaj ćwiczenia…"}
            disabled={full}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {query.trim() && (
          <ul className="training-plan-results">
            {results.map((exercise) => (
              <li key={exercise.id}>
                <button type="button" className="training-plan-result" onClick={() => add(exercise)}>
                  {exercise.name}
                </button>
              </li>
            ))}
            {results.length === 0 && <li className="screen-empty">Brak ćwiczeń.</li>}
          </ul>
        )}
      </div>

      {shownError && (
        <p className="status is-error" role="alert">
          {shownError}
        </p>
      )}
      {saveError && (
        <p className="status is-error" role="alert">
          Nie udało się zapisać. {saveError}
        </p>
      )}

      <div className="actions">
        <button type="submit" className="button is-primary" disabled={error !== null || saving}>
          {saving ? "Zapisywanie…" : "Zapisz"}
        </button>
        <button type="button" className="button" onClick={onCancel} disabled={saving}>
          Anuluj
        </button>
      </div>
    </form>
  );
}

type ExerciseRowProps = {
  row: Row;
  position: number;
  isFirst: boolean;
  isLast: boolean;
  onChange: (change: Partial<Row>) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
};

/** One exercise of the form: name with ↑ / ↓ / ×, then its fields. */
function ExerciseRow({ row, position, isFirst, isLast, onChange, onMove, onRemove }: ExerciseRowProps) {
  const exercise = findExercise(row.exerciseId);
  const label = exercise?.name ?? UNKNOWN_EXERCISE;

  return (
    <li className="training-plan-row">
      <div className="training-plan-row-header">
        <span className="training-plan-exercise-name">
          {position}. {label}
        </span>
        <div className="training-plan-row-buttons">
          <button
            type="button"
            className="square-button"
            onClick={() => onMove(-1)}
            disabled={isFirst}
            aria-label={`Przesuń wyżej: ${label}`}
          >
            ↑
          </button>
          <button
            type="button"
            className="square-button"
            onClick={() => onMove(1)}
            disabled={isLast}
            aria-label={`Przesuń niżej: ${label}`}
          >
            ↓
          </button>
          <button type="button" className="square-button" onClick={onRemove} aria-label={`Usuń z zestawu: ${label}`}>
            ×
          </button>
        </div>
      </div>

      <div className="training-plan-fields">
        <label className="field">
          <span>Serie</span>
          <input type="text" inputMode="numeric" value={row.sets} onChange={(e) => onChange({ sets: e.target.value })} />
        </label>

        <label className="field">
          <span>Rodzaj</span>
          <select value={row.mode} onChange={(e) => onChange({ mode: e.target.value as Row["mode"] })}>
            <option value="reps">powtórzenia</option>
            <option value="time">czas serii</option>
          </select>
        </label>

        {row.mode === "reps" ? (
          <label className="field">
            <span>Powtórzenia</span>
            <input type="text" inputMode="numeric" value={row.reps} onChange={(e) => onChange({ reps: e.target.value })} />
          </label>
        ) : (
          <label className="field">
            <span>Czas serii (s)</span>
            <input
              type="text"
              inputMode="numeric"
              value={row.seconds}
              onChange={(e) => onChange({ seconds: e.target.value })}
            />
          </label>
        )}

        <label className="field">
          <span>Przerwa (s)</span>
          <input type="text" inputMode="numeric" value={row.rest} onChange={(e) => onChange({ rest: e.target.value })} />
        </label>

        <label className="field">
          <span>Ciężar (kg)</span>
          <input
            type="text"
            inputMode="decimal"
            value={row.weight}
            onChange={(e) => onChange({ weight: e.target.value })}
          />
        </label>

        {exercise && exercise.variants.length > 0 && (
          <label className="field">
            <span>Wariant</span>
            <select value={row.variantId} onChange={(e) => onChange({ variantId: e.target.value })}>
              <option value="">podstawowy</option>
              {exercise.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        )}

        {exercise && exercise.equipmentOptions.length > 0 && (
          <label className="field">
            <span>Sprzęt</span>
            <select value={row.equipmentId} onChange={(e) => onChange({ equipmentId: e.target.value })}>
              <option value="">dowolny</option>
              {exercise.equipmentOptions.map((id) => (
                <option key={id} value={id}>
                  {equipmentName(id)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
    </li>
  );
}
