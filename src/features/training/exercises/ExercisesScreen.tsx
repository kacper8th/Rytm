import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { downloadFile } from "../../../shared/csv";
import { toIsoDate } from "../../../shared/dates";
import { ExportButton } from "../../../shared/ui/ExportButton";
import { useImport } from "../../../shared/ui/ImportButton";
import { ExerciseForm } from "./ExerciseForm";
import { exportExercises } from "./exercises-export";
import { checkExercisesFile } from "./exercises-import";
import { exerciseBlockers } from "./exercises-usage";
import {
  deleteExercise,
  exerciseMatches,
  getEquipment,
  getExercises,
  getExerciseTypes,
  getMuscleGroups,
  type EquipmentId,
  type Exercise,
  type ExerciseFilters,
  type MuscleGroupId,
} from "./exercises";
import type { ExercisesLocationState } from "./NewExerciseScreen";
import "./ExercisesScreen.css";

const collator = new Intl.Collator("pl");

function ExerciseLine({ label, value }: { label: string; value: string }) {
  return (
    <p className="exercises-line">
      <span className="exercises-line-label">{label}:</span> {value}
    </p>
  );
}

/** Deleting state of one exercise; the message is shown in its card. */
type Deleting = { status: "idle" } | { status: "saving"; id: string } | { status: "error"; id: string; message: string };

