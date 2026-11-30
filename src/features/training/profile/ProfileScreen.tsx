import { useState } from "react";
import { Link } from "react-router";
import { useAction, useLoad } from "../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { BasicDataSection } from "./BasicDataSection";
import { HealthSection } from "./HealthSection";
import { getProfile, type Profile } from "./profile";
import { TrainingTypesSection } from "./TrainingTypesSection";
import { WeightSection } from "./WeightSection";
import "./Profile.css";

/** What every section gets: the profile, a way to save a change and to put the saved result into the profile. */
export type SectionProps = {
  profile: Profile;
  /** Controls of basic data, training types and health are shown only in edit mode; weight ignores it. */
  editMode: boolean;
  busy: boolean;
  /** Runs a save; shows "Zapisywanie…" and, on error, a retry. */
  run: (task: () => Promise<void>) => void;
  update: (change: (profile: Profile) => Profile) => void;
};

export function ProfileScreen() {
  const [editMode, setEditMode] = useState(false);
  /** Changes on every entry into edit mode, so the sections start with closed forms and empty fields. */
  const [editCount, setEditCount] = useState(0);

  function startEditing() {
    setEditCount((n) => n + 1);
    setEditMode(true);
  }

  const { load, reload, setData } = useLoad(getProfile, []);
  const { action, run, dismiss, busy } = useAction();

  const section =
    load.status === "ready"
      ? { profile: load.data, editMode, busy, run, update: setData }
      : null;

  return (
    <div className="profile">
      <header className="screen-header">
        <Link to="/training" className="screen-back">
          ← Trening
        </Link>
        <div className="profile-title-row">
          <h1 className="screen-title">Profil</h1>
          {section &&
            (editMode ? (
              <button type="button" className="button is-primary" onClick={() => setEditMode(false)}>
                Gotowe
              </button>
            ) : (
              <button type="button" className="square-button" aria-label="Edytuj profil" onClick={startEditing}>
                ✎
              </button>
            ))}
        </div>
      </header>

      <ActionStatus action={action} errorText="Nie udało się zapisać." onDismiss={dismiss} />

      {load.status === "loading" && <p className="screen-empty">Ładowanie…</p>}

      {load.status === "error" && <RetryError text="Nie udało się wczytać profilu." message={load.message} onRetry={reload} />}

      {section && (
        <>
          <BasicDataSection key={`basic-${editCount}`} {...section} />
          <WeightSection {...section} />
          <TrainingTypesSection key={`types-${editCount}`} {...section} />
          <HealthSection key={`health-${editCount}`} {...section} />
        </>
      )}
    </div>
  );
}
