// src/pages/MyListsPage.jsx
// The lists you've created, with a way to make a new one or change an existing one.
//   <Route path="/lists" element={<MyListsPage />} />
import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import api, { errorMessage } from "../api/client";
import "../styles/pages/MyListsPage.css";

export default function MyListsPage() {
  const { state } = useLocation(); // { saved, activated } right after creating a list
  const [result, setResult] = useState(null); // { lists } or { error }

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

  return (
    <section className="mylists">
      <div className="mylists__header">
        <h1>My lists</h1>
        <Link className="mylists__new" to="/lists/new">
          Create a list
        </Link>
      </div>

      {state?.saved && (
        <p className="mylists__saved" role="status">
          Saved “{state.saved}”{state.activated ? " and added it to the lists you're studying." : "."}
        </p>
      )}

      {!result ? (
        <p>Loading…</p>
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
              <Link to={`/lists/${list.id}/edit`} aria-label={`Edit ${list.name}`}>
                Edit
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