export function ExercisesScreen() {
  const csvImport = useImport("exercises", checkExercisesFile);
  const [filters, setFilters] = useState<ExerciseFilters>({ muscleGroup: "", equipment: "", type: "" });
  const location = useLocation();
  // an exercise just added on the New exercise screen is shown on return
  const [shownId] = useState(() => (location.state as ExercisesLocationState | null)?.shownId ?? null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Deleting>({ status: "idle" });
  const listRef = useRef<HTMLUListElement>(null);

  // the exercise shown on return may be far down the list: bring its card into view once (first render only)
  useEffect(() => {
    if (shownId) listRef.current?.querySelector(".exercises-item.is-shown")?.scrollIntoView({ block: "start" });
  }, []);

  const muscleGroups = getMuscleGroups();
  const equipment = getEquipment();
  const exerciseTypes = getExerciseTypes();
  const groupNames = new Map(muscleGroups.map((group) => [group.id, group.name]));
  const equipmentNames = new Map(equipment.map((item) => [item.id, item.name]));
  const typeNames = new Map(exerciseTypes.map((type) => [type.id, type.name]));

  const exercises = getExercises()
    .filter((exercise) => exerciseMatches(exercise, filters))
    .sort((a, b) => collator.compare(a.name, b.name));

  function groupsOf(ids: readonly MuscleGroupId[]): string {
    return ids.map((id) => groupNames.get(id)).join(", ");
  }

  function equipmentNamesOf(ids: readonly EquipmentId[] = []): string[] {
    return ids.map((id) => equipmentNames.get(id) ?? id);
  }

  /** E.g. "ławka + sztanga, kettlebell lub hantle". */
  function equipmentOf(exercise: Exercise): string {
    const needed = equipmentNamesOf(exercise.equipment).join(", ");
    const options = equipmentNamesOf(exercise.equipmentOptions);
    const last = options.pop();
    const choice = last ? [options.join(", "), last].filter(Boolean).join(" lub ") : "";
    return [needed, choice].filter(Boolean).join(" + ");
  }

  /** Opens the edit form of one exercise (or none); another open form closes without saving. */
  function edit(exerciseId: string | null) {
    setEditingId(exerciseId);
    setDeleting({ status: "idle" });
  }

  async function removeExercise(exercise: Exercise) {
    edit(null);
    setDeleting({ status: "saving", id: exercise.id });
    try {
      const blockers = await exerciseBlockers(exercise, null);
      if (blockers.length > 0) {
        setDeleting({ status: "error", id: exercise.id, message: `${blockers.join(" ")} Najpierw usuń je stamtąd.` });
        return;
      }
    } catch (error) {
      const message = `Nie udało się sprawdzić, gdzie ćwiczenie jest użyte. ${(error as Error).message}`;
      setDeleting({ status: "error", id: exercise.id, message });
      return;
    }
    if (!window.confirm(`Usunąć ćwiczenie „${exercise.name}”? Nie da się tego cofnąć w aplikacji.`)) {
      setDeleting({ status: "idle" });
      return;
    }
    try {
      await deleteExercise(exercise.id);
      setDeleting({ status: "idle" });
    } catch (error) {
      setDeleting({ status: "error", id: exercise.id, message: `Nie udało się usunąć. ${(error as Error).message}` });
    }
  }

  const busyDeleting = deleting.status === "saving";

  return (
    <div className="exercises">
      <header className="screen-header">
        <Link to="/training" className="screen-back">
          ← Trening
        </Link>
        <h1 className="screen-title">Ćwiczenia</h1>
        <ExportButton onExport={() => downloadFile(`cwiczenia-${toIsoDate(new Date())}.csv`, exportExercises())} />
        {csvImport.button}
        <Link to="/training/exercises/new" className="button is-primary exercises-new">
          + Nowe ćwiczenie
        </Link>
      </header>
      {csvImport.panel}

      <div className="exercises-filters">
        <select
          className="exercises-filter"
          aria-label="Filtr partii ciała"
          value={filters.muscleGroup}
          onChange={(e) => setFilters({ ...filters, muscleGroup: e.target.value as ExerciseFilters["muscleGroup"] })}
        >
          <option value="">Partia: wszystkie</option>
          {muscleGroups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </select>
        <select
          className="exercises-filter"
          aria-label="Filtr sprzętu"
          value={filters.equipment}
          onChange={(e) => setFilters({ ...filters, equipment: e.target.value as ExerciseFilters["equipment"] })}
        >
          <option value="">Sprzęt: wszystkie</option>
          {equipment.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </select>
        <select
          className="exercises-filter"
          aria-label="Filtr typu ćwiczenia"
          value={filters.type}
          onChange={(e) => setFilters({ ...filters, type: e.target.value as ExerciseFilters["type"] })}
        >
          <option value="">Typ: wszystkie</option>
          {exerciseTypes.map((type) => (
            <option key={type.id} value={type.id}>
              {type.name}
            </option>
          ))}
        </select>
      </div>

      {exercises.length === 0 && <p className="screen-empty">Brak ćwiczeń.</p>}

      <ul className="exercises-list" ref={listRef}>
        {exercises.map((exercise) => (
          <li key={exercise.id} className={"exercises-item" + (exercise.id === shownId ? " is-shown" : "")}>
            <h2 className="exercises-name">{exercise.name}</h2>
            {editingId === exercise.id ? (
              <ExerciseForm exercise={exercise} onSaved={() => edit(null)} onCancel={() => edit(null)} />
            ) : (
              <>
                {exercise.description && <p className="exercises-description">{exercise.description}</p>}
                <ExerciseLine label="Typ" value={typeNames.get(exercise.type) ?? ""} />
                <ExerciseLine label="Główne" value={groupsOf(exercise.main)} />
                {exercise.supporting.length > 0 && (
                  <ExerciseLine label="Pomocnicze" value={groupsOf(exercise.supporting)} />
                )}
                <ExerciseLine label="Sprzęt" value={equipmentOf(exercise)} />
                {exercise.variants.length > 0 && (
                  <ExerciseLine label="Warianty" value={exercise.variants.map((v) => v.name).join(", ")} />
                )}
                <div className="actions exercises-actions">
                  <button type="button" className="button" disabled={busyDeleting} onClick={() => edit(exercise.id)}>
                    Edytuj
                  </button>
                  <button
                    type="button"
                    className="button"
                    disabled={busyDeleting}
                    onClick={() => void removeExercise(exercise)}
                  >
                    {deleting.status === "saving" && deleting.id === exercise.id ? "Usuwanie…" : "Usuń ćwiczenie"}
                  </button>
                </div>
                {deleting.status === "error" && deleting.id === exercise.id && (
                  <p className="status is-error" role="alert">
                    {deleting.message}
                  </p>
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
