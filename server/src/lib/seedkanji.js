// seed.mjs
import fs from 'node:fs/promises';

const BASE = 'https://kanjiapi.dev/v1';
const getJson = async (path) => {
  const res = await fetch(BASE + path);
  if (!res.ok) throw new Error(`${res.status} ${path}`);
  return res.json();
};

// small worker pool so we don't hammer the server
async function mapPool(items, limit, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (i < items.length) {
      const idx = i++;
      out[idx] = await fn(items[idx]);
    }
  }));
  return out;
}

const chars = await getJson('/kanji/all');
const kanji = await mapPool(chars, 5, (c) => getJson(`/kanji/${encodeURIComponent(c)}`));
const jlptOf = new Map(kanji.map((k) => [k.kanji, k.jlpt]));

const kanjiList = new Map(); // key: written|reading
await mapPool(kanjiList, 5, async (k) => {
  const entries = await getJson(`/kanji/${encodeURIComponent(k.kanji)}`);
  for (const e of entries) {
    const glosses = e.meanings.flatMap((m) => m.glosses).slice(0, 4);
    for (const v of e.variants) {
      if (!v.priorities?.length) continue;          // common kanji only
      const key = `${v.written}|${v.pronounced}`;
      if (kanjiList.has(key)) continue;
      // word level = hardest (lowest number) kanji level it contains
      const levels = [...v.written].map((c) => jlptOf.get(c)).filter(Boolean);
      kanjiList.set(key, {
        written: v.written,
        kunyomi: v.kun_readings,
        onyomi: v.on_readings,
        stroke_count: v.stroke_count,
        glosses,
        jlpt: levels.length ? Math.min(...levels) : null,
        grade: v.grade,
        freq_mainichi_shinbun: v.freq_mainichi_shinbun
      });
    }
  }
});

await fs.writeFile('kanji.json', JSON.stringify([...kanjiList.values()], null, 1));

mysqldump -u YourUser -p YourDatabaseName > wantedsqlfile.sql

