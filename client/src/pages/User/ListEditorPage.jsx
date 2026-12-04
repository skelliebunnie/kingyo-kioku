// src/pages/ListEditorPage.jsx
// Create a word list, or change one of your own. Routes:
//   <Route path="/lists/new" element={<ListEditorPage />} />
//   <Route path="/lists/:id/edit" element={<ListEditorPage />} />
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import api, { errorMessage } from "../../api/client";
import Loader from "../../components/Loader";
import WordPicker from "../../components/WordPicker";
import "../../styles/pages/User/ListEditorPage.css";

export default function ListEditorPage() {
  const { id } = useParams();
  const editing = id !== undefined;
  const [loaded, setLoaded] = useState(null); // { id, set, words } or { id, error }

  useEffect(() => {
    if (!editing) return;
    let cancelled = false;
    api
      .get(`/sets/${id}`)
      .then(({ data }) => !cancelled && setLoaded({ id, set: data.set, words: data.words }))
      .catch((err) => !cancelled && setLoaded({ id, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [editing, id]);

  if (!editing) return <ListEditorForm key="new" />;
  if (loaded?.id !== id) return <Loader />;
  if (loaded.error) {
    return (
      <section className="listeditor">
        <p className="listeditor__error" role="alert">
          {loaded.error}
        </p>
        <Link to="/lists">Back to my lists</Link>
      </section>
    );
  }
  return <ListEditorForm key={id} listId={id} initial={loaded} />;
}

function ListEditorForm({ listId, initial }) {
  console.log(initial);
  const navigate = useNavigate();
  const editing = listId !== undefined;

  const [name, setName] = useState(initial?.set.name ?? "");
  const [description, setDescription] = useState(initial?.set.description ?? "");
  const [isPublic, setIsPublic] = useState(initial?.set.isPublic ?? false);
  const [words, setWords] = useState(initial?.words ?? []);
  const [activate, setActivate] = useState(true); // new lists only: start studying it right away
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false); // shown after saving changes to an existing list

  const selectedIds = useMemo(() => new Set(words.map((w) => w.id)), [words]);
  const canSave = name.trim() !== "" && words.length > 0 && !saving;

  const addWord = (word) => {
    setWords((prev) => (prev.some((w) => w.id === word.id) ? prev : [...prev, word]));
    setSaved(false);
  };
  const removeWord = (wordId) => {
    setWords((prev) => prev.filter((w) => w.id !== wordId));
    setSaved(false);
  };

  async function handleSubmit(e) {
    e.preventDefault();
    if (!canSave) return;
    setSaving(true);
    setError("");
    setSaved(false);
    const payload = { name: name.trim(), description: description.trim(), isPublic, wordIds: words.map((w) => w.id) };
    console.log(payload);
    try {
      if (editing) {
        const { data } = await api.put(`/sets/${listId}`, payload);
        setName(data.set.name);
        setDescription(data.set.description ?? "");
        setSaved(true);
      } else {
        const { data } = await api.post("/sets", { ...payload, activate });
        navigate("/lists", { state: { saved: data.set.name, activated: data.activated } });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="wrapper">
      <section className="listeditor">
      <h1>{editing ? "Edit list" : "Create a list"}</h1>

      <form className="listeditor__form" onSubmit={handleSubmit}>
        <label>
          Name
          <input value={name} onChange={(e) => setName(e.target.value)} maxLength={100} autoComplete="off" autoFocus={!editing} />
        </label>
        <label>
          Description <span className="listeditor__optional">(optional)</span>
          <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} autoComplete="off" />
        </label>

        <WordPicker selectedIds={selectedIds} onAdd={addWord} />

        <div>
          <h2 className="listeditor__count">Words in this list ({words.length})</h2>
          {words.length === 0 ? (
            <p className="listeditor__empty">Search above and press Add to put words in your list.</p>
          ) : (
            <ul className="listeditor__words" aria-label="Words in this list">
              {words.map((word) => (
                <li key={word.id} className="listeditor__word">
                  <span className="listeditor__written" lang="ja">
                    {word.written}
                  </span>
                  <span className="listeditor__reading" lang="ja">
                    {word.reading}
                  </span>
                  <span className="listeditor__gloss">{word.glosses.slice(0, 2).join("; ")}</span>
                  <button type="button" onClick={() => removeWord(word.id)} aria-label={`Remove ${word.written}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        
        <label className="listeditor__check">
          <input type="checkbox" checked={isPublic} onChange={(e) => setIsPublic(e.target.checked)} />
          Public? <small>List will be available for other users to study.</small>
        </label>

        {!editing && (
          <label className="listeditor__check">
            <input type="checkbox" checked={activate} onChange={(e) => setActivate(e.target.checked)} />
            Start studying this list right away
          </label>
        )}

        {error && (
          <p className="listeditor__error" role="alert">
            {error}
          </p>
        )}
        {saved && (
          <p className="listeditor__saved" role="status">
            Saved.
          </p>
        )}

        <div className="listeditor__actions">
          <button type="submit" disabled={!canSave}>
            {saving ? "Saving…" : editing ? "Save changes" : "Create list"}
          </button>
          <Link to="/lists">{editing ? "Back to my lists" : "Cancel"}</Link>
          {!saving && (name.trim() === "" || words.length === 0) && (
            <span className="listeditor__hint">
              {name.trim() === "" ? "Give the list a name" : "Add at least one word"} to save it.
            </span>
          )}
        </div>
      </form>
    </section>
    </div>
  );
}
