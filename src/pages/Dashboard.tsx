import { useState, useEffect, FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation, Trans } from 'react-i18next';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useCurrency } from '../context/CurrencyContext';
import Avatar from '../components/Avatar';
import GroupEmojiPicker from '../components/GroupEmojiPicker';
import LoadingSpinner from '../components/LoadingSpinner';
import SortableGroupList from '../components/SortableGroupList';
import { GOCRUMBS_ROUTE } from '../constants/gocrumbs';
import type { Group, User, DebtOverviewItem, DebtDetailItem } from '../types';

// A clickable card on the home page that opens a feature
function FeatureCard({ emoji, title, tagline, onClick }: { emoji: string; title: string; tagline: string; onClick: () => void }) {
  return (
    <div
      className="card"
      onClick={onClick}
      style={{
        marginBottom: '24px',
        cursor: 'pointer',
        transition: 'transform 0.15s, box-shadow 0.15s',
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        padding: '20px 24px',
      }}
      onMouseEnter={e => {
        e.currentTarget.style.transform = 'translateY(-2px)';
        e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.1)';
      }}
      onMouseLeave={e => {
        e.currentTarget.style.transform = 'translateY(0)';
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      <span style={{ fontSize: '2.5rem' }}>{emoji}</span>
      <div style={{ flex: 1 }}>
        <div style={{ fontWeight: '700', fontSize: '1.15rem', marginBottom: '4px' }}>
          {title}
        </div>
        <div style={{ color: 'var(--text-muted)', fontSize: '0.88rem' }}>
          {tagline}
        </div>
      </div>
      <span style={{ fontSize: '1.2rem', color: 'var(--text-muted)' }}>→</span>
    </div>
  );
}

export default function Dashboard() {
  const { user: currentUser } = useAuth();
  const { formatAmount } = useCurrency();
  // Debt amounts: positive = they owe you (green, +), negative = you owe them (red, -)
  const amountColor = (amount: number) => (amount > 0 ? 'var(--success-color, #22c55e)' : 'var(--error-color, #ef4444)');
  const signedAmount = (amount: number) => `${amount > 0 ? '+' : '-'}${formatAmount(Math.abs(amount))}`;
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDesc, setNewGroupDesc] = useState('');
  const [newGroupEmoji, setNewGroupEmoji] = useState('💰');
  const [creating, setCreating] = useState(false);
  // Shown inside the create-group modal (the page banner is hidden behind it)
  const [createError, setCreateError] = useState('');
  const [error, setError] = useState('');
  const [allUsers, setAllUsers] = useState<User[]>([]);
  const [selectedMembers, setSelectedMembers] = useState<number[]>([]);
  const [debtOverview, setDebtOverview] = useState<DebtOverviewItem[]>([]);
  const [loadingDebt, setLoadingDebt] = useState(true);
  const [debtError, setDebtError] = useState<string | null>(null);
  const [expandedDebt, setExpandedDebt] = useState<number | null>(null);
  const [debtDetails, setDebtDetails] = useState<Record<number, DebtDetailItem[]>>({});
  const [loadingDetails, setLoadingDetails] = useState<number | null>(null);

  useEffect(() => {
    loadGroups();
    loadDebtOverview();
  }, []);

  const loadGroups = async () => {
    try {
      const response = await api.getGroups();
      setGroups(response.data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t('dashboard.failedLoadGroups'));
    } finally {
      setLoading(false);
    }
  };

  // Shows the new order at once and saves it; puts the old order back if saving fails
  const reorderGroups = async (next: Group[]) => {
    const previous = groups;
    setGroups(next);
    setError('');
    try {
      await api.reorderGroups(next.map(g => g.id));
    } catch (err) {
      setGroups(previous);
      setError(err instanceof Error ? err.message : t('dashboard.failedSaveOrder'));
    }
  };

  const loadDebtOverview = async () => {
    try {
      const response = await api.getDebtOverview();
      // Filter out any items with missing user data
      const validDebts = (response.data || []).filter(item => item && item.user);
      setDebtOverview(validDebts);
      setDebtError(null);
    } catch (err) {
      console.error('Failed to load debt overview:', err);
      setDebtError(err instanceof Error ? err.message : t('dashboard.failedLoadDebt'));
    } finally {
      setLoadingDebt(false);
    }
  };

  const toggleDebtDetails = async (userId: number) => {
    if (expandedDebt === userId) {
      setExpandedDebt(null);
      return;
    }
    setExpandedDebt(userId);
    if (debtDetails[userId]) return; // Already loaded
    setLoadingDetails(userId);
    try {
      const response = await api.getDebtDetails(userId);
      setDebtDetails(prev => ({ ...prev, [userId]: response.data || [] }));
    } catch (err) {
      console.error('Failed to load debt details:', err);
    } finally {
      setLoadingDetails(null);
    }
  };

  const loadAllUsers = async () => {
    try {
      const response = await api.getAllUsers();
      setAllUsers(response.data || []);
    } catch {
      console.error('Failed to load users');
    }
  };

  const openCreateModal = () => {
    setCreateError('');
    setNewGroupName('');
    setNewGroupDesc('');
    setNewGroupEmoji('💰');
    setSelectedMembers([]);
    loadAllUsers();
    setShowModal(true);
  };

  const toggleMember = (userId: number) => {
    setSelectedMembers(prev => 
      prev.includes(userId) 
        ? prev.filter(id => id !== userId)
        : [...prev, userId]
    );
  };

  const handleCreateGroup = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (creating) return;
    setCreating(true);
    setCreateError('');
    let groupId: number | undefined;
    try {
      const response = await api.createGroup(newGroupName, newGroupDesc, newGroupEmoji);
      groupId = response.data?.id;
    } catch (err) {
      // Nothing was created: keep the modal open with the error so the user can retry
      setCreateError(err instanceof Error ? err.message : t('dashboard.failedCreateGroup'));
      setCreating(false);
      return;
    }

    // The group exists now. Always close and reload, so pressing Create again can't make a second group;
    // members that couldn't be added are reported and can be added from the group page.
    let failedMembers = 0;
    if (groupId && selectedMembers.length > 0) {
      const results = await Promise.allSettled(selectedMembers.map(userId => api.addMember(groupId!, userId)));
      failedMembers = results.filter(r => r.status === 'rejected').length;
    }
    setError(failedMembers > 0 ? t('dashboard.someMembersNotAdded', { count: failedMembers }) : '');
    setShowModal(false);
    setNewGroupName('');
    setNewGroupDesc('');
    setNewGroupEmoji('💰');
    setSelectedMembers([]);
    setCreating(false);
    loadGroups();
  };

  if (loading) {
    return <LoadingSpinner message={t('common.fetchingData')} />;
  }

  return (
    <div className="container">
      {/* Update hint */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '6px',
        padding: '8px 12px', marginBottom: '12px',
        fontSize: '0.78rem', color: 'var(--text-muted)',
        background: 'var(--card-bg)', borderRadius: '8px',
        border: '1px solid var(--border)',
      }}>
        <span>💡</span>
        <span><Trans i18nKey="dashboard.updateHint" components={{ strong: <strong /> }} /></span>
      </div>

      {/* Debt Overview Card */}
      <div className="card" style={{ marginBottom: '24px' }}>
        <div className="card-header">
          <h2 className="card-title">
            {t('dashboard.debtOverview')}
            {!loadingDebt && !debtError && (() => {
              // Net across everyone: positive = you are owed, negative = you owe
              const net_total = debtOverview.reduce((sum, item) => sum + item.amount, 0);
              const settled = Math.abs(net_total) < 0.005;
              return (
                <span style={{
                  marginLeft: '8px',
                  fontSize: '0.85em',
                  fontWeight: 500,
                  color: settled
                    ? 'var(--text-muted)'
                    : net_total > 0 ? 'var(--success-color, #22c55e)' : 'var(--error-color, #ef4444)',
                }}>
                  ({settled
                    ? t('dashboard.allDebtsSettled')
                    : net_total > 0
                      ? t('dashboard.youAreOwedTotal', { amount: formatAmount(net_total) })
                      : t('dashboard.youOweTotal', { amount: formatAmount(Math.abs(net_total)) })})
                </span>
              );
            })()}
          </h2>
        </div>
        
        {loadingDebt ? (
          <div style={{ padding: '20px', textAlign: 'center', color: 'var(--text-secondary)' }}>
            Loading...
          </div>
        ) : debtError ? (
          <div className="alert alert-error" style={{ margin: '16px' }}>{debtError}</div>
        ) : debtOverview.length === 0 ? (
          <div className="empty-state" style={{ padding: '30px' }}>
            <div className="empty-state-icon">✨</div>
            <h3>{t('dashboard.allBalanced')}</h3>
            <p>{t('dashboard.noDebts')}</p>
          </div>
        ) : (
          <ul className="list">
            {debtOverview.map((item) => (
              <li key={item.user.id} className="list-item" style={{ 
                display: 'block',
                padding: 0,
              }}>
                <div
                  onClick={() => toggleDebtDetails(item.user.id)}
                  style={{ 
                    display: 'flex', 
                    justifyContent: 'space-between', 
                    alignItems: 'center',
                    padding: '12px 16px',
                    cursor: 'pointer',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => (e.currentTarget.style.background = 'var(--hover-bg, rgba(0,0,0,0.03))')}
                  onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <Avatar name={item.user.name} avatar={item.user.avatar} size={30} />
                    {item.user.name}
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', transition: 'transform 0.2s', transform: expandedDebt === item.user.id ? 'rotate(180deg)' : 'rotate(0deg)' }}>▼</span>
                  </span>
                  <span style={{ 
                    fontWeight: '600',
                    color: item.amount > 0 ? 'var(--success-color, #22c55e)' : 'var(--error-color, #ef4444)'
                  }}>
                    {item.amount > 0 ? (
                      <>+{formatAmount(item.amount)}</>
                    ) : (
                      <>-{formatAmount(Math.abs(item.amount))}</>
                    )}
                  </span>
                </div>

                {expandedDebt === item.user.id && (
                  <div style={{
                    padding: '0 16px 12px',
                    borderTop: '1px solid var(--border)',
                    background: 'var(--card-bg-alt, var(--card-bg))',
                  }}>
                    {loadingDetails === item.user.id ? (
                      <div style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        {t('dashboard.loadingDetails')}
                      </div>
                    ) : !debtDetails[item.user.id] || debtDetails[item.user.id].length === 0 ? (
                      <div style={{ padding: '12px 0', textAlign: 'center', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
                        {t('dashboard.noDetails')}
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', paddingTop: '10px' }}>
                        {/* Per group: that group's who-pays-whom between you two (as its page shows it), then
                            the open expenses between you two behind it, newest first */}
                        {debtDetails[item.user.id].map(detail => {
                          const expenses = detail.expenses ?? [];
                          const expenses_total = expenses.reduce((sum, e) => sum + e.amount, 0);
                          const simplified = Math.abs(expenses_total - detail.amount) > 0.01;
                          return (
                            <div key={detail.group_id} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                              <div onClick={() => navigate(`/groups/${detail.group_id}`)} style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                background: 'var(--bg, #f8fafc)',
                                fontSize: '0.85rem',
                                gap: '12px',
                                cursor: 'pointer',
                              }}>
                                <div style={{ flex: 1, minWidth: 0, fontWeight: 600 }}>
                                  📁 {detail.group_name}
                                </div>
                                <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: amountColor(detail.amount) }}>
                                  {signedAmount(detail.amount)}
                                </span>
                              </div>
                              {expenses.map(expense => (
                                <div key={expense.expense_id} onClick={() => navigate(`/groups/${detail.group_id}?expense=${expense.expense_id}`)} style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'flex-start',
                                  padding: '6px 10px 6px 28px',
                                  fontSize: '0.82rem',
                                  gap: '12px',
                                  cursor: 'pointer',
                                }}>
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div style={{ fontWeight: 500 }}>{expense.description}</div>
                                    <div style={{ color: 'var(--text-muted)', fontSize: '0.78rem' }}>
                                      📅 {new Date(expense.created_at).toLocaleDateString()}
                                    </div>
                                  </div>
                                  <span style={{ whiteSpace: 'nowrap', color: amountColor(expense.amount) }}>
                                    {signedAmount(expense.amount)}
                                  </span>
                                </div>
                              ))}
                              {simplified && (
                                <div style={{ padding: '2px 10px 0 28px', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                                  {t('dashboard.simplifiedNote')}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      <FeatureCard
        emoji="🧮"
        title={t('gocrumbs.name')}
        tagline={t('gocrumbs.tagline')}
        onClick={() => navigate(GOCRUMBS_ROUTE)}
      />
      <FeatureCard
        emoji="🐿️"
        title={t('stash.title')}
        tagline={t('stash.tagline')}
        onClick={() => navigate('/stash')}
      />

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">{t('dashboard.myGroups')}</h2>
          <button className="btn btn-primary" onClick={openCreateModal}>
            {t('dashboard.newGroup')}
          </button>
        </div>

        {error && <div className="alert alert-error">{error}</div>}

        {groups.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">👥</div>
            <h3>{t('dashboard.noGroups')}</h3>
            <p>{t('dashboard.noGroupsDesc')}</p>
          </div>
        ) : (
          <SortableGroupList groups={groups} onReorder={reorderGroups} />
        )}
      </div>

      {showModal && (
        <div className="modal-overlay" onClick={() => setShowModal(false)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title">{t('dashboard.createNewGroup')}</h3>
              <button className="modal-close" onClick={() => setShowModal(false)}>×</button>
            </div>
            <form onSubmit={handleCreateGroup}>
              <div className="modal-body">
                {createError && <div className="alert alert-error" style={{ marginBottom: '12px' }}>{createError}</div>}
                <div className="form-group">
                  <label className="form-label">{t('dashboard.groupIcon')}</label>
                  <GroupEmojiPicker value={newGroupEmoji} onChange={setNewGroupEmoji} />
                </div>
                <div className="form-group">
                  <label className="form-label">{t('dashboard.groupName')}</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span style={{ fontSize: '1.5rem' }}>{newGroupEmoji}</span>
                    <input
                      type="text"
                      className="form-input"
                      style={{ flex: 1 }}
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value.slice(0, 69))}
                      placeholder={t('dashboard.groupNamePlaceholder')}
                      required
                    />
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px', textAlign: 'right' }}>
                    {newGroupName.length}/69
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">{t('dashboard.description')}</label>
                  <textarea
                    className="form-input"
                    value={newGroupDesc}
                    onChange={(e) => setNewGroupDesc(e.target.value.slice(0, 128))}
                    placeholder={t('dashboard.descPlaceholder')}
                    maxLength={128}
                    rows={3}
                    style={{ resize: 'vertical' }}
                  />
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '4px', textAlign: 'right' }}>
                    {newGroupDesc.length}/128 {t('dashboard.characters')}
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">{t('dashboard.addMembers')}</label>
                  <div style={{ maxHeight: '150px', overflowY: 'auto', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '8px', background: 'var(--card-bg)' }}>
                    {allUsers.filter(u => u.id !== currentUser?.id).length === 0 ? (
                      <div style={{ color: 'var(--text-muted)', fontSize: '0.9rem', padding: '8px' }}>
                        {t('dashboard.noOtherUsers')}
                      </div>
                    ) : (
                      allUsers.filter(u => u.id !== currentUser?.id).map(user => (
                        <label 
                          key={user.id} 
                          style={{ 
                            display: 'flex', 
                            alignItems: 'center', 
                            gap: '10px', 
                            padding: '8px', 
                            cursor: 'pointer',
                            borderRadius: '4px',
                            background: selectedMembers.includes(user.id) ? 'var(--primary)' : 'transparent',
                            color: selectedMembers.includes(user.id) ? 'var(--btn-text, white)' : 'var(--text)'
                          }}
                        >
                          <input
                            type="checkbox"
                            checked={selectedMembers.includes(user.id)}
                            onChange={() => toggleMember(user.id)}
                          />
                          <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <Avatar name={user.name} avatar={user.avatar} size={24} />
                            {user.name}
                          </span>
                        </label>
                      ))
                    )}
                  </div>
                  <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                    {t('dashboard.autoAdded')}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>
                  {t('common.cancel')}
                </button>
                <button type="submit" className="btn btn-primary" disabled={creating}>
                  {creating ? t('dashboard.creating') : t('dashboard.createGroup')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
