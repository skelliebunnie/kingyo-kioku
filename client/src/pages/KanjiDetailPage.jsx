// src/pages/KanjiDetailPage.jsx
// Detailed view for a single kanji: readings, meanings, metadata, and vocabulary words using it.
import { useEffect, useState } from "react";
import { Link, useLocation, useParams } from "react-router";
import { ChevronLeft } from "lucide-react";
import api, { errorMessage } from "../api/client";
import Loader from "../components/Loader";
import { levelColor, levelName, levelTextColor } from "../lib/levels";
import "../styles/levels.css";
import "../styles/pages/KanjiDetailPage.css";

function formatGrade(grade) {
  if (!grade) return "—";
  if (grade <= 6) return `Grade ${grade}`;
  if (grade === 8) return "Jōyō (secondary)";
  if (grade === 9 || grade === 10) return "Jinmeiyō";
  return `Grade ${grade}`;
}

export default function KanjiDetailPage() {
  const location = useLocation();
  const { character } = useParams(); // e.g. "日"
  const { search } = location;
  const fromSearch = location.state?.fromSearch === true;
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api
      .get(`/kanji/${encodeURIComponent(character)}`)
      .then(({ data }) => !cancelled && setResult({ character, ...data }))
      .catch((err) => !cancelled && setResult({ character, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [character]);

  const ready = result?.character === character;
  const kanji = result?.kanji;
  const words = result?.words ?? [];

  return (
    <div className="kanji-detail">
      <Link
        className="kanji-detail__back icon-link"
        to={
          fromSearch
            ? "/search"
            : { pathname: "/progress/kanji", search }
        }
      >
        <ChevronLeft size={18} />
        {fromSearch ? "Back to search" : "Kanji Progress"}
      </Link>

      {!ready ? (
        <Loader />
      ) : result.error ? (
        <p className="progress__error" role="alert">
          {result.error}
        </p>
      ) : (
        <>
          <header className="kanji-detail__header">
            <div className="kanji-detail__char" lang="ja">
              {kanji.written}
            </div>

            <div className="kanji-detail__summary">
              <p className="kanji-detail__meanings">
                {kanji.glosses?.length ? kanji.glosses.join(", ") : "No meanings recorded"}
              </p>

              <dl className="kanji-detail__meta">
                <div>
                  <dt>Strokes</dt>
                  <dd>{kanji.strokeCount ?? "—"}</dd>
                </div>
                <div>
                  <dt>JLPT</dt>
                  <dd>{kanji.jlpt ? `N${kanji.jlpt}` : "—"}</dd>
                </div>
                <div>
                  <dt>Grade</dt>
                  <dd>{formatGrade(kanji.grade)}</dd>
                </div>
                <div>
                  <dt>Newspaper freq.</dt>
                  <dd>{kanji.freqMainichiShinbun ? `#${kanji.freqMainichiShinbun}` : "—"}</dd>
                </div>
              </dl>
            </div>
          </header>

          <section className="kanji-detail__readings" aria-label="Kanji readings">
            <div className="kanji-detail__reading-group">
              <h2>On&apos;yomi</h2>
              {kanji.onyomi?.length ? (
                <ul className="kanji-detail__chips" lang="ja">
                  {kanji.onyomi.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="kanji-detail__empty">—</p>
              )}
            </div>

            <div className="kanji-detail__reading-group">
              <h2>Kun&apos;yomi</h2>
              {kanji.kunyomi?.length ? (
                <ul className="kanji-detail__chips" lang="ja">
                  {kanji.kunyomi.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              ) : (
                <p className="kanji-detail__empty">—</p>
              )}
            </div>
          </section>

          <section className="kanji-detail__words">
            <h2>
              Words with <span lang="ja">{kanji.written}</span> ({words.length})
            </h2>

            {words.length === 0 ? (
              <p className="progress__hint">No words using this kanji are in the vocabulary table yet.</p>
            ) : (
              <ul className="kanji-detail__word-list">
                {words.map((w) => {
                  const level = w.level ?? 0;
                  return (
                    <li key={w.id} className="kanji-detail__word-item">
                      <span
                        className="kanji-detail__word-level"
                        data-level={level}
                        style={{ "--cell-bg": levelColor(level), "--cell-fg": levelTextColor(level) }}
                        title={levelName(level)}
                      >
                        {levelName(level)}
                      </span>
                      <div className="kanji-detail__word-main">
                        <span className="kanji-detail__word-written" lang="ja">
                          {w.written}
                        </span>
                        <span>・</span>
                        <span className="kanji-detail__word-reading" lang="ja">
                          {w.reading}
                        </span>
                        {w.jlpt && <span className="kanji-detail__word-jlpt">N{w.jlpt}</span>}
                      </div>
                      <p className="kanji-detail__word-glosses">
                        {w.glosses?.length ? w.glosses.join(", ") : "—"}
                      </p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}