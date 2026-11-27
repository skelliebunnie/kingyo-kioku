// src/pages/MyListsPage.jsx
// The lists you've created, with a way to make a new one, change one, or delete one.
//   <Route path="/lists" element={<MyListsPage />} />
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import api, { errorMessage } from "../api/client";
import Loader from "../components/Loader";
import "../styles/pages/MyListsPage.css";

export default function MyListsPage() {
  const { state } = useLocation(); // { saved, activated } right after creating a list
  const [result, setResult] = useState(null); // { lists } or { error }
  const [notice, setNotice] = useState(
    state?.saved ? `Saved “${state.saved}”${state.activated ? " and added it to the lists you're studying." : "."}` : ""
  );
  const [confirmingId, setConfirmingId] = useState(null); // the list whose delete confirmation is open
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get("/sets")
      .then(({ data }) => !cancelled && setResult({ lists: data.sets.filter((s) => s.kind === "custom") }))
      .catch((err) => !cancelled && setResult({ error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, []);

  // Escape backs out of a delete confirmation.
  useEffect(() => {
    if (confirmingId === null || deleting) return;
    const onKey = (e) => e.key === "Escape" && setConfirmingId(null);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [confirmingId, deleting]);

  const askToDelete = (id) => {
    setDeleteError("");
    setConfirmingId(id);
  };

  async function deleteList(list) {
    setDeleting(true);
    setDeleteError("");
    try {
      await api.delete(`/sets/${list.id}`);
      setResult((r) => ({ ...r, lists: r.lists.filter((l) => l.id !== list.id) }));
      setNotice(`Deleted “${list.name}”.`);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
      setConfirmingId(null);
    }
  }

  return (
    <section className="mylists">
      <div className="mylists__header">
        <h1>My lists</h1>
        <Link className="mylists__new button button__success" to="/lists/new">
          Create a list
        </Link>
      </div>

      {notice && (
        <p className="mylists__saved" role="status">
          {notice}
        </p>
      )}
      {deleteError && (
        <p className="mylists__error" role="alert">
          {deleteError}
        </p>
      )}

      {!result ? (
        <Loader />
      ) : result.error ? (
        <p className="mylists__error" role="alert">
          {result.error}
        </p>
      ) : result.lists.length === 0 ? (
        <p>You haven't made any lists yet. Create one to practice exactly the words you choose.</p>
      ) : (
        <ul className="mylists__items" aria-label="Your lists">
          {result.lists.map((list) => (
            <li key={list.id} className="mylists__item">
              <div>
                <p className="mylists__name">
                  {list.name}
                  {list.active && <span className="mylists__badge">Studying</span>}
                </p>
                {list.description && <p className="mylists__description">{list.description}</p>}
                <p className="mylists__count">
                  {list.wordCount} {list.wordCount === 1 ? "word" : "words"}
                </p>
              </div>

              {confirmingId === list.id ? (
                <div className="mylists__confirm" role="group" aria-label={`Delete ${list.name}?`}>
                  <p>
                    Delete “{list.name}”? This can't be undone.
                    {list.active ? " It will also stop appearing in your study cards." : ""} Your progress on its words is kept.
                  </p>
                  <div className="mylists__confirmbuttons">
                    <button type="button" className="mylists__danger" onClick={() => deleteList(list)} disabled={deleting}>
                      {deleting ? "Deleting…" : "Yes, delete"}
                    </button>
                    {/* Cancel gets the focus, so a stray Enter can't delete anything. */}
                    <button type="button" className="button__warn" onClick={() => setConfirmingId(null)} disabled={deleting} autoFocus>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mylists__actions">
                  <Link to={`/lists/${list.id}/edit`} aria-label={`Edit ${list.name}`} className="button button__info">
                    Edit
                  </Link>
                  <button type="button" className="button__warn" onClick={() => askToDelete(list.id)} aria-label={`Delete ${list.name}`}>
                    Delete
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}