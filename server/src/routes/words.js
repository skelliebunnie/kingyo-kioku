// src/routes/words.js  - find words to put in a list
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler } from '../lib/http.js';
import { toHiragana } from '../lib/kana.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const MAX_RESULTS = 30;
const escapeLike = (s) => s.replace(/[\\%_]/g, '\\$&');
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Search words by what's written (食べ), the reading (たべ or katakana), or the English meaning (eat).
//   ?q=...      what the person typed
//   ?kana=...   optional: q converted from romaji to hiragana by the client (taberu -> たべる), matched against readings
// Only words with at least one example sentence are returned, since those are the ones that can be studied.
router.get(
  '/search',
  asyncHandler(async (req, res) => {
    const q = String(req.query.q ?? '').normalize('NFKC').trim();
    const allWords = req.query.allWords === 'true';
    if (!q) {
      if (!allWords) return res.json({ words: [] });

      const [rows] = await pool.query(
        `SELECT w.id, w.written, w.reading, w.glosses, w.jlpt
         FROM words w
         ORDER BY CHAR_LENGTH(w.written), w.written, w.reading
         LIMIT ${MAX_RESULTS}`
      );
      return res.json({ words: rows });
    }

    if (q.length > 50) throw new HttpError(400, 'Search for up to 50 characters');

    const reading = toHiragana(q);
    const kana = typeof req.query.kana === 'string'
      ? toHiragana(req.query.kana.normalize('NFKC').trim()).slice(0, 50)
      : '';

    const matches = ['w.written LIKE ?', 'w.reading LIKE ?'];
    const params = [`${escapeLike(q)}%`, `${escapeLike(reading)}%`];

    if (kana && kana !== reading) {
      matches.push('w.reading LIKE ?');
      params.push(`${escapeLike(kana)}%`);
    }

    if (/[a-z]{2,}/i.test(q)) {
      matches.push('CAST(w.glosses AS CHAR) REGEXP ?');
      params.push(`\\b${escapeRegex(q)}`);
    }

    const sentenceRequirement = allWords
      ? ''
      : 'AND EXISTS (SELECT 1 FROM sentence_words x WHERE x.word_id = w.id)';

    const [rows] = await pool.query(
      `SELECT w.id, w.written, w.reading, w.glosses, w.jlpt
       FROM words w
       WHERE (${matches.join(' OR ')})
         ${sentenceRequirement}
       ORDER BY
         (w.written = ? OR w.reading = ?) DESC,
         CHAR_LENGTH(w.written),
         w.reading
       LIMIT ${MAX_RESULTS}`,
      [...params, q, reading]
    );

    res.json({ words: rows });
  })
);

export default router;
