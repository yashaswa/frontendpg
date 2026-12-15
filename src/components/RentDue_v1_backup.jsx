import { useState } from 'react';
import '../styles/rentdue.css';

const INITIAL   = 5;
const LOAD_MORE = 10;

function formatDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('T')[0].split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function RentRow({ tenant, onMarkPaid, marking, onRowClick, onRoomClick }) {
  const days    = tenant.days_remaining;
  const overdue = days < 0;
  const dueSoon = !overdue && days <= 7;

  let dayLabel;
  if (overdue)         dayLabel = `${Math.abs(days)}d overdue`;
  else if (days === 0) dayLabel = 'Due today';
  else                 dayLabel = `${days}d left`;

  const badgeClass = overdue ? 'rd-due-badge rd-due-badge--overdue'
                   : dueSoon ? 'rd-due-badge rd-due-badge--soon'
                   :           'rd-due-badge rd-due-badge--ok';

  return (
    <div className="rd-row" onClick={() => onRowClick(tenant)}>
      <div className="rd-row-left">
        <span className="rd-name">{tenant.name}</span>
        <button
          className="rd-room-chip"
          onClick={e => { e.stopPropagation(); onRoomClick(tenant); }}
          type="button"
          title={`View Room ${tenant.room_no}`}
        >
          {tenant.room_no}
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M9 18l6-6-6-6" />
          </svg>
        </button>
        <span className="rd-rent">₹ {Number(tenant.rent).toLocaleString('en-IN')}</span>
      </div>

      <div className="rd-row-right">
        <span className="rd-date">{formatDate(tenant.rent_due_date)}</span>
        <span className={badgeClass}>{dayLabel}</span>
        <button
          className="rd-paid-btn"
          onClick={e => { e.stopPropagation(); onMarkPaid(tenant.tenant_id); }}
          disabled={marking}
        >
          {marking ? <span className="rd-btn-spinner" /> : 'Mark Paid'}
        </button>
      </div>
    </div>
  );
}

export default function RentDue({ tenants = [], loading = false, onMarkPaid, onRowClick, onRoomClick, searchActive = false, searchTerm = '' }) {
  const [visibleCount, setVisibleCount] = useState(INITIAL);
  const [markingId,    setMarkingId]    = useState(null);

  const overdueCount = tenants.filter(t => t.days_remaining < 0).length;

  async function handleMarkPaid(tenantId) {
    setMarkingId(tenantId);
    try { await onMarkPaid(tenantId); }
    finally { setMarkingId(null); }
  }

  const expanded = visibleCount > INITIAL;
  const visible  = searchActive ? tenants : tenants.slice(0, visibleCount);
  const hasMore  = !searchActive && visibleCount < tenants.length;

  return (
    <div className="rd-card">

      <div className="rd-header">
        <div className="rd-title-row">
          <span className="rd-title">
            {searchActive ? `Results for "${searchTerm}"` : 'Rent Due'}
          </span>
          {!loading && !searchActive && overdueCount > 0 && (
            <span className="rd-count">{overdueCount}</span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="rd-loading"><span className="rd-loading-spinner" /></div>
      ) : tenants.length === 0 ? (
        <div className="rd-empty">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
          <span>
            {searchActive ? `No tenants matching "${searchTerm}"` : 'All rents are up to date'}
          </span>
        </div>
      ) : (
        <div className={`rd-list${expanded && !searchActive ? ' rd-list-scroll' : ''}`}>
          {visible.map(t => (
            <RentRow
              key={t.tenant_id}
              tenant={t}
              onMarkPaid={handleMarkPaid}
              marking={markingId === t.tenant_id}
              onRowClick={onRowClick}
              onRoomClick={onRoomClick}
            />
          ))}
          {hasMore && (
            <button className="rd-view-more" onClick={() => setVisibleCount(v => v + LOAD_MORE)}>
              View more
            </button>
          )}
        </div>
      )}

    </div>
  );
}
