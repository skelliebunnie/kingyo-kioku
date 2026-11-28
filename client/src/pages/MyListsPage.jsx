// src/pages/MyListsPage.jsx
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { Toaster, toast } from "react-hot-toast";

import api, { errorMessage } from "../api/client";
import Loader from "../components/Loader";
import "../styles/pages/MyListsPage.css";

export default function MyListsPage() {
  const { state } = useLocation(); // { saved, activated } right after creating a list
  const [result, setResult] = useState(null); // { lists } or { error }
  const [confirmingId, setConfirmingId] = useState(null); // the list whose delete confirmation is open
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const [removingId, setRemovingId] = useState(null);

  useEffect(() => {
    if (state?.saved) {
      toast.success(
        `Saved “${state.saved}”${
          state.activated ? " and added it to the lists you're studying." : "."
        }`,
      );
    }
  }, [state]);

  useEffect(() => {
    let cancelled = false;
    api
      .get("/sets")
      .then(
        ({ data }) =>
          !cancelled &&
          setResult({ lists: data.sets.filter((s) => s.kind === "custom") }),
      )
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
      setResult((r) => ({
        ...r,
        lists: r.lists.filter((l) => l.id !== list.id),
      }));
      toast.success(`Deleted “${list.name}”.`);
    } catch (err) {
      setDeleteError(errorMessage(err));
    } finally {
      setDeleting(false);
      setConfirmingId(null);
    }
  }

  async function toggleAvailability(list, isPublic) {
    setDeleteError("");

    const listId = list.id;

    try {
      await api.patch(`/sets/toggle-availability/${list.id}`, { isPublic });

      setResult((current) => ({
        ...current,
        lists: current.lists.map((list) =>
          list.id === listId ? { ...list, isPublic } : list,
        ),
      }));

      toast.success(
        isPublic
          ? `List ${list.name} is now public.`
          : `List ${list.name} is now private.`,
      );
    } catch (err) {
      setDeleteError(errorMessage(err));
    }
  }

  async function removeFromCollection(list) {
    setRemovingId(list.id);
    setDeleteError("");

    try {
      await api.delete(`/sets/${list.id}/collect`);

      setResult((current) => ({
        ...current,
        lists: current.lists.filter((item) => item.id !== list.id),
      }));

      toast.success(`Removed “${list.name}” from your collection.`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="mylists">
      <div className="mylists__header">
        <h1>My lists</h1>
        <Link className="mylists__new button button__success" to="/lists/new">
          Create a List
        </Link>
        <Link to="/lists/public" className="tab-button">
          Browse Public Lists
        </Link>
      </div>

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
        <p>
          You haven't made any lists yet. Create one to practice exactly the
          words you choose.
        </p>
      ) : (
        <ul className="mylists__items" aria-label="Your lists">
          {result.lists.map((list) => (
            <li key={list.id} className="mylists__item">
              <div>
                <p className="mylists__name">
                  {list.name}
                  {list.active && (
                    <span className="mylists__badge">Studying</span>
                  )}
                </p>
                {list.description && (
                  <p className="mylists__description">{list.description}</p>
                )}
                <p className="mylists__count">
                  {list.wordCount} {list.wordCount === 1 ? "word" : "words"}
                </p>
              </div>

              {confirmingId === list.id ? (
                list.canEdit ? (
                  <div
                    className="mylists__confirm"
                    role="group"
                    aria-label={`Delete ${list.name}?`}
                  >
                    <p>
                      Delete “{list.name}”? This can't be undone.
                      {list.active
                        ? " It will also stop appearing in your study cards."
                        : ""}
                    </p>
                    <div className="mylists__confirmbuttons">
                      <button
                        type="button"
                        className="mylists__danger"
                        onClick={() => deleteList(list)}
                        disabled={deleting}
                      >
                        {deleting ? "Deleting…" : "Yes, delete"}
                      </button>
                      <button
                        type="button"
                        className="button__warn"
                        onClick={() => setConfirmingId(null)}
                        disabled={deleting}
                        autoFocus
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null
              ) : (
                <div className="mylists__actions">
                  {list.canEdit && (
                    <>
                      <Link
                        to={`/lists/${list.id}/edit`}
                        aria-label={`Edit ${list.name}`}
                        className="button button__info"
                      >
                        Edit
                      </Link>

                      <button
                        type="button"
                        className="button__alert"
                        onClick={() => toggleAvailability(list, !list.isPublic)}
                        aria-label={`${list.isPublic ? "Make" : "Keep"} ${
                          list.name
                        } ${list.isPublic ? "private" : "public"}`}
                      >
                        {list.isPublic ? "Make Private" : "Make Public"}
                      </button>

                      <button
                        type="button"
                        className="button__warn"
                        onClick={() => askToDelete(list.id)}
                        aria-label={`Delete ${list.name}`}
                      >
                        Delete
                      </button>
                    </>
                  )}

                  {!list.canEdit && (
                    <>
                      <span className="mylists__owner">Public list</span>
                      <button
                        type="button"
                        className="button__warn"
                        onClick={() => removeFromCollection(list)}
                        disabled={removingId === list.id}
                        aria-label={`Remove ${list.name} from my collection`}
                      >
                        {removingId === list.id
                          ? "Removing…"
                          : "Remove from collection"}
                      </button>
                    </>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      <Toaster position="top-center" />
    </section>
  );
}
