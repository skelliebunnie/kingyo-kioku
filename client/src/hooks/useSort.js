// src/hooks/useSort.js
// The sort order of the progress grids, kept in the URL (?sort=known-desc) next to the chosen list, so it
// carries over between lists and between the Words and Kanji tabs. Alphabetical is the default and
// doesn't appear in the URL. An unknown value counts as the default.
//
//   const [sort, setSort] = useSort();
import { useCallback } from "react";
import { useSearchParams } from "react-router";
import { DEFAULT_SORT, SORTS } from "../lib/sorting";

export default function useSort() {
  const [params, setParams] = useSearchParams();
  const raw = params.get("sort");
  const sort = SORTS.some((s) => s.id === raw) ? raw : DEFAULT_SORT;

  const select = useCallback(
    (value) =>
      setParams(
        (previous) => {
          const next = new URLSearchParams(previous); // keep ?set=... and anything else
          if (value === DEFAULT_SORT) next.delete("sort");
          else next.set("sort", value);
          return next;
        },
        { replace: true }
      ),
    [setParams]
  );

  return [sort, select];
}
