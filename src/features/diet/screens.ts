import { withDietBase } from "./DietBaseGate";
import { DietScreen as DietView } from "./DietScreen";
import { ProductsScreen as ProductsView } from "./products/ProductsScreen";
import { NewProductScreen as NewProductView } from "./products/NewProductScreen";
import { MealsScreen as MealsView } from "./meals/MealsScreen";
import { NewMealScreen as NewMealView } from "./meals/NewMealScreen";
import { MealPlansScreen as MealPlansView } from "./meal-plans/MealPlansScreen";
import { WeekPlanScreen as WeekPlanView } from "./week-plan/WeekPlanScreen";
import { TodayMenuScreen as TodayMenuView } from "./week-plan/today-menu/TodayMenuScreen";
import { WeekStatisticsScreen as WeekStatisticsView } from "./week-plan/week-statistics/WeekStatisticsScreen";
import { ShoppingListsScreen as ShoppingListsView } from "./week-plan/shopping-list/ShoppingListsScreen";
import { NewShoppingListScreen as NewShoppingListView } from "./week-plan/shopping-list/NewShoppingListScreen";
import { ShoppingListScreen as ShoppingListView } from "./week-plan/shopping-list/ShoppingListScreen";
import { AddItemScreen as AddItemView } from "./week-plan/shopping-list/manual-items/AddItemScreen";
import { PantryScreen as PantryView } from "./pantry/PantryScreen";
import { AddPantryItemScreen as AddPantryItemView } from "./pantry/AddPantryItemScreen";

/**
 * Screens of the Diet module for the module registry (src/app/modules.ts), loaded together on the first visit.
 * Vite puts every file imported from here into one chunk of this module.
 * Each screen is shown inside DietBaseGate (the Diet base is loaded first).
 */
export const DietScreen = withDietBase(DietView);
export const ProductsScreen = withDietBase(ProductsView);
export const NewProductScreen = withDietBase(NewProductView);
export const MealsScreen = withDietBase(MealsView);
export const NewMealScreen = withDietBase(NewMealView);
export const MealPlansScreen = withDietBase(MealPlansView);
export const WeekPlanScreen = withDietBase(WeekPlanView);
export const TodayMenuScreen = withDietBase(TodayMenuView);
export const WeekStatisticsScreen = withDietBase(WeekStatisticsView);
export const ShoppingListsScreen = withDietBase(ShoppingListsView);
export const NewShoppingListScreen = withDietBase(NewShoppingListView);
export const ShoppingListScreen = withDietBase(ShoppingListView);
export const AddItemScreen = withDietBase(AddItemView);
export const PantryScreen = withDietBase(PantryView);
export const AddPantryItemScreen = withDietBase(AddPantryItemView);
