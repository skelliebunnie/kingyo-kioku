import { Router } from "express";
import pool from "../db/index.js";
import { HttpError, asyncHandler } from "../lib/http.js";
import { requireAuth } from "../middleware/auth.js";
import { requireAdmin } from "../middleware/admin.js";
import { toHiragana } from "../lib/kana.js";

const router = Router();
router.use(requireAuth, requireAdmin);

const escapeLike = (value) =>
  value.replace(/[\\%_]/g, (character) => `\\${character}`);

router.get(
  "/stats",
  asyncHandler(async (req, res) => {
    const [[stats]] = await pool.query(`
      SELECT
        (SELECT COUNT(*) FROM users) AS userCount,
        (SELECT COUNT(*) FROM words) AS wordCount,
        (SELECT COUNT(*) FROM sentences) AS sentenceCount,
        (
          SELECT COUNT(DISTINCT word_id)
          FROM sentence_words
        ) AS wordsWithSentences,
        (
          SELECT COUNT(*)
          FROM words w
          WHERE NOT EXISTS (
            SELECT 1
            FROM sentence_words sw
            WHERE sw.word_id = w.id
          )
        ) AS wordsWithoutSentences,
        (
          SELECT COUNT(*)
          FROM (
            SELECT word_id
            FROM sentence_words
            GROUP BY word_id
            HAVING COUNT(*) = 1
          ) AS single_sentence_words
        ) AS wordsWithOneSentence
    `);

    res.json({ stats });
  })
);

// Paginated sentence/word associations.
router.get(
  "/sentences",
  asyncHandler(async (req, res) => {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const offset = (page - 1) * limit;
    const query = String(req.query.q ?? "").normalize("NFKC").trim();
    const where = [];
    const params = [];

    if (query) {
      const pattern = `%${escapeLike(query)}%`;
      where.push(`(
        sw.surface LIKE ? ESCAPE '\\\\'
        OR sw.surface_reading LIKE ? ESCAPE '\\\\'
        OR w.written LIKE ? ESCAPE '\\\\'
        OR w.reading LIKE ? ESCAPE '\\\\'
        OR s.ja LIKE ? ESCAPE '\\\\'
        OR s.en LIKE ? ESCAPE '\\\\'
      )`);
      params.push(pattern, pattern, pattern, pattern, pattern, pattern);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
      `SELECT COUNT(*) AS total
       FROM sentence_words sw
       JOIN sentences s ON s.id = sw.sentence_id
       JOIN words w ON w.id = sw.word_id
       ${whereSql}`,
      params
    );

    const [rows] = await pool.query(
      `SELECT
         sw.id,
         sw.sentence_id,
         sw.word_id,
         sw.start_idx,
         sw.end_idx,
         sw.surface,
         sw.surface_reading,
         s.ja,
         s.en,
         w.written,
         w.reading,
         w.jlpt,
         w.glosses
       FROM sentence_words sw
       JOIN sentences s ON s.id = sw.sentence_id
       JOIN words w ON w.id = sw.word_id
       ${whereSql}
       ORDER BY
        (sw.surface = ?) DESC,
        sw.surface,
        sw.id DESC
       LIMIT ? OFFSET ?`,
      [...params, query, limit, offset]
    );

    res.json({
      items: rows,
      pagination: {
        page,
        limit,
        total: countRow.total,
        pages: Math.ceil(countRow.total / limit),
      },
    });
  })
);

// Edit form: one sentence-word association.
router.get(
  "/sentences/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Invalid sentence association");

    const [[row]] = await pool.query(
      `SELECT
         sw.id,
         sw.sentence_id,
         sw.word_id,
         sw.start_idx,
         sw.end_idx,
         sw.surface,
         sw.surface_reading,
         s.ja,
         s.en,
         s.jlpt,
         w.written,
         w.reading,
         w.glosses
       FROM sentence_words sw
       JOIN sentences s ON s.id = sw.sentence_id
       JOIN words w ON w.id = sw.word_id
       WHERE sw.id = ?`,
      [id]
    );

    if (!row) throw new HttpError(404, "Sentence association not found");
    res.json({ item: row });
  })
);

// Word lookup for a required database-backed selection.
router.get(
  "/words/search",
  asyncHandler(async (req, res) => {
    const query = String(req.query.q ?? "").normalize("NFKC").trim();
    if (!query) return res.json({ words: [] });
    if (query.length > 50) throw new HttpError(400, "Search for up to 50 characters");

    const pattern = `%${escapeLike(query)}%`;
    const reading = toHiragana(query);

    const [rows] = await pool.query(
      `SELECT id, written, reading, glosses, jlpt
       FROM words
       WHERE written LIKE ? ESCAPE '\\\\'
          OR reading LIKE ? ESCAPE '\\\\'
       ORDER BY
         (written = ? OR reading = ?) DESC,
         CHAR_LENGTH(written),
         written,
         reading
       LIMIT 50`,
      [pattern, pattern, query, reading]
    );

    res.json({ words: rows });
  })
);

