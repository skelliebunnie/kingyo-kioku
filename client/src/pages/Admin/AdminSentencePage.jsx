import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { ArrowLeft } from "lucide-react";

import "../../styles/pages/Admin/AdminListPages.css";

const PAGE_SIZE = 25;

export default function AdminSentencePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const query = searchParams.get("q") || "";
  const [search, setSearch] = useState(query);
  const [deletingId, setDeletingId] = useState(null);
  const [confirmingId, setConfirmingId] = useState(null);

  async function deleteSentence(item) {
    setDeletingId(item.sentence_id);
    setError("");

    try {
      const response = await fetch(
        `/api/admin/sentences/${item.sentence_id}`,
        {
          method: "DELETE",
          credentials: "include",
        }
      );

      if (!response.ok) {
        throw new Error("Unable to delete sentence.");
      }

      setConfirmingId(null);
      setData((current) => ({
        ...current,
        items: current.items.filter(
          (currentItem) => currentItem.sentence_id !== item.sentence_id
        ),
      }));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setDeletingId(null);
    }
  }

  useEffect(() => {
    const controller = new AbortController();

    async function loadSentences() {
      setLoading(true);
      setError("");

      const params = new URLSearchParams({
        page: String(page),
        limit: String(PAGE_SIZE),
      });

      if (query) params.set("q", query);

      try {
        const response = await fetch(`/api/admin/sentences?${params}`, {
          credentials: "include",
          signal: controller.signal,
        });

        if (response.status === 401) {
          setError("Please log in again.");
          return;
        }

        if (response.status === 403) {
          setError("Administrator access is required.");
          return;
        }

        if (!response.ok) {
          throw new Error("Unable to load sentences.");
        }

        setData(await response.json());
      } catch (requestError) {
        if (requestError.name !== "AbortError") {
          setError(requestError.message);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }

    loadSentences();
    return () => controller.abort();
  }, [page, query]);

  function submitSearch(event) {
    event.preventDefault();
    const next = new URLSearchParams();

    if (search.trim()) next.set("q", search.trim());
    next.set("page", "1");
    setSearchParams(next);
  }

  function changePage(nextPage) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
  }

  const pagination = data?.pagination;
  const items = data?.items ?? [];

  return (
    <section className="admin-list-wrapper sentences">
      <p className="links-wrapper">
        <Link to="/admin" className="icon-link"><ArrowLeft /> Admin Dashboard</Link>
        | <Link to="/admin/words">Manage words</Link>
      </p>
      <h2>Sentence Administration</h2>
      
      <Link className="button tab-button" to="/admin/sentences/new">
        Add Sentence
      </Link>

      <form onSubmit={submitSearch}>
        <div className="input-group">
          <input
              id="sentence-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          <button type="submit">Search</button>
        </div>
      </form>

      {error && <p role="alert">{error}</p>}
      {loading && <p>Loading sentences...</p>}

      {!loading && !error && (
        <>
          {items.length === 0 ? (
            <p>No sentences found.</p>
          ) : (
            <div className="list">
                {items.map((item) => (
                  <div className="block" key={item.id}>
                    <div className="sentences">
                      <div lang="ja">{item.ja}</div>
                      <div className="hide-mobile">{item.en || "—"}</div>
                    </div>
                    <div className="word">
                      <span lang="ja">
                        <strong>Word:</strong> {item.written} <span className="jlpt">(JLPT N{item.jlpt})</span>
                      </span>
                      <span lang="ja">
                        <strong>Reading:</strong> {item.surface_reading}
                      </span>
                    </div>
                    <div className="actions">
                      <div>
                      <Link className="tab-button" to={`/admin/sentences/${item.id}/edit`}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        className="button button__warn"
                        disabled={confirmingId}
                        onClick={() => setConfirmingId(item.sentence_id)}
                      >
                        Delete
                      </button>
                      </div>
                      {confirmingId === item.sentence_id ? (
                        <div className="check-delete">
                          <button
                            type="button"
                            onClick={() => deleteSentence(item)}
                            disabled={deletingId === item.sentence_id}
                          >
                            {deletingId === item.sentence_id
                              ? "Deleting..."
                              : "Confirm Delete"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmingId(null)}
                            disabled={deletingId === item.sentence_id}
                          >
                            Cancel
                          </button>
                        </div>
                      ): <></>}
                    </div>
                  </div>
                ))}
            </div>
          )}

          {pagination && pagination.pages > 1 && (
            <nav aria-label="Word pages">
              <button
                type="button"
                className="button button__warn"
                disabled={page <= 1}
                onClick={() => changePage(1)}
              >
                First
              </button>
              <button
                type="button"
                className="button button__alert"
                disabled={page <= 1}
                onClick={() => changePage(page - 1)}
              >
                Previous
              </button>

              <span>
                Page {pagination.page} of {pagination.pages}
              </span>

              <button
                type="button"
                className="button button__alert"
                disabled={page >= pagination.pages}
                onClick={() => changePage(page + 1)}
              >
                Next
              </button>
              <button
                type="button"
                className="button button__warn"
                disabled={page >= pagination.pages}
                onClick={() => changePage(pagination.pages)}
              >
                Last
              </button>
            </nav>
          )}
        </>
      )}
    </section>
  );
}