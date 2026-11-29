import { useEffect, useId, useState } from "react";
import { Link } from "react-router";
import { Search } from "lucide-react";
import api, { errorMessage } from "../api/client";
import "../styles/pages/KanjiSearchPage.css";

const WAIT_MS = 250;

export default function KanjiSearchPage() {
  const inputId = useId();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState({
    query: "",
    kanji: [],
    error: "",
  });

  const [withSentencesOnly, setWithSentencesOnly] = useState(true);

  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;

    let cancelled = false;
    const timer = setTimeout(() => {
      api
        .get("/kanji/search", {
          params: {
            q: trimmed,
            withSentencesOnly,
          },
        })
        .then(
          ({ data }) =>
            !cancelled &&
            setResult({
              query: trimmed,
              kanji: data.kanji,
              error: "",
            }),
        )
        .catch(
          (err) =>
            !cancelled &&
            setResult({
              query: trimmed,
              kanji: [],
              error: errorMessage(err),
            }),
        );
    }, WAIT_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed, withSentencesOnly]);

  const ready = trimmed !== "" && result.query === trimmed;

  return (
    <section className="kanji-search wrapper">
      <h1>Search kanji</h1>

      <fieldset>
        <div>
          <label htmlFor={inputId}>
            <Search />
          </label>
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Kanji, meaning, or reading"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
            autoFocus
          />
        </div>
      </fieldset>
    
      <div className="wrapper col-2">
      <fieldset className="kanji-search__filter">
        <label>
          <input
            type="radio"
            name="kanji-sentence-filter"
            checked={withSentencesOnly}
            onChange={() => setWithSentencesOnly(true)}
          />
          Only those with sentences
        </label>

        <label>
          <input
            type="radio"
            name="kanji-sentence-filter"
            checked={!withSentencesOnly}
            onChange={() => setWithSentencesOnly(false)}
          />
          Show all
        </label>
      </fieldset>
        <small>
          Details for kanji without sentences can be viewed, but the kanji
          cannot be added to any lists. If you find a kanji without any
          sentences that you'd like to study, please contact the site admin to
          request an update.
        </small>
      </div>

      {trimmed && !ready && <p className="kanji-search__note">Searching…</p>}

      {ready && result.error && (
        <p className="kanji-search__error" role="alert">
          {result.error}
        </p>
      )}

      {ready && !result.error && result.kanji.length === 0 && (
        <p className="kanji-search__note">No kanji found for “{trimmed}”.</p>
      )}

      {ready && result.kanji.length > 0 && (
        <ul className="kanji-search__results" aria-label="Kanji search results">
          {result.kanji.map((kanji) => (
            <li key={kanji.id}>
              <Link
                className="kanji-search__result"
                to={`/kanji/${encodeURIComponent(kanji.written)}`}
                state={{ fromSearch: true }}
                data-jlpt={kanji.jlpt ? `N${kanji.jlpt}` : ""}
              >
                <span className="kanji-search__character" lang="ja">
                  {kanji.written}
                </span>
                <span className="kanji-search__meaning">
                  {kanji.glosses?.length
                    ? kanji.glosses.slice(0, 3).join(", ")
                    : "No meanings recorded"}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
