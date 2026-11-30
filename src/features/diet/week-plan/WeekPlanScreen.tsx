import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useAction, useLoad } from "../../../shared/load-state";
import { ActionStatus, RetryError } from "../../../shared/ui/StatusMessages";
import { number } from "../meals/MealDetails";
import {
  getMealPlanVariants,
  itemsTotals,
  planTotals,
  TARGET_TOLERANCE,
  type MealPlan,
} from "../meal-plans/meal-plans";
import { PlanCardSummary, PlanItems } from "../meal-plans/PlanItems";
import {
  currentWeekStart,
  dayDate,
  dayLabel,
  DAYS_IN_WEEK,
  shiftWeek,
  todayIn,
  toIsoDate,
  weekFromParam,
  weekLabel,
} from "../../../shared/dates";
import { PeriodNav } from "../../../shared/ui/PeriodNav";
import {
  clearDay,
  clearWeek,
  copyWeek,
  getWeekPlan,
  listWeeks,
  saveDay,
  sourceLabel,
  variantOf,
  type WeekPlan,
  type WeekPlanDay,
  type WeekPlanSource,
} from "./week-plan";
import { DietRow } from "../DietRow";
import "./WeekPlanScreen.css";
import "../DietList.css";

export function WeekPlanScreen() {
  // The shown week lives in the URL (?week=), so returning from Week statistics opens the same week.
  const [params, setParams] = useSearchParams();
  const weekStart = weekFromParam(params.get("week"));
  const [openDay, setOpenDay] = useState<number | null>(null);
  const [pickingDay, setPickingDay] = useState<number | null>(null);
  const [copying, setCopying] = useState(false);

  const { load, reload, setData } = useLoad(() => getWeekPlan(weekStart), [weekStart]);
  const { action, run, dismiss, busy } = useAction();

  function goToWeek(week: string) {
    setParams({ week }, { replace: true });
    setOpenDay(null);
    setPickingDay(null);
    setCopying(false);
    dismiss();
  }

  /** Puts the saved day into the loaded week (null = day cleared). */
  function replaceDay(day: number, saved: WeekPlanDay | null) {
    setData((plan) => {
      const days = plan.days.filter((d) => d.day !== day);
      if (saved) days.push(saved);
      days.sort((a, b) => a.day - b.day);
      return { ...plan, days };
    });
  }

  function startPicking(day: number) {
    setPickingDay(day);
    dismiss();
    window.scrollTo({ top: 0 });
  }

  function pick(day: number, plan: MealPlan) {
    run(async () => {
      const saved = await saveDay(weekStart, day, plan.items, { planId: plan.id });
      replaceDay(day, saved);
      setPickingDay(null);
      setOpenDay(day);
    });
  }

  function clear(day: number) {
    run(async () => {
      await clearDay(weekStart, day);
      replaceDay(day, null);
      setOpenDay(null);
    });
  }

  function startCopying() {
    setCopying(true);
    dismiss();
    window.scrollTo({ top: 0 });
  }

  /** The shown week becomes an exact copy of `from`; asks first when the week already has days. */
  function copyFrom(from: string, plannedDays: number) {
    const question =
      `Ten tydzień (${weekLabel(weekStart)}) ma już zaplanowane dni: ${plannedDays}. ` +
      `Zastąpić je planem z tygodnia ${weekLabel(from)}?`;
    if (plannedDays > 0 && !window.confirm(question)) return;
    run(async () => {
      const plan = await copyWeek(weekStart, from);
      setData(() => plan);
      setCopying(false);
      setOpenDay(null);
    });
  }

  function clearAll(plannedDays: number) {
    if (!window.confirm(`Wyczyścić cały tydzień ${weekLabel(weekStart)}? Zaplanowane dni: ${plannedDays}.`)) return;
    run(async () => {
      await clearWeek(weekStart);
      setData((plan) => ({ ...plan, days: [] }));
      setOpenDay(null);
    });
  }

  const isCurrentWeek = weekStart === currentWeekStart();

  return (
    <div className="week-plan page-wide">
      <header className="screen-header">
        <Link to="/diet" className="screen-back">
          ← Dieta
        </Link>
        <h1 className="screen-title">Plan tygodnia</h1>
      </header>

      <PeriodNav
        unit="week"
        label={weekLabel(weekStart)}
        onPrevious={() => goToWeek(shiftWeek(weekStart, -1))}
        onNext={() => goToWeek(shiftWeek(weekStart, 1))}
        onReset={isCurrentWeek ? undefined : () => goToWeek(currentWeekStart())}
        disabled={busy}
      />

      <ActionStatus action={action} errorText="Nie udało się zapisać." onDismiss={dismiss} />

      {load.status === "loading" && <p className="screen-empty">Ładowanie…</p>}

      {load.status === "error" && <RetryError text="Nie udało się wczytać planu." message={load.message} onRetry={reload} />}

      {load.status === "ready" &&
        (copying ? (
          <WeekCopyPicker
            weekStart={weekStart}
            busy={busy}
            onPick={(from) => copyFrom(from, load.data.days.length)}
            onCancel={() => {
              setCopying(false);
              dismiss();
            }}
          />
        ) : pickingDay !== null ? (
          <PlanPicker
            title={dayLabel(weekStart, pickingDay)}
            current={load.data.days.find((d) => d.day === pickingDay)?.source ?? null}
            busy={busy}
            onPick={(plan) => pick(pickingDay, plan)}
            onCancel={() => {
              setPickingDay(null);
              dismiss();
            }}
          />
        ) : (
          <WeekDays
            weekStart={weekStart}
            plan={load.data}
            openDay={openDay}
            busy={busy}
            onToggle={(day) => setOpenDay(openDay === day ? null : day)}
            onPick={startPicking}
            onClear={clear}
            onCopyWeek={startCopying}
            onClearWeek={() => clearAll(load.data.days.length)}
          />
        ))}
    </div>
  );
}

