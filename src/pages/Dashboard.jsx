import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { useProperty } from '../context/PropertyContext';
import ProfilePanel from '../components/ProfilePanel';
import FloorModal from '../components/FloorModal';
import RentDue from '../components/RentDue';
import QuickAddTenantModal from '../components/QuickAddTenantModal';
import TransactionModal from '../components/TransactionModal';
import api from '../api/axios';
import '../styles/dashboard.css';
import pgHero from '../assets/pg-hero.svg';

export default function Dashboard() {

  const { user, summary } = useAuth();
  const { pgSummary, refreshPgSummary } = useProperty();

  const totalBeds    = pgSummary?.reduce((s, f) => s + (f.total_beds    ?? 0), 0) ?? 0;
  const occupiedBeds = pgSummary?.reduce((s, f) => s + (f.occupied_beds ?? 0), 0) ?? 0;
  const emptyBeds    = totalBeds - occupiedBeds;
  const [profileOpen,    setProfileOpen]    = useState(false);
  const [floorModalOpen, setFloorModalOpen] = useState(false);
  const [jumpRoom,       setJumpRoom]       = useState(null); // { floor_id, room_id }
  const [addTenantOpen,  setAddTenantOpen]  = useState(false);
  const [txTenant,       setTxTenant]       = useState(null);
  const [search, setSearch] = useState('');

  // ── Rent collection (shared by stat cards + RentDue component) ──
  const [rentTenants, setRentTenants] = useState([]);
  const [rentLoading, setRentLoading] = useState(true);

  async function fetchRentTenants() {
    try {
      const res = await api.get('/dashboard/rent-collection');
      setRentTenants(res.data.tenants ?? []);
    } catch {
      setRentTenants([]);
    } finally {
      setRentLoading(false);
    }
  }

  useEffect(() => { fetchRentTenants(); }, []);

  async function handleMarkPaid(tenantId) {
    await api.patch(`/tenant/${tenantId}/mark-paid`);
    await fetchRentTenants();
  }

  const dueIn3Count  = rentTenants.filter(t => t.days_remaining >= 0 && t.days_remaining <= 3).length;
  const overdueCount = rentTenants.filter(t => t.days_remaining < 0).length;

  const searchTerm      = search.trim().toLowerCase();
  const filteredTenants = searchTerm
    ? rentTenants.filter(t =>
        t.name.toLowerCase().includes(searchTerm) ||
        String(t.room_no).toLowerCase().includes(searchTerm)
      )
    : rentTenants;

  const pgName = summary?.pg_name ?? null;
  const ownerName = summary?.name ?? null;

  const initial = (ownerName || user?.email || 'U')[0].toUpperCase();

  return (
    <div className="dash-root">

      {/* ── Top header card ─────────────────────────────────── */}
      <div className="dash-header-card">
        <div className="dash-header-left">
          <h1 className="dash-pg-name">{pgName || 'My PG'}</h1>
          <p className="dash-greeting">Hello, {ownerName || 'Sir'}</p>
        </div>

        <div className="dash-header-center">
          <div className="dash-search">
            <svg className="dash-search-icon" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M8 4a4 4 0 100 8 4 4 0 000-8zM2 8a6 6 0 1110.89 3.476l4.817 4.817a1 1 0 01-1.414 1.414l-4.816-4.816A6 6 0 012 8z" clipRule="evenodd" />
            </svg>
            <input
              type="text"
              className="dash-search-input"
              placeholder="Search room no, bed no, or person name..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="dash-header-right">
          <button
            className="dash-avatar-btn"
            onClick={() => setProfileOpen(true)}
            title="Profile & Settings"
          >
            {initial}
          </button>
        </div>
      </div>

      {/* ── Stat cards ──────────────────────────────────────── */}
      <div className="dash-stats-grid">
        <div className="stat-card stat-vacant">
          <div className="stat-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
              <path d="M9 21V12h6v9" />
            </svg>
          </div>
          <div className="stat-body">
            <span className="stat-count">{emptyBeds}</span>
            <span className="stat-label">Empty Beds</span>
          </div>
        </div>

        <button className="stat-card stat-add" onClick={() => setAddTenantOpen(true)}>
          <div className="stat-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="8" x2="12" y2="16" />
              <line x1="8" y1="12" x2="16" y2="12" />
            </svg>
          </div>
          <div className="stat-body">
            <span className="stat-count">Add</span>
            <span className="stat-label">New tenant</span>
          </div>
        </button>

        <div className="stat-card stat-due">
          <div className="stat-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="stat-body">
            <span className="stat-count">
              {rentLoading ? '…' : dueIn3Count}
            </span>
            <span className="stat-label">Due in 3 days</span>
          </div>
        </div>

        <div className="stat-card stat-overdue">
          <div className="stat-icon-wrap">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
          </div>
          <div className="stat-body">
            <span className="stat-count">
              {rentLoading ? '…' : overdueCount}
            </span>
            <span className="stat-label">Overdue</span>
          </div>
        </div>
      </div>

      {/* ── PG Building card ────────────────────────────── */}
      <motion.button
        className="pg-building-card"
        onClick={() => setFloorModalOpen(true)}
        whileHover={{ y: -2 }}
        whileTap={{ scale: 1.02 }}
        title="View floor plan"
      >
        <motion.div className="pg-building-img-wrap" layoutId="building-hero">
          <img src={pgHero} alt="PG Building" className="pg-building-svg" />

          <div className="pg-building-overlay">
            <div className="pg-building-cta">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H4a1 1 0 01-1-1V9.5z" />
                <path d="M9 21V12h6v9" />
              </svg>
              View Floors
            </div>
          </div>
        </motion.div>

        <div className="pg-building-footer">
          <span className="pg-building-label">{pgName || 'My PG'}</span>
          <span className="pg-building-hint">Click to explore floors &rarr;</span>
        </div>
      </motion.button>

      <RentDue
        tenants={filteredTenants}
        loading={rentLoading}
        onMarkPaid={handleMarkPaid}
        onRowClick={setTxTenant}
        onRoomClick={t => { setJumpRoom({ floor_id: t.floor_id, room_id: t.room_id }); setFloorModalOpen(true); }}
        searchActive={searchTerm !== ''}
        searchTerm={search.trim()}
      />

      <FloorModal
        isOpen={floorModalOpen}
        onClose={() => { setFloorModalOpen(false); setJumpRoom(null); }}
        pgName={pgName}
        initialFloorId={jumpRoom?.floor_id ?? null}
        initialRoomId={jumpRoom?.room_id ?? null}
        onTenantAdded={() => { fetchRentTenants(); refreshPgSummary(); }}
      />

      <QuickAddTenantModal
        isOpen={addTenantOpen}
        onClose={() => setAddTenantOpen(false)}
        onSuccess={() => {
          fetchRentTenants();
          refreshPgSummary();
        }}
      />

      <ProfilePanel
        isOpen={profileOpen}
        onClose={() => setProfileOpen(false)}
        user={user}
      />

      <TransactionModal
        isOpen={txTenant !== null}
        onClose={() => setTxTenant(null)}
        tenant={txTenant}
        onPaymentChange={fetchRentTenants}
      />
    </div>
  );
}
