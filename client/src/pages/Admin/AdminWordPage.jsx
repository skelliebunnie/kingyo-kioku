import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import api, { errorMessage } from "../../api/client";
import { ArrowLeft } from "lucide-react";
import "../../styles/pages/Admin/AdminListPages.css";

const PAGE_SIZE = 25;

export default function AdminWordPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmingId, setConfirmingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const page = Math.max(1, Number(searchParams.get("page")) || 1);
  const query = searchParams.get("q") || "";
  const [search, setSearch] = useState(query);
  
  const sort = searchParams.get("sort") || "reading";
  const direction = searchParams.get("dir") === "desc" ? "desc" : "asc";
  
  const [openSentences, setOpenSentences] = useState(new Set());
  
  useEffect(() => {
    setOpenSentences(new Set());
  }, [page, query, sort, direction]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const params = {
      page,
      limit: PAGE_SIZE,
      sort,
      dir: direction,
    };
    if (query) params.q = query;

    api
      .get("/admin/words", { params })
      .then(({ data: result }) => {
        if (!cancelled) setData(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, query, sort, direction]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);

    const params = { page, limit: PAGE_SIZE };
    if (query) params.q = query;

    api
      .get("/admin/words", { params })
      .then(({ data: result }) => {
        if (!cancelled) setData(result);
      })
      .catch((requestError) => {
        if (!cancelled) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, query]);
  
  function changeSort(event) {
    const next = new URLSearchParams(searchParams);
    next.set("sort", event.target.value);
    next.set("page", "1");
    setSearchParams(next);
  }

  function toggleDirection() {
    const next = new URLSearchParams(searchParams);
    next.set("dir", direction === "asc" ? "desc" : "asc");
    next.set("page", "1");
    setSearchParams(next);
  }

  function submitSearch(event) {
    event.preventDefault();

    const next = new URLSearchParams(searchParams);
    if (search.trim()) next.set("q", search.trim());
    else next.delete("q");
    next.set("page", "1");
    setSearchParams(next);
  }

  function changePage(nextPage) {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
  }
  
  function toggleSentences(wordId) {
    setOpenSentences((current) => {
      const next = new Set(current);

      if (next.has(wordId)) next.delete(wordId);
      else next.add(wordId);

      return next;
    });
  }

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

  async function deleteWord(item) {
    setDeletingId(item.id);
    setError("");

    try {
      await api.delete(`/admin/words/${item.id}`);
      setConfirmingId(null);
      setData((current) => ({
        ...current,
        items: current.items.filter((word) => word.id !== item.id),
        pagination: {
          ...current.pagination,
          total: current.pagination.total - 1,
        },
      }));
    } catch (requestError) {
      setError(errorMessage(requestError));
    } finally {
      setDeletingId(null);
    }
  }

  const pagination = data?.pagination;
  const items = data?.items ?? [];

  return (
    <section className="admin-list-wrapper words">
      <p className="links-wrapper">
        <Link to="/admin" className="icon-link"><ArrowLeft /> Admin Dashboard</Link>
        | <Link to="/admin/sentences">Manage sentences</Link>
      </p>
      <h1>Word Administration</h1>

      <Link className="button tab-button" to="/admin/words/new">
        Add word
      </Link>

      <form onSubmit={submitSearch}>
        <div className="input-group">
          <input
              id="word-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          <button type="submit">Search</button>
        </div>
      </form>
      
      <div className="sort">
        <label htmlFor="word-sort">Sort by</label>
        <select
          id="word-sort"
          value={sort}
          onChange={changeSort}
        >
          <option value="reading">Reading</option>
          <option value="jlpt">JLPT</option>
          <option value="hasSentence">Has sentences</option>
        </select>

        <button
          type="button"
          onClick={toggleDirection}
          aria-label={`Sort ${direction === "asc" ? "descending" : "ascending"}`}
        >
          {direction === "asc" ? "Ascending ↑" : "Descending ↓"}
        </button>
      </div>

      {error && <p role="alert">{error}</p>}
      {loading && <p>Loading words...</p>}

      {!loading && !error && (
        <>
          {items.length === 0 ? (
            <p>No words found.</p>
          ) : (
            <div className="list">
               {items.map((item) => (
                <div className="block align-top" key={item.id}>
                  <div className="word">
                    <span lang="ja">
                      <strong>Word:</strong> {item.written} <span className="jlpt">({item.jlpt ? `JLPT N${item.jlpt}` : "—"})</span>
                    </span>
                    <span lang="ja">
                      <strong>Reading:</strong> {item.reading}
                    </span>
                  </div>
                  <div className="glosses">
                    <strong>Glosses:</strong>&nbsp;
                    {Array.isArray(item.glosses)
                      ? item.glosses.join(", ")
                      : item.glosses
                        ? String(item.glosses)
                        : "—"}
                  </div>
                  <div className="actions">
                      <div>
                      <Link className="tab-button" to={`/admin/words/${item.id}/edit`}>
                        Edit
                      </Link>
                      <button
                        type="button"
                        className="button button__warn"
                        disabled={confirmingId}
                        onClick={() => setConfirmingId(item.id)}
                      >
                        Delete
                      </button>
                      </div>
                      {confirmingId === item.id ? (
                        <div className="check-delete">
                          <button
                            type="button"
                            className="button button__success"
                            onClick={() => deleteWord(item)}
                            disabled={deletingId === item.id}
                          >
                            {deletingId === item.id
                              ? "Deleting..."
                              : "Confirm Delete"}
                          </button>
                          <button
                            type="button"
                            className="button"
                            onClick={() => setConfirmingId(null)}
                            disabled={deletingId === item.id}
                          >
                            Cancel
                          </button>
                        </div>
                      ): <></>}
                  </div>
                  {item.sentences?.length > 0 && (
                    <div className="word-sentences">
                      <button
                        type="button"
                        className="button button__plain"
                        onClick={() => toggleSentences(item.id)}
                        aria-expanded={openSentences.has(item.id)}
                        aria-controls={`word-sentences-${item.id}`}
                      >
                        <strong>
                          Sentences ({item.sentences.length}) 
                        </strong>
                      </button>

                      {openSentences.has(item.id) && (
                        <ul
                          id={`word-sentences-${item.id}`}
                          className="word-sentences__list"
                        >
                          {item.sentences.map((sentence) => (
                            <li
                              key={sentence.associationId}
                              lang="ja"
                            >
                              {sentence.ja}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}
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