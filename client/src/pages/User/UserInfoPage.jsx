// src/pages/UserInfoPage.jsx
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import "../../styles/pages/User/UserInfoPage.css";

const number = new Intl.NumberFormat();

export default function UserInfoPage() {
  const { user, stats, refresh, logout } = useAuth();
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");

  const [learningLimit, setLearningLimit] = useState("");
  const [savingLimit, setSavingLimit] = useState(false);
  const [limitError, setLimitError] = useState("");
  const [limitSaved, setLimitSaved] = useState(false);

  useEffect(() => {
    if (user) setLearningLimit(String(user.learningLimit ?? 20));
  }, [user]);

  // Pick up anything that changed since the page was last loaded (e.g. after a review session).
  useEffect(() => {
    refresh().catch(() => {}); // keep showing the data we already have if this fails
  }, [refresh]);

  async function saveLearningLimit(event) {
    event.preventDefault();
    setLimitError("");
    setLimitSaved(false);

    const value = Number(learningLimit);
    if (!Number.isInteger(value) || value < 1 || value > 200) {
      setLimitError("Enter a whole number between 1 and 200.");
      return;
    }

    setSavingLimit(true);

    try {
      const response = await fetch("/api/user/learning-limit", {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ learningLimit: value }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Could not update learning limit");
      }

      await refresh();
      setLimitSaved(true);
    } catch (error) {
      setLimitError(error.message);
    } finally {
      setSavingLimit(false);
    }
  }

  if (!user || !stats) return null; // <ProtectedRoute> makes sure we're signed in

  const atMaxLevel = user.xpForNext === null;
  const percent = atMaxLevel
    ? 100
    : Math.min(100, (user.xpIntoLevel / user.xpForNext) * 100);
  const memberSince = new Date(user.createdAt).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  async function resetStats() {
    const confirmed = window.confirm(
      "Reset all experience, word progress, cards reviewed, and review history? This cannot be undone.",
    );
    if (!confirmed) return;

    setResetting(true);
    setResetError("");

    try {
      const response = await fetch("/api/user/reset-stats", {
        method: "POST",
        credentials: "include",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.error || "Could not reset your stats");
      }

      await refresh();
    } catch (error) {
      setResetError(error.message);
    } finally {
      setResetting(false);
    }
  }

  return (
    <section className="profile">
      <header className="profile__header">
        <h1>{user.username}</h1>
        <p>
          {user.email} · Member since {memberSince}
        </p>
        {user.role === "admin" ? <Link to="/admin">Admin Dashboard</Link> : ""}
      </header>
      <div className="badges__container">
        <img src="assets/Badges/L1_badge Common.png" width={150} />
        {user.level >= 5 ? <img src="assets/Badges/L5_badge Comet.png" width={150} /> : <></>}
        {user.level >= 10 ? <img src="assets/Badges/L10_badge BubbleEye.png" width={150} /> : <></>}
      </div>
      <div className="profile__level">
        <p className="profile__level-number">Level {user.level}</p>
        <div
          className="xp-bar"
          role="progressbar"
          aria-label="Progress to next level"
          aria-valuemin={0}
          aria-valuemax={atMaxLevel ? 1 : user.xpForNext}
          aria-valuenow={atMaxLevel ? 1 : user.xpIntoLevel}
        >
          <div className="xp-bar__fill" style={{ width: `${percent}%` }} />
        </div>
        <p className="profile__xp">
          {atMaxLevel
            ? `Max level reached · ${number.format(user.xp)} XP`
            : `${number.format(user.xpIntoLevel)} / ${number.format(user.xpForNext)} XP to level ${user.level + 1}`}
        </p>
        <ul className="nav">
          <li>
            <Link to="/progress" className="tab-button">
              View Progress by Word or Kanji
              <ChevronRight />{" "}
            </Link>
          </li>
          <li>
            <Link to="/lists" className="tab-button">
              Custom Lists
              <ChevronRight />{" "}
            </Link>
          </li>
        </ul>
      </div>

      <dl className="profile__stats">
        <div>
          <dt>Words seen</dt>
          <dd>{number.format(stats.wordsIntroduced)}</dd>
        </div>
        <div>
          <dt>Words mastered</dt>
          <dd>{number.format(stats.wordsMastered)}</dd>
        </div>
        <div>
          <dt>Cards reviewed</dt>
          <dd>{number.format(stats.cardsSeen)}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>
            {stats.accuracy === null
              ? "—"
              : `${Math.round(stats.accuracy * 100)}%`}
          </dd>
        </div>
      </dl>
			{/* removing temporarily while I test */}
			{/* <form onSubmit={saveLearningLimit}>
				<div className="input-group">
						<label htmlFor="learning-limit">Learning Limit</label>
						<input
							id="learning-limit"
							type="number"
							min="1"
							max="200"
							step="1"
							value={learningLimit}
							onChange={(event) => {
								setLearningLimit(event.target.value);
								setLimitSaved(false);
								setLimitError("");
							}}
							required
						/>

						<button type="submit" disabled={savingLimit}>
							{savingLimit ? "Saving..." : "Save"}
						</button>
					</div>
					<small>How many words at the 0-1 (unknown/learning) levels would you like to have active? If you reach this number, you will no longer see new words until at least one word has moved to level 2 (practicing). The default is <em>20</em>, allowed range is 1-200.</small>
          {limitSaved && <p role="status">Learning limit saved.</p>}
          {limitError && <p role="alert">{limitError}</p>}
        </form> */}
      <div className="actions">
        <button
          type="button"
          className="button button__warn"
          onClick={resetStats}
          disabled={resetting}
        >
          {resetting ? "Resetting..." : "Reset all stats"}
        </button>
        <button type="button" className="button__info" onClick={logout}>
          Log out
        </button>
        {resetError && <p className="profile__reset-error">{resetError}</p>}
      </div>
    </section>
  );
}
