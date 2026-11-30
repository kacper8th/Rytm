import "./CheckList.css";

type CheckListProps<Id extends string> = {
  /** Legend above the ticks (Polish). */
  legend: string;
  /** Ticks in the order shown; `name` is the label. */
  items: readonly { id: Id; name: string }[];
  checked: readonly Id[];
  /** Ids that cannot be ticked here, e.g. those ticked in the other list of a pair; shown greyed out. */
  blocked?: readonly Id[];
  /** The ticked ids, always in the order of `items`. */
  onChange: (checked: Id[]) => void;
};

/** A fieldset of ticks that wrap in rows; each tick is at least 44 px high. */
export function CheckList<Id extends string>({ legend, items, checked, blocked = [], onChange }: CheckListProps<Id>) {
  function toggle(id: Id, on: boolean) {
    onChange(items.map((item) => item.id).filter((itemId) => (itemId === id ? on : checked.includes(itemId))));
  }

  return (
    <fieldset className="field">
      <legend>{legend}</legend>
      <div className="check-list">
        {items.map((item) => (
          <label key={item.id} className="check-list-item">
            <input
              type="checkbox"
              checked={checked.includes(item.id)}
              disabled={blocked.includes(item.id)}
              onChange={(e) => toggle(item.id, e.target.checked)}
            />
            {item.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
