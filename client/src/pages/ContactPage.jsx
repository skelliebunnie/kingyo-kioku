import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";
import { useAuth } from "../context/AuthContext";
import "../styles/pages/ContactPage.css";

const topics = [
  "request word/kanji",
  "report data error",
  "report bug",
  "other",
];

export default function ContactPage() {
  const { user } = useAuth();
  const [form, setForm] = useState({
    email: "",
    name: "",
    topic: topics[0],
    description: "",
    website: "",
  });
  const [status, setStatus] = useState({ type: "", message: "" });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setForm((current) => ({
      ...current,
      email: current.email || user.email || "",
      name: current.name || user.username || "",
    }));
  }, [user]);

  const update = ({ target }) =>
    setForm((current) => ({ ...current, [target.name]: target.value }));

  const submit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setStatus({ type: "", message: "" });

    try {
      await api.post("/contact", form);
      setForm({
        email: user?.email || "",
        name: user?.username || "",
        topic: topics[0],
        description: "",
        website: "",
      });
      setStatus({ type: "success", message: "Your message has been sent." });
    } catch (err) {
      setStatus({ type: "error", message: errorMessage(err) });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="wrapper contact-page">
      <header>
        <h1>Contact</h1>
      </header>

      <form className="contact-form" onSubmit={submit}>
        <label>
          Email
          <input
            type="email"
            name="email"
            value={form.email}
            onChange={update}
            autoComplete="email"
            maxLength={254}
          />
        </label>

        <label>
          Name
          <input
            type="text"
            name="name"
            value={form.name}
            onChange={update}
            autoComplete="name"
            maxLength={100}
          />
        </label>

        <label>
          Topic
          <select name="topic" value={form.topic} onChange={update} required>
            {topics.map((topic) => (
              <option key={topic} value={topic}>
                {topic}
              </option>
            ))}
          </select>
        </label>

        <label>
          Description
          <textarea
            name="description"
            value={form.description}
            onChange={update}
            required
            maxLength={5000}
            rows={8}
          />
        </label>

        <div className="honeypot" aria-hidden="true">
          <label>
            Website
            <input
              type="text"
              name="website"
              value={form.website}
              onChange={update}
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
        </div>

        {status.message && (
          <p className={`contact-form__status ${status.type}`} role="status">
            {status.message}
          </p>
        )}

        <button type="submit" className="button__success" disabled={submitting}>
          {submitting ? "Sending..." : "Send message"}
        </button>
      </form>
    </div>
  );
}