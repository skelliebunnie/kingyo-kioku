// src/routes/kanji.js - kanji details and words containing a given kanji
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler, num } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');
const parseJsonArray = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? JSON.parse(v) : []);

// Details for a single kanji character plus all vocabulary words in `words` that contain it,
// joined with this user's familiarity progress.
router.get(
  '/:character',
  asyncHandler(async (req, res) => {
    const character = String(req.params.character ?? '').trim();
    if ([...character].length !== 1) throw new HttpError(400, 'Expected a single kanji character');

    const [[kanjiRow]] = await pool.query(
      `SELECT id, written, kunyomi, onyomi, stroke_count, glosses, jlpt, grade, freq_mainichi_shinbun
       FROM kanji
       WHERE written = ?`,
      [character]
    );
    if (!kanjiRow) throw new HttpError(404, 'Kanji not found');

    const [wordRows] = await pool.query(
      `SELECT w.id, w.written, w.reading, w.glosses, w.jlpt,
              p.level, p.times_seen, p.times_correct
       FROM words w
       LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
       WHERE w.written LIKE ?
       ORDER BY (p.word_id IS NULL), COALESCE(w.jlpt, 0) DESC, CHAR_LENGTH(w.written), w.reading`,
      [req.userId, `%${escapeLike(character)}%`]
    );

    res.json({
      kanji: {
        id: kanjiRow.id,
        written: kanjiRow.written,
        kunyomi: parseJsonArray(kanjiRow.kunyomi),
        onyomi: parseJsonArray(kanjiRow.onyomi),
        strokeCount: kanjiRow.stroke_count,
        glosses: parseJsonArray(kanjiRow.glosses),
        jlpt: kanjiRow.jlpt,
        grade: kanjiRow.grade,
        freqMainichiShinbun: kanjiRow.freq_mainichi_shinbun,
      },
      words: wordRows.map((w) => ({
        id: w.id,
        written: w.written,
        reading: w.reading,
        glosses: parseJsonArray(w.glosses),
        jlpt: w.jlpt,
        level: w.level, // null = never seen
        timesSeen: num(w.times_seen),
        timesCorrect: num(w.times_correct),
      })),
    });
  })
);

export default router;
