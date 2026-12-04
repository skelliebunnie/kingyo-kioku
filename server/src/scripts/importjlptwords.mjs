import fs from "node:fs/promises";
import path from "node:path";
import pool from "../db/index.js";

const DATA_DIR = path.resolve("src/data");
const LIST_DIR = path.join(DATA_DIR, "jlpt lists");
const DICTIONARY_PATH = path.join(DATA_DIR, "jmdict_examples.json");

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let quoted = false;

  text = text.replace(/^\uFEFF/, "");

  for (let i = 0; i < text.length; i++) {
    const char = text[i];

    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (char === "," && !quoted) {
      row.push(field);
      field = "";
    } else if ((char === "\n" || char === "\r") && !quoted) {
      if (char === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
      field = "";
    } else {
      field += char;
    }
  }

  if (field.length || row.length) {
    row.push(field);
    if (row.some((value) => value.trim())) rows.push(row);
  }

  return rows;
}

function parseLevel(filename) {
  const match = filename.match(/n([1-5])/i);
  if (!match) throw new Error(`Could not determine JLPT level from ${filename}`);
  return Number(match[1]);
}

function normalizeHeader(header) {
  return String(header ?? "")
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function findCsvColumns(headers) {
  const normalized = headers.map(normalizeHeader);

  const find = (names) => {
    const index = normalized.findIndex((header) => names.includes(header));
    return index >= 0 ? index : null;
  };

  const written =
    find(["kanji", "written", "word", "vocabulary", "surface"]) ??
    (normalized.length > 0 ? 0 : null);

  const reading =
    find(["reading", "kana", "yomi", "hiragana", "romaji"]);

  const glosses =
    find(["gloss", "glosses", "meaning", "english", "translations"]);

  return { written, reading, glosses };
}

function cleanExamples(value) {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value.map(cleanExample).filter(Boolean);
  }

  if (typeof value === "object") {
    if (Array.isArray(value.ja) && Array.isArray(value.en)) {
      return value.ja
        .map((ja, index) => ({ ja: String(ja).trim(), en: String(value.en[index] ?? "").trim() }))
        .filter((example) => example.ja);
    }

    const cleaned = cleanExample(value);
    return cleaned ? [cleaned] : [];
  }

  return [];
}

function cleanExample(value) {
  if (typeof value === "string") {
    return { ja: value.trim(), en: null };
  }

  if (!value || typeof value !== "object") return null;

  const ja =
    value.ja ??
    value.jp ??
    value.japanese ??
    value.sentence ??
    value.japaneseSentence ??
    value.source;

  const en =
    value.en ??
    value.eng ??
    value.english ??
    value.translation ??
    value.englishSentence;

  if (typeof ja !== "string" || !ja.trim()) return null;

  return {
    ja: ja.trim(),
    en: typeof en === "string" ? en.trim() || null : null,
  };
}

function flattenGlosses(value) {
  if (!value) return [];

  if (Array.isArray(value)) {
    return value.flatMap((item) => {
      if (typeof item === "string") return [item];
      if (item?.gloss) return [String(item.gloss)];
      if (item?.text) return [String(item.text)];
      return [];
    });
  }

  if (typeof value === "string") return [value];
  if (typeof value === "object") {
    if (typeof value.gloss === "string") return [value.gloss];
    if (typeof value.text === "string") return [value.text];
  }

  return [];
}

function findDictionaryEntry(dictionary, written, reading) {
  if (!dictionary) return null;

  const entries = Array.isArray(dictionary)
    ? dictionary
    : Object.values(dictionary);

  return entries.find((entry) => {
    if (!entry || typeof entry !== "object") return false;

    const writtenForms = Array.isArray(entry.written)
      ? entry.written
      : [entry.written ?? entry.kanji ?? entry.word ?? entry.kana];

    const readingForms = Array.isArray(entry.readings)
      ? entry.readings
      : [entry.reading ?? entry.kana_reading ?? entry.kana];

    return (
      writtenForms.includes(written) &&
      (!reading ||
        readingForms.includes(reading))
    );
  }) ?? null;
}

function hasKanji(written, reading) {
  if (!written || !reading) return /\p{Script=Han}/u.test(written);
  return (
    /\p{Script=Han}/u.test(written) &&
    written.normalize("NFKC") !== reading.normalize("NFKC")
  );
}

async function findWord(written, reading) {
  if (reading) {
    const [[word]] = await pool.query(
      "SELECT id FROM words WHERE written = ? AND reading = ? LIMIT 1",
      [written, reading]
    );
    if (word) return word;
  }

  const [[word]] = await pool.query(
    "SELECT id FROM words WHERE written = ? LIMIT 1",
    [written]
  );
  return word ?? null;
}

