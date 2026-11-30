import { lazy, type ComponentType } from "react";
import type { RouteObject } from "react-router";
import { HomeScreen } from "../features/home/HomeScreen";

// Screens of each module come from its screens.ts, loaded on the first visit (one chunk per module).
const diet = () => import("../features/diet/screens");
const training = () => import("../features/training/screens");
const tasks = () => import("../features/tasks/screens");
const habits = () => import("../features/habits/screens");

/** sessionStorage key: set while the page reloads after a failed chunk load, so it reloads only once. */
const CHUNK_RELOAD_KEY = "rytm-chunk-reload";

/**
 * A screen exported from a module's screens.ts, loaded on first use (shown through Suspense in App.tsx).
 * When the module's file cannot be loaded (e.g. a newer version was published meanwhile), the page reloads once;
 * if that does not help, the router's error screen is shown.
 */
function lazyScreen<M extends Record<string, ComponentType>>(load: () => Promise<M>, name: keyof M & string): ComponentType {
  return lazy(async (): Promise<{ default: ComponentType }> => {
    try {
      const screens = await load();
      sessionStorage.removeItem(CHUNK_RELOAD_KEY);
      return { default: screens[name] };
    } catch (error) {
      if (sessionStorage.getItem(CHUNK_RELOAD_KEY)) throw error;
      sessionStorage.setItem(CHUNK_RELOAD_KEY, "1");
      window.location.reload();
      return new Promise<never>(() => {}); // the page is reloading
    }
  });
}

/**
 * Module registry — the single place where top-level modules are added.
 * The router and both menus (phone bottom bar, PC side panel) are built from this list.
 * See documentation: Decisions/Decision 001 - Navigation.
 */
export type AppModule = {
  /** Stable id, also used as React key. */
  id: string;
  /** Name shown in the menu (Polish). */
  label: string;
  /** Menu icon. */
  icon: string;
  /** URL of the module's main screen, in English, e.g. "/diet". */
  path: string;
  /** Main screen of the module. */
  Screen: ComponentType;
  /** true = shown in the phone's bottom bar; false = listed under "Więcej". PC always shows all. */
  inBottomBar: boolean;
  /** Optional sub-screens, relative to `path`, e.g. { path: "products", element: <ProductsScreen /> }. */
  subRoutes?: RouteObject[];
};

export const MODULES: AppModule[] = [
  { id: "home", label: "Dziś", icon: "🏠", path: "/", Screen: HomeScreen, inBottomBar: true },
  {
    id: "diet",
    label: "Dieta",
    icon: "🍽️",
    path: "/diet",
    Screen: lazyScreen(diet, "DietScreen"),
    inBottomBar: true,
    subRoutes: [
      { path: "today", Component: lazyScreen(diet, "TodayMenuScreen") },
      { path: "products", Component: lazyScreen(diet, "ProductsScreen") },
      { path: "products/new", Component: lazyScreen(diet, "NewProductScreen") },
      { path: "meals", Component: lazyScreen(diet, "MealsScreen") },
      { path: "meals/new", Component: lazyScreen(diet, "NewMealScreen") },
      { path: "meal-plans", Component: lazyScreen(diet, "MealPlansScreen") },
      { path: "week-plan", Component: lazyScreen(diet, "WeekPlanScreen") },
      { path: "week-plan/statistics", Component: lazyScreen(diet, "WeekStatisticsScreen") },
      { path: "shopping-lists", Component: lazyScreen(diet, "ShoppingListsScreen") },
      { path: "shopping-lists/new", Component: lazyScreen(diet, "NewShoppingListScreen") },
      { path: "shopping-lists/:id", Component: lazyScreen(diet, "ShoppingListScreen") },
      { path: "shopping-lists/:id/add", Component: lazyScreen(diet, "AddItemScreen") },
      { path: "pantry", Component: lazyScreen(diet, "PantryScreen") },
      { path: "pantry/add", Component: lazyScreen(diet, "AddPantryItemScreen") },
    ],
  },
  {
    id: "training",
    label: "Trening",
    icon: "🏋️",
    path: "/training",
    Screen: lazyScreen(training, "TrainingScreen"),
    inBottomBar: true,
    subRoutes: [
      { path: "profile", Component: lazyScreen(training, "ProfileScreen") },
      { path: "profile/weight-history", Component: lazyScreen(training, "WeightHistoryScreen") },
      { path: "exercises", Component: lazyScreen(training, "ExercisesScreen") },
      { path: "exercises/new", Component: lazyScreen(training, "NewExerciseScreen") },
      { path: "plan", Component: lazyScreen(training, "TrainingPlanScreen") },
      { path: "plan/new", Component: lazyScreen(training, "SetFormScreen") },
      { path: "plan/:id", Component: lazyScreen(training, "SetFormScreen") },
    ],
  },
  {
    id: "tasks",
    label: "Zadania",
    icon: "📋",
    path: "/tasks",
    Screen: lazyScreen(tasks, "TasksScreen"),
    inBottomBar: true,
    subRoutes: [
      { path: "current", Component: lazyScreen(tasks, "CurrentTasksScreen") },
      { path: "recurring", Component: lazyScreen(tasks, "RecurringTasksScreen") },
      { path: "recurring/add", Component: lazyScreen(tasks, "AddRecurringTaskScreen") },
      { path: "recurring/:id/edit", Component: lazyScreen(tasks, "EditRecurringTaskScreen") },
    ],
  },
  {
    id: "habits",
    label: "Nawyki",
    icon: "✔️",
    path: "/habits",
    Screen: lazyScreen(habits, "HabitsScreen"),
    inBottomBar: false,
    subRoutes: [
      { path: "goals", Component: lazyScreen(habits, "GoalsScreen") },
      { path: "goals/list", Component: lazyScreen(habits, "GoalsListScreen") },
      { path: "goals/add", Component: lazyScreen(habits, "AddGoalScreen") },
      { path: "goals/:id/edit", Component: lazyScreen(habits, "EditGoalScreen") },
      { path: "limits", Component: lazyScreen(habits, "LimitsScreen") },
      { path: "limits/list", Component: lazyScreen(habits, "LimitsListScreen") },
      { path: "limits/add", Component: lazyScreen(habits, "AddLimitScreen") },
      { path: "limits/:id/edit", Component: lazyScreen(habits, "EditLimitScreen") },
      { path: "counters", Component: lazyScreen(habits, "CountersScreen") },
      { path: "counters/add", Component: lazyScreen(habits, "AddCounterScreen") },
      { path: "counters/:id/edit", Component: lazyScreen(habits, "EditCounterScreen") },
      { path: "statistics", Component: lazyScreen(habits, "StatisticsScreen") },
      { path: "settings", Component: lazyScreen(habits, "SettingsScreen") },
    ],
  },
];

/** "Więcej" entry in the phone's bottom bar — lists modules that are not in the bar. */
export const MORE_ITEM = { id: "more", label: "Więcej", icon: "☰", path: "/more" } as const;
