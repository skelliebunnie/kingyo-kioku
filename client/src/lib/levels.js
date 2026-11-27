// src/lib/levels.js
// The familiarity scale: 0 = unseen (no color), then 1 to 5 for words the user has seen, from barely
// known (dark red) to mastered (dark green). Colors live in styles/levels.css as
// --level-0 ... --level-5.
// new level color themes available to help 

export const MAX_LEVEL = 5;

export const LEVEL_NAMES = ["Unseen", "Learning", "Practicing", "Familiar", "Known", "Mastered"];

export const levelName = (level) => LEVEL_NAMES[level] ?? "";

// Value for a style prop, e.g. style={{ background: levelColor(2) }}. Level 0 is "no color".
export const levelColor = (level) => `var(--level-${level})`;

// Text color that stays readable on each level's background (defined in styles/levels.css).
export const levelTextColor = (level) => `var(--level-${level}-text)`;

// How many items sit at each level: [unseen, level 1, ... level 5].
export const countByLevel = (items) =>
  items.reduce((counts, item) => {
    counts[item.level] += 1;
    return counts;
  }, [0, 0, 0, 0, 0, 0]);

// A kanji isn't practiced on its own, so its level comes from the words that use it. GET /progress/kanji
// says how many of them are at each level (`levels`, indexed by level), how many there are in all
// (`total`) and how many the user has seen (`introduced`).
//
// Words not seen yet count as 0, so they pull a kanji down. A kanji with no seen word is level 0 (unseen,
// no color); one with any seen word is at least level 1. `known` is the exact average (0 to 5), handy for
// sorting; `level` is that rounded to a whole level.
export function kanjiLevel({ levels, total, introduced }) {
  if (!introduced || !total) return { level: 0, known: 0 };
  let sum = 0;
  for (let level = 1; level <= MAX_LEVEL; level++) sum += level * (levels?.[level] ?? 0);
  const known = sum / total;
  return { level: Math.min(MAX_LEVEL, Math.max(1, Math.round(known))), known };
}
