import { useState, useEffect } from 'react';
import api from '../api/axios';
import '../styles/transactionmodal.css';

function formatDateTime(ts) {
  if (!ts) return '';
  return new Date(ts).toLocaleString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', hour12: true,
  });
}

export default function TransactionModal({ isOpen, onClose, tenant, onPaymentChange }) {
  const [payments, setPayments] = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [undoingId, setUndoingId] = useState(null);
  const [error,    setError]    = useState('');

  useEffect(() => {
    if (!isOpen || !tenant) { setPayments([]); return; }
    setLoading(true);
    setError('');
    api.get(`/transaction/tenant/${tenant.tenant_id}`)
      .then(res => setPayments(res.data.payments ?? []))
      .catch(() => setError('Failed to load transactions.'))
      .finally(() => setLoading(false));
  }, [isOpen, tenant]);

  async function handleUndo(paymentId) {
    setUndoingId(paymentId);
    setError('');
    try {
      await api.delete(`/transaction/${paymentId}`);
      const res = await api.get(`/transaction/tenant/${tenant.tenant_id}`);
      setPayments(res.data.payments ?? []);
      onPaymentChange?.();
    } catch (err) {
      setError(err.response?.data?.message ?? 'Failed to undo payment.');
    } finally {
      setUndoingId(null);
    }
  }

  if (!isOpen) return null;

  return (
    <div className="tm-overlay" onClick={onClose}>
      <div className="tm-modal" onClick={e => e.stopPropagation()}>

        <div className="tm-header">
          <div>
            <h2 className="tm-title">{tenant?.name}</h2>
            <p className="tm-subtitle">Transaction History</p>
          </div>
          <button className="tm-close" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        <div className="tm-body">
          {loading ? (
            <div className="tm-center"><span className="tm-spinner" /></div>
          ) : error ? (
            <p className="tm-error">{error}</p>
          ) : payments.length === 0 ? (
            <div className="tm-empty">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <rect x="2" y="5" width="20" height="14" rx="2" />
                <line x1="2" y1="10" x2="22" y2="10" />
              </svg>
              <span>No payments recorded yet.</span>
            </div>
          ) : (
            <div className="tm-table-wrap">
              <table className="tm-table">
                <thead>
                  <tr>
                    <th>Room</th>
                    <th>Amount</th>
                    <th>Paid On</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {payments.map(p => (
                    <tr key={p.id}>
                      <td className="tm-room">{p.room_no}</td>
                      <td className="tm-amount">₹{Number(p.amount).toLocaleString('en-IN')}</td>
                      <td className="tm-date">{formatDateTime(p.paid_on)}</td>
                      <td>
                        <button
                          className="tm-undo-btn"
                          onClick={() => handleUndo(p.id)}
                          disabled={undoingId !== null}
                          title="Undo this payment"
                        >
                          {undoingId === p.id
                            ? <span className="tm-spinner-sm" />
                            : '↩ Undo'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
