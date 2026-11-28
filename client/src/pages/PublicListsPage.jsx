import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api, { errorMessage } from "../api/client";
import { toast, Toaster } from "react-hot-toast";

import Loader from "../components/Loader";
import "../styles/pages/PublicListsPage.css";


export default function PublicListsPage() {
	const [result, setResult] = useState(null); // { lists } or { error }
	
	useEffect(() => {
    let cancelled = false;
		// get all sets that are marked public and that were created by users (i.e. "custom")
    api
      .get("/sets/public")
      .then(({ data }) => !cancelled && setResult({ lists: data.sets.filter((s) => s.kind === "custom") }))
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
	
	return (
		<section className="publiclists">
      <Link to="/lists" className="tab-button">
        Browse Your Lists
      </Link>
		{!result ? (
        <Loader />
      ) : result.error ? (
        <p className="publiclists__error" role="alert">
          {result.error}
        </p>
      ) : result.lists.length === 0 ? (
        <p>No public lists that are not already in your collection are available. Please check <Link to="/lists">your Lists</Link>.</p>
      ) : (
        <ul className="publiclists__items" aria-label="Public lists">
          {result.lists.map((list) => (
            <li key={list.id} className="publiclists__item">
              <div>
                <p className="publiclists__name">
                  {list.name}
                  {list.active && <span className="publiclists__badge">Studying</span>}
                </p>
                {list.description && <p className="publiclists__description">{list.description}</p>}
                <p className="publiclists__count">
                  {list.wordCount} {list.wordCount === 1 ? "word" : "words"}
                </p>
              </div>
              <button
                type="button"
                className="button button__success"
                onClick={() => addToCollection(list)}
                aria-label={`Add ${list.name} to my collection`}
              >
                Add to collection
              </button>
            </li>
          ))}
        </ul>
      )}
    <Toaster position="top-center" />
		</section>
	)
}