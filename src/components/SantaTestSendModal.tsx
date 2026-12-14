import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { SantaOrganizer } from '../types';

// Picks which organizer gets the test letters. Only organizers can: a made-up pair must never
// reach another participant (the backend refuses anyone else too).

interface Props {
  year: number;
  letters: number;
  organizers: SantaOrganizer[];
  me: string; // the logged-in organizer's email, chosen first
  busy: boolean;
  onSend: (to: string) => void;
  onCancel: () => void;
}

export default function SantaTestSendModal({ year, letters, organizers, me, busy, onSend, onCancel }: Props) {
  const { t } = useTranslation();
  const mine = organizers.find(o => o.email === me.toLowerCase());
  const [to, setTo] = useState(mine?.email ?? organizers[0]?.email ?? '');
  const chosen = organizers.find(o => o.email === to);

  return (
    <div className="modal-overlay" onClick={busy ? undefined : onCancel}>
      <div className="modal" role="dialog" aria-labelledby="santa-test-title" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title" id="santa-test-title">🧪 {t('santa.testSendTitle', { year })}</h3>
          <button className="modal-close" onClick={onCancel} disabled={busy}>×</button>
        </div>
        <div className="modal-body">
          <p className="santa-hint" style={{ marginTop: 0, marginBottom: '12px' }}>{t('santa.testHint', { count: letters })}</p>
          <fieldset className="santa-choice">
            <legend className="form-label">{t('santa.testSendTo')}</legend>
            {organizers.map(o => (
              <label key={o.email} className={`santa-choice-option${o.email === to ? ' is-chosen' : ''}`}>
                <input
                  type="radio"
                  name="santa-test-to"
                  value={o.email}
                  checked={o.email === to}
                  onChange={() => setTo(o.email)}
                />
                <span>
                  <strong>{o.name}</strong>
                  {o.name !== o.email && <span className="santa-person-email">{o.email}</span>}
                </span>
              </label>
            ))}
          </fieldset>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSend(to)} disabled={busy || !to}>
            {busy ? t('santa.sending') : t('santa.testSendButton', { count: letters, name: chosen?.name ?? to })}
          </button>
        </div>
      </div>
    </div>
  );
}
