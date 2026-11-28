import pool from '../db/index.js';
import { ALT_READINGS } from '../lib/altreadings.js';
import { normalizeGuess } from '../lib/kana.js';

const conn = await pool.getConnection();

try {
  await conn.beginTransaction();

  // Alternate readings are entirely sourced from ALT_READINGS, so clear
  // them before rebuilding to remove readings deleted from the mapping.
  await conn.query('DELETE FROM sentence_word_alt_readings');

  const surfaces = Object.keys(ALT_READINGS);

  if (surfaces.length > 0) {
    const [matches] = await conn.query(
      `SELECT id, surface, surface_reading
       FROM sentence_words
       WHERE surface IN (?)`,
      [surfaces]
    );

    const rows = [];
    for (const match of matches) {
      for (const reading of ALT_READINGS[match.surface] ?? []) {
        if (
          normalizeGuess(reading) !== normalizeGuess(match.surface_reading)
        ) {
          rows.push([match.id, reading]);
        }
      }
    }

    if (rows.length > 0) {
      await conn.query(
        `INSERT IGNORE INTO sentence_word_alt_readings
         (sentence_word_id, reading)
         VALUES ?`,
        [rows]
      );
    }

    console.log(
      `Updated alternate readings for ${matches.length} matches (${rows.length} readings).`
    );
  } else {
    console.log('ALT_READINGS is empty; cleared alternate readings.');
  }

  await conn.commit();
} catch (err) {
  await conn.rollback();
  throw err;
} finally {
  conn.release();
  await pool.end();
}