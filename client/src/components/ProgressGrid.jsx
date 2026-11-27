// src/components/ProgressGrid.jsx
// A grid of words or kanji, each cell colored by how well the user knows it.
//
// items: [{ key, label, level, title, to? }]
//   label   the word or kanji shown in the cell
//   level   0-5, picks the background color; 0 means unseen and gets no color (just a dashed outline)
//   title   tooltip text (optional)
//   to      optional router target; when variant is "kanji", defaults to /progress/kanji/:character
// variant:  "word" (wider cells) or "kanji" (small squares, linked to KanjiDetailPage)
// onSelect: optional. When given (and no link target applies), cells become buttons that call onSelect(item).
import { Link, useLocation } from "react-router";
import { levelColor, levelName, levelTextColor } from "../lib/levels";
import "../styles/levels.css";
import "../styles/components/ProgressGrid.css";

export default function ProgressGrid({ items, variant = "word", onSelect, label }) {
  const { search } = useLocation();

  return (
    <ul className={`pgrid pgrid--${variant}`} aria-label={label}>
      {items.map((item) => {
        const to =
          item.to ??
          (variant === "kanji" ? { pathname: `/progress/kanji/${encodeURIComponent(item.label)}`, search } : null);
        const common = {
          className: "pgrid__cell",
          style: { "--cell-bg": levelColor(item.level), "--cell-fg": levelTextColor(item.level) },
          "data-level": item.level,
          title: item.title,
        };
        const content = (
          <>
            <span className="pgrid__text" lang="ja">
              {item.label}
            </span>
            {/* Color alone can't carry the level, so say it for screen readers too. */}
            <span className="pgrid__sr">, {levelName(item.level)}</span>
          </>
        );

        return (
          <li key={item.key} className="pgrid__item">
            {to ? (
              <Link to={to} {...common}>
                {content}
              </Link>
            ) : onSelect ? (
              <button type="button" {...common} onClick={() => onSelect(item)}>
                {content}
              </button>
            ) : (
              <div {...common}>{content}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
