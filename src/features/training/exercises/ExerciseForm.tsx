import { useState } from "react";
import { capitalize } from "../../../shared/text";
import { exerciseBlockers } from "./exercises-usage";
import {
  EXERCISE_DESCRIPTION_MAX,
  EXERCISE_NAME_MAX,
  getEquipment,
  getExerciseTypes,
  getMuscleGroups,
  saveExercise,
  VARIANT_RESERVED,
  VARIANTS_MAX,
  type EquipmentId,
  type Exercise,
  type ExerciseTypeId,
  type MuscleGroupId,
} from "./exercises";
import "./ExerciseForm.css";

type ExerciseFormProps = {
  /** The exercise to edit; missing = a new exercise (new UUID). */
  exercise?: Exercise;
  /** After a successful save; the saved exercise is already in the loaded base. */
  onSaved: (exercise: Exercise) => void;
  onCancel: () => void;
};

type Saving = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

/** Ticks of one list; an item ticked in `blocked` (the other list of the pair) cannot be ticked here. */
function CheckList<Id extends string>(props: {
  legend: string;
  items: readonly { id: Id; name: string }[];
  checked: readonly Id[];
  blocked: readonly Id[];
  onChange: (checked: Id[]) => void;
}) {
  const { legend, items, checked, blocked, onChange } = props;
  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="exercise-form-checks">
        {items.map((item) => (
          <label key={item.id} className="exercise-form-check">
            <input
              type="checkbox"
              checked={checked.includes(item.id)}
              disabled={blocked.includes(item.id)}
              onChange={(e) =>
                onChange(e.target.checked ? [...checked, item.id] : checked.filter((id) => id !== item.id))
              }
            />
            {item.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** Ids in the order of the fixed list, so a saved exercise lists them as the app does. */
function inListOrder<Id extends string>(ids: readonly Id[], list: readonly { id: Id }[]): Id[] {
  return list.map((item) => item.id).filter((id) => ids.includes(id));
}

/**
 * Edit form of an exercise: name, type, description, main and supporting muscle groups, needed equipment and options,
 * variants. The rules are those of the server (functions/_lib/training-exercises.ts); "Zapisz" is disabled while the
 * form breaks one, and the first broken rule is shown above the buttons. A change that removes a variant or an
 * equipment option used in a training set is blocked, naming the sets.
 */
export function ExerciseForm({ exercise, onSaved, onCancel }: ExerciseFormProps) {
  const muscleGroups = getMuscleGroups();
  const equipmentList = getEquipment();
  // a new exercise keeps its id between attempts, so a retry after an error saves the same exercise
  const [id] = useState(() => exercise?.id ?? crypto.randomUUID());
  const [name, setName] = useState(exercise?.name ?? "");
  const [type, setType] = useState<ExerciseTypeId>(exercise?.type ?? "strength");
  const [description, setDescription] = useState(exercise?.description ?? "");
  const [main, setMain] = useState<MuscleGroupId[]>(exercise?.main ?? []);
  const [supporting, setSupporting] = useState<MuscleGroupId[]>(exercise?.supporting ?? []);
  const [equipment, setEquipment] = useState<EquipmentId[]>(exercise?.equipment ?? []);
  const [options, setOptions] = useState<EquipmentId[]>(exercise?.equipmentOptions ?? []);
  const [variants, setVariants] = useState(exercise?.variants ?? []);
  const [saving, setSaving] = useState<Saving>({ status: "idle" });

  const busy = saving.status === "saving";
  const variantNames = variants.map((v) => v.name.trim().toLowerCase());

  /** The first broken rule (Polish), or null. */
  function problem(): string | null {
    if (name.trim() === "") return "Wpisz nazwę.";
    if (main.length === 0) return "Zaznacz co najmniej jedną główną partię.";
    if (equipment.length === 0 && options.length === 0) {
      return "Zaznacz sprzęt zawsze potrzebny albo do wyboru (ćwiczenie bez sprzętu - „bez sprzętu”).";
    }
    if (options.length === 1) return "Sprzęt do wyboru - zaznacz co najmniej dwie pozycje albo żadnej.";
    if (variantNames.some((n) => n === "")) return "Wpisz nazwę każdego wariantu albo go usuń.";
    if (new Set(variantNames).size < variantNames.length) return "Nazwy wariantów nie mogą się powtarzać.";
    if (variantNames.some((n) => VARIANT_RESERVED.test(n))) return "Nazwa wariantu nie może zawierać znaków ; [ ].";
    return null;
  }
  const currentProblem = problem();
  const canSave = !busy && currentProblem === null;

  async function save() {
    if (!canSave) return;
    setSaving({ status: "saving" });
    const saved: Exercise = {
      id,
      name: capitalize(name.trim()),
      type,
      description: description.trim() || null,
      main: inListOrder(main, muscleGroups),
      supporting: inListOrder(supporting, muscleGroups),
      equipment: inListOrder(equipment, equipmentList),
      equipmentOptions: inListOrder(options, equipmentList),
      variants: variants.map((v) => ({ id: v.id, name: v.name.trim() })),
    };
    try {
      if (exercise) {
        const blockers = await exerciseBlockers(exercise, saved);
        if (blockers.length > 0) {
          setSaving({ status: "error", message: `${blockers.join(" ")} Najpierw zmień te zestawy.` });
          return;
        }
      }
      await saveExercise(saved);
      onSaved(saved);
    } catch (error) {
      setSaving({ status: "error", message: `Nie udało się zapisać. ${(error as Error).message}` });
    }
  }

  return (
    <form
      className="exercise-form"
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <label className="field">
        <span>Nazwa</span>
        <input type="text" value={name} maxLength={EXERCISE_NAME_MAX} autoFocus onChange={(e) => setName(e.target.value)} />
      </label>
      <label className="field">
        <span>Typ</span>
        <select value={type} onChange={(e) => setType(e.target.value as ExerciseTypeId)}>
          {getExerciseTypes().map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>Opis - opcjonalnie</span>
        <textarea
          className="input"
          rows={3}
          value={description}
          maxLength={EXERCISE_DESCRIPTION_MAX}
          onChange={(e) => setDescription(e.target.value)}
        />
      </label>

      <CheckList legend="Główne partie" items={muscleGroups} checked={main} blocked={supporting} onChange={setMain} />
      <CheckList
        legend="Pomocnicze partie"
        items={muscleGroups}
        checked={supporting}
        blocked={main}
        onChange={setSupporting}
      />
      <CheckList
        legend="Sprzęt zawsze potrzebny"
        items={equipmentList}
        checked={equipment}
        blocked={options}
        onChange={setEquipment}
      />
      <CheckList
        legend="Sprzęt do wyboru - żaden albo co najmniej dwa"
        items={equipmentList}
        checked={options}
        blocked={equipment}
        onChange={setOptions}
      />

      <fieldset className="field">
        <legend>Warianty - opcjonalnie</legend>
        {variants.length > 0 && (
          <ul className="exercise-form-variants">
            {variants.map((variant, index) => (
              <li key={variant.id} className="exercise-form-variant">
                <input
                  type="text"
                  className="input"
                  aria-label={`Nazwa wariantu ${index + 1}`}
                  value={variant.name}
                  maxLength={EXERCISE_NAME_MAX}
                  onChange={(e) =>
                    setVariants(variants.map((v) => (v.id === variant.id ? { ...v, name: e.target.value } : v)))
                  }
                />
                <button
                  type="button"
                  className="square-button"
                  aria-label={`Usuń wariant ${variant.name}`}
                  onClick={() => setVariants(variants.filter((v) => v.id !== variant.id))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <div>
          <button
            type="button"
            className="button"
            disabled={variants.length >= VARIANTS_MAX}
            onClick={() => setVariants([...variants, { id: crypto.randomUUID(), name: "" }])}
          >
            + Dodaj wariant
          </button>
        </div>
      </fieldset>

      {currentProblem && <p className="status">{currentProblem}</p>}
      <div className="actions">
        <button type="submit" className="button is-primary" disabled={!canSave}>
          {busy ? "Zapisywanie…" : "Zapisz"}
        </button>
        <button type="button" className="button" disabled={busy} onClick={onCancel}>
          Anuluj
        </button>
      </div>
      {saving.status === "error" && (
        <p className="status is-error" role="alert">
          {saving.message}
        </p>
      )}
    </form>
  );
}
