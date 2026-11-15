// src/components/SortControl.jsx
// The "Sort" drop-down above a progress grid. `value` and `onChange` use the ids from lib/sorting.js.
import { useId } from "react";
import { SORTS } from "../lib/sorting";
import "../styles/components/SortControl.css";

export default function SortControl({ value, onChange }) {
  const id = useId();
  return (
    <div className="sortctl">
      <label htmlFor={id}>Sort</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
        {SORTS.map((s) => (
          <option key={s.id} value={s.id}>
            {s.label}
          </option>
        ))}
      </select>
    </div>
  );
}
