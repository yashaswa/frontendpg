import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import '../styles/floorview.css';

export default function FloorView() {
  const navigate = useNavigate();
  const [floors, setFloors] = useState([]);
  const [pgName, setPgName] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    async function load() {
      try {
        const summaryRes = await api.get('/dashboard/summary');
        const summary = summaryRes.data.summary;
        setPgName(summary?.pg_name ?? 'My PG');

        if (summary?.property_id) {
          const floorsRes = await api.get(`/floor/property/${summary.property_id}`);
          setFloors(floorsRes.data.floors ?? []);
        }
      } catch {
        setError('Could not load floors.');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  return (
    <div className="fv-root">
      <div className="fv-header">
        <button className="fv-back-btn" onClick={() => navigate('/dashboard')}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
          Back
        </button>
        <div className="fv-header-text">
          <h1 className="fv-title">{pgName}</h1>
          <p className="fv-subtitle">Floor Overview</p>
        </div>
      </div>

      <div className="fv-body">
        {loading && (
          <div className="fv-loading">
            <div className="fv-spinner" />
            <span>Loading floors…</span>
          </div>
        )}

        {!loading && error && (
          <div className="fv-error">{error}</div>
        )}

        {!loading && !error && floors.length === 0 && (
          <div className="fv-empty">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M3 9h18M9 21V9" />
            </svg>
            <p>No floors configured yet.</p>
            <span>Go to Profile &rarr; Property to set up floors.</span>
          </div>
        )}

        {!loading && !error && floors.length > 0 && (
          <>
            <p className="fv-count-label">
              {floors.length} floor{floors.length !== 1 ? 's' : ''} in this PG
            </p>
            <div className="fv-grid">
              {floors.map((floor, idx) => (
                <div key={floor.id ?? idx} className="fv-floor-card">
                  <div className="fv-floor-icon">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
                      <rect x="2" y="7" width="20" height="14" rx="1" />
                      <path d="M16 7V5a2 2 0 00-2-2h-4a2 2 0 00-2 2v2" />
                      <line x1="12" y1="12" x2="12" y2="16" />
                      <line x1="10" y1="14" x2="14" y2="14" />
                    </svg>
                  </div>
                  <span className="fv-floor-name">
                    {floor.name ?? `Floor ${idx + 1}`}
                  </span>
                  <span className="fv-floor-rooms">
                    {floor.room_count ?? floor.rooms?.length ?? '—'} rooms
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
