import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router";
import { MACROS_ON_CARD, MealDetails, nutrientShort, number } from "./MealDetails";
import {
  deleteMeal,
  getMeals,
  mealIngredients,
  mealTotals,
  plansUsingMeal,
  type GainMacro,
  type GainSteps,
  type Meal,
} from "./meals";
import { MealForm } from "./MealForm";
import type { MealsLocationState } from "./NewMealScreen";
import { matchesWords } from "../../../shared/text";
import { exportMeals } from "./meals-export";
import { downloadFile } from "../../../shared/csv";
import { toIsoDate } from "../../../shared/dates";
import { ExportButton } from "../../../shared/ui/ExportButton";
import { useImport } from "../../../shared/ui/ImportButton";
import { checkMealsFile } from "./meals-import";
import { DietRow } from "../DietRow";
import "./MealsScreen.css";
import "../DietList.css";

type SortKey = "name" | "kcal" | "protein" | "fat" | "carbs";
type Sort = { key: SortKey; descending: boolean };

/** Deleting the opened meal; on error the details stay open with the message. */
type Deleting = { status: "idle" } | { status: "saving" } | { status: "error"; message: string };

const collator = new Intl.Collator("pl");

const SORT_OPTIONS: { key: SortKey; label: string }[] = [
  { key: "name", label: "Nazwa" },
  { key: "kcal", label: "Kalorie (kcal)" },
  { key: "protein", label: "Białko (g)" },
  { key: "fat", label: "Tłuszcz (g)" },
  { key: "carbs", label: "Węglowodany (g)" },
];

