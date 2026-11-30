import { Link, useNavigate } from "react-router";
import { MealForm } from "./MealForm";
import "./MealsScreen.css";

/** Where MealsScreen reads the meal to open after returning from this screen. */
export type MealsLocationState = { openId?: string };

/** Adds a new meal with the edit form, then returns to Dania with the new meal opened; "Anuluj" returns without saving. */
export function NewMealScreen() {
  const navigate = useNavigate();

  return (
    <div className="meals">
      <header className="screen-header">
        <Link to="/diet/meals" className="screen-back">
          ← Dania
        </Link>
        <h1 className="screen-title">Nowe danie</h1>
      </header>

      <MealForm
        onSaved={(meal) => navigate("/diet/meals", { replace: true, state: { openId: meal.id } satisfies MealsLocationState })}
        onCancel={() => navigate("/diet/meals")}
      />
    </div>
  );
}
