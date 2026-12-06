// src/services/cards.js
// Card selection and answer handling.
//
// Scheduling is by number of cards seen: users.cards_seen counts every review, and each
// user_word_progress row stores due_at_count (the cards_seen value at which it is due).
import pool from '../db/index.js';
import { HttpError, num } from '../lib/http.js';
import { normalizeGuess } from '../lib/kana.js';
import { INTRO_AFTER_VIEWS, INTRO_EVERY, PREFERRED_SENTENCES, nextLevel, intervalFor } from '../lib/srs.js';
import { xpForCorrect, levelFromXp } from '../lib/xp.js';

// Progress rows for words that are in one of the user's active sets and still have a sentence.
const ACTIVE_PROGRESS = `
  FROM user_word_progress p
  WHERE p.user_id = ?
    AND EXISTS (
      SELECT 1 FROM set_words sw
      JOIN user_active_sets uas ON uas.set_id = sw.set_id AND uas.user_id = p.user_id
      WHERE sw.word_id = p.word_id)
    AND EXISTS (SELECT 1 FROM sentence_words x WHERE x.word_id = p.word_id)`;

async function introduceWord(userId, n) {
  const [[word]] = await pool.query(
    `SELECT w.id FROM words w
     WHERE EXISTS (
             SELECT 1 FROM set_words sw
             JOIN user_active_sets uas ON uas.set_id = sw.set_id AND uas.user_id = ?
             WHERE sw.word_id = w.id)
       AND EXISTS (SELECT 1 FROM sentence_words x WHERE x.word_id = w.id)
       AND NOT EXISTS (SELECT 1 FROM user_word_progress p WHERE p.user_id = ? AND p.word_id = w.id)
     ORDER BY (w.jlpt IS NULL), w.jlpt DESC,
              ((SELECT COUNT(*) FROM sentence_words y WHERE y.word_id = w.id) < ?), -- prefer words with 2+ sentences
              RAND()
     LIMIT 1`,
    [userId, userId, PREFERRED_SENTENCES]
  );
  if (!word) return null;
  await pool.query(
    'INSERT IGNORE INTO user_word_progress (user_id, word_id, level, due_at_count) VALUES (?, ?, 0, ?)',
    [userId, word.id, n]
  );
  await pool.query('UPDATE users SET last_intro_count = ? WHERE id = ?', [n, userId]);
  return { word_id: word.id, level: 0, times_seen: 0, last_sentence_id: null };
}

async function buildCard(userId, row) {
  // Rotate through the word's sentences: never-answered ones first, then the one this user answered
  // longest ago (never the one just shown), so people see different examples instead of memorizing one.
  const [[sw]] = await pool.query(
    `SELECT sw.sentence_id, sw.start_idx, sw.end_idx,
            sw.surface_reading, sw.surface,
            s.ja, s.en, s.jlpt,
            w.has_kanji
     FROM sentence_words sw
     JOIN sentences s ON s.id = sw.sentence_id
     JOIN words w ON w.id = sw.word_id
     LEFT JOIN (
       SELECT sentence_id, MAX(id) AS last_id
       FROM reviews
       WHERE user_id = ? AND word_id = ?
       GROUP BY sentence_id
     ) r ON r.sentence_id = sw.sentence_id
     WHERE sw.word_id = ?
     ORDER BY (sw.sentence_id = ?) ASC,
              COALESCE(r.last_id, 0) ASC,
              RAND()
     LIMIT 1`,
    [userId, row.word_id, row.word_id, row.last_sentence_id ?? 0]
  );
  
  if (!sw) return null;
  await pool.query('UPDATE user_word_progress SET last_sentence_id = ? WHERE user_id = ? AND word_id = ?', [
    sw.sentence_id,
    userId,
    row.word_id,
  ]);
  return {
    wordId: row.word_id,
    sentenceId: sw.sentence_id,
    level: row.level,
    isNew: row.times_seen === 0,
    hasKanji: Boolean(sw.has_kanji),
    sentence: {
      before: sw.ja.slice(0, sw.start_idx),
      target: sw.ja.slice(sw.start_idx, sw.end_idx),
      after: sw.ja.slice(sw.end_idx),
      surface: sw.surface,
      reading: sw.surface_reading,
    },
    translation: sw.en ?? null,
    jlpt: sw.jlpt ?? null,
  };
}

