// src/pages/KanjiProgressPage.jsx
// Every kanji in a list (or in all lists) as a grid of cells. A kanji's color comes from how well the
// user knows the words that use it.
import { useEffect, useMemo, useState } from "react";
import { useOutletContext, useNavigate, useLocation } from "react-router";
import api, { errorMessage } from "../api/client";
import LevelLegend from "../components/LevelLegend";
import ProgressGrid from "../components/ProgressGrid";
import SetSelector from "../components/SetSelector";
import SortControl from "../components/SortControl";
import useSelectedSet from "../hooks/useSelectedSet";
import useSort from "../hooks/useSort";
import { countByLevel, kanjiLevel } from "../lib/levels";
import { sortItems } from "../lib/sorting";

const toItem = (k) => {
  const { level, known } = kanjiLevel(k); // `known` is finer than the level, so kanji of one color still sort sensibly
  return {
    key: k.kanji,
    label: k.kanji,
    level,
    known,
    sortKey: k.kanji, // alphabetical means the browser's Japanese dictionary order (roughly by on-yomi)
    title: `${k.kanji}: ${k.introduced} of ${k.total} words seen`,
    kanji: k, // the full record, for the detail view later
  };
};

export default function KanjiProgressPage() {
  const { sets } = useOutletContext();
  const [setId, selectSet] = useSelectedSet(sets, { allowAll: true });
  const [sort, setSort] = useSort();
  const [result, setResult] = useState(null); // { setId, kanji } or { setId, error }
  
  const navigate = useNavigate();
  const { search } = useLocation();

  useEffect(() => {
    let cancelled = false;
    api
      .get("/progress/kanji", { params: setId === "all" ? {} : { setId } })
      .then(({ data }) => !cancelled && setResult({ setId, kanji: data.kanji }))
      .catch((err) => !cancelled && setResult({ setId, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [setId]);

  const ready = result?.setId === setId;
  const items = useMemo(() => (ready && result.kanji ? result.kanji.map(toItem) : []), [ready, result]);
  const counts = useMemo(() => countByLevel(items), [items]);
  const sorted = useMemo(() => sortItems(items, sort), [items, sort]);

  return (
    <>
      <SetSelector sets={sets} selectedId={setId} onSelect={selectSet} allowAll />
      <p className="progress__hint">
        Each kanji is colored by how well you know the words that use it. Words you haven't seen yet count against it, and kanji with no seen words are left uncolored.
      </p>

      {!ready ? (
        <p>Loading…</p>
      ) : result.error ? (
        <p className="progress__error" role="alert">
          {result.error}
        </p>
      ) : (
        <>
          <div className="progress__toolbar">
            <LevelLegend counts={counts} />
            <SortControl value={sort} onChange={setSort} />
          </div>
          <ProgressGrid items={sorted} variant="kanji" label="Kanji in this list" onSelect={(item) => navigate({ pathname: item.label, search })} />
        </>
      )}
    </>
  );
}
