import { useState, useEffect } from 'react';
import { useProperty } from '../context/PropertyContext';
import api from '../api/axios';
import '../styles/quickadd.css';
import '../styles/tenantform.css';

export default function QuickAddTenantModal({ isOpen, onClose, onSuccess }) {
  const { pgSummary } = useProperty();

  const [selectedFloorId, setSelectedFloorId] = useState('');
  const [floorDetails,    setFloorDetails]    = useState(null);
  const [floorLoading,    setFloorLoading]    = useState(false);
  const [selectedRoomId,  setSelectedRoomId]  = useState('');
  const [selectedBedId,   setSelectedBedId]   = useState('');

  const [form, setForm] = useState({
    name: '', phone: '', rent: '', deposit: '', move_in_date: '',
  });
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState('');

  // Reset everything when modal closes
  useEffect(() => {
    if (!isOpen) {
      setSelectedFloorId('');
      setFloorDetails(null);
      setSelectedRoomId('');
      setSelectedBedId('');
      setForm({ name: '', phone: '', rent: '', deposit: '', move_in_date: '' });
      setError('');
    }
  }, [isOpen]);

  // Fetch floor details whenever a floor is chosen
  useEffect(() => {
    if (!selectedFloorId) { setFloorDetails(null); setSelectedRoomId(''); setSelectedBedId(''); return; }
    setFloorLoading(true);
    setSelectedRoomId('');
    setSelectedBedId('');
    api.get(`/floor/${selectedFloorId}/details`)
      .then(res => setFloorDetails(res.data.details ?? null))
      .catch(() => setFloorDetails(null))
      .finally(() => setFloorLoading(false));
  }, [selectedFloorId]);

  // Reset bed when room changes
  useEffect(() => { setSelectedBedId(''); }, [selectedRoomId]);

  const floors = pgSummary ?? [];
  const rooms  = floorDetails?.rooms ?? [];

  // Only rooms that still have at least one empty bed
  const availableRooms = rooms.filter(r => r.beds?.some(b => !b.status));
  const selectedRoom   = availableRooms.find(r => String(r.room_id) === selectedRoomId);
  const emptyBeds      = selectedRoom?.beds?.filter(b => !b.status) ?? [];

  function handleChange(e) {
    setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!selectedBedId) { setError('Please select a floor, room, and bed.'); return; }
    const { name, phone, rent, deposit, move_in_date } = form;
    if (!name || !rent || !deposit || !move_in_date) {
      setError('Name, rent, deposit, and move-in date are required.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.post('/tenant', {
        bed_id:       parseInt(selectedBedId),
        name,
        phone,
        rent:         parseFloat(rent),
        deposit:      parseFloat(deposit),
        move_in_date,
      });
      await api.patch(`/bed/${selectedBedId}`, { status: true });
      onSuccess?.();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to add tenant.');
    } finally {
      setLoading(false);
    }
  }

  if (!isOpen) return null;

  const selectedFloor = floors.find(f => String(f.floor_id) === selectedFloorId);
  const floorLabel    = selectedFloor
    ? (selectedFloor.floor_no === 1 ? 'Ground Floor' : `Floor ${selectedFloor.floor_no}`)
    : null;
  const bedLabel = selectedRoom && selectedBedId
    ? `${floorLabel} · Room ${selectedRoom.room_no} · Bed ${emptyBeds.find(b => String(b.bed_id) === selectedBedId)?.bed_no}`
    : null;

  return (
    <div className="qa-overlay" onClick={onClose}>
      <div className="qa-modal" onClick={e => e.stopPropagation()}>

        {/* Header */}
        <div className="qa-header">
          <div>
            <h2 className="qa-title">Add Tenant</h2>
            <p className="qa-subtitle">
              {bedLabel ?? 'Select a bed, then fill in tenant details'}
            </p>
          </div>
          <button className="qa-close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="qa-body">
          <form className="tf-form" onSubmit={handleSubmit}>

            {/* ── Location ── */}
            <p className="qa-section-label">Location</p>

            <div className="tf-row">
              <div className="tf-field">
                <label className="tf-label">Floor</label>
                <select
                  className="tf-input"
                  value={selectedFloorId}
                  onChange={e => setSelectedFloorId(e.target.value)}
                  disabled={loading}
                >
                  <option value="">Select floor</option>
                  {floors.map(f => (
                    <option key={f.floor_id} value={f.floor_id}>
                      {f.floor_no === 1 ? 'Ground Floor' : `Floor ${f.floor_no}`}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tf-field">
                <label className="tf-label">Room</label>
                <select
                  className="tf-input"
                  value={selectedRoomId}
                  onChange={e => setSelectedRoomId(e.target.value)}
                  disabled={loading || !selectedFloorId || floorLoading}
                >
                  <option value="">
                    {floorLoading ? 'Loading…' : availableRooms.length === 0 && selectedFloorId ? 'No vacancy' : 'Select room'}
                  </option>
                  {availableRooms.map(r => (
                    <option key={r.room_id} value={r.room_id}>
                      Room {r.room_no}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="tf-field">
              <label className="tf-label">Bed</label>
              <select
                className="tf-input"
                value={selectedBedId}
                onChange={e => setSelectedBedId(e.target.value)}
                disabled={loading || !selectedRoomId}
              >
                <option value="">Select bed</option>
                {emptyBeds.map(b => (
                  <option key={b.bed_id} value={b.bed_id}>
                    Bed {b.bed_no}
                  </option>
                ))}
              </select>
            </div>

            <div className="qa-divider" />

            {/* ── Tenant Details ── */}
            <p className="qa-section-label">Tenant Details</p>

            <div className="tf-field">
              <label className="tf-label">Full Name</label>
              <input
                className="tf-input"
                name="name"
                placeholder="e.g. Ravi Kumar"
                value={form.name}
                onChange={handleChange}
                disabled={loading}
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
                placeholder="e.g. 9876543210"
                value={form.phone}
                onChange={handleChange}
                disabled={loading}
              />
            </div>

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
                  placeholder="16000"
                  value={form.deposit}
                  onChange={handleChange}
                  disabled={loading}
                />
              </div>
            </div>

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
                {loading ? 'Adding…' : 'Add Tenant'}
              </button>
              <button type="button" className="tf-cancel" onClick={onClose} disabled={loading}>
                Cancel
              </button>
            </div>

          </form>
        </div>

      </div>
    </div>
  );
}
 