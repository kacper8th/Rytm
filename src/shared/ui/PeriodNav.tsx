import type { ReactNode } from "react";
import "./PeriodNav.css";

type PeriodNavProps = {
  /** Step of the arrows; sets the Polish labels and the label width. */
  unit: "week" | "day";
  /** Shown period, e.g. weekLabel(weekStart). */
  label: ReactNode;
  onPrevious: () => void;
  onNext: () => void;
  /** Blocks the next arrow, e.g. on a screen that does not show the future. */
  nextDisabled?: boolean;
  /** Blocks the whole navigation, e.g. while a save of the shown period runs. */
  disabled?: boolean;
  /** Back to the current period; omit while it is shown, so the button is hidden. */
  onReset?: () => void;
};

const TEXTS = {
  week: { nav: "Tydzień", previous: "Poprzedni tydzień", next: "Następny tydzień", reset: "Ten tydzień" },
  day: { nav: "Dzień", previous: "Poprzedni dzień", next: "Następny dzień", reset: "Dziś" },
};

/** Navigation by week or day: ‹ arrow, label, › arrow, and a button back to the current period. */
export function PeriodNav({ unit, label, onPrevious, onNext, nextDisabled, disabled, onReset }: PeriodNavProps) {
  const texts = TEXTS[unit];
  return (
    <nav className={"period-nav is-" + unit} aria-label={texts.nav}>
      <button
        type="button"
        className="button period-nav-arrow"
        onClick={onPrevious}
        disabled={disabled}
        aria-label={texts.previous}
      >
        ‹
      </button>
      <span className="period-nav-label">{label}</span>
      <button
        type="button"
        className="button period-nav-arrow"
        onClick={onNext}
        disabled={disabled || nextDisabled}
        aria-label={texts.next}
      >
        ›
      </button>
      {onReset && (
        <button type="button" className="button" onClick={onReset} disabled={disabled}>
          {texts.reset}
        </button>
      )}
    </nav>
  );
}
