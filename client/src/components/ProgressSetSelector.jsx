// src/components/SetSelector.jsx
// Pick which word list to look at. Each option shows a small bar of how that list breaks down by level,
// so it doubles as a progress summary for every list.
//
//   sets        from GET /progress/sets
//   selectedId  a set id, or "all"
//   onSelect    called with a set id, or "all"
//   allowAll    adds an "All lists" option
import { useId } from "react";
import { levelColor } from "../lib/levels";
import "../styles/levels.css";
import "../styles/components/SetSelector.css";

const number = new Intl.NumberFormat();

// Counts for the bar, indexed by level: [unseen, level 1, ... level 5]. `set.levels` is indexed by level too,
// but only its entries 1 to 5 are used; the unseen count comes from `set.unseen`.
const barCounts = (set) => [set.unseen, ...set.levels.slice(1)];

function Option({ name, groupName, checked, onChange, introduced, total, counts }) {
  return (
    <label className={`setsel__option${checked ? " is-selected" : ""}`}>
      <span className="setsel__row">
        <input type="radio" name={groupName} checked={checked} onChange={onChange} />
        <span className="setsel__name">{name}</span>
      </span>
      <span className="setsel__seen">
        {number.format(introduced)} of {number.format(total)} seen
      </span>
      <span className="setsel__bar" aria-hidden="true">
        {counts.map((count, level) =>
          count > 0 ? <span key={level} style={{ flex: count, background: levelColor(level) }} /> : null
        )}
      </span>
    </label>
  );
}

export default function ProgressSetSelector({ sets, selectedId, onSelect, allowAll = false }) {
  const groupName = useId();

  const all = {
    introduced: sets.reduce((n, s) => n + s.introduced, 0),
    total: sets.reduce((n, s) => n + s.total, 0),
    counts: sets.reduce((sum, s) => sum.map((n, level) => n + barCounts(s)[level]), [0, 0, 0, 0, 0, 0]),
  };

  return (
    <fieldset className="setsel">
      <legend className="setsel__legend">Word list</legend>
      {allowAll && (
        <Option
          name="All lists"
          groupName={groupName}
          checked={selectedId === "all"}
          onChange={() => onSelect("all")}
          introduced={all.introduced}
          total={all.total}
          counts={all.counts}
        />
      )}
      {sets.map((set) => (
        <Option
          key={set.id}
          name={set.name}
          groupName={groupName}
          checked={selectedId === set.id}
          onChange={() => onSelect(set.id)}
          introduced={set.introduced}
          total={set.total}
          counts={barCounts(set)}
        />
      ))}
    </fieldset>
  );
}