export function MealsScreen() {
  const csvImport = useImport("meals", checkMealsFile);
  const [sort, setSort] = useState<Sort>({ key: "name", descending: false });
  const location = useLocation();
  // a meal just added on the New meal screen opens on return
  const [openId, setOpenId] = useState<string | null>(() => (location.state as MealsLocationState | null)?.openId ?? null);
  const rowsRef = useRef<HTMLUListElement>(null);

  // the meal opened on return may be far down the list: bring its card into view once (first render only)
  useEffect(() => {
    if ((location.state as MealsLocationState | null)?.openId) {
      rowsRef.current?.querySelector(".diet-row.is-open")?.scrollIntoView({ block: "start" });
    }
  }, []);
  const [query, setQuery] = useState("");
  /** Gain steps chosen per meal — only a preview, nothing is saved. */
  const [steps, setSteps] = useState<Record<string, GainSteps>>({});
  const [editing, setEditing] = useState(false);
  const [deleting, setDeleting] = useState<Deleting>({ status: "idle" });

  const allMeals = getMeals();
  /** Totals of the base meal (no gain), used on the list and for sorting. */
  const baseTotals = useMemo(
    () => new Map(allMeals.map((meal) => [meal.id, mealTotals(mealIngredients(meal))])),
    [allMeals],
  );

  const meals = useMemo(() => {
    const direction = sort.descending ? -1 : 1;
    return allMeals
      .filter((meal) => matchesWords(meal.name, query))
      .sort((a, b) => {
        if (sort.key === "name") return collator.compare(a.name, b.name) * direction;
        const diff = baseTotals.get(a.id)![sort.key] - baseTotals.get(b.id)![sort.key];
        return diff !== 0 ? diff * direction : collator.compare(a.name, b.name);
      });
  }, [allMeals, baseTotals, query, sort]);

  const openMeal = allMeals.find((meal) => meal.id === openId) ?? null;

  /** Opens a meal (or none); closes the edit form without saving. */
  function open(mealId: string | null) {
    setOpenId(mealId);
    setEditing(false);
    setDeleting({ status: "idle" });
  }

  async function removeMeal(meal: Meal) {
    const plans = plansUsingMeal(meal.id);
    if (plans.length > 0) {
      const names = plans.map((name) => `„${name}”`).join(", ");
      setDeleting({ status: "error", message: `Danie jest w jadłospisach: ${names}. Najpierw usuń je stamtąd.` });
      return;
    }
    if (!window.confirm(`Usunąć danie „${meal.name}”? Nie da się tego cofnąć w aplikacji.`)) return;
    setDeleting({ status: "saving" });
    try {
      await deleteMeal(meal.id);
      open(null);
    } catch (error) {
      setDeleting({ status: "error", message: `Nie udało się usunąć. ${(error as Error).message}` });
    }
  }

  const busyDeleting = deleting.status === "saving";

  /** Details of the opened meal: buttons and the details, or the edit form instead of them. */
  const details = (meal: Meal) =>
    editing ? (
      <MealForm key={meal.id} meal={meal} onSaved={(saved) => {
            // the preview steps may no longer fit the new gains, so the preview starts again from 0
            setSteps(({ [saved.id]: _, ...rest }) => rest);
            setEditing(false);
          }} onCancel={() => setEditing(false)} />
    ) : (
      <>
        <div className="actions meals-actions">
          <button type="button" className="button" disabled={busyDeleting} onClick={() => setEditing(true)}>
            Edytuj
          </button>
          <button type="button" className="button" disabled={busyDeleting} onClick={() => void removeMeal(meal)}>
            {busyDeleting ? "Usuwanie…" : "Usuń danie"}
          </button>
        </div>
        {deleting.status === "error" && (
          <p className="status is-error" role="alert">
            {deleting.message}
          </p>
        )}
        <MealDetails
          meal={meal}
          steps={steps[meal.id] ?? {}}
          onStep={(key, change) => changeStep(meal.id, key, change)}
        />
      </>
    );

  /** Steps stay within 0…max, even when clicks come faster than the buttons get disabled. */
  function changeStep(mealId: string, key: GainMacro, change: number) {
    const max = allMeals.find((meal) => meal.id === mealId)?.gains[key]?.max ?? 0;
    setSteps((current) => {
      const count = Math.min(Math.max((current[mealId]?.[key] ?? 0) + change, 0), max);
      return { ...current, [mealId]: { ...current[mealId], [key]: count } };
    });
  }

  return (
    <div className="meals page-wide">
      <header className="screen-header">
        <Link to="/diet" className="screen-back">
          ← Dieta
        </Link>
        <h1 className="screen-title">Dania</h1>
        <p className="screen-count">
          {query ? `${meals.length} z ${allMeals.length}` : allMeals.length} dań
        </p>
        <ExportButton onExport={() => downloadFile(`posilki-${toIsoDate(new Date())}.csv`, exportMeals())} />
        {csvImport.button}
        <Link to="/diet/meals/new" className="button is-primary">
          Nowe danie
        </Link>
      </header>
      {csvImport.panel}

      <input
        type="search"
        className="diet-search"
        placeholder="Szukaj dania…"
        aria-label="Szukaj dań"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />

      <div className="diet-sort">
        <label className="diet-sort-label" htmlFor="meals-sort-key">
          Sortuj według
        </label>
        <select
          id="meals-sort-key"
          className="diet-select"
          value={sort.key}
          onChange={(e) => {
            const key = e.target.value as SortKey;
            // Name ascending, nutrients descending (highest first).
            setSort({ key, descending: key !== "name" });
          }}
        >
          {SORT_OPTIONS.map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="diet-sort-direction"
          onClick={() => setSort((s) => ({ ...s, descending: !s.descending }))}
          aria-label={sort.descending ? "Malejąco" : "Rosnąco"}
        >
          {sort.descending ? "↓" : "↑"}
        </button>
      </div>

      <div className="diet-layout">
        <ul className="diet-rows" ref={rowsRef}>
          {meals.map((meal) => {
            const isOpen = openId === meal.id;
            const totals = baseTotals.get(meal.id)!;
            return (
              <DietRow
                key={meal.id}
                open={isOpen}
                onToggle={() => open(isOpen ? null : meal.id)}
                summary={
                  <>
                    <span className="meals-item-main">
                      <span className="diet-row-name">{meal.name}</span>
                      <Tags meal={meal} />
                    </span>
                    <span className={"diet-row-kcal" + (sort.key === "kcal" ? " is-sorted" : "")}>
                      {number.format(totals.kcal)}
                      <span className="diet-unit"> kcal</span>
                    </span>
                    <span className="diet-row-macros">
                      {MACROS_ON_CARD.map((key) => (
                        <span key={key} className={sort.key === key ? "is-sorted" : undefined}>
                          {nutrientShort(key)} {number.format(totals[key])} g
                        </span>
                      ))}
                    </span>
                  </>
                }
              >
                {/* phone: details under the card */}
                {details(meal)}
              </DietRow>
            );
          })}
        </ul>

        {/* PC: details of the selected meal next to the list */}
        <aside className="diet-panel">
          {openMeal ? (
            <div className="diet-details">
              <h2 className="diet-panel-title">{openMeal.name}</h2>
              <Tags meal={openMeal} />
              {details(openMeal)}
            </div>
          ) : (
            <p className="diet-panel-empty">Wybierz danie z listy.</p>
          )}
        </aside>
      </div>

      {meals.length === 0 && <p className="screen-empty">Brak dań dla „{query}”.</p>}
    </div>
  );
}

function Tags({ meal }: { meal: Meal }) {
  if (meal.tags.length === 0) return null;
  return (
    <span className="meals-tags">
      {meal.tags.map((tag) => (
        <span key={tag} className="meals-tag">
          {tag}
        </span>
      ))}
    </span>
  );
}
