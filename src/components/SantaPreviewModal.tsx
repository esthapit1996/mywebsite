import { useState, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import type { SantaEmailContent, SantaPreview } from '../types';

// Shows one Secret Santa email exactly as it will be sent: the server renders it with the same code
// that sends it. The recipient comes from a made-up pairing; the real draw only happens on send.

export interface SantaPreviewSource {
  year: number;
  budget: number;
  wishlist_url: string;
  content: SantaEmailContent;
  people: { name: string; email: string }[];
}

interface Props {
  source: SantaPreviewSource;
  onClose: () => void;
}

// Stand-ins while the form has fewer than two named people
const SAMPLE_PEOPLE = [
  { name: 'Alex', email: 'alex@example.com' },
  { name: 'Sam', email: 'sam@example.com' },
];

const randomOther = (count: number, giver: number): number => {
  const pick = Math.floor(Math.random() * (count - 1));
  return pick >= giver ? pick + 1 : pick;
};

export default function SantaPreviewModal({ source, onClose }: Props) {
  const { t } = useTranslation();
  const named = source.people.filter(p => p.name.trim());
  const people = named.length >= 2 ? named : SAMPLE_PEOPLE;
  const [giver, setGiver] = useState(0);
  const [recipient, setRecipient] = useState(() => randomOther(people.length, 0));
  const [preview, setPreview] = useState<SantaPreview | null>(null);
  const [error, setError] = useState('');
  const [height, setHeight] = useState(480);
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    let current = true;
    setError('');
    api.previewSanta({
      year: source.year,
      budget: source.budget,
      wishlist_url: source.wishlist_url.trim(),
      ...source.content,
      giver_name: people[giver].name.trim(),
      giver_email: people[giver].email.trim(),
      recipient_name: people[recipient].name.trim(),
    })
      .then(res => { if (current) setPreview(res.data ?? null); })
      .catch(err => { if (current) setError(err instanceof Error ? err.message : t('santa.previewFailed')); });
    return () => { current = false; };
  }, [giver, recipient]);

  const chooseGiver = (index: number) => {
    setGiver(index);
    setRecipient(randomOther(people.length, index));
  };

  // The frame may read its own document (no scripts run in it), so it can grow to fit the email
  const fit = () => {
    const body = frame.current?.contentDocument?.body;
    if (body) setHeight(body.scrollHeight + 24);
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal santa-modal" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title">👀 {t('santa.previewTitle')}</h3>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>
        <div className="modal-body">
          <div className="form-group">
            <label className="form-label" htmlFor="santa-preview-as">{t('santa.previewAs')}</label>
            <select
              id="santa-preview-as"
              className="form-input"
              value={giver}
              onChange={e => chooseGiver(Number(e.target.value))}
            >
              {people.map((p, i) => (
                <option key={i} value={i}>{p.name}{p.email ? ` (${p.email})` : ''}</option>
              ))}
            </select>
            <p className="santa-hint">{t('santa.previewMadeUp', { name: people[recipient].name })}</p>
          </div>

          {error && <div className="alert alert-error">{error}</div>}
          {preview && !error && (
            <>
              <dl className="santa-preview-headers">
                <dt>{t('santa.previewFrom')}</dt><dd>{preview.from}</dd>
                <dt>{t('santa.previewTo')}</dt><dd>{preview.to || '—'}</dd>
                <dt>{t('santa.previewSubject')}</dt><dd>{preview.subject}</dd>
              </dl>
              <iframe
                ref={frame}
                className="santa-preview-frame"
                title={t('santa.previewTitle')}
                sandbox="allow-same-origin"
                srcDoc={preview.html}
                onLoad={fit}
                style={{ height }}
              />
              <details className="santa-preview-text">
                <summary>{t('santa.previewPlainText')}</summary>
                <pre>{preview.text}</pre>
              </details>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onClose}>{t('santa.close')}</button>
        </div>
      </div>
    </div>
  );
}
