import type { ReactNode } from "react";
import { collapseOnClick } from "../../shared/ui/collapseOnClick";

type DietRowProps = {
  open: boolean;
  /** Called on a click on the header; the parent switches which row is open. */
  onToggle: () => void;
  /** Content of the header button. */
  summary: ReactNode;
  /** Extra classes of the row (`<li>`). */
  className?: string;
  /** Classes of the details under the header; default: the details of a Diet list on the phone. */
  detailsClassName?: string;
  /** A click in the details collapses the row (see collapseOnClick for when it fits). */
  collapseOnDetailsClick?: boolean;
  /** Details shown under the header while the row is open. */
  children: ReactNode;
};

/**
 * Expandable row of a Diet list (classes from DietList.css): a header button and, while open, its details under it.
 * The parent keeps which row is open, because on PC the same choice fills the details panel next to the list.
 */
export function DietRow({
  open,
  onToggle,
  summary,
  className,
  detailsClassName = "diet-details diet-details-inline",
  collapseOnDetailsClick = false,
  children,
}: DietRowProps) {
  return (
    <li className={"diet-row" + (className ? " " + className : "") + (open ? " is-open" : "")}>
      <button type="button" className="diet-row-summary" aria-expanded={open} onClick={onToggle}>
        {summary}
      </button>
      {open && (
        <div className={detailsClassName} onClick={collapseOnDetailsClick ? collapseOnClick(onToggle) : undefined}>
          {children}
        </div>
      )}
    </li>
  );
}
