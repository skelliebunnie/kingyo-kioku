import { useEffect, useState } from "react";
import { Link } from "react-router";
import api, { errorMessage } from "../../api/client";
import { ArrowLeft } from "lucide-react";

import "../../styles/pages/Admin/AdminDashboardPage.css";

export default function AdminDashboard() {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    api
      .get("/admin/stats")
      .then(({ data }) => {
        if (!cancelled) setStats(data.stats);
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="admin-dashboard wrapper">
      <Link to="/profile" className="icon-link"><ArrowLeft /> Profile</Link>
      <h2>Admin Dashboard</h2>
      <div className="actions">
        <Link to="/admin/sentences">Manage sentences</Link>
        <Link to="/admin/words">Manage words</Link>
      </div>

      {error && <p role="alert">{error}</p>}

      {stats && (
        <section className="data">
          <div className="data__container landscape">
            <span>Users:</span>
            <strong> {stats.userCount}</strong>
          </div>

          <div className="data__container landscape">
            <span>Total Words:</span>
            <strong> {stats.wordCount}</strong>
          </div>

          <div className="data__container span_2">
						<h3 className="borderless">Words Breakdown</h3>
            {stats &&
              (() => {
                const total = Number(stats.wordCount) || 0;
                const one = Number(stats.wordsWithOneSentence) || 0;
                const none = Number(stats.wordsWithoutSentences) || 0;
                const multiple = Math.max(0, total - one - none);

                const onePercent = total ? (one / total) * 100 : 0;
                const multiplePercent = total ? (multiple / total) * 100 : 0;

                const multipleEnd = multiplePercent;
                const oneEnd = multipleEnd + onePercent;

                const gradient = total
                  ? `conic-gradient(
										var(--sentence-multiple) 0% ${multipleEnd}%,
										var(--sentence-one) ${multipleEnd}% ${oneEnd}%,
										var(--sentence-none) ${oneEnd}% 100%
									)`
                  : "var(--neutral-300)";

                return (
                  <figure className="sentence-chart">
                    <div
                      className="sentence-chart__pie"
                      style={{ background: gradient }}
                      role="img"
                      aria-label={`${multiple} words have two or more sentences, ${one} have one sentence, and ${none} have no sentences`}
                    />

                    <figcaption className="sentence-chart__legend">
                      <div>
                        <span className="legend-dot multiple" />
                        2+ sentences: <strong>{multiple}</strong>
                      </div>
                      <div>
                        <span className="legend-dot one" />1 sentence:{" "}
                        <strong>{one}</strong>
                      </div>
                      <div>
                        <span className="legend-dot none" />
                        No sentences: <strong>{none}</strong>
                      </div>
                    </figcaption>
                  </figure>
                );
              })()}
          </div>
          
          <div className="data__container span_2 contact-submissions">
          <h3 className="borderless">Contact Submissions</h3>

          {stats.contactSubmissions?.length ? (
            <ol className="contact-submissions__list">
              {stats.contactSubmissions.map((submission) => (
                <li
                  key={submission.id}
                  className="contact-submissions__item"
                >
                    <a href={`mailto:${submission.email}`}>
                    {submission.name}
                    </a>
                    : <span>{submission.topic}</span>
                    <br />
                    <time dateTime={submission.submitted_at}>
                      {new Date(submission.submitted_at).toLocaleString()}
                    </time>
                </li>
              ))}
            </ol>
          ) : (
            <p>No contact submissions.</p>
          )}
        </div>
        </section>
      )}
    </div>
  );
}
