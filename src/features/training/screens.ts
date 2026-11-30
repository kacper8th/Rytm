import { withExercises } from "./exercises/ExercisesGate";
import { ExercisesScreen as ExercisesView } from "./exercises/ExercisesScreen";
import { NewExerciseScreen as NewExerciseView } from "./exercises/NewExerciseScreen";
import { SetFormScreen as SetFormView } from "./plan/SetFormScreen";
import { TrainingPlanScreen as TrainingPlanView } from "./plan/TrainingPlanScreen";

/**
 * Screens of the Training module for the module registry (src/app/modules.ts), loaded together on the first visit.
 * Vite puts every file imported from here into one chunk of this module.
 * Screens that use the exercise base are shown inside ExercisesGate (the base is loaded first).
 */
export { TrainingScreen } from "./TrainingScreen";
export { ProfileScreen } from "./profile/ProfileScreen";
export { WeightHistoryScreen } from "./profile/weight-history/WeightHistoryScreen";
export const ExercisesScreen = withExercises(ExercisesView);
export const NewExerciseScreen = withExercises(NewExerciseView);
export const SetFormScreen = withExercises(SetFormView);
export const TrainingPlanScreen = withExercises(TrainingPlanView);
