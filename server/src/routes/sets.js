// src/routes/sets.js  - which sets are in rotation, and the lists users create themselves
import { Router } from 'express';
import pool from '../db/index.js';
import { HttpError, asyncHandler, num, parseId } from '../lib/http.js';
import { SET_ORDER_SQL } from '../lib/sets.js';
import { requireAuth } from '../middleware/auth.js';

// CONSTANTS
const router = Router();
router.use(requireAuth);

const MAX_LISTS = 50; // per user
const MAX_WORDS = 2000; // per list

// FUNCTIONS
const listSummary = (set, wordCount) => ({
  id: set.id,
  name: set.name,
  description: set.description,
  kind: set.kind || 'custom',
  isPublic: Boolean(set.is_public),
  ownerId: set.owner_id,
  canEdit: Boolean(set.can_edit),
  active: Boolean(set.active),
  wordCount,
  ownerUsername: set.owner_username,
  createdAt: set.created_at,
  updatedAt: set.updated_at
});

async function listSets(userId) {
  const [sets] = await pool.query(
    `SELECT s.id, s.name, s.description, s.kind, s.is_public, s.created_at, s.updated_at,
            s.owner_id, u.username AS owner_username,
            (s.owner_id = ?) AS can_edit,
            EXISTS (
              SELECT 1
              FROM user_active_sets uas
              WHERE uas.user_id = ? AND uas.set_id = s.id
            ) AS active
     FROM sets s
     JOIN users u ON u.id = s.owner_id
     WHERE s.kind = 'custom'
       AND (
         s.owner_id = ?
         OR EXISTS (
           SELECT 1
           FROM user_set_collections usc
           WHERE usc.user_id = ? AND usc.set_id = s.id
         )
       )
     GROUP BY s.id
     ORDER BY can_edit DESC, s.name ASC`,
    [userId, userId, userId, userId]
  );

  const results = [];
  for (const set of sets) {
    const [[count]] = await pool.query(
      "SELECT COUNT(*) AS word_count FROM set_words WHERE set_id = ?",
      [set.id]
    );

    results.push(listSummary(set, Number(count.word_count)));
  }

  return results;
}

async function listPublicSets(userId) {
  const [rows] = await pool.query(
    `SELECT s.id, s.name, s.description, s.kind, s.is_public, s.created_at, s.updated_at,
      u.username AS owner_username,
      (uas.user_id IS NOT NULL) AS active,
      (SELECT COUNT(*)
      FROM set_words sw
      WHERE sw.set_id = s.id
        AND EXISTS (
          SELECT 1 FROM sentence_words x
          WHERE x.word_id = sw.word_id
        )) AS word_count
      FROM sets s
      JOIN users u ON u.id = s.owner_id
      LEFT JOIN user_active_sets uas
          ON uas.set_id = s.id
        AND uas.user_id = ?
      WHERE s.kind = 'custom'
      AND s.is_public = 1
      AND s.owner_id IS NOT NULL
      AND s.owner_id <> ?
      AND NOT EXISTS (
      SELECT 1
      FROM user_set_collections usc
      WHERE usc.set_id = s.id
        AND usc.user_id = ?
      )
      ORDER BY s.name`,
    [userId, userId, userId]
  );
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    description: r.description,
    kind: r.kind,
    isPublic: Boolean(r.is_public),
    active: Boolean(r.active),
    wordCount: num(r.word_count),
    ownerUsername: r.owner_username,
    createdAt: r.created_at,
    updatedAt: r.updated_at
  }));
}

async function listActiveSets(userId) {
  const [sets] = await pool.query(
    `SELECT
       s.id,
       s.name,
       s.description,
       s.kind,
       s.is_public,
       s.created_at,
       s.updated_at,
       s.owner_id,
       u.username AS owner_username,
       (s.owner_id = ?) AS can_edit,
       EXISTS (
         SELECT 1
         FROM user_active_sets uas
         WHERE uas.user_id = ? AND uas.set_id = s.id
       ) AS active
       FROM sets s
       LEFT JOIN users u ON u.id = s.owner_id
       WHERE s.owner_id IS NULL
          OR s.owner_id = ?
          OR EXISTS (
            SELECT 1
            FROM user_set_collections usc
            WHERE usc.user_id = ? AND usc.set_id = s.id
          )
     GROUP BY s.id
     ORDER BY s.owner_id IS NOT NULL DESC, s.name ASC`,
    [userId, userId, userId, userId]
  );

  const results = [];
  for (const set of sets) {
    const [[count]] = await pool.query(
      `SELECT
         COUNT(*) AS word_count,
         COUNT(CASE WHEN w.has_kanji = 1 THEN 1 END) AS kanji_count
       FROM set_words sw
       JOIN words w ON w.id = sw.word_id
       WHERE sw.set_id = ?`,
      [set.id]
    );

    results.push({
      ...listSummary(set, num(count.word_count)),
      kanjiCount: num(count.kanji_count),
      active: Boolean(set.active),
    });
  }

  return results;
}

