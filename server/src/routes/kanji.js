// src/routes/kanji.js - kanji details and words containing a given kanji
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler, num } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');
const parseJsonArray = (v) => (Array.isArray(v) ? v : typeof v === 'string' ? JSON.parse(v) : []);

router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const query = String(req.query.q ?? '').trim();
    if (!query) return res.json({ kanji: [] });
    if (query.length > 100) throw new HttpError(400, 'Search is too long');

    const pattern = `%${escapeLike(query)}%`;
    console.log(req.query);
    
    const withSentencesOnly =
      String(req.query.withSentencesOnly ?? "true").toLowerCase() === "true";

    const sentenceFilter = withSentencesOnly
      ? `AND EXISTS (
          SELECT 1
          FROM words w
          JOIN sentence_words sw ON sw.word_id = w.id
          WHERE w.written LIKE CONCAT('%', k.written, '%')
            AND w.glosses IS NOT NULL
            AND w.glosses NOT IN ('', '[]', 'null')
        )`
      : "";

    const [rows] = await pool.query(
      `SELECT k.id, k.written, k.kunyomi, k.onyomi,
              k.stroke_count, k.glosses, k.jlpt, k.grade
       FROM kanji k
       WHERE (k.written LIKE ?
          OR CAST(k.kunyomi AS CHAR) LIKE ?
          OR CAST(k.onyomi AS CHAR) LIKE ?
          OR CAST(k.glosses AS CHAR) LIKE ?)
       AND k.glosses IS NOT NULL
       AND k.glosses NOT IN ('', '[]', 'null')
       ${sentenceFilter}
       ORDER BY CASE WHEN k.written = ? THEN 0 ELSE 1 END,
                k.jlpt DESC,
                k.grade ASC,
                k.written ASC
       LIMIT 50`,
      [pattern, pattern, pattern, pattern, query]
    );
    
    
    res.json({
      kanji: rows.map((row) => ({
        id: row.id,
        written: row.written,
        kunyomi: parseJsonArray(row.kunyomi),
        onyomi: parseJsonArray(row.onyomi),
        strokeCount: row.stroke_count,
        glosses: parseJsonArray(row.glosses),
        jlpt: row.jlpt,
        grade: row.grade,
      })),
    });
  })
);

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
       LEFT JOIN user_word_progress p
         ON p.word_id = w.id AND p.user_id = ?
       WHERE w.written LIKE ?
         AND w.glosses IS NOT NULL
         AND w.glosses NOT IN ('', '[]', 'null')
       ORDER BY (p.word_id IS NULL),
                COALESCE(w.jlpt, 0) DESC,
                CHAR_LENGTH(w.written),
                w.reading`,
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
