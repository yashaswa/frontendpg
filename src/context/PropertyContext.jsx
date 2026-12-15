import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../api/axios';
import { useAuth } from './AuthContext';

const PropertyContext = createContext(null);

export function PropertyProvider({ children }) {
  const { summary } = useAuth();
  const [pgSummary, setPgSummary] = useState(null);
  const [pgSummaryLoading, setPgSummaryLoading] = useState(false);

  const fetchPgSummary = useCallback((propertyId) => {
    setPgSummaryLoading(true);
    api.get(`/dashboard/pg-summary/${propertyId}`)
      .then(res => setPgSummary(res.data.floors ?? []))
      .catch(() => setPgSummary(null))
      .finally(() => setPgSummaryLoading(false));
  }, []);

  useEffect(() => {
    if (!summary?.property_id) { setPgSummary(null); return; }
    fetchPgSummary(summary.property_id);
  }, [summary?.property_id, fetchPgSummary]);

  const refreshPgSummary = useCallback(() => {
    if (!summary?.property_id) return;
    fetchPgSummary(summary.property_id);
  }, [summary?.property_id, fetchPgSummary]);

  return (
    <PropertyContext.Provider value={{ pgSummary, pgSummaryLoading, refreshPgSummary }}>
      {children}
    </PropertyContext.Provider>
  );
}

export const useProperty = () => useContext(PropertyContext);
