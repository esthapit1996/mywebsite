import { useState, useEffect, useRef, FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/LoadingSpinner';
import SantaPreviewModal, { SantaPreviewSource } from '../components/SantaPreviewModal';
import SantaConfirmModal, { SantaConfirmNote } from '../components/SantaConfirmModal';
import SantaTestSendModal from '../components/SantaTestSendModal';
import type {
  SantaEmailContent, SantaEvent, SantaEventInput, SantaOrganizer, SantaParticipant, SantaParticipantInput,
} from '../types';

// Organizers only (the backend checks too). The draw is never shown: each organizer takes part
// and only sees their own receiver, behind a tap.

type FormMode = 'create' | 'edit' | 'record';

interface FormState {
  mode: FormMode;
  event_id: number | null;
  year: string;
  budget: string;
  wishlist_url: string;
  content: SantaEmailContent;
  participants: SantaParticipantInput[];
}

// Asking before real emails go out: the whole year, one person again, or the address check notices
type Confirm =
  | { kind: 'send'; event: SantaEvent }
  | { kind: 'resend'; event: SantaEvent; participant: SantaParticipant }
  | { kind: 'check'; event: SantaEvent };

// While an address check waits for bounces, the inbox is read this often
const SCAN_EVERY = 20_000;

// Who "Check addresses" emails: addresses never checked (or too long ago), and ones that bounced
const toCheck = (event: SantaEvent) =>
  event.participants.filter(p => p.address_status === 'unchecked' || p.address_status === 'bounced');

const NAME_MAX = 40;
const SUBJECT_MAX = 150;
const TEXT_MAX = 2000;
const URL_MAX = 500;

const contentOf = (e: SantaEmailContent): SantaEmailContent => ({
  subject: e.subject, message: e.message, rules: e.rules, meme_url: e.meme_url,
});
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
  const [defaults, setDefaults] = useState<SantaEmailContent | null>(null);
  const [preview, setPreview] = useState<SantaPreviewSource | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [organizers, setOrganizers] = useState<SantaOrganizer[]>([]);
  const [testing, setTesting] = useState<SantaEvent | null>(null); // the year whose test send is being set up
  const [scan_stopped, setScanStopped] = useState(false); // reading bounces failed: wait for a tap
  const last_scan = useRef(0);

  useEffect(() => {
    if (!user?.can_secret_santa) return;
    (async () => {
      try {
        const [events_res, defaults_res, organizers_res] = await Promise.all([
          api.getSantaEvents(), api.getSantaDefaults(), api.getSantaOrganizers(),
        ]);
        setEvents(events_res.data || []);
        setDefaults(defaults_res.data || null);
        setOrganizers(organizers_res.data || []);
      } catch (err) {
        setError(err instanceof Error ? err.message : t('santa.loadFailed'));
      } finally {
        setLoading(false);
      }
    })();
  }, [user?.can_secret_santa]);

  // Reads the inbox for bounces, then shows the years with what it found
  const scanBounces = async () => {
    last_scan.current = Date.now();
    try {
      await api.scanSantaBounces();
      const res = await api.getSantaEvents();
      setEvents(res.data || []);
    } catch (err) {
      setScanStopped(true);
      setError(err instanceof Error ? err.message : t('santa.scanFailed'));
    }
  };

  // Keep reading while a draft has an address waiting: it shows ✓ once no bounce came for a while
  const waiting = events.some(e => e.status === 'draft' && e.participants.some(p => p.address_status === 'pending'));
  useEffect(() => {
    if (!waiting || scan_stopped) return;
    const timer = window.setTimeout(scanBounces, Math.max(0, last_scan.current + SCAN_EVERY - Date.now()));
    return () => window.clearTimeout(timer);
  }, [waiting, scan_stopped, events]);

  if (!user?.can_secret_santa) return <Navigate to="/" />;
  if (loading) return <LoadingSpinner message={t('santa.loading')} />;

  const replaceEvent = (event: SantaEvent) => {
    setEvents(prev => {
      const others = prev.filter(e => e.id !== event.id);
      return [...others, event].sort((a, b) => b.year - a.year);
    });
  };

  // A new year starts from the latest one: same people, budget, wishlist and email texts, next year
  const openCreate = (mode: 'create' | 'record') => {
    const latest = events[0];
    const year = latest ? latest.year + (mode === 'create' ? 1 : 0) : new Date().getFullYear();
    setForm({
      mode,
      event_id: null,
      year: String(mode === 'record' && latest ? latest.year - 1 : year),
      budget: String(latest?.budget ?? 30),
      wishlist_url: latest?.wishlist_url ?? '',
      content: latest ? contentOf(latest) : defaults ?? { subject: '', message: '', rules: '', meme_url: '' },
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
      content: contentOf(event),
      participants: event.participants.map(p => ({ name: p.name, email: p.email, gives_to: '' })),
    });
    setFormError('');
  };

  const setContent = (field: keyof SantaEmailContent, value: string) => {
    setForm(prev => prev && { ...prev, content: { ...prev.content, [field]: value } });
  };

  const previewForm = () => {
    if (!form) return;
    setPreview({
      year: Number(form.year) || new Date().getFullYear(),
      budget: Number(form.budget) || 1,
      wishlist_url: form.wishlist_url,
      content: form.content,
      people: form.participants,
    });
  };

  const previewEvent = (event: SantaEvent) => setPreview({
    year: event.year,
    budget: event.budget,
    wishlist_url: event.wishlist_url,
    content: contentOf(event),
    people: event.participants,
  });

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
      ...form.content,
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

  // After a failed send the server may still have drawn the year (e.g. the response was lost), so
  // the page shows what's really saved instead of a draft that can't be sent again
  const reloadEvents = async () => {
    try {
      const res = await api.getSantaEvents();
      setEvents(res.data || []);
    } catch {
      // keep what's shown; the send error is already on screen
    }
  };

  const handleTestSend = async (event: SantaEvent, to: string) => {
    await run(`test-${event.id}`, async () => {
      const res = await api.testSendSanta(event.id, to);
      const result = res.data;
      if (!result) return;
      setNotice(result.failed.length
        ? t('santa.testSentSome', { sent: result.sent, to: result.sent_to, failed: result.failed.join(', ') })
        : t('santa.testSent', { count: result.sent, to: result.sent_to }));
    });
    setTesting(null);
  };

  // Runs only from the confirm pop-up
  const confirmed = async () => {
    if (!confirm) return;
    const { event } = confirm;
    if (confirm.kind === 'check') {
      await run(`check-${event.id}`, async () => {
        const res = await api.checkSantaAddresses(event.id);
        if (!res.data) return;
        replaceEvent(res.data.event);
        last_scan.current = Date.now();
        setScanStopped(false);
        if (res.data.failed.length) setError(t('santa.checkSentSome', { sent: res.data.sent, failed: res.data.failed.join(', ') }));
        else setNotice(t('santa.checkSent', { count: res.data.sent }));
      });
    } else if (confirm.kind === 'send') {
      await run(`send-${event.id}`, async () => {
        const res = await api.sendSanta(event.id).catch(async err => { await reloadEvents(); throw err; });
        if (!res.data) return;
        replaceEvent(res.data.event);
        if (res.data.failed.length) setError(t('santa.sentSome', { failed: res.data.failed.join(', ') }));
        else setNotice(t('santa.sentAll', { count: res.data.event.participants.length }));
      });
    } else {
      const { participant } = confirm;
      await run(`resend-${participant.id}`, async () => {
        const res = await api.resendSanta(event.id, participant.id).catch(async err => { await reloadEvents(); throw err; });
        if (res.data) replaceEvent(res.data);
        setNotice(t('santa.resent', { name: participant.name }));
      });
    }
    setConfirm(null);
  };

  const handleDelete = (event: SantaEvent) => {
    const key = event.status === 'draft' ? 'santa.deleteDraftConfirm' : 'santa.deleteConfirm';
    if (!window.confirm(t(key, { year: event.year }))) return;
    return run(`delete-${event.id}`, async () => {
      await api.deleteSantaEvent(event.id);
      setEvents(prev => prev.filter(e => e.id !== event.id));
    });
  };

  // Before the draw: whether the address works. After: whether the email went out.
  const participantStatus = (event: SantaEvent, p: SantaParticipant) => {
    if (event.status === 'draft') {
      switch (p.address_status) {
        case 'ok': return <span className="santa-status santa-status-ok">✓ {t('santa.addressOk')}</span>;
        case 'pending': return <span className="santa-status">⏳ {t('santa.addressPending')}</span>;
        case 'bounced': return <span className="santa-status santa-status-bad">✗ {t('santa.addressBounced')}</span>;
        default: return <span className="santa-status">📭 {t('santa.addressUnchecked')}</span>;
      }
    }
    if (event.status !== 'sent') return null;
    return p.emailed_at
      ? <span className="santa-status santa-status-ok">✓ {t('santa.emailed')}</span>
      : <span className="santa-status santa-status-warn">⚠️ {t('santa.notEmailed')}</span>;
  };

  // What the confirm pop-up says. It reads the year as shown now, so a bounce read while it's open counts.
  const confirmView = (c: Confirm) => {
    const event = events.find(e => e.id === c.event.id) ?? c.event;
    if (c.kind === 'check') {
      const people = toCheck(event);
      return {
        title: t('santa.confirmCheckTitle', { year: event.year }),
        people,
        blocked: people.length === 0,
        warning: t('santa.confirmCheckWarning', { year: event.year }),
        confirmLabel: t('santa.confirmCheck', { count: people.length }),
      };
    }
    if (c.kind === 'resend') {
      return {
        title: t('santa.confirmResendTitle', { name: c.participant.name }),
        subject: event.subject,
        people: [c.participant],
        warning: t('santa.confirmResendWarning', { name: c.participant.name }),
        confirmLabel: t('santa.confirmResend', { name: c.participant.name }),
      };
    }
    const names = (...statuses: string[]) =>
      event.participants.filter(p => statuses.includes(p.address_status)).map(p => p.name).join(', ');
    const bounced = names('bounced');
    const unchecked = names('unchecked', 'pending');
    const notes: SantaConfirmNote[] = [];
    if (bounced) notes.push({ text: t('santa.sendBounced', { names: bounced }), tone: 'error' });
    if (unchecked) notes.push({ text: t('santa.sendUnchecked', { names: unchecked }), tone: 'warn' });
    return {
      title: t('santa.confirmSendTitle', { year: event.year }),
      subject: event.subject,
      people: event.participants,
      notes,
      blocked: bounced !== '',
      warning: t('santa.confirmSendWarning'),
      confirmLabel: t('santa.confirmSend', { count: event.participants.length }),
    };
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
                  {event.status === 'draft' && p.address_status === 'bounced' && p.address_bounce && (
                    <span className="santa-person-bounce">{p.address_bounce}</span>
                  )}
                </div>
                <div className="santa-person-state">
                  {participantStatus(event, p)}
                  {event.status === 'sent' && (
                    <button
                      className="btn btn-outline btn-sm"
                      disabled={busy !== null}
                      onClick={() => setConfirm({ kind: 'resend', event, participant: p })}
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
                <button className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => previewEvent(event)}>
                  👀 {t('santa.preview')}
                </button>
                <button className="btn btn-outline btn-sm" disabled={busy !== null} onClick={() => setTesting(event)}>
                  {busy === `test-${event.id}` ? t('santa.sending') : `🧪 ${t('santa.testSend')}`}
                </button>
                <button
                  className="btn btn-outline btn-sm"
                  disabled={busy !== null || toCheck(event).length === 0}
                  onClick={() => setConfirm({ kind: 'check', event })}
                >
                  {busy === `check-${event.id}`
                    ? t('santa.sending')
                    : toCheck(event).length
                      ? `📬 ${t('santa.checkAddresses', { count: toCheck(event).length })}`
                      : `✓ ${t('santa.addressesChecked')}`}
                </button>
                {scan_stopped && event.participants.some(p => p.address_status === 'pending') && (
                  <button className="btn btn-outline btn-sm" onClick={() => { setScanStopped(false); setError(''); scanBounces(); }}>
                    🔄 {t('santa.lookForBounces')}
                  </button>
                )}
                <button className="btn btn-primary btn-sm" disabled={busy !== null} onClick={() => setConfirm({ kind: 'send', event })}>
                  {busy === `send-${event.id}` ? t('santa.sending') : `🎲 ${t('santa.drawAndSend')}`}
                </button>
              </>
            )}
            <button className="btn btn-outline btn-sm santa-delete" disabled={busy !== null} onClick={() => handleDelete(event)}>
              {t('common.delete')}
            </button>
          </div>
          {event.status === 'draft' && <p className="santa-hint">{t('santa.testHint', { count: event.participants.length })}</p>}
          {event.status === 'draft' && toCheck(event).length > 0 && <p className="santa-hint">{t('santa.checkHint')}</p>}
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

                <fieldset className="santa-email-fields">
                  <legend className="form-label">✉️ {t('santa.emailSection')}</legend>
                  <p className="santa-hint" style={{ marginTop: 0, marginBottom: '12px' }}>{t('santa.placeholdersHint')}</p>
                  <div className="form-group">
                    <label className="form-label" htmlFor="santa-subject">{t('santa.subject')}</label>
                    <input
                      id="santa-subject"
                      type="text"
                      className="form-input"
                      maxLength={SUBJECT_MAX}
                      value={form.content.subject}
                      onChange={e => setContent('subject', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="santa-message">{t('santa.message')}</label>
                    <textarea
                      id="santa-message"
                      className="form-input"
                      rows={3}
                      maxLength={TEXT_MAX}
                      value={form.content.message}
                      onChange={e => setContent('message', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label" htmlFor="santa-rules">{t('santa.rules')}</label>
                    <textarea
                      id="santa-rules"
                      className="form-input"
                      rows={5}
                      maxLength={TEXT_MAX}
                      value={form.content.rules}
                      onChange={e => setContent('rules', e.target.value)}
                    />
                    <p className="santa-hint" style={{ marginTop: '4px' }}>{t('santa.rulesHint')}</p>
                  </div>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label" htmlFor="santa-meme">
                      {t('santa.memeLink')} <span className="text-muted">({t('common.optional')})</span>
                    </label>
                    <input
                      id="santa-meme"
                      type="url"
                      className="form-input"
                      maxLength={URL_MAX}
                      placeholder="https://..."
                      value={form.content.meme_url}
                      onChange={e => setContent('meme_url', e.target.value)}
                    />
                  </div>
                </fieldset>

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
                {form.mode !== 'record' && (
                  <button type="button" className="btn btn-outline santa-footer-preview" onClick={previewForm}>
                    👀 {t('santa.preview')}
                  </button>
                )}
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

      {testing && (
        <SantaTestSendModal
          year={testing.year}
          letters={testing.participants.length}
          organizers={organizers}
          me={user.email}
          busy={busy !== null}
          onSend={to => handleTestSend(testing, to)}
          onCancel={() => setTesting(null)}
        />
      )}

      {preview && <SantaPreviewModal source={preview} onClose={() => setPreview(null)} />}

      {confirm && (
        <SantaConfirmModal
          {...confirmView(confirm)}
          busy={busy !== null}
          onConfirm={confirmed}
          onCancel={() => setConfirm(null)}
        />
      )}
    </div>
  );
}
