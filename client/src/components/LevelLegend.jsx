// src/components/LevelLegend.jsx
// Every level (unseen first, then the five colors) with how many cells in the grid have each.
// `counts` is an array of 6, index = level.
import { levelColor, levelName } from "../lib/levels";
import "../styles/levels.css";
import "../styles/components/LevelLegend.css";

const number = new Intl.NumberFormat();

export default function LevelLegend({ counts }) {
  return (
    <ul className="legend" aria-label="Level colors">
      {counts.map((count, level) => (
        <li key={level} className="legend__item">
          <span className="legend__swatch" data-level={level} style={{ background: levelColor(level) }} aria-hidden="true" />
          {levelName(level)}
          <span className="legend__count">{number.format(count)}</span>
        </li>
      ))}
    </ul>
  );
}
