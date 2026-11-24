import { useState } from 'react';
import { useLocation, useParams } from 'react-router';

export default function KanjiDetailPage() {
  const { character } = useParams();            // "日"
  const { search } = useLocation();
  const [result, setResult] = useState(null);

  useEffect(() => {
    let cancelled = false;
    api.get(`/kanji/${encodeURIComponent(character)}`)
      .then(({ data }) => !cancelled && setResult({ character, ...data }))
      .catch((err) => !cancelled && setResult({ character, error: errorMessage(err) }));
    return () => { cancelled = true; };
  }, [character]);
  // render: back link, the big character, JLPT, strokes, meanings,
  // on'yomi and kun'yomi, and your words that use it
}