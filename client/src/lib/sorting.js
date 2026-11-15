// src/lib/sorting.js
// The sort options for the progress grids.

export const SORTS = [
  { id: "alpha", label: "Alphabetical" },
  { id: "known-asc", label: "Least known first" },
  { id: "known-desc", label: "Most known first" },
];

export const DEFAULT_SORT = "alpha";

// Japanese dictionary order. Words sort by their reading (あ, い, う, ...); kanji have no single reading in
// the data, so the browser orders the characters by their usual on-yomi reading instead.
const collator = new Intl.Collator("ja");

// Returns a sorted copy. Each item needs:
//   sortKey  what to sort alphabetically by (a word's reading, or the kanji itself)
//   label    what's shown; breaks ties between identical sort keys
//   known    a number, higher = better known (a word's level, or a kanji's average level). Unseen is 0, so
//            it comes first in "least known first" and last in "most known first".
// Items equally well known keep alphabetical order among themselves.
export function sortItems(items, sort = DEFAULT_SORT) {
  const alphabetical = (a, b) => collator.compare(a.sortKey, b.sortKey) || collator.compare(a.label, b.label);
  const sorted = [...items];
  let firstSort;
  // updated the sorting to work on level first, then on how well known to fix an issue with kanji sorting where
  // some "seen, but very low known score" kanji were showing up scattered amongst "never seen" kanji
  switch (sort) {
    case "known-asc":
      firstSort = sorted.sort((a, b) => a.level - b.level || alphabetical(a, b));
      return firstSort.sort((a, b) => a.known - b.known);
    case "known-desc":
      firstSort = sorted.sort((a, b) => b.level - a.level || alphabetical(a, b));
      return firstSort.sort((a, b) => b.known - a.known);
    default:
      return sorted.sort(alphabetical);
  }
}
