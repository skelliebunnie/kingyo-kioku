// src/components/WordPicker.jsx
// A search box for finding words to put in a list. Search by the word, its reading, romaji, or English.
//
//   selectedIds  Set of word ids already in the list (their button says "Added")
//   onAdd        called with the word when "Add" is pressed
//
// Only words that have example sentences are offered, since those are the ones that can be studied.
import { useEffect, useId, useState } from "react";
import { toHiragana } from "wanakana";
import api, { errorMessage } from "../api/client";
import "../styles/components/WordPicker.css";

const WAIT_MS = 250; // pause after typing before searching

export default function WordPicker({ allWords=false, selectedIds, onAdd }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState({ query: "", words: [], error: "" });
  const inputId = useId();
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) return;
  
    let cancelled = false;
  
    const timer = setTimeout(() => {
      const params = {
        q: trimmed,
        allWords: allWords ? "true" : "false",
      };
  
      if (/^[a-z' -]+$/i.test(trimmed)) {
        const kana = toHiragana(trimmed, { IMEMode: true }).replace(/[a-z]+$/i, "");
        if (kana) params.kana = kana;
      }
  
      api
        .get("/words/search", { params })
        .then(({ data }) => {
          if (!cancelled) {
            setFound({
              query: trimmed,
              words: data.words,
              error: "",
            });
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setFound({
              query: trimmed,
              words: [],
              error: errorMessage(err),
            });
          }
        });
    }, WAIT_MS);
  
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trimmed, allWords]);

  const ready = trimmed !== "" && found.query === trimmed; // false while a new search is on its way

  return (
    <div className="picker">
      <label htmlFor={inputId}>Find words to add</label>
      <input
        id={inputId}
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} // Enter shouldn't submit the form around this
        placeholder="A word, its reading, romaji, or English"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
      />
      <p className="picker__hint">
      {allWords
        ? "Select a word from the database."
        : "Only words with example sentences can be added."}
      </p>

      {trimmed && !ready && <p className="picker__note">Searching…</p>}
      {ready && found.error && (
        <p className="picker__error" role="alert">
          {found.error}
        </p>
      )}
      {ready && !found.error && found.words.length === 0 && <p className="picker__note">No words found for “{trimmed}”.</p>}

      {ready && found.words.length > 0 && (
        <ul className="picker__results" aria-label="Search results">
          {found.words.map((word) => {
            const added = selectedIds.has(word.id);
            return (
              <li key={word.id} className="picker__row">
                <span className="picker__word" lang="ja">
                  {word.written}
                </span>
                <span className="picker__reading" lang="ja">
                  {word.reading}
                </span>
                <span className="picker__gloss">{word.glosses.slice(0, 2).join("; ")}</span>
                <button
                  type="button"
                  onClick={() => onAdd(word)}
                  disabled={added}
                  aria-label={added ? `${word.written} is already in the list` : `Add ${word.written}`}
                >
                  {added ? "Added" : "Add"}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
