// src/scripts/importkanji.js  ->  node src/scripts/importkanji.js
// Pulls all kanji from kanjiapi.dev in batches and upserts them into the `kanji` table.
import pool from '../db/index.js';

const BASE = 'https://kanjiapi.dev/v1';
const CONCURRENCY = Number(process.env.KANJI_CONCURRENCY) || 5;
const BATCH_SIZE = Number(process.env.KANJI_BATCH_SIZE) || 250;
const MAX_RETRIES = 3;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Fetch JSON from kanjiapi.dev with basic retry/backoff for transient errors. */
async function getJson(path) {
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      const res = await fetch(BASE + path);
      if (res.ok) return res.json();
      if (attempt < MAX_RETRIES && (res.status === 429 || res.status >= 500)) {
        await sleep(500 * attempt);
        continue;
      }
      throw new Error(`${res.status} ${path}`);
    } catch (err) {
      if (attempt === MAX_RETRIES) throw err;
      await sleep(500 * attempt);
    }
  }
}

/** Run `fn` across `items` using a fixed-size worker pool. */
async function mapPool(items, limit, fn) {
  const out = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    })
  );
  return out;
}

function toKanjiRow(k) {
  return [
    k.kanji,
    JSON.stringify(Array.isArray(k.kun_readings) ? k.kun_readings : []),
    JSON.stringify(Array.isArray(k.on_readings) ? k.on_readings : []),
    k.stroke_count ?? null,
    JSON.stringify(Array.isArray(k.meanings) ? k.meanings : []),
    k.jlpt ?? null,
    k.grade ?? null,
    k.freq_mainichi_shinbun ?? null,
  ];
}

const UPSERT_SQL =
  'INSERT INTO kanji (written, kunyomi, onyomi, stroke_count, glosses, jlpt, grade, freq_mainichi_shinbun) ' +
  'VALUES ? AS new ' +
  'ON DUPLICATE KEY UPDATE ' +
  'kunyomi = new.kunyomi, ' +
  'onyomi = new.onyomi, ' +
  'stroke_count = new.stroke_count, ' +
  'glosses = new.glosses, ' +
  'jlpt = new.jlpt, ' +
  'grade = new.grade, ' +
  'freq_mainichi_shinbun = new.freq_mainichi_shinbun';

try {
  const chars = await getJson('/kanji/all');
  console.log(`Found ${chars.length} kanji at ${BASE}/kanji/all`);

  let totalUpserted = 0;
  for (let i = 0; i < chars.length; i += BATCH_SIZE) {
    const slice = chars.slice(i, i + BATCH_SIZE);
    const details = await mapPool(slice, CONCURRENCY, (c) => getJson(`/kanji/${encodeURIComponent(c)}`));
    const rows = details.filter((k) => k?.kanji && k.kanji.length <= 64).map(toKanjiRow);

    if (rows.length) {
      await pool.query(UPSERT_SQL, [rows]);
      totalUpserted += rows.length;
    }
    console.log(`Processed ${Math.min(i + slice.length, chars.length)}/${chars.length} kanji (${totalUpserted} upserted)`);
  }

  console.log(`Done. Upserted ${totalUpserted} kanji into \`kanji\`.`);
} finally {
  await pool.end();
}