// Checks the body of a create/save request and returns it cleaned up.
function parseList(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  if (!name || name.length > 100) throw new HttpError(400, 'Give the list a name of up to 100 characters');

  const description = typeof body.description === 'string' ? body.description.trim() : '';
  if (description.length > 255) throw new HttpError(400, 'The description can be at most 255 characters');

  const isPublic = typeof body.isPublic === 'boolean' ? body.isPublic : false;

  const { wordIds } = body;
  const validIds = Array.isArray(wordIds) && wordIds.every((id) => Number.isInteger(id) && id > 0);
  if (!validIds || wordIds.length === 0 || wordIds.length > MAX_WORDS)
    throw new HttpError(400, `Choose between 1 and ${MAX_WORDS} words`);

  return { name, description: description || null, isPublic, wordIds: [...new Set(wordIds)] };
}

async function assertWordsExist(wordIds) {
  const [rows] = await pool.query('SELECT id FROM words WHERE id IN (?)', [wordIds]);
  if (rows.length !== wordIds.length) throw new HttpError(400, "Some of those words don't exist");
}

async function ownedList(listId, userId) {
  const [[set]] = await pool.query(
    "SELECT id, name, description, is_public, created_at, updated_at FROM sets WHERE id = ? AND owner_id = ? AND kind = 'custom'",
    [listId, userId]
  );
  if (!set) throw new HttpError(404, 'List not found');
  return set;
}

// ROUTES
router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ sets: await listSets(req.userId) });
  })
);

router.get(
  '/public',
  asyncHandler(async (req, res) => {
    res.json({ sets: await listPublicSets(req.userId) });
  })
);

router.get(
  '/active',
  asyncHandler(async (req, res) => {
    res.json({ sets: await listActiveSets(req.userId) });
  })
);

router.put(
  '/active',
  asyncHandler(async (req, res) => {
    const { setIds } = req.body ?? {};
    if (
      !Array.isArray(setIds) ||
      setIds.length > 100 ||
      !setIds.every((id) => Number.isInteger(id) && id > 0)
    ) {
      throw new HttpError(400, 'setIds must be an array of set ids');
    }

    const unique = [...new Set(setIds)];

    if (unique.length) {
      const [visible] = await pool.query(
        `SELECT s.id
         FROM sets s
         WHERE s.id IN (?) AND (
           s.owner_id IS NULL
           OR s.owner_id = ?
           OR EXISTS (
             SELECT 1
             FROM user_set_collections usc
             WHERE usc.user_id = ? AND usc.set_id = s.id
           )
         )`,
        [unique, req.userId, req.userId]
      );

      if (visible.length !== unique.length) {
        throw new HttpError(400, 'One or more sets are not available');
      }
    }

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query(
        'DELETE FROM user_active_sets WHERE user_id = ?',
        [req.userId]
      );

      if (unique.length) {
        await conn.query(
          'INSERT INTO user_active_sets (user_id, set_id) VALUES ?',
          [unique.map((id) => [req.userId, id])]
        );
      }

      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }

    res.json({ sets: await listActiveSets(req.userId) });
  })
);

// ---- lists users create themselves ----

