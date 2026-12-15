import { useState, useEffect } from 'react';
import api from '../api/axios';
import '../styles/bedview.css';

function formatDueDate(dateStr) {
  if (!dateStr) return null;
  return new Date(dateStr).toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short',
  });
}

function isOverdue(tenant) {
  if (!tenant?.rent_due_date) return false;
  const dueIST   = new Date(tenant.rent_due_date).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const todayIST = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  return dueIST < todayIST;
}

function BedCard({ bed, tenant, onAddTenant, onViewTenant, onRemoveBed, disabled }) {
  const occupied = bed.status;
  const overdue  = occupied && isOverdue(tenant);
  let bedClass = 'bv-bed-vacant';
  if (occupied) bedClass = overdue ? 'bv-bed-overdue' : 'bv-bed-paid';
  return (
    <div
      className={`bv-bed ${bedClass}`}
      onClick={occupied ? () => onViewTenant(bed, tenant) : () => onAddTenant(bed)}
    >
      <div className="bv-bed-headboard" />
      <div className="bv-bed-mattress">
        {occupied && tenant ? (
          <>
            <span className="bv-bed-tenant-name">{tenant.name}</span>
            <span className="bv-bed-tenant-rent">
              ₹{Number(tenant.rent).toLocaleString('en-IN')}/mo
            </span>
            {tenant.rent_due_date && (
              <span className="bv-bed-tenant-due">
                Due: {formatDueDate(tenant.rent_due_date)}
              </span>
            )}
          </>
        ) : occupied ? (
          <div className="bv-bed-tick">
            <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2.5">
              <polyline points="2,6 5,9 10,3" />
            </svg>
          </div>
        ) : (
          <div className="bv-bed-pillow" />
        )}
      </div>
      <span className="bv-bed-label">Bed {bed.bed_no}</span>
      {occupied ? (
        <button
          className="bv-bed-view-btn"
          onClick={e => { e.stopPropagation(); onViewTenant(bed, tenant); }}
          type="button"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          View
        </button>
      ) : (
        <div className="bv-bed-empty-actions">
          <button
            className="bv-bed-add-tenant"
            onClick={e => { e.stopPropagation(); onAddTenant(bed); }}
            type="button"
            disabled={disabled}
          >
            + Add
          </button>
          <button
            className="bv-bed-remove-btn"
            onClick={e => { e.stopPropagation(); onRemoveBed(bed); }}
            type="button"
            title="Remove bed"
            disabled={disabled}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="3 6 5 6 21 6" />
              <path d="M19 6l-1 14H6L5 6" />
              <path d="M10 11v6M14 11v6" />
              <path d="M9 6V4h6v2" />
            </svg>
          </button>
        </div>
      )}
    </div>
  );
}

function BedSkeleton({ index }) {
  return (
    <div className="bv-bed-skeleton" style={{ '--skel-delay': `${index * 0.1}s` }}>
      <div className="bv-skel-head bv-skel-part" />
      <div className="bv-skel-mattress-bg">
        <div className="bv-skel-part bv-skel-name" />
        <div className="bv-skel-part bv-skel-rent" />
        <div className="bv-skel-part bv-skel-due" />
      </div>
      <div className="bv-skel-foot bv-skel-part" />
    </div>
  );
}

