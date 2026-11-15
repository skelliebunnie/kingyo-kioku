// src/hooks/useSelectedSet.js
// Which word list the progress pages are showing, kept in the URL (?set=3) so it survives a reload,
// can be bookmarked, and carries over when switching between the Words and Kanji tabs.
//
//   const [selected, select] = useSelectedSet(sets, { allowAll: true });
//   selected  a set id, or "all" (only if allowAll)
//   select    call with a set id, or "all"
//
// A missing or unknown value falls back to the first list the user has switched on, else the first list.
// `sets` must not be empty.
import { useCallback } from "react";
import { useSearchParams } from "react-router";

export default function useSelectedSet(sets, { allowAll = false } = {}) {
  const [params, setParams] = useSearchParams();
  const raw = params.get("set");

  let selected;
  if (allowAll && raw === "all") {
    selected = "all";
  } else {
    const id = Number(raw);
    selected = sets.some((s) => s.id === id) ? id : (sets.find((s) => s.active) ?? sets[0]).id;
  }

  const select = useCallback((value) => setParams({ set: String(value) }, { replace: true }), [setParams]);
  return [selected, select];
}