// Create a list. Body: { name, description?, isPublic?, wordIds: [...], activate? }
// With activate: true it's also switched on for studying right away.
// With is_public: true it's available to other users to add to their own "collection" of lists for studying
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, description, isPublic, wordIds } = parseList(req.body ?? {});
    const activate = req.body.activate === true;
    await assertWordsExist(wordIds);

    const [[{ c }]] = await pool.query("SELECT COUNT(*) AS c FROM sets WHERE owner_id = ? AND kind = 'custom'", [req.userId]);
    if (num(c) >= MAX_LISTS) throw new HttpError(400, `You can have up to ${MAX_LISTS} lists`);

    const conn = await pool.getConnection();
    let listId;
    try {
      await conn.beginTransaction();
      const [made] = await conn.query("INSERT INTO sets (name, description, is_public, kind, owner_id) VALUES (?, ?, ?, 'custom', ?)", [
        name,
        description,
        isPublic,
        req.userId,
      ]);
      listId = made.insertId;
      await conn.query('INSERT INTO set_words (set_id, word_id) VALUES ?', [wordIds.map((id) => [listId, id])]);
      // Add the user's newly created set to their collection without changing
      // collections for their other sets.
      await conn.query(
        'INSERT IGNORE INTO user_set_collections (user_id, set_id) VALUES (?, ?)',
        [req.userId, listId]
      );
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

// Save changes to one of your own lists. Body: { name, description?, is_public?, wordIds: [...] }  (the words replace the old ones)
router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const listId = parseId(req.params.id, 'list id');
    await ownedList(listId, req.userId);
    const { name, description, isPublic, wordIds } = parseList(req.body ?? {});
    await assertWordsExist(wordIds);

    const conn = await pool.getConnection();
    try {
      await conn.beginTransaction();
      await conn.query('UPDATE sets SET name = ?, description = ?, is_public = ? WHERE id = ? AND owner_id = ?', [name, description, isPublic, listId, req.userId]);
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

// Toggle whether one of the user's own lists is public.
router.patch(
  '/toggle-availability/:id',
  asyncHandler(async (req, res) => {
    const listId = parseId(req.params.id, 'list id');

    if (typeof req.body?.isPublic !== 'boolean') {
      throw new HttpError(400, 'isPublic must be a boolean');
    }

    const [result] = await pool.query(
      `UPDATE sets
       SET is_public = ?
       WHERE id = ?
         AND owner_id = ?
         AND kind = 'custom'`,
      [req.body.isPublic, listId, req.userId]
    );

    if (result.affectedRows === 0) {
      throw new HttpError(404, 'List not found');
    }

    res.json({
      set: await ownedList(listId, req.userId),
    });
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

// COLLECTION HANDLING
router.post(
  "/:id/copy",
  asyncHandler(async (req, res) => {
    const sourceId = parseId(req.params.id, "list id");
    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      const [[source]] = await conn.query(
        `SELECT s.id, s.name, s.description, u.username AS owner_username
         FROM sets s
         JOIN users u ON u.id = s.owner_id
         WHERE s.id = ?
           AND s.kind = 'custom'
           AND s.is_public = 1
           AND s.owner_id IS NOT NULL
           AND s.owner_id <> ?`,
        [sourceId, req.userId]
      );

      if (!source) {
        throw new HttpError(404, "Public list not found");
      }

      const [[{ count }]] = await conn.query(
        "SELECT COUNT(*) AS count FROM sets WHERE owner_id = ? AND kind = 'custom'",
        [req.userId]
      );

      if (num(count) >= MAX_LISTS) {
        throw new HttpError(400, `You can have up to ${MAX_LISTS} lists`);
      }

      const [wordRows] = await conn.query(
        "SELECT word_id FROM set_words WHERE set_id = ?",
        [sourceId]
      );

      if (wordRows.length > MAX_WORDS) {
        throw new HttpError(400, `A copied list cannot exceed ${MAX_WORDS} words`);
      }

      const [existing] = await conn.query(
        "SELECT name FROM sets WHERE owner_id = ? AND kind = 'custom'",
        [req.userId]
      );

      const existingNames = new Set(existing.map((row) => row.name));
      const username = source.owner_username;
      let copyName;
      let copyNumber = 1;

      do {
        const suffix = copyNumber === 1
          ? ` — by ${username}`
          : ` — by ${username} (${copyNumber})`;

        const sourceLength = Math.max(1, 100 - [...suffix].length);
        const sourceName = [...source.name.trim()].slice(0, sourceLength).join("").trim();
        copyName = `${sourceName}${suffix}`;
        copyNumber++;
      } while (existingNames.has(copyName));

      const [created] = await conn.query(
        `INSERT INTO sets
         (name, description, is_public, kind, owner_id)
         VALUES (?, ?, 0, 'custom', ?)`,
        [copyName, source.description, req.userId]
      );

      if (wordRows.length) {
        await conn.query(
          "INSERT INTO set_words (set_id, word_id) VALUES ?",
          [wordRows.map((row) => [created.insertId, row.word_id])]
        );
      }

      await conn.query(
        "INSERT INTO user_set_collections (user_id, set_id) VALUES (?, ?) ON DUPLICATE KEY UPDATE set_id = set_id",
        [req.userId, created.insertId]
      );

      await conn.commit();

      res.status(201).json({
        set: {
          id: created.insertId,
          name: copyName,
          description: source.description,
          kind: "custom",
          isPublic: false,
          wordCount: wordRows.length,
        },
      });
    } catch (err) {
      await conn.rollback();

      if (err.code === "ER_DUP_ENTRY") {
        throw new HttpError(409, "You already have a list with that name");
      }

      throw err;
    } finally {
      conn.release();
    }
  })
);

router.post(
  "/:id/collect",
  asyncHandler(async (req, res) => {
    const setId = req.params.id;

    await pool.query(
      `INSERT IGNORE INTO user_set_collections (user_id, set_id)
       SELECT ?, s.id
       FROM sets s
       WHERE s.id = ?
         AND s.owner_id <> ?
         AND s.kind = 'custom'
         AND s.is_public = 1`,
      [req.userId, setId, req.userId]
    );

    res.status(204).end();
  })
);

router.delete(
  "/:id/collect",
  asyncHandler(async (req, res) => {
    const setId = Number(req.params.id);

    if (!Number.isInteger(setId) || setId < 1) {
      throw new HttpError(400, "Invalid list id");
    }

    const conn = await pool.getConnection();

    try {
      await conn.beginTransaction();

      // Only remove the relationship for this user.
      await conn.query(
        `DELETE FROM user_set_collections
         WHERE user_id = ? AND set_id = ?`,
        [req.userId, setId]
      );

      // Stop collected sets from remaining active in this user's rotation.
      await conn.query(
        `DELETE FROM user_active_sets
         WHERE user_id = ? AND set_id = ?`,
        [req.userId, setId]
      );

      await conn.commit();
      res.json({ success: true });
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      conn.release();
    }
  })
);

export default router;