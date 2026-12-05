// src/pages/WordProgressPage.jsx
// Every word in a list as a grid of cells, colored by the user's level for that word.
import { useEffect, useMemo, useState } from "react";
import { useOutletContext } from "react-router";
import api, { errorMessage } from "../../api/client";
import LevelLegend from "../../components/LevelLegend";
import Loader from "../../components/Loader";
import ProgressGrid from "../../components/ProgressGrid";
import ProgressSetSelector from "../../components/ProgressSetSelector";
import SortControl from "../../components/SortControl";
import useSelectedSet from "../../hooks/useSelectedSet";
import useSort from "../../hooks/useSort";
import { countByLevel } from "../../lib/levels";
import { sortItems } from "../../lib/sorting";

const MAX_WORDS = 5000; // the server's cap; a whole list fits in one request

// Level 0 is a word the user hasn't seen (the server may send null for it); the grid leaves it uncolored.
const toItem = (word) => ({
  key: word.id,
  label: word.written,
  level: word.level ?? 0,
  known: word.level ?? 0, // what "most/least known" sorts by; unseen (0) is the least known
  sortKey: word.reading, // alphabetical means kana order of the reading
  title: [`${word.written} (${word.reading})`, word.glosses?.[0]].filter(Boolean).join(": "),
  word, // the full record, for the detail view later
});

export default function WordProgressPage() {
  const { sets } = useOutletContext();
  const [setId, selectSet] = useSelectedSet(sets);
  const [sort, setSort] = useSort();
  const [result, setResult] = useState(null); // { setId, words, total } or { setId, error }

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/progress/sets/${setId}/words`, { params: { pageSize: MAX_WORDS } })
      .then(({ data }) => !cancelled && setResult({ setId, words: data.words, total: data.total }))
      .catch((err) => !cancelled && setResult({ setId, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [setId]);

  const ready = result?.setId === setId; // false while the newly chosen list is loading
  const items = useMemo(() => (ready && result.words ? result.words.map(toItem) : []), [ready, result]);
  const counts = useMemo(() => countByLevel(items), [items]);
  const sorted = useMemo(() => sortItems(items, sort), [items, sort]);

  return (
    <>
      <ProgressSetSelector sets={sets} selectedId={setId} onSelect={selectSet} />

      {!ready ? (
        <Loader />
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
          <ProgressGrid items={sorted} variant="word" label="Words in this list" />
          {result.total > result.words.length && (
            <p className="progress__hint">
              Showing {result.words.length} of {result.total} words.
            </p>
          )}
        </>
      )}
    </>
  );
}