type WeekDaysProps = {
  weekStart: string;
  plan: WeekPlan;
  openDay: number | null;
  busy: boolean;
  onToggle: (day: number) => void;
  onPick: (day: number) => void;
  onClear: (day: number) => void;
  onCopyWeek: () => void;
  onClearWeek: () => void;
};

/** The 7 day cards; a planned day expands (phone) or opens in the panel (PC). */
function WeekDays({ weekStart, plan, openDay, busy, onToggle, onPick, onClear, onCopyWeek, onClearWeek }: WeekDaysProps) {
  const byDay = new Map(plan.days.map((d) => [d.day, d]));
  const today = todayIn(weekStart);
  const open = openDay !== null ? byDay.get(openDay) : undefined;

  const details = (saved: WeekPlanDay) => (
    <>
      <div className="actions">
        <button type="button" className="button" disabled={busy} onClick={() => onPick(saved.day)}>
          Zmień jadłospis
        </button>
        <button type="button" className="button" disabled={busy} onClick={() => onClear(saved.day)}>
          Wyczyść dzień
        </button>
      </div>
      <PlanItems key={`${weekStart}-${saved.day}-${saved.updatedAt}`} items={saved.items} />
    </>
  );

  return (
    <>
      <div className="actions week-week-actions">
        <button type="button" className="button" disabled={busy} onClick={onCopyWeek}>
          Skopiuj z innego tygodnia…
        </button>
        <button type="button" className="button" disabled={busy || plan.days.length === 0} onClick={onClearWeek}>
          Wyczyść tydzień
        </button>
      </div>
      <div className="week-planned">
        <p className="diet-target">
          Zaplanowane: {plan.days.length}/{DAYS_IN_WEEK} dni
        </p>
        {plan.days.length > 0 ? (
          <>
            <Link to={`/diet/week-plan/statistics?week=${weekStart}`} className="button">
              Pokaż statystyki
            </Link>
            <Link
              to={`/diet/shopping-lists/new?from=${weekStart}&to=${toIsoDate(dayDate(weekStart, DAYS_IN_WEEK - 1))}`}
              className="button"
            >
              Lista zakupów
            </Link>
          </>
        ) : (
          <>
            <button type="button" className="button" disabled>
              Pokaż statystyki
            </button>
            <button type="button" className="button" disabled>
              Lista zakupów
            </button>
          </>
        )}
      </div>

      <div className="diet-layout">
        <ul className="diet-rows">
          {Array.from({ length: DAYS_IN_WEEK }, (_, day) => {
            const saved = byDay.get(day);
            const isToday = day === today;
            const label = (
              <>
                {dayLabel(weekStart, day)}
                {isToday && <span className="week-today">dziś</span>}
              </>
            );

            if (!saved) {
              return (
                <li key={day} className={"diet-row week-day" + (isToday ? " is-today" : "")}>
                  <div className="week-empty-day">
                    <span className="diet-row-name">
                      {label}
                      <span className="diet-unit"> - brak planu</span>
                    </span>
                    <button type="button" className="button" disabled={busy} onClick={() => onPick(day)}>
                      Wybierz
                    </button>
                  </div>
                </li>
              );
            }

            const isOpen = openDay === day;
            const source = sourceLabel(saved.source);
            return (
              <DietRow
                key={day}
                className={"week-day" + (isToday ? " is-today" : "")}
                open={isOpen}
                onToggle={() => onToggle(day)}
                summary={
                  <PlanCardSummary
                    title={
                      <>
                        {label}
                        {source && <span className="week-source">{source}</span>}
                      </>
                    }
                    totals={itemsTotals(saved.items)}
                    targetKcal={variantOf(saved.source)?.targetKcal}
                  />
                }
              >
                {/* phone: details under the card */}
                {details(saved)}
              </DietRow>
            );
          })}
        </ul>

        {/* PC: details of the selected day next to the list */}
        <aside className="diet-panel">
          {open ? (
            <div className="diet-details">
              <h2 className="diet-panel-title">{dayLabel(weekStart, open.day)}</h2>
              {details(open)}
            </div>
          ) : (
            <p className="diet-panel-empty">Wybierz dzień z listy.</p>
          )}
        </aside>
      </div>
    </>
  );
}

