import { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router";
import { ArrowLeft } from "lucide-react";
import api, { errorMessage } from "../../api/client";
import "../../styles/pages/Admin/AdminSentenceWordEditorPage.css";

export default function AdminWordEditorPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);

  const [loading, setLoading] = useState(editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const [written, setWritten] = useState("");
  const [reading, setReading] = useState("");
  const [glosses, setGlosses] = useState("");
  const [jlpt, setJlpt] = useState("");
  const [hasKanji, setHasKanji] = useState(false);
  
  const [duplicate, setDuplicate] = useState(null);

  useEffect(() => {
    if (!editing) return;

    let cancelled = false;
    setLoading(true);

    api
      .get(`/admin/words/${id}`)
      .then(({ data }) => {
        if (cancelled) return;
        
        const word = data.item;
        setWritten(word.written ?? "");
        setReading(word.reading ?? "");
        setGlosses(
          Array.isArray(word.glosses)
            ? word.glosses.join("\n")
            : typeof word.glosses === "string"
              ? word.glosses
              : ""
        );
        setJlpt(word.jlpt === null ? "" : String(word.jlpt));
        setHasKanji(Boolean(word.has_kanji));
      })
      .catch((requestError) => {
        if (!cancelled) setError(errorMessage(requestError));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  async function submit(event) {
    event.preventDefault();
    setError("");

    if (!written.trim()) {
      setError("Written text is required.");
      return;
    }

    if (!reading.trim()) {
      setError("Reading is required.");
      return;
    }

    const normalizedGlosses = glosses
      .split("\n")
      .map((gloss) => gloss.trim())
      .filter(Boolean);

    const normalizedJlpt =
      jlpt === "" ? null : Number.parseInt(jlpt, 10);

    const payload = {
      written: written.trim(),
      reading: reading.trim(),
      glosses: normalizedGlosses,
      jlpt: normalizedJlpt,
      hasKanji,
    };

    setSaving(true);

    try {
      if (editing) {
        await api.put(`/admin/words/${id}`, payload);
      } else {
        await api.post("/admin/words", payload);
      }

      navigate("/admin/words");
    } catch (requestError) {
      const status =
        requestError?.response?.status ??
        requestError?.status;

      const body =
        requestError?.response?.data ??
        requestError?.data;

      if (status === 409) {
        setDuplicate({
          id: body?.duplicateId ?? null,
          message:
            body?.message ??
            "A word with this written form and reading already exists.",
        });
        return;
      }

      setError(errorMessage(requestError));
    } finally {
      setSaving(false);
    }
  }
  
  function clearDuplicate() {
    setDuplicate(null);
  }

  if (loading) return <p>Loading word…</p>;

  return (
    <section className="admin-editor wrapper">
      <div className="links">
        <Link to="/admin" className="icon-link">
          <ArrowLeft /> Admin Dashboard
        </Link>{" "}
        |{" "}
        <Link to="/admin/words" className="icon-link">
          {" "}
          All Words
        </Link>
      </div>
      <h1>{editing ? "Edit Word" : "Add Word"}</h1>

      <form className="admin-editor__form" onSubmit={submit}>
      {error && <p role="alert">{error}</p>}

      {duplicate && (
        <p className="admin-editor__duplicate" role="alert">
          {duplicate.message}
          {duplicate.id && (
            <>
              {" "}
              <Link to={`/admin/words/${duplicate.id}/edit`}>
                Open duplicate word #{duplicate.id}
              </Link>
            </>
          )}
        </p>
      )}

        <label htmlFor="word-written">Written</label>
        <input
          id="word-written"
          lang="ja"
          value={written}
          onChange={(event) => {clearDuplicate(); setWritten(event.target.value)}}
          required
        />

        <label htmlFor="word-reading">Reading</label>
        <input
          id="word-reading"
          lang="ja"
          value={reading}
          onChange={(event) => {clearDuplicate(); setReading(event.target.value)}}
          required
        />

        <label htmlFor="word-glosses">
          Glosses, one per line
        </label>
        <textarea
          id="word-glosses"
          value={glosses}
          onChange={(event) => setGlosses(event.target.value)}
          rows={8}
        />

        <label htmlFor="word-jlpt">JLPT level</label>
        <select
          id="word-jlpt"
          value={jlpt}
          onChange={(event) => setJlpt(event.target.value)}
        >
          <option value="">None</option>
          <option value="5">N5</option>
          <option value="4">N4</option>
          <option value="3">N3</option>
          <option value="2">N2</option>
          <option value="1">N1</option>
        </select>
        
        <label className="admin-editor__check" htmlFor="word-has-kanji">
          <input
            id="word-has-kanji"
            type="checkbox"
            
            checked={hasKanji}
            onChange={(event) => setHasKanji(event.target.checked)}
          />
          Has kanji
        </label>

        <button type="submit" disabled={saving}>
          {saving
            ? "Saving..."
            : editing
              ? "Save word"
              : "Create word"}
        </button>
      </form>
    </section>
  );
}