// Endless mode: nothing is due, so show whichever known word is closest to being due.
async function weakest(userId, n, excludeJustSeen) {
  const [[row]] = await pool.query(
    `SELECT p.word_id, p.level, p.times_seen, p.last_sentence_id ${ACTIVE_PROGRESS}
     ${excludeJustSeen ? 'AND (p.last_seen_count IS NULL OR p.last_seen_count <> ?)' : ''}
     ORDER BY p.due_at_count ASC, p.level ASC
     LIMIT 1`,
    excludeJustSeen ? [userId, n] : [userId]
  );
  return row;
}

export async function getNextCard(userId) {
  const [[user]] = await pool.query(
    `SELECT cards_seen, last_intro_count, session_cards_seen
     FROM users
     WHERE id = ?`,
    [userId]
  );

  if (!user) throw new HttpError(401, 'User not found');

  const n = num(user.cards_seen);
  const sinceIntro = n - num(user.last_intro_count);
  const sessionCardsSeen = num(user.session_cards_seen);

  // Due now (unanswered new words first, then most overdue), not the card we just showed.
  const [[due]] = await pool.query(
    `SELECT p.word_id, p.level, p.times_seen, p.last_sentence_id ${ACTIVE_PROGRESS}
       AND p.due_at_count <= ? AND (p.last_seen_count IS NULL OR p.last_seen_count <> ?)
     ORDER BY (p.times_seen = 0) DESC, p.due_at_count ASC
     LIMIT 1`,
    [userId, n, n]
  );

  let row = null;
  if (due && due.times_seen === 0) {
    row = due;
  } else {
    const sessionReached20 = sessionCardsSeen >= 20;

    let wantIntro = sessionReached20 ||
      sinceIntro >= INTRO_EVERY;

    if (!sessionReached20 && !wantIntro) {
      const [[queueStats]] = await pool.query(
        `SELECT COUNT(*) AS c, MIN(p.times_seen) AS min_times_seen ${ACTIVE_PROGRESS}`,
        [userId]
      );

      wantIntro =
        num(queueStats.c) > 0 &&
        num(queueStats.min_times_seen) >= INTRO_AFTER_VIEWS;
    }

    if (!sessionReached20 && wantIntro) {
      const [[{ c }]] = await pool.query(
        `SELECT COUNT(*) AS c ${ACTIVE_PROGRESS} AND p.level >= 2`,
        [userId]
      );

      wantIntro = num(c) < num(20); // learning_limit
    }

    if (wantIntro) {
      row = await introduceWord(userId, n);

      if (row) {
        await pool.query(
          `UPDATE users
           SET session_cards_seen = 0,
               session_started_at = CURRENT_TIMESTAMP
           WHERE id = ?`,
          [userId]
        );
      }
    }

    row = row ?? due ?? await weakest(userId, n, true);
    row = row ?? await introduceWord(userId, n) ??
      await weakest(userId, n, false);
  }

  return row ? buildCard(userId, row) : null;
}

export function dateInTimezone(timezone) {
  const safeTimezone =
    typeof timezone === "string" &&
    timezone.length > 0 &&
    timezone.length <= 100
      ? timezone
      : "UTC";

  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone: safeTimezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(new Date());

    const values = Object.fromEntries(
      parts
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, part.value])
    );

    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  }
}

