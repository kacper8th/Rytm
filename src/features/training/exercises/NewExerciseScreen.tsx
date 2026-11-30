import { Link, useNavigate } from "react-router";
import { ExerciseForm } from "./ExerciseForm";
import "./ExercisesScreen.css";

/** Where ExercisesScreen reads the exercise to show after returning from this screen. */
export type ExercisesLocationState = { shownId?: string };

/** Adds a new exercise with the edit form, then returns to Ćwiczenia scrolled to it; "Anuluj" returns without saving. */
export function NewExerciseScreen() {
  const navigate = useNavigate();

  return (
    <div className="exercises">
      <header className="screen-header">
        <Link to="/training/exercises" className="screen-back">
          ← Ćwiczenia
        </Link>
        <h1 className="screen-title">Nowe ćwiczenie</h1>
      </header>

      <ExerciseForm
        onSaved={(exercise) =>
          navigate("/training/exercises", {
            replace: true,
            state: { shownId: exercise.id } satisfies ExercisesLocationState,
          })
        }
        onCancel={() => navigate("/training/exercises")}
      />
    </div>
  );
}
