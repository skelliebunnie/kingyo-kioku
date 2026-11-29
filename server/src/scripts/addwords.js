// src/scripts/addwords.js  ->  node src/scripts/addwords.js [path/to/file.json]
//
// Adds or updates hand-entered vocabulary words in `words` and syncs them into the matching
// built-in JLPT system set (N5-N1 or "Other jōyō kanji"). Safe to re-run.
//
// The file (default src/data/manual-words.json) is a JSON array like:
//
//   [
//     {
//       "written": "伝言板",                  // word as written (up to 64 chars)
//       "reading": "でんごんばん",            // kana reading (hiragana/katakana, up to 64 chars)
//       "glosses": ["message board", "bulletin board"],
//       "jlpt": 2                            // optional 5-1 scale (5 = N5 easiest, 1 = N1 hardest, or null)
//     }
//   ]
import fs from 'node:fs/promises';
import pool from '../db/index.js';
import { SYSTEM_SETS } from '../lib/sets.js';

const KANA_ONLY = /^[\u3041-\u3096\u30A1-\u30FAー]+$/;
const file = process.argv[2] || 'src/data/manual-words.json';

let added = 0;
let updated = 0;
const problems = [];

try {
  const entries = JSON.parse(await fs.readFile(file, 'utf8'));
  if (!Array.isArray(entries)) throw new Error(`${file} must contain a JSON array`);

  // Resolve system set IDs once by jlpt level (5..1, or null for Other jōyō kanji).
  const setIdByJlpt = new Map();
  for (const s of SYSTEM_SETS) {
    let [[set]] = await pool.query("SELECT id FROM sets WHERE kind = 'system' AND name = ?", [s.name]);
    if (!set) {
      const [res] = await pool.query("INSERT INTO sets (name, description, kind) VALUES (?, ?, 'system')", [
        s.name,
        s.description,
      ]);
      set = { id: res.insertId };
    }
    setIdByJlpt.set(s.jlpt, set.id);
  }
  const systemSetIds = [...setIdByJlpt.values()];

  for (const [i, e] of entries.entries()) {
    const label = `#${i + 1} (${e?.written ?? '?'})`;
    try {
      const written = typeof e?.written === 'string' ? e.written.trim() : '';
      if (!written || written.length > 64) throw new Error('"written" must be a non-empty string of up to 64 characters');

      const reading = typeof e?.reading === 'string' ? e.reading.trim() : '';
      if (!reading || reading.length > 64 || !KANA_ONLY.test(reading)) {
        throw new Error('"reading" must be kana (hiragana/katakana) of up to 64 characters');
      }

      if (!Array.isArray(e.glosses) || e.glosses.length === 0) {
        throw new Error('"glosses" must be a non-empty array of strings');
      }
      const glosses = e.glosses.map((g) => {
        if (typeof g !== 'string' || !g.trim()) throw new Error('"glosses" entries must be non-empty strings');
        return g.trim();
      });

      const jlpt = e.jlpt ?? null;
      if (jlpt !== null && (!Number.isInteger(jlpt) || jlpt < 1 || jlpt > 5)) {
        throw new Error('"jlpt" must be an integer from 1 to 5, or null');
      }

      const [[existing]] = await pool.query('SELECT id FROM words WHERE written = ? AND reading = ?', [written, reading]);
      let wordId = existing?.id;

      if (!wordId) {
        const [res] = await pool.query('INSERT INTO words (written, reading, glosses, jlpt) VALUES (?, ?, ?, ?)', [
          written,
          reading,
          JSON.stringify(glosses),
          jlpt,
        ]);
        wordId = res.insertId;
        added++;
      } else {
        await pool.query('UPDATE words SET glosses = ?, jlpt = ? WHERE id = ?', [
          JSON.stringify(glosses),
          jlpt,
          wordId,
        ]);
        updated++;
      }

      // Sync membership in the built-in JLPT system sets.
      const targetSetId = setIdByJlpt.get(jlpt);
      if (targetSetId) {
        await pool.query('DELETE FROM set_words WHERE word_id = ? AND set_id IN (?) AND set_id <> ?', [
          wordId,
          systemSetIds,
          targetSetId,
        ]);
        await pool.query('INSERT IGNORE INTO set_words (set_id, word_id) VALUES (?, ?)', [targetSetId, wordId]);
      }
    } catch (err) {
      problems.push(`${label}: ${err.message}`);
    }
  }

  console.log(`${added} words added, ${updated} words updated`);
  if (problems.length) {
    console.error(`${problems.length} problem(s), not added:\n  ${problems.join('\n  ')}`);
    process.exitCode = 1;
  }
} finally {
  await pool.end();
}
