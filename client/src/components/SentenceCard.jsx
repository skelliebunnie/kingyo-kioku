// src/components/SentenceCard.jsx
// An example sentence with the target word highlighted in the color of its level.
// `sentence` is { before, target, after } as sent by GET /cards/next. `compact` is for small spaces.
import { levelColor, levelName } from "../lib/levels";
import "../styles/levels.css";
import "../styles/components/SentenceCard.css";

export default function SentenceCard({ sentence, level, jlpt=0, compact = false }) {
  return (
     <p className={compact ? "sentence sentence--compact" : "sentence"} lang="ja" data-jlpt={`JLPT N${jlpt}`}>
      {sentence.before}
      <mark className="sentence__target" data-level={level} title={levelName(level)} style={{ "--lv": levelColor(level) }}>
        {sentence.target}
      </mark>
      {sentence.after}
    </p>
  );
}
