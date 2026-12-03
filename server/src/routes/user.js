// src/routes/user.js  - data for the user info page
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler, num } from '../lib/http.js';
import { requireAuth } from '../middleware/auth.js';
import { levelFromXp } from '../lib/xp.js';

const router = Router();
router.use(requireAuth);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const [[u]] = await pool.query(
      'SELECT id, username, email, xp, level, cards_seen, role, learning_limit, created_at FROM users WHERE id = ?',
      [req.userId]
    );
    if (!u) throw new HttpError(401, 'User not found');

    const [[prog]] = await pool.query(
      'SELECT COUNT(*) AS introduced, COALESCE(SUM(level = 4), 0) AS mastered FROM user_word_progress WHERE user_id = ?',
      [req.userId]
    );
    const [[rev]] = await pool.query(
      'SELECT COUNT(*) AS total, COALESCE(SUM(correct), 0) AS correct FROM reviews WHERE user_id = ?',
      [req.userId]
    );

    const { level, xpIntoLevel, xpForNext } = levelFromXp(num(u.xp));
    const total = num(rev.total);
    res.json({
      user: {
        id: u.id,
        username: u.username,
        email: u.email,
        createdAt: u.created_at,
        xp: num(u.xp),
        role: u.role,
        learningLimit: num(u.learning_limit),
        level,
        xpIntoLevel,
        xpForNext,
      },
      stats: {
        cardsSeen: num(u.cards_seen),
        wordsIntroduced: num(prog.introduced),
        wordsMastered: num(prog.mastered),
        totalReviews: total,
        correctReviews: num(rev.correct),
        accuracy: total ? num(rev.correct) / total : null,
      },
    });
  })
);

router.patch(
  '/learning-limit',
  asyncHandler(async (req, res) => {
    const learningLimit = Number(req.body?.learningLimit);

    if (!Number.isInteger(learningLimit) || learningLimit < 1 || learningLimit > 200) {
      throw new HttpError(400, 'Learning limit must be between 1 and 200');
    }

    await pool.query(
      'UPDATE users SET learning_limit = ? WHERE id = ?',
      [learningLimit, req.userId]
    );

    res.json({ learningLimit });
  })
);

router.post(
  '/reset-stats',
  asyncHandler(async (req, res) => {
    const conn = await pool.getConnection();
    
    try {
      await conn.beginTransaction();
      
      await conn.query(
        'DELETE FROM reviews WHERE user_id = ?',
        [req.userId]
      );

      await conn.query(
        'DELETE FROM user_word_progress WHERE user_id = ?',
        [req.userId]
      );

      await conn.query(
        `UPDATE users
         SET xp = 0,
             level = 1,
             cards_seen = 0,
             last_intro_count = 0
         WHERE id = ?`,
        [req.userId]
      );

      await conn.commit();
      res.json({ success: true });
      // console.log({userId : req.userId});
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

router.post(
  '/session/start',
  asyncHandler(async (req, res) => {
    await pool.query(
      `UPDATE users
       SET session_cards_seen = 0,
           session_started_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [req.userId]
    );

    res.json({ sessionCardsSeen: 0 });
  })
);

export default router;