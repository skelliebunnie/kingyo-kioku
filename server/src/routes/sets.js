// src/routes/sets.js  - which sets are in rotation, and the lists users create themselves
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler, num, parseId } from '../lib/http.js';
import { SET_ORDER_SQL } from '../lib/sets.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

async function listSets(userId) {
  const [rows] = await pool.query(
    `SELECT s.id, s.name, s.description, s.kind, s.\`public\` AS is_public,
            (uas.user_id IS NOT NULL) AS active,
            (SELECT COUNT(*) FROM set_words sw
              WHERE sw.set_id = s.id
                AND EXISTS (SELECT 1 FROM sentence_words x WHERE x.word_id = sw.word_id)) AS word_count
     FROM sets s
     LEFT JOIN user_active_sets uas ON uas.set_id = s.id AND uas.user_id = ?
     WHERE s.owner_id IS NULL OR s.owner_id = ?
     ORDER BY ${SET_ORDER_SQL}`,
    [userId, userId]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    kind: r.kind,
    isPublic: Boolean(r.is_public),
    active: Boolean(r.active),
    wordCount: num(r.word_count),
  }));
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ sets: await listSets(req.userId) });
  })
);

router.put(
  '/active',
  asyncHandler(async (req, res) => {
    const { setIds } = req.body ?? {};
    if (!Array.isArray(setIds) || setIds.length > 100 || !setIds.every((id) => Number.isInteger(id) && id > 0))
      throw new HttpError(400, 'setIds must be an array of set ids');
    const unique = [...new Set(setIds)];

    if (unique.length) {
      const [visible] = await pool.query('SELECT id FROM sets WHERE id IN (?) AND (owner_id IS NULL OR owner_id = ?)', [
        unique,
        req.userId,
      ]);
      if (visible.length !== unique.length) throw new HttpError(400, 'One or more sets are not available');
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('DELETE FROM user_active_sets WHERE user_id = ?', [req.userId]);
      if (unique.length)
        await conn.query('INSERT INTO user_active_sets (user_id, set_id) VALUES ?', [unique.map((id) => [req.userId, id])]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
    res.json({ sets: await listSets(req.userId) });
  })
);

// ---- lists users create themselves ----

const MAX_LISTS = 50; // per user
const MAX_WORDS = 2000; // per list

// Checks the body of a create/save request and returns it cleaned up.
function parseList(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) throw new HttpError(400, 'Give the list a name of up to 100 characters');

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 255) throw new HttpError(400, 'The description can be at most 255 characters');

  const { wordIds } = body;
  const validIds = Array.isArray(wordIds) && wordIds.every((id) => Number.isInteger(id) && id > 0);
  if (!validIds || wordIds.length === 0 || wordIds.length > MAX_WORDS)
    throw new HttpError(400, `Choose between 1 and ${MAX_WORDS} words`);

  return { name, description: description || null, wordIds: [...new Set(wordIds)] };
}

async function assertWordsExist(wordIds) {
  const [rows] = await pool.query('SELECT id FROM words WHERE id IN (?)', [wordIds]);
  if (rows.length !== wordIds.length) throw new HttpError(400, "Some of those words don't exist");
}

async function ownedList(listId, userId) {
  const [[set]] = await pool.query(
    "SELECT id, name, description, `public` AS is_public FROM sets WHERE id = ? AND owner_id = ? AND kind = 'custom'",
    [listId, userId]
  );
  if (!set) throw new HttpError(404, 'List not found');
  return set;
}

const listSummary = (set, wordCount) => ({
  id: set.id,
  name: set.name,
  description: set.description,
  kind: 'custom',
  isPublic: Boolean(set.is_public),
  wordCount,
});

// Create a list. Body: { name, description?, wordIds: [...], activate? }
// With activate: true it's also switched on for studying right away.
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, description, wordIds } = parseList(req.body ?? {});
    const activate = req.body.activate === true;
    await assertWordsExist(wordIds);

    const [[{ c }]] = await pool.query("SELECT COUNT(*) AS c FROM sets WHERE owner_id = ? AND kind = 'custom'", [req.userId]);
    if (num(c) >= MAX_LISTS) throw new HttpError(400, `You can have up to ${MAX_LISTS} lists`);

    const conn = await pool.getConnection();
    let listId;
    try {
      await conn.beginTransaction();
      const [made] = await conn.query("INSERT INTO sets (name, description, kind, owner_id) VALUES (?, ?, 'custom', ?)", [
        name,
        description,
        req.userId,
      ]);
      listId = made.insertId;
      await conn.query('INSERT INTO set_words (set_id, word_id) VALUES ?', [wordIds.map((id) => [listId, id])]);
      if (activate) await conn.query('INSERT IGNORE INTO user_active_sets (user_id, set_id) VALUES (?, ?)', [req.userId, listId]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You already have a list with that name');
      throw err;
    } finally {
      conn.release();
    }

    res.status(201).json({ set: listSummary(await ownedList(listId, req.userId), wordIds.length), activated: activate });
  })
);

// One of your own lists with its words, for editing.
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const set = await ownedList(parseId(req.params.id, 'list id'), req.userId);
    const [words] = await pool.query(
      `SELECT w.id, w.written, w.reading, w.glosses, w.jlpt
       FROM set_words sw JOIN words w ON w.id = sw.word_id
       WHERE sw.set_id = ?
       ORDER BY w.reading, w.written`,
      [set.id]
    );
    res.json({ set: listSummary(set, words.length), words });
  })
);

// Save changes to one of your own lists. Body: { name, description?, wordIds: [...] }  (the words replace the old ones)
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const listId = parseId(req.params.id, 'list id');
    await ownedList(listId, req.userId);
    const { name, description, wordIds } = parseList(req.body ?? {});
    await assertWordsExist(wordIds);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE sets SET name = ?, description = ? WHERE id = ? AND owner_id = ?', [name, description, listId, req.userId]);
      await conn.query('DELETE FROM set_words WHERE set_id = ?', [listId]);
      await conn.query('INSERT INTO set_words (set_id, word_id) VALUES ?', [wordIds.map((id) => [listId, id])]);
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      if (err.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'You already have a list with that name');
      throw err;
    } finally {
      conn.release();
    }

    res.json({ set: listSummary(await ownedList(listId, req.userId), wordIds.length) });
  })
);

// Delete one of your own lists. Its word links and its "studying" switch go with it (foreign keys cascade).
// Progress on the words themselves is kept: that belongs to the user and the word, not to the list.
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const listId = parseId(req.params.id, 'list id');
    const [result] = await pool.query("DELETE FROM sets WHERE id = ? AND owner_id = ? AND kind = 'custom'", [listId, req.userId]);
    if (result.affectedRows === 0) throw new HttpError(404, 'List not found'); // missing, someone else's, or a built-in list
    res.status(204).end();
  })
);

export default router;