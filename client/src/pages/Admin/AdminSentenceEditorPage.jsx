import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router";
import api, { errorMessage } from "../../api/client";
import { ArrowLeft } from "lucide-react";

import WordPicker from "../../components/WordPicker";

import "../styles/pages/Admin/AdminSentenceWordEditorPage.css";

export default function AdminSentenceEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);

  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [ja, setJa] = useState("");
  const [en, setEn] = useState("");
  const [source, setSource] = useState("manual");
  const [word, setWord] = useState(null);
  const [surface, setSurface] = useState("");
  const [surfaceReading, setSurfaceReading] = useState("");
  const [startIdx, setStartIdx] = useState("");
  const [endIdx, setEndIdx] = useState("");
  const [occurrences, setOccurrences] = useState([]);
  const [occurrenceIndex, setOccurrenceIndex] = useState(0);

  useEffect(() => {
    if (!ja || !surface) {
      setOccurrences([]);
      setOccurrenceIndex(0);
      setStartIdx("");
      setEndIdx("");
      return;
    }

    const matches = [];
    let matchIndex = ja.indexOf(surface);

    while (matchIndex !== -1) {
      matches.push(matchIndex);
      matchIndex = ja.indexOf(surface, matchIndex + surface.length);
    }

    setOccurrences(matches);

    if (matches.length === 0) {
      setOccurrenceIndex(0);
      setStartIdx("");
      setEndIdx("");
      return;
    }

    setOccurrenceIndex((previousIndex) => {
      const existingStart = Number(startIdx);

      if (matches.includes(existingStart)) {
        return matches.indexOf(existingStart);
      }

      return previousIndex < matches.length ? previousIndex : 0;
    });
  }, [ja, surface]);

  useEffect(() => {
    if (!occurrences.length) return;

    const start = occurrences[occurrenceIndex];
    if (start === undefined) return;

    setStartIdx(String(start));
    setEndIdx(String(start + surface.length));
  }, [occurrences, occurrenceIndex, surface]);

  function selectWord(nextWord) {
    setWord(nextWord);
    setOccurrenceIndex(0);

    if (!surface) setSurface(nextWord.written);
    if (!surfaceReading) setSurfaceReading(nextWord.reading);
  }

  function deriveOffsets() {
    if (!occurrences.length) return null;

    const start = occurrences[occurrenceIndex];
    if (start === undefined) return null;

    return {
      start,
      end: start + surface.length,
    };
  }

  useEffect(() => {
    if (!editing) return;

    let cancelled = false;
    setLoading(true);

    api
      .get(`/admin/sentences/${id}`)
      .then(({ data }) => {
        if (cancelled) return;

        const item = data.item;
        setJa(item.ja ?? "");
        setEn(item.en ?? "");
        setSource(item.source ?? "manual");
        setSurface(item.surface ?? "");
        setSurfaceReading(item.surface_reading ?? "");
        setStartIdx(String(item.start_idx ?? ""));
        setEndIdx(String(item.end_idx ?? ""));
        setWord({
          id: item.word_id,
          written: item.written,
          reading: item.reading,
          glosses: item.glosses ?? [],
        });
      })
      .catch((err) => {
        if (!cancelled) setError(errorMessage(err));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  function selectWord(nextWord) {
    setWord(nextWord);

    // Convenient defaults; users can still edit both fields.
    if (!surface) setSurface(nextWord.written);
    if (!surfaceReading) setSurfaceReading(nextWord.reading);
  }

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (!ja.trim()) {
      setError("The Japanese sentence is required.");
      return;
    }

    if (!en.trim()) {
      setError("The English sentence is required.");
      return;
    }

    if (!word) {
      setError("Select an associated word.");
      return;
    }

    if (!surface.trim()) {
      setError("Surface text is required.");
      return;
    }

    if (!surfaceReading.trim()) {
      setError("Surface reading is required.");
      return;
    }

    const start = startIdx.trim() === "" ? null : Number.parseInt(startIdx, 10);
    const end = endIdx.trim() === "" ? null : Number.parseInt(endIdx, 10);

    if (start !== null && (!Number.isInteger(start) || start < 0)) {
      setError("start_idx must be a non-negative integer.");
      return;
    }

    if (end !== null && (!Number.isInteger(end) || end <= start)) {
      setError("end_idx must be greater than start_idx.");
      return;
    }

    let finalStart = start;
    let finalEnd = end;

    if (start === null || end === null) {
      const derived = deriveOffsets();
      if (!derived) {
        setError("The surface text must occur in the Japanese sentence.");
        return;
      }
      finalStart = derived.start;
      finalEnd = derived.end;
    } else {
      if (ja.slice(finalStart, finalEnd) !== surface) {
        setError(
          "The surface text must match the selected start_idx/end_idx range.",
        );
        return;
      }
    }

    const payload = {
      ja: ja.trim(),
      en: en.trim() || null,
      source: source.trim() || "manual",
      wordId: word.id,
      surface: surface.trim(),
      surfaceReading: surfaceReading.trim(),
      startIdx: finalStart,
      endIdx: finalEnd,
    };

    setSaving(true);

    try {
      if (editing) {
        await api.put(`/admin/sentences/${id}`, payload);
      } else {
        await api.post("/admin/sentences", payload);
      }

      navigate("/admin/sentences");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <p>Loading sentence…</p>;

  return (
    <section className="admin-editor wrapper">
      <div className="links">
        <Link to="/admin" className="icon-link">
          <ArrowLeft /> Admin Dashboard
        </Link>{" "}
        |{" "}
        <Link to="/admin/sentences" className="icon-link">
          {" "}
          All Sentences
        </Link>
      </div>
      <h1>{editing ? "Edit Sentence" : "Add Sentence"}</h1>

      <form onSubmit={submit} className="sentence-editor__form">
        {error && <p role="alert">{error}</p>}

        <label htmlFor="sentence-ja">Japanese sentence</label>
        <textarea
          id="sentence-ja"
          lang="ja"
          value={ja}
          onChange={(event) => {
            setJa(event.target.value);
            setOccurrenceIndex(0);
          }}
          rows={3}
          required
        />

        <label htmlFor="sentence-en">English sentence</label>
        <textarea
          id="sentence-en"
          value={en}
          onChange={(event) => setEn(event.target.value)}
          rows={3}
        />

        <label htmlFor="sentence-source">Source</label>
        <input
          id="sentence-source"
          value={source}
          onChange={(event) => setSource(event.target.value)}
          placeholder="manual"
        />

        <fieldset>
          <legend>Associated Word</legend>

          {word && (
            <p>
              Selected:{" "}
              <strong lang="ja">
                {word.written} [{word.reading}]
              </strong>{" "}
              <button type="button" onClick={() => setWord(null)}>
                Clear
              </button>
            </p>
          )}

          {!word && (
            <WordPicker
              allWords={true}
              selectedIds={new Set()}
              onAdd={selectWord}
            />
          )}
        </fieldset>

        <label htmlFor="sentence-surface">Target (word + okurigana)</label>
        <input
          id="sentence-surface"
          lang="ja"
          value={surface}
          onChange={(event) => {
            setSurface(event.target.value);
            setOccurrenceIndex(0);
          }}
          required
        />

        <label htmlFor="sentence-reading">Reading (including okurigana!)</label>
        <input
          id="sentence-reading"
          lang="ja"
          value={surfaceReading}
          onChange={(event) => setSurfaceReading(event.target.value)}
          required
        />
				
				{surface && occurrences.length > 1 && (
          <label htmlFor="sentence-occurrence">
            Which occurrence?
            <select
              id="sentence-occurrence"
              value={occurrenceIndex}
              onChange={(event) => {
                setOccurrenceIndex(Number(event.target.value));
              }}
            >
              {occurrences.map((start, index) => (
                <option key={start} value={index}>
                  Occurrence {index + 1} — position {start}
                </option>
              ))}
            </select>
          </label>
        )}

        {surface && occurrences.length === 0 && (
          <p role="alert">
            The target does not occur in the Japanese sentence.
          </p>
        )}

        <button
          type="submit"
          className="button button__success"
          disabled={saving}
        >
          {saving ? "Saving…" : editing ? "Save sentence" : "Create sentence"}
        </button>
      </form>
    </section>
  );
}
