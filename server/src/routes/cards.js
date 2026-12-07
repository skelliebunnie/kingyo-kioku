// src/routes/cards.js  - the flashcard page
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler, num } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { requireAdmin } from '../middleware/admin.js';
import { getNextCard, submitAnswer, getRecentReviews } from '../services/cards.js';

const router = Router();
router.use(requireAuth);
router.use(requireAdmin);

router.post(
  "/session/start",
  asyncHandler(async (req, res) => {
    await pool.query(
      `UPDATE users
       SET session_cards_seen = 0,
           session_started_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [req.userId]
    );

    res.json({ started: true });
  })
);

// Next card, or { card: null, reason } when there is nothing to show.
router.get(
  '/next',
  asyncHandler(async (req, res) => {
    const card = await getNextCard(req.userId);
    if (card) return res.json({ card });
    const [[{ c }]] = await pool.query('SELECT COUNT(*) AS c FROM user_active_sets WHERE user_id = ?', [req.userId]);
    res.json({ card: null, reason: num(c) === 0 ? 'no_active_sets' : 'no_words' });
  })
);

// Latest answers, newest first. ?limit=10 (max 20)
router.get(
  '/recent',
  asyncHandler(async (req, res) => {
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit, 10) || 10));
    res.json({ recent: await getRecentReviews(req.userId, limit) });
  })
);

router.post(
  "/answer",
  asyncHandler(async (req, res) => {
    const { wordId, sentenceId, guess, timezone } = req.body ?? {};

    if (
      !Number.isInteger(wordId) ||
      !Number.isInteger(sentenceId)
    ) {
      throw new HttpError(400, "wordId and sentenceId are required");
    }

    if (
      typeof guess !== "string" ||
      guess.length > 100
    ) {
      throw new HttpError(
        400,
        "guess must be a string of at most 100 characters"
      );
    }

    if (
      timezone !== undefined &&
      (
        typeof timezone !== "string" ||
        timezone.length === 0 ||
        timezone.length > 100
      )
    ) {
      throw new HttpError(
        400,
        "timezone must be a valid timezone string"
      );
    }

    res.json(
      await submitAnswer(req.userId, {
        wordId,
        sentenceId,
        guess,
        timezone,
      })
    );
  })
);

export default router;