async function addWord(written, reading, glosses, jlpt) {
  let word = await findWord(written, reading);

  if (!word) {
    const [result] = await pool.query(
      `INSERT INTO words
       (written, reading, glosses, jlpt, has_kanji)
       VALUES (?, ?, ?, ?, ?)`,
      [
        written,
        reading,
        JSON.stringify(glosses),
        jlpt,
        hasKanji(written, reading),
      ]
    );

    return result.insertId;
  }

  await pool.query(
    `UPDATE words
     SET reading = ?,
         glosses = CASE WHEN ? THEN CAST(? AS JSON) ELSE glosses END,
         jlpt = ?,
      has_kanji = ?
     WHERE id = ?`,
    [
      reading,
      glosses.length > 0,
      JSON.stringify(glosses),
      jlpt,
      hasKanji(written, reading),
      word.id,
    ]
  );

  return word.id;
}

async function addJmdictSentences(wordId, surface, reading, jlpt, examples) {
  for (const example of examples) {
    const start = example.ja.indexOf(surface);

    let sentenceId;

    const [[existing]] = await pool.query(
      `SELECT id
       FROM sentences
       WHERE ja = ? AND source = 'JMDICT'
       LIMIT 1`,
      [example.ja]
    );

    if (existing) {
      sentenceId = existing.id;

      await pool.query(
        "UPDATE sentences SET en = COALESCE(en, ?), jlpt = ? WHERE id = ?",
        [example.en, jlpt, sentenceId]
      );
    } else {
      if (start < 0) continue;

      const [result] = await pool.query(
        `INSERT INTO sentences (ja, en, jlpt, source)
         VALUES (?, ?, ?, 'JMDICT')`,
        [example.ja, example.en, jlpt]
      );
      sentenceId = result.insertId;
    }

    if (start < 0) continue;

    const [[association]] = await pool.query(
      `SELECT id
       FROM sentence_words
       WHERE sentence_id = ? AND start_idx = ?
       LIMIT 1`,
      [sentenceId, start]
    );

    if (!association) {
      await pool.query(
        `INSERT INTO sentence_words
         (sentence_id, word_id, start_idx, end_idx, surface, surface_reading)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          sentenceId,
          wordId,
          start,
          start + surface.length,
          surface,
          reading || surface,
        ]
      );
    } else {
      await pool.query(
        `UPDATE sentence_words
         SET word_id = ?, surface = ?, surface_reading = ?, end_idx = ?
         WHERE id = ?`,
        [
          wordId,
          surface,
          reading || surface,
          start + surface.length,
          association.id,
        ]
      );
    }
  }
}

async function main() {
  await pool.query(
    "SELECT 1 FROM words LIMIT 1"
  );

	const [[column]] = await pool.query(
    `SELECT 1
     FROM information_schema.columns
     WHERE table_schema = DATABASE()
       AND table_name = 'words'
       AND column_name = 'has_kanji'
     LIMIT 1`
  );

  if (!column) {
    await pool.query(
      "ALTER TABLE words ADD COLUMN has_kanji TINYINT(1) NOT NULL DEFAULT 1"
    );
  }

  await pool.query("UPDATE words SET has_kanji = TRUE");

  const dictionary = JSON.parse(
    await fs.readFile(DICTIONARY_PATH, "utf8")
  );

  const filenames = await fs.readdir(LIST_DIR);
  const csvFiles = filenames
    .filter((filename) => /^jlpt_n[1-5]\.csv$/i.test(filename))
    .sort();

  if (!csvFiles.length) throw new Error("No JLPT CSV files found");

  let added = 0;
  let updated = 0;
  let sentenceCount = 0;

  for (const filename of csvFiles) {
    const jlpt = parseLevel(filename);
    const text = await fs.readFile(path.join(LIST_DIR, filename), "utf8");
    const rows = parseCsv(text);

    if (!rows.length) continue;

    let firstRow = 0;
    const columns = findCsvColumns(rows[0]);

    const maybeHasHeaders = rows[0].some((cell) =>
      /kanji|written|word|reading|kana|yomi|gloss|meaning|english/i.test(cell)
    );

    if (maybeHasHeaders) firstRow = 1;

    for (const row of rows.slice(firstRow)) {
      const written = String(row[columns.written] ?? "").trim();
      if (!written) continue;

      const reading =
        columns.reading !== null
          ? String(row[columns.reading] ?? "").trim()
          : written;

      const csvGlosses =
        columns.glosses !== null
          ? String(row[columns.glosses] ?? "")
              .split(/[,;]/)
              .map((gloss) => gloss.trim())
              .filter(Boolean)
          : [];

      const entry = findDictionaryEntry(dictionary, written, reading);

      const glosses = [
        ...new Set([
          ...(Array.isArray(entry?.glosses)
            ? entry.glosses
            : flattenGlosses(entry?.glosses)),
          ...csvGlosses,
        ]),
      ];

      const examples = [
        ...cleanExamples(entry?.examples),
        ...cleanExamples(entry?.sentences),
        ...cleanExamples(entry?.example_sentences),
      ];

      const existing = await findWord(written, reading);
      const wordId = await addWord(written, reading, glosses, jlpt);

      if (existing) updated++;
      else added++;

      await addJmdictSentences(
        wordId,
        written,
        reading,
        jlpt,
        examples
      );
      sentenceCount += examples.length;
    }

    console.log(`Imported JLPT N${jlpt}`);
  }

  console.log({
    added,
    updated,
    examplesProcessed: sentenceCount,
  });

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});