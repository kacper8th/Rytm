import { addDays, daysBetween, fromIsoDate, toIsoDate, weekStartOf } from "./dates";

/**
 * Repeat rules — shared by modules whose items repeat on a schedule (recurring tasks, habit goals).
 * Occurrences are computed from the rule, never stored. Dates are YYYY-MM-DD; days of the week 0 = Monday … 6 = Sunday.
 */

/** days = every N days · weekly = chosen weekdays every N weeks · month_day = day 1–28 · month_weekday = n-th weekday. */
export type RepeatType = "days" | "weekly" | "month_day" | "month_weekday";

export type RepeatRule = {
  repeatType: RepeatType;
  /** YYYY-MM-DD — no occurrence before it; also the start of the "every N days / weeks" count. */
  startDate: string;
  /** Every N days (days) or every N weeks (weekly); 1 for the monthly types. */
  interval: number;
  /** weekly: days 0 = Monday … 6 = Sunday. */
  weekdays: number[];
  /** month_day: 1–28. */
  monthDay: number | null;
  /** month_weekday: 1–4, -1 = last. */
  weekOfMonth: number | null;
  /** month_weekday: 0 = Monday … 6 = Sunday. */
  weekday: number | null;
};

const WEEKDAY_SHORT = ["pn", "wt", "śr", "czw", "pt", "sob", "nd"];
const WEEKDAY_ACCUSATIVE = ["poniedziałek", "wtorek", "środę", "czwartek", "piątek", "sobotę", "niedzielę"];
/** Days whose Polish name is feminine (Wednesday, Saturday, Sunday) — they take the feminine form of "last". */
const FEMININE_DAYS = new Set([2, 5, 6]);

const weekdayOf = (date: Date) => (date.getDay() + 6) % 7;

/** Whether the rule has an occurrence on `date` (start date included). */
export function occursOn(rule: RepeatRule, date: string): boolean {
  if (date < rule.startDate) return false;
  const d = fromIsoDate(date);
  switch (rule.repeatType) {
    case "days":
      return daysBetween(rule.startDate, date) % rule.interval === 0;
    case "weekly": {
      if (!rule.weekdays.includes(weekdayOf(d))) return false;
      const weeks = daysBetween(weekStartOf(fromIsoDate(rule.startDate)), weekStartOf(d)) / 7;
      return weeks % rule.interval === 0;
    }
    case "month_day":
      return d.getDate() === rule.monthDay;
    case "month_weekday": {
      if (weekdayOf(d) !== rule.weekday) return false;
      if (rule.weekOfMonth === -1) {
        const daysInMonth = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
        return d.getDate() + 7 > daysInMonth;
      }
      return Math.ceil(d.getDate() / 7) === rule.weekOfMonth;
    }
  }
}

/** The month_day / month_weekday occurrence in the given month (0 = January; higher numbers roll into the next years). */
function monthOccurrence(rule: RepeatRule, year: number, month: number): string | null {
  if (rule.repeatType === "month_day") {
    return rule.monthDay === null ? null : toIsoDate(new Date(year, month, rule.monthDay));
  }
  if (rule.weekday === null || rule.weekOfMonth === null) return null;
  if (rule.weekOfMonth === -1) {
    const last = new Date(year, month + 1, 0);
    return toIsoDate(new Date(year, month, last.getDate() - ((weekdayOf(last) - rule.weekday + 7) % 7)));
  }
  const first = new Date(year, month, 1);
  const firstMatch = 1 + ((rule.weekday - weekdayOf(first) + 7) % 7);
  return toIsoDate(new Date(year, month, firstMatch + 7 * (rule.weekOfMonth - 1)));
}

/**
 * Occurrence dates from `from` to `to` (both included), oldest first.
 * Steps from one occurrence to the next, so the work grows with the number of occurrences, not of days.
 */
export function occurrencesBetween(rule: RepeatRule, from: string, to: string): string[] {
  const start = from < rule.startDate ? rule.startDate : from;
  const dates: string[] = [];
  if (start > to) return dates;
  switch (rule.repeatType) {
    case "days": {
      if (rule.interval < 1) return dates;
      const offset = daysBetween(rule.startDate, start) % rule.interval;
      for (let date = offset === 0 ? start : addDays(start, rule.interval - offset); date <= to; date = addDays(date, rule.interval)) {
        dates.push(date);
      }
      return dates;
    }
    case "weekly": {
      if (rule.interval < 1 || rule.weekdays.length === 0) return dates;
      const weekdays = [...new Set(rule.weekdays)].sort((a, b) => a - b);
      const ruleWeek = weekStartOf(fromIsoDate(rule.startDate));
      const firstWeek = weekStartOf(fromIsoDate(start));
      const skip = (rule.interval - ((daysBetween(ruleWeek, firstWeek) / 7) % rule.interval)) % rule.interval;
      for (let week = addDays(firstWeek, 7 * skip); week <= to; week = addDays(week, 7 * rule.interval)) {
        for (const day of weekdays) {
          const date = addDays(week, day);
          if (date >= start && date <= to) dates.push(date);
        }
      }
      return dates;
    }
    case "month_day":
    case "month_weekday": {
      const first = fromIsoDate(start);
      const last = fromIsoDate(to);
      const months = (last.getFullYear() - first.getFullYear()) * 12 + last.getMonth() - first.getMonth();
      for (let i = 0; i <= months; i++) {
        // Month numbers above 11 roll over into the next years (Date handles it).
        const date = monthOccurrence(rule, first.getFullYear(), first.getMonth() + i);
        // occursOn drops a day that rolled over into the next month.
        if (date !== null && date >= start && date <= to && occursOn(rule, date)) dates.push(date);
      }
      return dates;
    }
  }
}

/** Occurrences before `today` that are not in `done`, oldest first. */
export function overdueDates(rule: RepeatRule, done: ReadonlySet<string>, today: string): string[] {
  return occurrencesBetween(rule, rule.startDate, addDays(today, -1)).filter((date) => !done.has(date));
}

/** The repeat rule as a short Polish label for the interface: the interval, the chosen days or the day of the month. */
export function ruleLabel(rule: RepeatRule): string {
  switch (rule.repeatType) {
    case "days":
      return rule.interval === 1 ? "codziennie" : `co ${rule.interval} dni`;
    case "weekly": {
      const days = rule.weekdays.map((d) => WEEKDAY_SHORT[d]).join(", ");
      return rule.interval === 1 ? `${days} · co tydzień` : `${days} · co ${rule.interval} tyg.`;
    }
    case "month_day":
      return `${rule.monthDay}. dnia miesiąca`;
    case "month_weekday": {
      const day = rule.weekday ?? 0;
      const which = rule.weekOfMonth === -1 ? (FEMININE_DAYS.has(day) ? "ostatnią" : "ostatni") : `${rule.weekOfMonth}.`;
      return `w ${which} ${WEEKDAY_ACCUSATIVE[day]} miesiąca`;
    }
  }
}

/** For forms: weekday names (0 = Monday). */
export const WEEKDAY_NAMES = ["Poniedziałek", "Wtorek", "Środa", "Czwartek", "Piątek", "Sobota", "Niedziela"];
export const WEEKDAY_SHORT_NAMES = WEEKDAY_SHORT;