type PlanPickerProps = {
  title: string;
  /** Source of the day being changed — its variant is preselected and its plan marked. */
  current: WeekPlanSource | null;
  busy: boolean;
  onPick: (plan: MealPlan) => void;
  onCancel: () => void;
};

/**
 * Meal plan list for one day. Tapping a plan only opens it (phone: under the card, PC: panel);
 * the day is saved with "Wybierz ten jadłospis" in the opened plan.
 */
function PlanPicker({ title, current, busy, onPick, onCancel }: PlanPickerProps) {
  const variants = getMealPlanVariants();
  const [variantId, setVariantId] = useState(variantOf(current)?.id ?? variants[0]?.id ?? "");
  const [openId, setOpenId] = useState<string | null>(current?.planId ?? null);
  const variant = variants.find((v) => v.id === variantId) ?? variants[0];
  const totals = useMemo(
    () => new Map((variant?.plans ?? []).map((plan) => [plan.id, planTotals(plan)])),
    [variant],
  );

  const isCurrent = (plan: MealPlan) => current?.planId === plan.id;
  const openPlan = variant?.plans.find((plan) => plan.id === openId) ?? null;

  const details = (plan: MealPlan) => (
    <>
      <div className="actions">
        {isCurrent(plan) ? (
          <span className="week-current">Obecnie wybrany</span>
        ) : (
          <button type="button" className="button is-primary" disabled={busy} onClick={() => onPick(plan)}>
            Wybierz ten jadłospis
          </button>
        )}
      </div>
      <PlanItems key={plan.id} items={plan.items} />
    </>
  );

  return (
    <section className="week-picker is-wide">
      <div className="week-picker-header">
        <h2 className="diet-panel-title">Wybierz jadłospis - {title}</h2>
        <button type="button" className="button" onClick={onCancel}>
          Anuluj
        </button>
      </div>

      {!variant ? (
        <p className="screen-empty">Brak jadłospisów.</p>
      ) : (
        <>
          <div className="diet-sort">
            <label className="diet-sort-label" htmlFor="week-plan-variant">
              Wariant
            </label>
            <select
              id="week-plan-variant"
              className="diet-select"
              value={variant.id}
              onChange={(e) => {
                setVariantId(e.target.value);
                setOpenId(null);
              }}
            >
              {variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </div>
          <p className="diet-target">
            Cel: {number.format(variant.targetKcal)} kcal · wyróżnione: poza ±{TARGET_TOLERANCE * 100}%
          </p>

          <div className="diet-layout">
            <ul className="diet-rows">
              {variant.plans.map((plan) => {
                const isOpen = openId === plan.id;
                return (
                  <DietRow
                    key={plan.id}
                    open={isOpen}
                    onToggle={() => setOpenId(isOpen ? null : plan.id)}
                    summary={
                      <PlanCardSummary
                        title={
                          <>
                            {plan.name}
                            {isCurrent(plan) && <span className="week-source">obecnie wybrany</span>}
                          </>
                        }
                        totals={totals.get(plan.id)!}
                        targetKcal={variant.targetKcal}
                      />
                    }
                  >
                    {/* phone: details under the card */}
                    {details(plan)}
                  </DietRow>
                );
              })}
            </ul>

            {/* PC: details of the opened plan next to the list */}
            <aside className="diet-panel">
              {openPlan ? (
                <div className="diet-details">
                  <h2 className="diet-panel-title">{openPlan.name}</h2>
                  {details(openPlan)}
                </div>
              ) : (
                <p className="diet-panel-empty">Kliknij jadłospis, żeby zobaczyć, co zawiera.</p>
              )}
            </aside>
          </div>
        </>
      )}
    </section>
  );
}

type WeekCopyPickerProps = {
  /** The week that receives the copy — left out of the list. */
  weekStart: string;
  busy: boolean;
  onPick: (from: string) => void;
  onCancel: () => void;
};

/** List of weeks with saved days; tapping one copies it into the shown week. */
function WeekCopyPicker({ weekStart, busy, onPick, onCancel }: WeekCopyPickerProps) {

  const { load: weeks, reload } = useLoad(async () => (await listWeeks()).filter((w) => w.weekStart !== weekStart), [weekStart]);

  return (
    <section className="week-picker">
      <div className="week-picker-header">
        <h2 className="diet-panel-title">Skopiuj do {weekLabel(weekStart)} z tygodnia:</h2>
        <button type="button" className="button" onClick={onCancel}>
          Anuluj
        </button>
      </div>

      {weeks.status === "loading" && <p className="screen-empty">Ładowanie…</p>}

      {weeks.status === "error" && <RetryError text="Nie udało się wczytać tygodni." message={weeks.message} onRetry={reload} />}

      {weeks.status === "ready" &&
        (weeks.data.length === 0 ? (
          <p className="screen-empty">Brak innych zaplanowanych tygodni.</p>
        ) : (
          <ul className="diet-rows week-picker-list">
            {weeks.data.map((week) => (
              <li key={week.weekStart} className="diet-row">
                <button
                  type="button"
                  className="diet-row-summary"
                  disabled={busy}
                  onClick={() => onPick(week.weekStart)}
                >
                  <span className="diet-row-name">{weekLabel(week.weekStart)}</span>
                  <span className="diet-row-macros">
                    Zaplanowane: {week.days}/{DAYS_IN_WEEK} dni
                  </span>
                </button>
              </li>
            ))}
          </ul>
        ))}
    </section>
  );
}
