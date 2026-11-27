// src/lib/sets.js
// Canonical display order for built-in JLPT sets so N5 -> N1 -> Other always appear in order
// regardless of row insertion IDs, followed by custom sets by id.
export const SYSTEM_SETS = [
  { jlpt: 5, name: 'JLPT N5 (easiest)', description: 'Common words whose hardest kanji is JLPT N5' },
  { jlpt: 4, name: 'JLPT N4', description: 'Common words whose hardest kanji is JLPT N4' },
  { jlpt: 3, name: 'JLPT N3', description: 'Common words whose hardest kanji is JLPT N3' },
  { jlpt: 2, name: 'JLPT N2', description: 'Common words whose hardest kanji is JLPT N2' },
  { jlpt: 1, name: 'JLPT N1 (hardest)', description: 'Common words whose hardest kanji is JLPT N1' },
  { jlpt: null, name: 'Other jōyō kanji', description: 'Common words using jōyō kanji that have no JLPT level' },
];

export const SET_ORDER_SQL = `s.kind,
  CASE s.name
    WHEN 'JLPT N5 (easiest)' THEN 1
    WHEN 'JLPT N4' THEN 2
    WHEN 'JLPT N3' THEN 3
    WHEN 'JLPT N2' THEN 4
    WHEN 'JLPT N1 (hardest)' THEN 5
    WHEN 'Other jōyō kanji' THEN 6
    ELSE 99
  END,
  s.id`;
