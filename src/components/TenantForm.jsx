import { useState } from 'react';
import api from '../api/axios';
import '../styles/tenantform.css';

export default function TenantForm({ bed, floorId, roomId, onSuccess, onCancel, prefill = null }) {
  const [form, setForm] = useState({
    name:         prefill?.name         ?? '',
    phone:        prefill?.phone        ?? '',
    rent:         prefill?.rent         ?? '',
    deposit:      prefill?.deposit      ?? '',
    move_in_date: prefill?.move_in_date ?? '',
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const { name, phone, rent, deposit, move_in_date } = form;
    if (!name || !rent || !deposit || !move_in_date) {
      setError('Name, rent, deposit, and move-in date are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // 1. Create tenant
      await api.post('/tenant', {
        bed_id: bed.bed_id,
        name,
        phone,
        rent: parseFloat(rent),
        deposit: parseFloat(deposit),
        move_in_date,
      });
      // 2. Mark bed occupied (status: true; bed_no untouched via COALESCE)
      await api.patch(`/bed/${bed.bed_id}`, { status: true });
      // 3. Refresh floor so counts + colours update everywhere
      const res = await api.get(`/floor/${floorId}/details`);
      const details = res.data.details ?? null;
      const updatedRoom = details?.rooms?.find(r => r.room_id === roomId) ?? null;
      onSuccess(details, updatedRoom);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to add tenant.');
    } finally {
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
        <span className="tf-bed-hint">will be marked Occupied after saving</span>
      </div>

      <form className="tf-form" onSubmit={handleSubmit}>

        {/* Full Name */}
        <div className="tf-field">
          <label className="tf-label">Full Name</label>
          <input
            className="tf-input"
            name="name"
            placeholder="e.g. Ravi Kumar"
            value={form.name}
            onChange={handleChange}
            disabled={loading}
            autoFocus
          />
        </div>

        {/* Phone (optional) */}
        <div className="tf-field">
          <label className="tf-label">
            Phone Number
            <span className="tf-optional"> — optional</span>
          </label>
          <input
            className="tf-input"
            name="phone"
            type="tel"
            placeholder="e.g. 9876543210"
            value={form.phone}
            onChange={handleChange}
            disabled={loading}
          />
        </div>

        {/* Rent + Deposit side by side */}
        <div className="tf-row">
          <div className="tf-field">
            <label className="tf-label">Monthly Rent (₹)</label>
            <input
              className="tf-input"
              name="rent"
              type="number"
              min="0"
              placeholder="8000"
              value={form.rent}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
          <div className="tf-field">
            <label className="tf-label">Deposit (₹)</label>
            <input
              className="tf-input"
              name="deposit"
              type="number"
              min="0"
              placeholder="4000"
              value={form.deposit}
              onChange={handleChange}
              disabled={loading}
            />
          </div>
        </div>

        {/* Move-in date */}
        <div className="tf-field">
          <label className="tf-label">Move-in Date</label>
          <input
            className="tf-input"
            name="move_in_date"
            type="date"
            value={form.move_in_date}
            onChange={handleChange}
            disabled={loading}
          />
        </div>

        {error && <p className="tf-error">{error}</p>}

        <div className="tf-actions">
          <button type="submit" className="tf-save" disabled={loading}>
            {loading && <span className="tf-spinner" />}
            {loading ? 'Saving…' : 'Add Tenant'}
          </button>
          <button type="button" className="tf-cancel" onClick={onCancel} disabled={loading}>
            Cancel
          </button>
        </div>

      </form>
    </div>
  );
}
