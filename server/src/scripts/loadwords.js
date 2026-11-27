// src/scripts/loadWords.js  ->  node src/scripts/loadWords.js [path/to/words.json] [--sets-only]
// Loads words.json into `words` and creates/updates the system sets (one per JLPT N5-N1 level + "other").
import fs from 'node:fs/promises';
import pool from '../db/index.js';
import { SYSTEM_SETS } from '../lib/sets.js';

const args = process.argv.slice(2);
const setsOnly = args.includes('--sets-only');
const file = args.find((a) => !a.startsWith('--')) || 'src/data/words.json';

if (!setsOnly) {
  const words = JSON.parse(await fs.readFile(file, 'utf8'));
  const valid = words.filter(
    (w) => w.written && w.reading && w.written.length <= 64 && w.reading.length <= 64 && Array.isArray(w.glosses)
  );
  console.log(`${valid.length}/${words.length} words valid`);

  const BATCH = 1000;
  for (let i = 0; i < valid.length; i += BATCH) {
    const rows = valid.slice(i, i + BATCH).map((w) => [w.written, w.reading, JSON.stringify(w.glosses), w.jlpt ?? null]);
    await pool.query(
      'INSERT INTO words (written, reading, glosses, jlpt) VALUES ? AS new ' +
        'ON DUPLICATE KEY UPDATE glosses = new.glosses, jlpt = new.jlpt',
      [rows]
    );
  }
}

// Legacy 4-level (and earlier draft) system set names -> current N5-N1 names.
const LEGACY_SET_RENAMES = [
  ['JLPT 4 (easiest)', 'JLPT N5 (easiest)'],
  ['JLPT N4 (easiest)', 'JLPT N4'],
  ['JLPT 3', 'JLPT N4'],
  ['JLPT 2', 'JLPT N3'],
  ['JLPT 1 (hardest)', 'JLPT N1 (hardest)'],
];

const conn = await pool.getConnection();
try {
  await conn.beginTransaction();

  for (const [oldName, newName] of LEGACY_SET_RENAMES) {
    const [[legacy]] = await conn.query("SELECT id FROM sets WHERE kind = 'system' AND name = ?", [oldName]);
    if (!legacy) continue;

    const [[target]] = await conn.query("SELECT id FROM sets WHERE kind = 'system' AND name = ?", [newName]);
    if (target) {
      await conn.query(
        'INSERT IGNORE INTO user_active_sets (user_id, set_id) SELECT user_id, ? FROM user_active_sets WHERE set_id = ?',
        [target.id, legacy.id]
      );
      await conn.query('DELETE FROM sets WHERE id = ?', [legacy.id]);
    } else {
      await conn.query('UPDATE sets SET name = ? WHERE id = ?', [newName, legacy.id]);
    }
  }

  for (const s of SYSTEM_SETS) {
    let [[set]] = await conn.query("SELECT id FROM sets WHERE kind = 'system' AND name = ?", [s.name]);
    if (!set) {
      const [res] = await conn.query("INSERT INTO sets (name, description, kind) VALUES (?, ?, 'system')", [
        s.name,
        s.description,
      ]);
      set = { id: res.insertId };
    } else {
      await conn.query('UPDATE sets SET description = ? WHERE id = ?', [s.description, set.id]);
    }

    await conn.query('DELETE FROM set_words WHERE set_id = ?', [set.id]);
    const [res] = await conn.query(
      `INSERT INTO set_words (set_id, word_id) SELECT ?, id FROM words WHERE ${s.jlpt === null ? 'jlpt IS NULL' : 'jlpt = ?'}`,
      s.jlpt === null ? [set.id] : [set.id, s.jlpt]
    );
    console.log(`${s.name}: ${res.affectedRows} words`);
  }

  await conn.commit();
} catch (err) {
  await conn.rollback();
  throw err;
} finally {
  conn.release();
}

await pool.end();