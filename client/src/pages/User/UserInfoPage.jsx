// src/pages/UserInfoPage.jsx
import { useEffect, useState, useMemo } from "react";
import { Link } from "react-router";
import { ChevronRight } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

import Moment from "react-moment";
import {parseActivityDate} from "../../utils/utilities";

import "../../styles/pages/User/UserInfoPage.css";

const number = new Intl.NumberFormat();

export default function UserInfoPage() {
  const { user, stats, refresh, logout } = useAuth();
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState("");

  // Pick up anything that changed since the page was last loaded (e.g. after a review session).
  useEffect(() => {
    refresh().catch(() => {}); // keep showing the data we already have if this fails
  }, [refresh]);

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

  const lastLogin = new Date(user.lastLogin).toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const activity = useMemo(() => {
    const entries =
      stats?.activity ??
      stats?.reviewActivity ??
      stats?.activityCalendar ??
      [];

    const counts = new Map();

    for (const entry of entries) {
      const rawDate =
        entry.date ??
        entry.reviewDate ??
        entry.day;

      if (!rawDate) continue;

      const date = parseActivityDate(rawDate);
      if (Number.isNaN(date.getTime())) continue;

      const dateKey = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      counts.set(
        dateKey,
        (counts.get(dateKey) ?? 0) +
          Number(entry.count ?? entry.cards ?? entry.total ?? 1),
      );
    }

    // The user's browser determines the current year and current date.
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const year = today.getFullYear();
    const start = parseActivityDate(`${year}-01-01`);
    const end = parseActivityDate(`${year}-12-31`);

    const days = [];

    for (
      const date = new Date(start);
      date <= end;
      date.setDate(date.getDate() + 1)
    ) {
      const dateKey = [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, "0"),
        String(date.getDate()).padStart(2, "0"),
      ].join("-");

      const count = counts.get(dateKey) ?? 0;
      const isFuture = date > today;

      days.push({
        key: dateKey,
        date: new Date(date),
        count,
        isFuture,
      });
    }

    return days;
  }, [stats]);

  const activityByMonth = useMemo(() => {
    const months = new Map();

    for (const entry of activity) {
      const monthKey = `${entry.date.getFullYear()}-${entry.date.getMonth()}`;

      if (!months.has(monthKey)) {
        months.set(monthKey, {
          key: monthKey,
          name: entry.date.toLocaleDateString(undefined, {
            month: "long",
          }),
          days: [],
        });
      }

      months.get(monthKey).days.push(entry);
    }

    return [...months.values()];
  }, [activity]);

  if (!user || !stats) return null;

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
          {user.email} · Member since {memberSince} (last login: {lastLogin})
        </p>
        {user.role === "admin" ? <Link to="/admin">Admin Dashboard</Link> : ""}
      </header>
      <div className="row justify-content-center justify-content-lg-evenly">
        <div className="badges__container col-md-6 col-lg-4">
          <img src="assets/Badges/L1_badge Common.png" width={150} />
          {user.level >= 5 ? (
            <img src="assets/Badges/L5_badge Comet.png" width={150} />
          ) : (
            <></>
          )}
          {user.level >= 10 ? (
            <img src="assets/Badges/L10_badge BubbleEye.png" width={150} />
          ) : (
            <></>
          )}
        </div>
        <div className="col col-lg-4 stats__container">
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
              <dt>Words Seen</dt>
              <dd>{number.format(stats.wordsIntroduced)}</dd>
            </div>
            <div>
              <dt>Words Mastered</dt>
              <dd>{number.format(stats.wordsMastered)}</dd>
            </div>
            <div>
              <dt>Cards Reviewed</dt>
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
        </div>
      </div>
      <div className="activity__container">
        <h3 className="title">Activity</h3>
        <small className="mobile">
          Dates and review count visible on hover on desktop
        </small>
        <div className="key">
          <div className="inactive">No activity</div>
          <div className="active">Activity</div>
          <div className="future">Future date</div>
        </div>
        <div
          className="studycal__container"
          aria-label={`Review activity for ${new Date().getFullYear()}`}
        >
          {activityByMonth.map((month) => (
            <div key={month.key} className="studycal__month" title={month.name}>
              <h3 className="studycal__month-name">{month.name}</h3>

              <div className="studycal__month-blocks">
                {month.days.map((entry) => (
                  <div
                    key={entry.key}
                    className={
                      entry.isFuture
                        ? "day-block future"
                        : entry.count > 0
                          ? "day-block active"
                          : "day-block inactive"
                    }
                    title={
                      entry.isFuture
                        ? `${entry.date.toLocaleDateString()} — Future date`
                        : entry.count === 0
                          ? `${entry.date.toLocaleDateString()} — No activity`
                          : `${entry.date.toLocaleDateString()} — ${entry.count} review${entry.count === 1 ? "" : "s"}`
                    }
                    aria-label={
                      entry.isFuture
                        ? `${entry.date.toLocaleDateString()}, future date`
                        : entry.count === 0
                          ? `${entry.date.toLocaleDateString()}, no activity`
                          : `${entry.date.toLocaleDateString()}, ${entry.count} reviews`
                    }
                  >
                    <span className="sr-only">
                      <Moment format="MMMM D, YYYY">{entry.date}</Moment>
                      {entry.isFuture
                        ? ": Future date"
                        : `: ${entry.count} reviews`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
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
