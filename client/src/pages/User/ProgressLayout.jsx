// src/pages/ProgressLayout.jsx
// The frame around the progress pages: a heading, Words / Kanji tabs, and the user's word lists
// (loaded once here and handed to whichever tab is showing). Routes:
//
//   <Route path="/progress" element={<ProgressLayout />}>
//     <Route index element={<Navigate to="words" replace />} />
//     <Route path="words" element={<WordProgressPage />} />
//     <Route path="kanji" element={<KanjiProgressPage />} />
//   </Route>
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router";
import { ChevronLeft } from "lucide-react";
import api, { errorMessage } from "../../api/client";
import Loader from "../../components/Loader";
import "../../styles/pages/User/ProgressLayout.css";

export default function ProgressLayout() {
  const { search } = useLocation(); // keeps ?set=... when switching tabs
  const [state, setState] = useState({ sets: null, error: "" });

  useEffect(() => {
    let cancelled = false;
    api
      .get("/progress/sets")
      .then(({ data }) => !cancelled && setState({ sets: data.sets, error: "" }))
      .catch((err) => !cancelled && setState({ sets: null, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, []);

  const { sets, error } = state;

  return (
    <section className="progress">
      <Link to="/profile" className="icon-link"><ChevronLeft /> Profile</Link>
      <h1>Your progress</h1>

      <nav className="progress__tabs" aria-label="Progress views">
        <NavLink to={{ pathname: "words", search }} className="tab-button">Words</NavLink>
        <NavLink to={{ pathname: "kanji", search }} className="tab-button">Kanji</NavLink>
      </nav>

      {error ? (
        <p className="progress__error" role="alert">
          {error}
        </p>
      ) : !sets ? (
        <Loader />
      ) : sets.length === 0 ? (
        <p>No word lists have cards yet, so there's nothing to show.</p>
      ) : (
        <Outlet context={{ sets }} />
      )}
    </section>
  );
}
