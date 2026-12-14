import { useTranslation } from 'react-i18next';

// Asks before any real Secret Santa email goes out: who gets one, with which subject

interface Props {
  title: string;
  subject: string;
  people: { name: string; email: string }[];
  warning: string;
  confirmLabel: string;
  busy: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export default function SantaConfirmModal({ title, subject, people, warning, confirmLabel, busy, onConfirm, onCancel }: Props) {
  const { t } = useTranslation();
  return (
    <div className="modal-overlay" onClick={busy ? undefined : onCancel}>
      <div className="modal" role="alertdialog" aria-labelledby="santa-confirm-title" onClick={e => e.stopPropagation()}>
        <div className="modal-header">
          <h3 className="modal-title" id="santa-confirm-title">✉️ {title}</h3>
          <button className="modal-close" onClick={onCancel} disabled={busy}>×</button>
        </div>
        <div className="modal-body">
          <p className="santa-confirm-subject">
            <span className="text-muted">{t('santa.previewSubject')}:</span> {subject}
          </p>
          <ul className="santa-confirm-people">
            {people.map(p => (
              <li key={p.email}>
                <strong>{p.name}</strong> <span className="text-muted">{p.email}</span>
              </li>
            ))}
          </ul>
          <div className="alert alert-error" style={{ marginBottom: 0 }}>{warning}</div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline" onClick={onCancel} disabled={busy}>
            {t('common.cancel')}
          </button>
          <button type="button" className="btn btn-primary" onClick={onConfirm} disabled={busy} autoFocus>
            {busy ? t('santa.sending') : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
