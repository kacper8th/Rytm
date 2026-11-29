import { PanelList } from "../../shared/ui/PanelList";
import { getMealPlanVariants } from "./meal-plans/meal-plans";
import { getMeals } from "./meals/meals";
import { getProducts } from "./products/products";

/** Main screen of Diet: one panel per sub-module, with how many records the base holds. */
export function DietScreen() {
  return (
    <div className="diet">
      <header className="screen-header">
        <h1 className="screen-title">Dieta</h1>
      </header>
      <PanelList
        panels={[
          { icon: "🍽️", label: "Pokaż dzisiejsze menu", to: "/diet/today" },
          { icon: "🥕", label: "Produkty", to: "/diet/products", count: getProducts().length },
          { icon: "🍲", label: "Dania", to: "/diet/meals", count: getMeals().length },
          {
            icon: "📅",
            label: "Jadłospisy",
            to: "/diet/meal-plans",
            count: getMealPlanVariants().reduce((sum, variant) => sum + variant.plans.length, 0),
          },
          { icon: "🗓️", label: "Plan tygodnia", to: "/diet/week-plan" },
          { icon: "🛒", label: "Lista zakupów", to: "/diet/shopping-lists" },
          { icon: "📦", label: "Magazyn", to: "/diet/pantry" },
        ]}
      />
    </div>
  );
}