export async function submitAnswer(userId, { wordId, sentenceId, guess, timezone }) {
  const conn = await pool.getConnection();
  let result;
  try {
    await conn.beginTransaction();

    const [[user]] = await conn.query('SELECT cards_seen, xp, level FROM users WHERE id = ? FOR UPDATE', [userId]);
    if (!user) throw new HttpError(401, 'User not found');

    const [[prog]] = await conn.query(
      'SELECT level, times_seen, due_at_count FROM user_word_progress WHERE user_id = ? AND word_id = ? FOR UPDATE',
      [userId, wordId]
    );
    if (!prog) throw new HttpError(404, 'That word has not been introduced to this user');

    const [[sw]] = await conn.query(
      `SELECT sw.id, sw.surface, sw.surface_reading, s.en, s.jlpt, w.written, w.reading, w.glosses
       FROM sentence_words sw
       JOIN sentences s ON s.id = sw.sentence_id
       JOIN words w ON w.id = sw.word_id
       WHERE sw.word_id = ? AND sw.sentence_id = ? LIMIT 1`,
      [wordId, sentenceId]
    );
    if (!sw) throw new HttpError(404, 'Unknown word/sentence pair');

    const [alts] = await conn.query('SELECT reading FROM sentence_word_alt_readings WHERE sentence_word_id = ?', [sw.id]);
    const accepted = new Set([sw.surface_reading, ...alts.map((a) => a.reading)].map(normalizeGuess));
    const correct = accepted.has(normalizeGuess(guess));

    const levelBefore = prog.level;
    const wasDue = num(prog.due_at_count) <= num(user.cards_seen);
    const levelAfter = nextLevel(levelBefore, correct, wasDue);
    const cardsSeen = num(user.cards_seen) + 1;
    const dueAt = cardsSeen + intervalFor(levelAfter);
    const xpAwarded = correct ? xpForCorrect({ levelBefore, isFirstSighting: prog.times_seen === 0 }) : 0;
    const xp = num(user.xp) + xpAwarded;
    const userLevel = levelFromXp(xp);

    await conn.query(
      `UPDATE user_word_progress
         SET level = ?, due_at_count = ?, last_seen_count = ?, times_seen = times_seen + 1,
             times_correct = times_correct + ?, last_sentence_id = ?
       WHERE user_id = ? AND word_id = ?`,
      [levelAfter, dueAt, cardsSeen, correct ? 1 : 0, sentenceId, userId, wordId]
    );
    await conn.query(
      `UPDATE users
       SET cards_seen = ?, xp = ?, level = ?,
           session_cards_seen = session_cards_seen + 1
       WHERE id = ?`,
      [cardsSeen, xp, userLevel.level, userId]
    );
    
    const activityDate = dateInTimezone(timezone);

    await conn.query(
      `INSERT INTO user_daily_activity
       (user_id, activity_date, cards_seen, cards_correct)
       VALUES (?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         cards_seen = cards_seen + 1,
         cards_correct =
           cards_correct + VALUES(cards_correct)`,
      [userId, activityDate, correct ? 1 : 0]
    );
    
    const [review] = await conn.query(
      `INSERT INTO reviews (user_id, word_id, sentence_id, card_number, guess, correct, level_before, level_after, xp_awarded)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, wordId, sentenceId, cardsSeen, String(guess).slice(0, 128), correct ? 1 : 0, levelBefore, levelAfter, xpAwarded]
    );
    await conn.commit();

    result = {
      result: {
        reviewId: review.insertId,
        correct,
        surface: sw.surface,
        expectedReading: sw.surface_reading,
        alternateReadings: alts.map((a) => a.reading),
        translation: sw.en,
        word: { written: sw.written, reading: sw.reading, glosses: sw.glosses },
        levelBefore,
        levelAfter,
        xpAwarded,
      },
      user: {
        xp,
        level: userLevel.level,
        xpIntoLevel: userLevel.xpIntoLevel,
        xpForNext: userLevel.xpForNext,
        leveledUp: userLevel.level > user.level,
        cardsSeen,
      },
    };
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }

  result.next = await getNextCard(userId);
  return result;
}

// The user's latest answers, newest first, in the same shape the client builds for a live answer.
export async function getRecentReviews(userId, limit = 10) {
  const [rows] = await pool.query(
    `SELECT r.id, r.word_id, r.sentence_id, r.guess, r.correct, r.level_before, r.level_after, r.xp_awarded,
            sw.surface, sw.surface_reading, sw.start_idx, sw.end_idx,
            s.ja, s.en, s.jlpt, w.written, w.reading, w.glosses,
            (SELECT JSON_ARRAYAGG(a.reading) FROM sentence_word_alt_readings a WHERE a.sentence_word_id = sw.id) AS alternates
     FROM reviews r
     JOIN sentence_words sw ON sw.word_id = r.word_id AND sw.sentence_id = r.sentence_id
     JOIN sentences s ON s.id = r.sentence_id
     JOIN words w ON w.id = r.word_id
     WHERE r.user_id = ?
     ORDER BY r.id DESC
     LIMIT ?`,
    [userId, limit]
  );
  return rows.map((r) => ({
    id: r.id,
    wordId: r.word_id,
    sentenceId: r.sentence_id,
    surface: r.surface, // the word exactly as it appeared in the sentence
    correct: Boolean(r.correct),
    guess: r.guess,
    reading: r.surface_reading,
    level: r.level_after, // how well known it is now
    levelBefore: r.level_before,
    xpAwarded: r.xp_awarded,
    alternateReadings: r.alternates ?? [],
    sentence: {
      before: r.ja.slice(0, r.start_idx),
      target: r.ja.slice(r.start_idx, r.end_idx),
      after: r.ja.slice(r.end_idx),
      jlpt: r.jlpt
    },
    translation: r.en,
    word: { written: r.written, reading: r.reading, glosses: r.glosses },
  }));
}