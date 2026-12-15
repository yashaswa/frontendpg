import { useState, useEffect, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';
import { useProperty } from '../context/PropertyContext';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

function StatusMsg({ status }) {
  if (!status) return null;
  const ok = status.type === 'success';
  return (
    <div className={`floor-status ${ok ? 'floor-status-ok' : 'floor-status-err'}`}>
      {ok
        ? <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14" /><polyline points="22 4 12 14.01 9 11.01" /></svg>
        : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
      }
      {status.msg}
    </div>
  );
}

export default function ProfilePanel({ isOpen, onClose, user }) {
  const { logout, login: setAuthUser, refreshSummary } = useAuth();
  const { refreshPgSummary } = useProperty();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileStatus, setProfileStatus] = useState(null);

  const [property, setProperty] = useState(null);

  
  const [pgName,setPgName] = useState('');
  const [pgAddress, setPgAddress] = useState('');
  const [pgSaving, setPgSaving] = useState(false);
  const [pgStatus, setPgStatus] = useState(null);

  // Floors
  const [floorsLoading, setFloorsLoading] = useState(false);
  const [existingFloors, setExistingFloors] = useState([]); // fetched from backend with rooms
  const [editFloors, setEditFloors] = useState([]);          // working copy for edit mode
  const [floorStatus, setFloorStatus] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Creation mode (only when no floors yet)
  const [floorMode, setFloorMode] = useState('custom');
  const [customFloors, setCustomFloors] = useState([
    { id: 1, roomCount: '' },
    { id: 2, roomCount: '' },
  ]);
  const [sameConfig, setSameConfig] = useState({ totalFloors: '', roomsPerFloor: '' });

  const fetchFloors = useCallback(async (prop) => {
    if (!prop) return;
    setFloorsLoading(true);
    try {
      const floorsRes = await api.get(`/floor/property/${prop.id}`);
      const floors = floorsRes.data.floors ?? [];

      const floorsWithRooms = await Promise.all(
        floors.map(async (floor) => {
          const roomsRes = await api.get(`/room/floor/${floor.id}`);
          const rooms = roomsRes.data.rooms ?? [];
          return { ...floor, rooms };
        })
      );

      setExistingFloors(floorsWithRooms);
      setEditFloors(floorsWithRooms.map(f => ({
        id: f.id,
        roomCount: String(f.rooms.length),
        isNew: false,
      })));
    } catch {
      setExistingFloors([]);
      setEditFloors([]);
    } finally {
      setFloorsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    api.get('/property')
      .then(res => {
        setName(user?.name ?? '');
        setProfileStatus(null);
        const list = res.data.properties ?? [];
        const prop = list[0] ?? null;
        setProperty(prop);
        setPgName(prop?.name ?? '');
        setPgAddress(prop?.address ?? '');
        if (prop) fetchFloors(prop);
      })
      .catch(() => setProperty(null));
  }, [isOpen, fetchFloors, user]);

  // ── Personal info save ──
  const handleSaveProfile = async () => {
    if (!name.trim()) {
      setProfileStatus({ type: 'error', msg: 'Name is required.' });
      return;
    }
    setProfileSaving(true);
    setProfileStatus(null);
    try {
      const res = await api.patch('/auth/me', { name });
      setAuthUser(res.data.user);
      setProfileStatus({ type: 'success', msg: 'Profile updated!' });
    } catch (err) {
      setProfileStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to update profile.' });
    } finally {
      setProfileSaving(false);
    }
  };

  // ── PG save ──
  const handleSavePg = async () => {
    if (!pgName.trim() || !pgAddress.trim()) {
      setPgStatus({ type: 'error', msg: 'Name and address are required.' });
      return;
    }
    setPgSaving(true);
    setPgStatus(null);
    try {
      const res = property
        ? await api.put(`/property/${property.id}`, { name: pgName, address: pgAddress })
        : await api.post('/property', { name: pgName, address: pgAddress });
      const saved = res.data.property;
      setProperty(saved);
      setPgStatus({ type: 'success', msg: property ? 'PG details updated!' : 'PG created!' });
      refreshSummary();
      if (!property) fetchFloors(saved);
    } catch (err) {
      setPgStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to save.' });
    } finally {
      setPgSaving(false);
    }
  };

  // ── Creation mode ──
  const addCustomFloor = () =>
    setCustomFloors(prev => [...prev, { id: Date.now(), roomCount: '' }]);

  const removeCustomFloor = (id) =>
    setCustomFloors(prev => prev.filter(f => f.id !== id));

  const updateCustomRoomCount = (id, value) =>
    setCustomFloors(prev => prev.map(f => f.id === id ? { ...f, roomCount: value } : f));

  const isSameValid = () =>
    parseInt(sameConfig.totalFloors, 10) >= 1 && parseInt(sameConfig.roomsPerFloor, 10) >= 0;

  const isCustomValid = () =>
    customFloors.length > 0 && customFloors.every(f => parseInt(f.roomCount, 10) >= 0);

  const isCreationValid = floorMode === 'same' ? isSameValid() : isCustomValid();

  const sameTotal = isSameValid()
    ? parseInt(sameConfig.totalFloors) * parseInt(sameConfig.roomsPerFloor)
    : null;

  const buildCreationPayload = () => {
    if (floorMode === 'custom') {
      return {
        mode: 'custom',
        floors: customFloors.map((f, i) => ({
          floor_no: i + 1,
          roomCount: parseInt(f.roomCount, 10),
        })),
      };
    }
    const total = parseInt(sameConfig.totalFloors, 10);
    const rooms = parseInt(sameConfig.roomsPerFloor, 10);
    return {
      mode: 'same',
      floors: Array.from({ length: total }, (_, i) => ({
        floor_no: i + 1,
        roomCount: rooms,
      })),
    };
  };

  const handleCreateFloors = async () => {
    if (!property || !isCreationValid) return;
    setSubmitting(true);
    setFloorStatus(null);
    try {
      const payload = buildCreationPayload();
      const res = await api.post(`/property/${property.id}/bulk`, payload);
      setFloorStatus({ type: 'success', msg: res.data.message || `${payload.floors.length} floor(s) created!` });
      await fetchFloors(property);
      refreshPgSummary();
    } catch (err) {
      setFloorStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to save floors.' });
    } finally {
      setSubmitting(false);
    }
  };

  // ── Edit mode ──
  const addEditFloor = () => {
    setEditFloors(prev => [...prev, { id: Date.now(), roomCount: '', isNew: true }]);
  };

  const updateEditRoomCount = (id, value) =>
    setEditFloors(prev => prev.map(f => f.id === id ? { ...f, roomCount: value } : f));

  const removeEditFloor = (id) =>
    setEditFloors(prev => prev.filter(f => f.id !== id));

  const isEditValid = () =>
    editFloors.length > 0 && editFloors.every(f => parseInt(f.roomCount, 10) >= 0);

  const handleSaveEditFloors = async () => {
    if (!property || !isEditValid()) return;
    setSubmitting(true);
    setFloorStatus(null);
    try {
      // Delete existing floors that were removed
      const editIds = new Set(editFloors.filter(f => !f.isNew).map(f => f.id));
      for (const existing of existingFloors) {
        if (!editIds.has(existing.id)) {
          await api.delete(`/floor/${existing.id}`);
        }
      }

      for (let index = 0; index < editFloors.length; index++) {
        const ef = editFloors[index];
        const floorNo = index + 1; // always sequential

        if (ef.isNew) {
          const floorRes = await api.post('/floor', { property_id: property.id, floor_no: floorNo });
          const newFloor = floorRes.data.floor;
          const count = parseInt(ef.roomCount, 10);
          for (let i = 1; i <= count; i++) {
            await api.post('/room', { floor_id: newFloor.id, room_no: floorNo * 100 + i });
          }
        } else {
          const existing = existingFloors.find(f => f.id === ef.id);
          if (!existing) continue;

          // Renumber floor in DB if its position changed
          const floorNoChanged = existing.floor_no !== floorNo;
          if (floorNoChanged) {
            await api.patch(`/floor/${ef.id}`, { floor_no: floorNo });
          }

          const newCount = parseInt(ef.roomCount, 10);
          const oldCount = existing.rooms.length;
          const sortedRooms = [...existing.rooms].sort((a, b) => a.room_no - b.room_no);
          const keptRooms = sortedRooms.slice(0, Math.min(newCount, oldCount));

          if (newCount < oldCount) {
            const toDelete = sortedRooms.slice(newCount);
            for (const room of toDelete) {
              await api.delete(`/room/${room.id}`);
            }
          }

          // Renumber kept rooms so they match the floor's new position (e.g. 701 -> 101)
          if (floorNoChanged) {
            for (let i = 0; i < keptRooms.length; i++) {
              await api.patch(`/room/${keptRooms[i].id}`, { room_no: floorNo * 100 + (i + 1) });
            }
          }

          if (newCount > oldCount) {
            for (let i = oldCount + 1; i <= newCount; i++) {
              await api.post('/room', { floor_id: ef.id, room_no: floorNo * 100 + i });
            }
          }
        }
      }
      setFloorStatus({ type: 'success', msg: 'Floors & rooms updated!' });
      await fetchFloors(property);
      refreshPgSummary();
    } catch (err) {
      setFloorStatus({ type: 'error', msg: err.response?.data?.message || 'Failed to update floors.' });
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const hasFloors = existingFloors.length > 0;

  return (
    <>
      <div className={`panel-overlay ${isOpen ? 'overlay-visible' : ''}`} onClick={onClose} />

      <aside className={`profile-panel ${isOpen ? 'panel-open' : ''}`}>
        <div className="panel-header">
          <div>
            <h2 className="panel-title">Settings</h2>
            <p className="panel-sub">Manage your profile and PG</p>
          </div>
          <button className="panel-close-btn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="panel-body">

          {/* ── Personal Info ── */}
          <section className="panel-section">
            <h3 className="panel-section-title">Personal Info</h3>
            <div className="panel-form-group">
              <label>Name</label>
              <input
                type="text"
                value={name}
                onChange={e => setName(e.target.value)}
                placeholder="Your full name"
              />
            </div>
            <div className="panel-form-group">
              <label>Email</label>
              <input type="email" defaultValue={user?.email} disabled />
            </div>
            <StatusMsg status={profileStatus} />
            <button className="panel-save-btn" onClick={handleSaveProfile} disabled={profileSaving}>
              {profileSaving ? 'Saving...' : 'Save Changes'}
            </button>
          </section>

          <div className="panel-divider" />

          {/* ── PG Details ── */}
          <section className="panel-section">
            <h3 className="panel-section-title">
              {property ? 'Update PG Details' : 'Create Your PG'}
            </h3>
            <div className="panel-form-group">
              <label>PG Name</label>
              <input
                type="text"
                value={pgName}
                onChange={e => setPgName(e.target.value)}
                placeholder="e.g. Sunrise PG"
              />
            </div>
            <div className="panel-form-group">
              <label>Address</label>
              <input
                type="text"
                value={pgAddress}
                onChange={e => setPgAddress(e.target.value)}
                placeholder="e.g. 12 MG Road, Bangalore"
              />
            </div>
            <StatusMsg status={pgStatus} />
            <button className="panel-save-btn" onClick={handleSavePg} disabled={pgSaving}>
              {pgSaving ? 'Saving...' : property ? 'Update PG Details' : 'Create PG'}
            </button>
          </section>

          <div className="panel-divider" />

          {/* ── Floors & Rooms ── */}
          <section className="panel-section">
            <h3 className="panel-section-title">Floors &amp; Rooms</h3>

            {!property && (
              <div className="floor-no-property">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                  <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
                  <path d="M9 21V12h6v9" />
                </svg>
                <p>Create your PG above first, then come back here to add floors and rooms.</p>
              </div>
            )}

            {property && floorsLoading && (
              <p className="floor-loading">Loading floors...</p>
            )}

            {/* CREATION MODE — no floors exist yet */}
            {property && !floorsLoading && !hasFloors && (
              <>
                <div className="floor-mode-toggle">
                  <button
                    className={`mode-tab ${floorMode === 'custom' ? 'mode-tab-active' : ''}`}
                    onClick={() => { setFloorMode('custom'); setFloorStatus(null); }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="7" height="7" rx="1" />
                      <rect x="14" y="3" width="7" height="4" rx="1" />
                      <rect x="3" y="14" width="7" height="7" rx="1" />
                      <rect x="14" y="11" width="7" height="10" rx="1" />
                    </svg>
                    Custom
                    <span className="mode-tab-desc">Per-floor rooms</span>
                  </button>
                  <button
                    className={`mode-tab ${floorMode === 'same' ? 'mode-tab-active' : ''}`}
                    onClick={() => { setFloorMode('same'); setFloorStatus(null); }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="18" height="4" rx="1" />
                      <rect x="3" y="10" width="18" height="4" rx="1" />
                      <rect x="3" y="17" width="18" height="4" rx="1" />
                    </svg>
                    Bulk
                    <span className="mode-tab-desc">Same rooms per floor</span>
                  </button>
                </div>

                {floorMode === 'custom' && (
                  <div className="floor-custom">
                    <div className="floor-custom-header">
                      <span>Floor</span><span>Rooms</span><span></span>
                    </div>
                    <div className="floor-custom-list">
                      {customFloors.map((floor, index) => (
                        <div className="floor-custom-row" key={floor.id}>
                          <div className="floor-label-pill">Floor {index + 1}</div>
                          <input
                            type="number" min="0" max="99"
                            value={floor.roomCount}
                            onChange={e => updateCustomRoomCount(floor.id, e.target.value)}
                            placeholder="0"
                            className="floor-rooms-input"
                          />
                          <button
                            className="floor-remove-btn"
                            onClick={() => removeCustomFloor(floor.id)}
                            disabled={customFloors.length === 1}
                            aria-label="Remove"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <line x1="18" y1="6" x2="6" y2="18" />
                              <line x1="6" y1="6" x2="18" y2="18" />
                            </svg>
                          </button>
                        </div>
                      ))}
                    </div>
                    <button className="floor-add-row-btn" onClick={addCustomFloor}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <line x1="12" y1="5" x2="12" y2="19" />
                        <line x1="5" y1="12" x2="19" y2="12" />
                      </svg>
                      Add Floor
                    </button>
                    {isCustomValid() && (
                      <div className="floor-preview">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                        {customFloors.length} floors &nbsp;·&nbsp;{' '}
                        {customFloors.reduce((s, f) => s + (parseInt(f.roomCount) || 0), 0)} rooms total
                      </div>
                    )}
                  </div>
                )}

                {floorMode === 'same' && (
                  <div className="floor-same">
                    <div className="floor-same-inputs">
                      <div className="panel-form-group">
                        <label>Number of floors</label>
                        <input
                          type="number" min="1" max="50"
                          value={sameConfig.totalFloors}
                          onChange={e => setSameConfig(p => ({ ...p, totalFloors: e.target.value }))}
                          placeholder="e.g. 8"
                        />
                      </div>
                      <div className="panel-form-group">
                        <label>Rooms per floor</label>
                        <input
                          type="number" min="0" max="99"
                          value={sameConfig.roomsPerFloor}
                          onChange={e => setSameConfig(p => ({ ...p, roomsPerFloor: e.target.value }))}
                          placeholder="e.g. 6"
                        />
                      </div>
                    </div>
                    {sameTotal !== null && (
                      <div className="floor-same-preview">
                        <div className="preview-row">
                          <span className="preview-label">Floors</span>
                          <span className="preview-val">{sameConfig.totalFloors}</span>
                        </div>
                        <div className="preview-multiply">×</div>
                        <div className="preview-row">
                          <span className="preview-label">Rooms/floor</span>
                          <span className="preview-val">{sameConfig.roomsPerFloor}</span>
                        </div>
                        <div className="preview-equals">=</div>
                        <div className="preview-row preview-total">
                          <span className="preview-label">Total rooms</span>
                          <span className="preview-val">{sameTotal}</span>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <StatusMsg status={floorStatus} />
                <button
                  className="panel-save-btn floor-save-btn"
                  onClick={handleCreateFloors}
                  disabled={submitting || !isCreationValid}
                >
                  {submitting ? 'Saving...' : 'Save Floors & Rooms'}
                </button>
              </>
            )}

            {/* EDIT MODE — floors already exist */}
            {property && !floorsLoading && hasFloors && (
              <>
                <div className="floor-custom-header">
                  <span>Floor</span><span>Rooms</span><span></span>
                </div>
                <div className="floor-custom-list">
                  {editFloors.map((floor, index) => (
                    <div className="floor-custom-row" key={floor.id}>
                      <div className="floor-label-pill">
                        Floor {index + 1}
                        {floor.isNew && <span className="floor-new-badge">new</span>}
                      </div>
                      <input
                        type="number" min="0" max="99"
                        value={floor.roomCount}
                        onChange={e => updateEditRoomCount(floor.id, e.target.value)}
                        placeholder="0"
                        className="floor-rooms-input"
                      />
                      <button
                        className="floor-remove-btn"
                        onClick={() => removeEditFloor(floor.id)}
                        disabled={editFloors.length === 1}
                        aria-label="Remove"
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>
                  ))}
                </div>

                <button className="floor-add-row-btn" onClick={addEditFloor}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  Add Floor
                </button>

                {isEditValid() && (
                  <div className="floor-preview">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    {editFloors.length} floors &nbsp;·&nbsp;{' '}
                    {editFloors.reduce((s, f) => s + (parseInt(f.roomCount) || 0), 0)} rooms total
                  </div>
                )}

                <StatusMsg status={floorStatus} />
                <button
                  className="panel-save-btn floor-save-btn"
                  onClick={handleSaveEditFloors}
                  disabled={submitting || !isEditValid()}
                >
                  {submitting ? 'Saving...' : 'Save Changes'}
                </button>
              </>
            )}
          </section>

          <div className="panel-divider" />

          <section className="panel-section">
            <button className="panel-logout-btn" onClick={handleLogout}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Log out
            </button>
          </section>

        </div>
      </aside>
    </>
  );
}