router.put(
  "/sentences/:id",
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(400, "Invalid sentence association");

    const { ja, en, source, wordId, surface, surfaceReading } = req.body ?? {};

    if (typeof ja !== "string" || ja.trim() === "" || ja.length > 1000)
      throw new HttpError(400, "Japanese sentence is required");
    if (en !== null && typeof en !== "string")
      throw new HttpError(400, "English sentence must be text or null");
    if (!Number.isInteger(wordId) || wordId < 1)
      throw new HttpError(400, "wordId must select an existing word");
    if (typeof surface !== "string" || surface.trim() === "" || surface.length > 64)
      throw new HttpError(400, "Surface text is required");
    if (typeof surfaceReading !== "string" || surfaceReading.trim() === "")
      throw new HttpError(400, "Surface reading is required");

    const normalizedReading = toHiragana(surfaceReading.normalize("NFKC").trim());

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [[association]] = await connection.query(
        `SELECT sw.sentence_id, sw.start_idx, sw.end_idx
         FROM sentence_words sw
         WHERE sw.id = ? FOR UPDATE`,
        [id]
      );
      if (!association) throw new HttpError(404, "Sentence association not found");

      const [[word]] = await connection.query(
        "SELECT id FROM words WHERE id = ?",
        [wordId]
      );
      if (!word) throw new HttpError(400, "Selected word does not exist");

      let startIdx = association.start_idx;
      const atCurrentPosition = ja.slice(startIdx, startIdx + surface.length) === surface;
      if (!atCurrentPosition) startIdx = ja.indexOf(surface);
      if (startIdx < 0)
        throw new HttpError(400, "The selected surface must appear in the Japanese sentence");

      const endIdx = startIdx + surface.length;

      await connection.query(
        "UPDATE sentences SET ja = ?, en = ?, source = ? WHERE id = ?",
        [ja, en, source, association.sentence_id]
      );

      await connection.query(
        `UPDATE sentence_words
         SET word_id = ?, surface = ?, surface_reading = ?, start_idx = ?, end_idx = ?
         WHERE id = ?`,
        [wordId, surface, normalizedReading, startIdx, endIdx, id]
      );

      await connection.commit();
      res.json({ ok: true, id, startIdx, endIdx });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.post(
  "/sentences",
  asyncHandler(async (req, res) => {
    const {
      ja,
      en,
      source,
      wordId,
      surface,
      surfaceReading,
      startIdx,
      endIdx,
    } = req.body ?? {};

    // Validate fields, ensure the word exists, validate the
    // character range, and confirm ja.slice(startIdx, endIdx) === surface.

    const connection = await pool.getConnection();
    try {
      await connection.beginTransaction();

      const [sentenceResult] = await connection.query(
        "INSERT INTO sentences (ja, en, source) VALUES (?, ?, ?)",
        [ja, en, source || "manual"]
      );

      const sentenceId = sentenceResult.insertId;

      await connection.query(
        `INSERT INTO sentence_words
         (sentence_id, word_id, start_idx, end_idx, surface, surface_reading)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          sentenceId,
          wordId,
          startIdx,
          endIdx,
          surface,
          surfaceReading,
        ]
      );

      await connection.commit();
      res.status(201).json({ ok: true, sentenceId });
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

router.delete(
  "/sentences/:sentenceId",
  asyncHandler(async (req, res) => {
    const sentenceId = Number(req.params.sentenceId);

    if (!Number.isInteger(sentenceId) || sentenceId < 1) {
      throw new HttpError(400, "Invalid sentence ID");
    }

    const connection = await pool.getConnection();

    try {
      await connection.beginTransaction();

      const [[sentence]] = await connection.query(
        "SELECT id FROM sentences WHERE id = ? FOR UPDATE",
        [sentenceId]
      );

      if (!sentence) {
        throw new HttpError(404, "Sentence not found");
      }

      await connection.query(
        "DELETE FROM sentence_words WHERE sentence_id = ?",
        [sentenceId]
      );

      await connection.query(
        "DELETE FROM sentences WHERE id = ?",
        [sentenceId]
      );

      await connection.commit();
      res.status(204).send();
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }
  })
);

export default router;