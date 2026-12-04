import { useEffect, useState } from "react";
import { Link } from "react-router";
import api, { errorMessage } from "../../api/client";
import { toast, Toaster } from "react-hot-toast";

import Loader from "../../components/Loader";
import "../../styles/pages/User/ListsPages.css";

import { formatDate } from "../../utils/utilities";

export default function PublicListsPage() {
  const [result, setResult] = useState(null); // { lists } or { error }

  useEffect(() => {
    let cancelled = false;
    // get all sets that are marked public and that were created by users (i.e. "custom")
    api
      .get("/sets/public")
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

  async function addToCollection(list) {
    try {
      await api.post(`/sets/${list.id}/collect`);

      setResult((current) => ({
        ...current,
        lists: current.lists.filter((item) => item.id !== list.id),
      }));

      toast.success(`Added "${list.name}" to your collection.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function copyList(list) {
    try {
      const { data } = await api.post(`/sets/${list.id}/copy`);
  
      toast.success(`Copied "${data.set.name}" as an editable list.`);
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  return (
    <section className="lists wrapper">
      <Link to="/lists" className="tab-button">
        Browse Your Lists
      </Link>
      {!result ? (
        <Loader />
      ) : result.error ? (
        <p className="lists__error" role="alert">
          {result.error}
        </p>
      ) : result.lists.length === 0 ? (
        <p>
          No public lists that are not already in your collection are available.
          Please check <Link to="/lists">your Lists</Link>.
        </p>
      ) : (
        <ul className="lists__items" aria-label="Public lists">
          {result.lists.map((list) => (
            <li key={list.id} className="lists__item">
              <section>
              <div>
                <p className="lists__name">
                  {list.name}
                  {list.active && (
                    <span className="lists__badge">Studying</span>
                  )}
                </p>
                {list.description && (
                  <p className="lists__description">{list.description}</p>
                )}
                <p className="lists__count">
                  {list.wordCount} {list.wordCount === 1 ? "word" : "words"}
                </p>
              </div>
              <div className="lists__actions">
                <button
                  type="button"
                  className="button"
                  onClick={() => copyList(list)}
                >
                  Copy list
                </button>

                <button
                  type="button"
                  className="button button__success"
                  onClick={() => addToCollection(list)}
                >
                  Add to collection
                </button>
              </div>
              </section>
              <div className="dates">
                <p>
                {list.ownerUsername && (
                    <span className="lists__author">
                      {" "}
                      by {list.ownerUsername}
                    </span>
                  )} | 
                  Last Updated: {formatDate(list.updatedAt)}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Toaster position="top-center" />
    </section>
  );
}
