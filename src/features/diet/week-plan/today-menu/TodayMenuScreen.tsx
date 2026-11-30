import { useState } from "react";
import { Link } from "react-router";
import { useLoad } from "../../../../shared/load-state";
import { RetryError } from "../../../../shared/ui/StatusMessages";
import { itemsTotals } from "../../meal-plans/meal-plans";
import { PlanCardSummary, PlanItems } from "../../meal-plans/PlanItems";
import { currentWeekStart, dayLabel, todayIn } from "../../../../shared/dates";
import { getWeekPlan, sourceLabel, variantOf, type WeekPlanDay } from "../week-plan";
import "../WeekPlanScreen.css";
import "./TodayMenuScreen.css";
import "../../DietList.css";

/** Read-only view of today's day from the week plan; the day is set when the screen opens. */
export function TodayMenuScreen() {
  const [weekStart] = useState(currentWeekStart);
  const [day] = useState(() => todayIn(weekStart)!);

  // undefined = no plan for today
  const { load, reload } = useLoad(async () => (await getWeekPlan(weekStart)).days.find((d) => d.day === day), [weekStart, day]);

  return (
    <div className="today-menu">
      <header className="screen-header">
        <Link to="/diet" className="screen-back">
          ← Dieta
        </Link>
        <h1 className="screen-title">Dzisiejsze menu</h1>
      </header>

      {load.status === "loading" && <p className="screen-empty">Ładowanie…</p>}

      {load.status === "error" && <RetryError text="Nie udało się wczytać planu." message={load.message} onRetry={reload} />}

      {load.status === "ready" &&
        (load.data ? (
          <TodayDay title={dayLabel(weekStart, day)} saved={load.data} />
        ) : (
          <div className="today-menu-empty">
            <p className="screen-empty">Na dziś nie ma planu.</p>
            <Link to="/diet/week-plan" className="button">
              Plan tygodnia
            </Link>
          </div>
        ))}
    </div>
  );
}

function TodayDay({ title, saved }: { title: string; saved: WeekPlanDay }) {
  const source = sourceLabel(saved.source);
  return (
    <>
      <div className="diet-row today-menu-card">
        <div className="diet-row-summary">
          <PlanCardSummary
            title={
              <>
                {title}
                {source && <span className="week-source">{source}</span>}
              </>
            }
            totals={itemsTotals(saved.items)}
            targetKcal={variantOf(saved.source)?.targetKcal}
          />
        </div>
      </div>
      <PlanItems items={saved.items} />
    </>
  );
}