export default function BedView({ room, floorId, onRoomUpdate, onAddTenant, onViewTenant }) {
  const [addingBed, setAddingBed] = useState(false);
  const [newBedNo, setNewBedNo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [tenantMap, setTenantMap] = useState({});
  const [tenantsLoading, setTenantsLoading] = useState(false);
  const [removingBedId, setRemovingBedId] = useState(null);

  useEffect(() => {
    const occupiedBeds = room.beds.filter(b => b.status);
    if (occupiedBeds.length === 0) { setTenantMap({}); return; }

    setTenantMap({});
    setTenantsLoading(true);
    Promise.all(
      occupiedBeds.map(bed =>
        api.get(`/tenant/bed/${bed.bed_id}`)
          .then(res => {
            const tenants = res.data.tenants ?? [];
            return { bedId: bed.bed_id, tenant: tenants[tenants.length - 1] ?? null };
          })
          .catch(() => ({ bedId: bed.bed_id, tenant: null }))
      )
    ).then(results => {
      const map = {};
      results.forEach(({ bedId, tenant }) => { map[bedId] = tenant; });
      setTenantMap(map);
      setTenantsLoading(false);
    });
  }, [room]);

  function openForm() {
    const nextNo = room.beds.length > 0
      ? Math.max(...room.beds.map(b => b.bed_no)) + 1
      : 1;
    setNewBedNo(String(nextNo));
    setError('');
    setAddingBed(true);
  }

  function cancelForm() {
    setAddingBed(false);
    setError('');
  }

  async function handleRemoveBed(bed) {
    setRemovingBedId(bed.bed_id);
    setError('');
    try {
      await api.delete(`/bed/${bed.bed_id}`);
      const res = await api.get(`/floor/${floorId}/details`);
      const updatedRoom = res.data.details?.rooms?.find(r => r.room_id === room.room_id);
      if (updatedRoom) onRoomUpdate(res.data.details, updatedRoom);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to remove bed.');
    } finally {
      setRemovingBedId(null);
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const bedNo = parseInt(newBedNo, 10);
    if (!bedNo || bedNo < 1) { setError('Enter a valid bed number.'); return; }
    setLoading(true);
    setError('');
    try {
      await api.post('/bed', { room_id: room.room_id, bed_no: bedNo, status: false });
      const res = await api.get(`/floor/${floorId}/details`);
      const updatedRoom = res.data.details?.rooms?.find(r => r.room_id === room.room_id);
      if (updatedRoom) onRoomUpdate(res.data.details, updatedRoom);
      setAddingBed(false);
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to add bed.');
    } finally {
      setLoading(false);
    }
  }

  const hasBeds = room.beds.length > 0;

  return (
    <div className="bv-root">

      <div className="bv-room-wrap">
        <div className="bv-room">
          <div className="bv-room-label">Room {room.room_no}</div>

          {hasBeds ? (
            <div className="bv-beds-layout">
              {tenantsLoading
                ? room.beds.map((_, i) => <BedSkeleton key={i} index={i} />)
                : room.beds.map((bed, i) => (
                    <BedCard
                      key={bed.bed_id ?? i}
                      bed={bed}
                      tenant={tenantMap[bed.bed_id] ?? null}
                      onAddTenant={onAddTenant}
                      onViewTenant={onViewTenant}
                      onRemoveBed={handleRemoveBed}
                      disabled={loading || removingBedId !== null}
                    />
                  ))
              }
            </div>
          ) : (
            <button className="bv-center-add" onClick={openForm} type="button">
              <span className="bv-center-plus">+</span>
              <span className="bv-center-label">Add Bed</span>
            </button>
          )}
        </div>

        <div className="bv-door-strip">
          <div className="bv-wall-seg" />
          <div className="bv-door-gap" />
          <div className="bv-wall-seg" />
        </div>
      </div>

      {hasBeds && !addingBed && (
        <button className="bv-add-btn" onClick={openForm} type="button">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
          Add Bed
        </button>
      )}

      {addingBed && (
        <form className="bv-form" onSubmit={handleSubmit}>
          <span className="bv-form-label">Bed Number</span>
          <div className="bv-form-row">
            <input
              className="bv-form-input"
              type="number"
              min="1"
              value={newBedNo}
              onChange={e => setNewBedNo(e.target.value)}
              placeholder="e.g. 3"
              autoFocus
              disabled={loading}
            />
            <button type="submit" className="bv-form-save" disabled={loading}>
              {loading ? <span className="bv-spinner" /> : 'Save'}
            </button>
            <button type="button" className="bv-form-cancel" onClick={cancelForm} disabled={loading}>
              Cancel
            </button>
          </div>
          {error && <p className="bv-form-error">{error}</p>}
        </form>
      )}

    </div>
  );
}
