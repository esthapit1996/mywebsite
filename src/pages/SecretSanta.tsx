import { useState, useEffect, FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import type { SantaEvent, SantaEventInput, SantaParticipantInput } from '../types';

// Organizers only (the backend checks too). The draw is never shown: each organizer takes part
// and only sees their own receiver, behind a tap.

type FormMode = 'create' | 'edit' | 'record';

interface FormState {
  mode: FormMode;
  event_id: number | null;
  year: string;
  budget: string;
  wishlist_url: string;
  participants: SantaParticipantInput[];
}

const NAME_MAX = 40;
const MIN_PARTICIPANTS = 3;
const MAX_PARTICIPANTS = 30;

const emptyParticipant = (): SantaParticipantInput => ({ name: '', email: '', gives_to: '' });

export default function SecretSanta() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [events, setEvents] = useState<SantaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState<string | null>(null); // which action is running, e.g. "send-3"
  const [revealed, setRevealed] = useState<number | null>(null);
  const [form, setForm] = useState<FormState | null>(null);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!user?.can_secret_santa) return;
    (async () => {
      try {
        const res = await api.getSantaEvents();
        setEvents(res.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('santa.loadFailed'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.can_secret_santa]);

  if (!user?.can_secret_santa) return <Navigate to="/" />;
  if (loading) return <LoadingSpinner message={t('santa.loading')} />;

  const replaceEvent = (event: SantaEvent) => {
    setEvents(prev => {
      const others = prev.filter(e => e.id !== event.id);
      return [...others, event].sort((a, b) => b.year - a.year);
    });
  };

  // A new year starts from the latest one: same people, budget and wishlist, next year
  const openCreate = (mode: 'create' | 'record') => {
    const latest = events[0];
    const year = latest ? latest.year + (mode === 'create' ? 1 : 0) : new Date().getFullYear();
    setForm({
      mode,
      event_id: null,
      year: String(mode === 'record' && latest ? latest.year - 1 : year),
      budget: String(latest?.budget ?? 30),
      wishlist_url: latest?.wishlist_url ?? '',
      participants: latest
        ? latest.participants.map(p => ({ name: p.name, email: p.email, gives_to: '' }))
        : [emptyParticipant(), emptyParticipant(), emptyParticipant()],
    });
    setFormError('');
  };

  const openEdit = (event: SantaEvent) => {
    setForm({
      mode: 'edit',
      event_id: event.id,
      year: String(event.year),
      budget: String(event.budget),
      wishlist_url: event.wishlist_url,
      participants: event.participants.map(p => ({ name: p.name, email: p.email, gives_to: '' })),
    });
    setFormError('');
  };

  const setParticipant = (index: number, field: keyof SantaParticipantInput, value: string) => {
    setForm(prev => prev && {
      ...prev,
      participants: prev.participants.map((p, i) => (i === index ? { ...p, [field]: value } : p)),
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    const input: SantaEventInput = {
      year: Number(form.year),
      budget: Number(form.budget),
      wishlist_url: form.wishlist_url.trim(),
      participants: form.participants.map(p => ({
        name: p.name.trim(),
        email: p.email.trim(),
        ...(form.mode === 'record' ? { gives_to: p.gives_to } : {}),
      })),
    };
    setBusy('form');
    setFormError('');
    try {
      const res = form.mode === 'edit' && form.event_id !== null
        ? await api.updateSantaEvent(form.event_id, input)
        : form.mode === 'record'
          ? await api.recordSantaEvent(input)
          : await api.createSantaEvent(input);
      if (res.data) replaceEvent(res.data);
      setForm(null);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : t('santa.saveFailed'));
    } finally {
      setBusy(null);
    }
  };

  const run = async (key: string, action: () => Promise<void>) => {
    setBusy(key);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (err) {
      setError(err instanceof Error ? err.message : t('santa.actionFailed'));
    } finally {
      setBusy(null);
    }
  };

  const handleTestSend = (event: SantaEvent) => run(`test-${event.id}`, async () => {
    const res = await api.testSendSanta(event.id);
    const result = res.data;
    if (!result) return;
    setNotice(result.failed.length
      ? t('santa.testSentSome', { sent: result.sent, to: result.sent_to, failed: result.failed.join(', ') })
      : t('santa.testSent', { count: result.sent, to: result.sent_to }));
  });

  const handleSend = (event: SantaEvent) => {
    if (!window.confirm(t('santa.sendConfirm', { year: event.year, count: event.participants.length }))) return;
    return run(`send-${event.id}`, async () => {
      const res = await api.sendSanta(event.id);
      if (!res.data) return;
      replaceEvent(res.data.event);
      if (res.data.failed.length) setError(t('santa.sentSome', { failed: res.data.failed.join(', ') }));
      else setNotice(t('santa.sentAll', { count: res.data.event.participants.length }));
    });
  };

  const handleResend = (event: SantaEvent, participant_id: number) => run(`resend-${participant_id}`, async () => {
    const res = await api.resendSanta(event.id, participant_id);
    if (res.data) replaceEvent(res.data);
  });

  const handleDelete = (event: SantaEvent) => {
    const key = event.status === 'draft' ? 'santa.deleteDraftConfirm' : 'santa.deleteConfirm';
    if (!window.confirm(t(key, { year: event.year }))) return;
    return run(`delete-${event.id}`, async () => {
      await api.deleteSantaEvent(event.id);
      setEvents(prev => prev.filter(e => e.id !== event.id));
    });
  };

  const participantStatus = (event: SantaEvent, emailed_at: string | null) => {
    if (event.status !== 'sent') return null;
    return emailed_at
      ? <span className="santa-status santa-status-ok">✓ {t('santa.emailed')}</span>
      : <span className="santa-status santa-status-warn">⚠️ {t('santa.notEmailed')}</span>;
  };

  return (
    <div className="container">
      <div style={{ marginBottom: '16px' }}>
        <Link to="/" style={{ color: 'var(--primary)', textDecoration: 'none', fontSize: '0.9rem' }}>
          {t('common.backToDashboard')}
        </Link>
      </div>

      <div className="card">
        <div className="card-header santa-header">
          <h2 className="card-title">🎅 {t('santa.title')}</h2>
          <div className="santa-actions">
            <button className="btn btn-outline btn-sm" onClick={() => openCreate('record')}>
              {t('santa.recordPast')}
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => openCreate('create')}>
              + {t('santa.newYear')}
            </button>
          </div>
        </div>
        <p className="santa-intro">{t('santa.intro')}</p>
      </div>

      {error && <div className="alert alert-error" style={{ marginBottom: '16px' }}>{error}</div>}
      {notice && <div className="alert alert-success" style={{ marginBottom: '16px' }}>{notice}</div>}

      {events.length === 0 && (
        <div className="card"><p className="santa-intro" style={{ margin: 0 }}>{t('santa.empty')}</p></div>
      )}

      {events.map(event => (
        <div className="card" key={event.id}>
          <div className="card-header santa-header">
            <h3 className="card-title">
              🎄 {event.year}{' '}
              <span className={`santa-badge santa-badge-${event.status}`}>{t(`santa.status.${event.status}`)}</span>
            </h3>
            <span className="santa-meta">
              {t('santa.budgetLabel', { budget: event.budget })}
              {event.wishlist_url && (
                <> · <a href={event.wishlist_url} target="_blank" rel="noopener noreferrer">{t('santa.wishlist')}</a></>
              )}
            </span>
          </div>

          {event.my_recipient && (
            <div className="santa-mine">
              {revealed === event.id ? (
                <>
                  <span>🎁 {t('santa.youGiveTo')} <strong>{event.my_recipient}</strong></span>
                  <button className="btn btn-outline btn-sm" onClick={() => setRevealed(null)}>{t('santa.hide')}</button>
                </>
              ) : (
                <button className="btn btn-outline btn-sm" onClick={() => setRevealed(event.id)}>
                  🎁 {t('santa.showMine')}
                </button>
              )}
            </div>
          )}

          <ul className="santa-people">
            {event.participants.map(p => (
              <li key={p.id} className="santa-person">
                <div className="santa-person-who">
                  <span className="santa-person-name">{p.name}</span>
                  <span className="santa-person-email">{p.email}</span>
                </div>
                <div className="santa-person-state">
                  {participantStatus(event, p.emailed_at)}
                  {event.status === 'sent' && (
                    <button
                      className="btn btn-outline btn-sm"
                      disabled={busy !== null}
                      onClick={() => handleResend(event, p.id)}
                    >
                      {busy === `resend-${p.id}` ? t('santa.sending') : t('santa.resend')}
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <div className="santa-actions santa-event-actions">
            {event.status === 'draft' && (
              <>
                <button className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => openEdit(event)}>
                  {t('santa.edit')}
                </button>
                <button className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => handleTestSend(event)}>
                  {busy === `test-${event.id}` ? t('santa.sending') : `🧪 ${t('santa.testSend')}`}
                </button>
                <button className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => handleSend(event)}>
                  {busy === `send-${event.id}` ? t('santa.sending') : `🎲 ${t('santa.drawAndSend')}`}
                </button>
              </>
            )}
            <button className="btn btn-outline btn-sm santa-delete" disabled={busy !== null} onClick={() => handleDelete(event)}>
              {t('common.delete')}
            </button>
          </div>
          {event.status === 'draft' && <p className="santa-hint">{t('santa.testHint')}</p>}
        </div>
      ))}

      {form && (
        <div className="modal-overlay" onClick={() => setForm(null)}>
          <div className="modal santa-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">
                {form.mode === 'edit' ? t('santa.editYear') : form.mode === 'record' ? t('santa.recordPast') : t('santa.newYear')}
              </h3>
              <button className="modal-close" onClick={() => setForm(null)}>×</button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="modal-body">
                {form.mode === 'record' && <p className="santa-hint" style={{ marginTop: 0, marginBottom: '16px' }}>{t('santa.recordHint')}</p>}
                <div className="santa-form-row">
                  <div className="form-group">
                    <label className="form-label" htmlFor="santa-year">{t('santa.year')}</label>
                    <input
                      id="santa-year"
                      type="number"
                      className="form-input"
                      min={2000}
                      max={2100}
                      value={form.year}
                      onChange={e => setForm({ ...form, year: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="santa-budget">{t('santa.budget')}</label>
                    <input
                      id="santa-budget"
                      type="number"
                      className="form-input"
                      min={1}
                      max={1000}
                      value={form.budget}
                      onChange={e => setForm({ ...form, budget: e.target.value })}
                      required
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="santa-wishlist">
                    {t('santa.wishlistLink')} <span className="text-muted">({t('common.optional')})</span>
                  </label>
                  <input
                    id="santa-wishlist"
                    type="url"
                    className="form-input"
                    placeholder="https://wishlist.com/..."
                    value={form.wishlist_url}
                    onChange={e => setForm({ ...form, wishlist_url: e.target.value })}
                  />
                </div>

                <label className="form-label">{t('santa.participants', { count: form.participants.length })}</label>
                {form.participants.map((p, i) => (
                  <div className="santa-form-person" key={i}>
                    <input
                      type="text"
                      className="form-input"
                      placeholder={t('santa.name')}
                      aria-label={t('santa.name')}
                      maxLength={NAME_MAX}
                      value={p.name}
                      onChange={e => setParticipant(i, 'name', e.target.value)}
                      required
                    />
                    <input
                      type="email"
                      className="form-input"
                      placeholder={t('santa.email')}
                      aria-label={t('santa.email')}
                      value={p.email}
                      onChange={e => setParticipant(i, 'email', e.target.value)}
                      required
                    />
                    {form.mode === 'record' && (
                      <select
                        className="form-input"
                        aria-label={t('santa.gaveTo')}
                        value={p.gives_to}
                        onChange={e => setParticipant(i, 'gives_to', e.target.value)}
                        required
                      >
                        <option value="">{t('santa.gaveTo')}</option>
                        {form.participants
                          .filter((other, j) => j !== i && other.email.trim())
                          .map(other => (
                            <option key={other.email} value={other.email.trim()}>
                              → {other.name || other.email}
                            </option>
                          ))}
                      </select>
                    )}
                    <button
                      type="button"
                      className="btn btn-outline btn-sm santa-remove"
                      aria-label={t('common.remove')}
                      disabled={form.participants.length <= MIN_PARTICIPANTS}
                      onClick={() => setForm({ ...form, participants: form.participants.filter((_, j) => j !== i) })}
                    >
                      ×
                    </button>
                  </div>
                ))}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  disabled={form.participants.length >= MAX_PARTICIPANTS}
                  onClick={() => setForm({ ...form, participants: [...form.participants, emptyParticipant()] })}
                >
                  + {t('santa.addPerson')}
                </button>
                {formError && <div className="alert alert-error" style={{ marginTop: '16px' }}>{formError}</div>}
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setForm(null)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={busy === 'form'}>
                  {busy === 'form' ? t('santa.saving') : t('common.save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
