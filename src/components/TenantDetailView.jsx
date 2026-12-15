import { useState } from 'react';
import api from '../api/axios';
import '../styles/tenantform.css';

export default function TenantDetailView({ bed, floorId, roomId, onSuccess, onCancel, onReplaceTenant }) {
  const tenant = bed.tenant ?? {};

  const orig = {
    name:         tenant.name         ?? '',
    phone:        tenant.phone        ?? '',
    rent:         tenant.rent   != null ? String(tenant.rent)    : '',
    deposit:      tenant.deposit != null ? String(tenant.deposit) : '',
    move_in_date: tenant.move_in_date
      ? new Date(tenant.move_in_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
      : '',
  };

  const [form, setForm] = useState({ ...orig });
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState('');
  const [confirmAction, setConfirmAction] = useState(null); // null | 'vacate' | 'replace'

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  // Save is disabled if any financial field changed — that's a new tenant, not an edit
  const financialChanged =
    form.rent         !== orig.rent         ||
    form.deposit      !== orig.deposit      ||
    form.move_in_date !== orig.move_in_date;

  const nothingChanged =
    form.name  === orig.name  &&
    form.phone === orig.phone &&
    !financialChanged;

  const isSaveAllowed = !financialChanged;

  async function handleSave(e) {
    e.preventDefault();
    if (!isSaveAllowed) return;
    const { name, phone } = form;
    if (!name) { setError('Name is required.'); return; }
    if (!tenant.id) { setError('Tenant data missing.'); return; }
    setLoading(true);
    setError('');
    try {
      await api.patch(`/tenant/${tenant.id}`, { name, phone: phone || null });
      const res = await api.get(`/floor/${floorId}/details`);
      const details = res.data.details ?? null;
      const updatedRoom = details?.rooms?.find(r => r.room_id === roomId) ?? null;
      onSuccess(details, updatedRoom);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to save changes.');
    } finally {
      setLoading(false);
    }
  }

  async function handleVacate() {
    if (!tenant.id) return;
    setLoading(true);
    setError('');
    setConfirmAction(null);
    try {
      await api.patch(`/tenant/${tenant.id}/vacate`);
      const res = await api.get(`/floor/${floorId}/details`);
      const details = res.data.details ?? null;
      const updatedRoom = details?.rooms?.find(r => r.room_id === roomId) ?? null;
      onSuccess(details, updatedRoom);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to vacate tenant.');
      setLoading(false);
    }
  }

  async function handleReplace() {
    if (!tenant.id) return;
    setLoading(true);
    setError('');
    setConfirmAction(null);
    try {
      await api.patch(`/tenant/${tenant.id}/vacate`);
      const res = await api.get(`/floor/${floorId}/details`);
      const details = res.data.details ?? null;
      const updatedRoom = details?.rooms?.find(r => r.room_id === roomId) ?? null;
      const emptyBed = updatedRoom?.beds?.find(b => b.bed_id === bed.bed_id) ?? null;
      // Pre-fill TenantForm with every value currently in the edit form
      const prefill = { name: form.name, phone: form.phone, rent: form.rent, deposit: form.deposit, move_in_date: form.move_in_date };
      onReplaceTenant(details, updatedRoom, emptyBed, prefill);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to vacate tenant.');
      setLoading(false);
    }
  }

  return (
    <div className="tf-root">

      {/* Bed tag */}
      <div className="tf-bed-tag">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M2 20v-6a2 2 0 012-2h16a2 2 0 012 2v6" />
          <path d="M2 14v-4a2 2 0 012-2h16a2 2 0 012 2v4" />
          <rect x="6" y="8" width="4" height="4" rx="1" />
        </svg>
        Bed {bed.bed_no}
        <span className="tf-bed-hint">Occupied — edit details below</span>
      </div>

      <form className="tf-form" onSubmit={handleSave}>

        <div className="tf-field">
          <label className="tf-label">Full Name</label>
          <input
            className="tf-input"
            name="name"
            value={form.name}
            onChange={handleChange}
            disabled={loading}
            autoFocus
          />
        </div>

        <div className="tf-field">
          <label className="tf-label">
            Phone Number
            <span className="tf-optional"> — optional</span>
          </label>
          <input
            className="tf-input"
            name="phone"
            type="tel"
            value={form.phone}
            onChange={handleChange}
            disabled={loading}
          />
        </div>

        <div className="tf-row">
          <div className="tf-field">
            <label className="tf-label">Monthly Rent (₹)</label>
            <input
              className="tf-input tf-input--readonly"
              name="rent"
              type="number"
              min="0"
              value={form.rent}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
          <div className="tf-field">
            <label className="tf-label">Deposit (₹)</label>
            <input
              className="tf-input tf-input--readonly"
              name="deposit"
              type="number"
              min="0"
              value={form.deposit}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
        </div>

        <div className="tf-field">
          <label className="tf-label">Move-in Date</label>
          <input
            className="tf-input tf-input--readonly"
            name="move_in_date"
            type="date"
            value={form.move_in_date}
            onChange={handleChange}
            disabled={loading}
          />
        </div>

        {financialChanged && (
          <p className="tf-financial-warn">
            Rent, deposit, or move-in date changed — use <strong>Replace Tenant</strong> below to keep accurate history.
          </p>
        )}

        {error && <p className="tf-error">{error}</p>}

        <div className="tf-actions">
          <button
            type="submit"
            className="tf-save"
            disabled={loading || !isSaveAllowed || nothingChanged}
            title={financialChanged ? 'Financial fields changed — use Replace Tenant' : ''}
          >
            {loading && <span className="tf-spinner" />}
            {loading ? 'Saving…' : 'Save Changes'}
          </button>
          <button type="button" className="tf-cancel" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
        </div>

      </form>

      {/* ── Tenant lifecycle actions ── */}
      <div className="tf-lifecycle-section">
        <div className="tf-lifecycle-divider">
          <span>Tenant Actions</span>
        </div>

        {confirmAction === null ? (
          <div className="tf-lifecycle-btns">
            <button
              type="button"
              className="tf-replace-btn"
              onClick={() => setConfirmAction('replace')}
              disabled={loading}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75" />
              </svg>
              Replace Tenant
              <span className="tf-btn-hint">vacate + add new</span>
            </button>
            <button
              type="button"
              className="tf-vacate-btn"
              onClick={() => setConfirmAction('vacate')}
              disabled={loading}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Tenant Left
              <span className="tf-btn-hint">vacate bed only</span>
            </button>
          </div>
        ) : (
          <div className="tf-confirm-box">
            <p className="tf-confirm-text">
              {confirmAction === 'replace'
                ? <>Vacate <strong>{tenant.name}</strong> and open the add-tenant form for this bed?</>
                : <>Mark <strong>{tenant.name}</strong> as vacated and free this bed?</>
              }
              <span className="tf-confirm-note"> Payment history will be kept.</span>
            </p>
            <div className="tf-confirm-actions">
              <button
                type="button"
                className="tf-confirm-yes"
                onClick={confirmAction === 'replace' ? handleReplace : handleVacate}
                disabled={loading}
              >
                {loading
                  ? <><span className="tf-spinner" /> Working…</>
                  : confirmAction === 'replace' ? 'Yes, Replace' : 'Yes, Vacate'
                }
              </button>
              <button
                type="button"
                className="tf-confirm-no"
                onClick={() => setConfirmAction(null)}
                disabled={loading}
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

    </div>
  );
}
