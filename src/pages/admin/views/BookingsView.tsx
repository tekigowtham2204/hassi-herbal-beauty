import { useMemo, useState } from 'react';
import { MessageCircle, Phone, Search, X } from 'lucide-react';
import type { BookingRecord, BookingStatus } from '../../../types';
import {
  buildWhatsAppUrl,
  formatDuration,
  formatInr,
  formatReadableDate,
} from '../../../utils/salonHelpers';

interface BookingsViewProps {
  bookings: BookingRecord[];
  onUpdateStatus: (id: string, status: BookingStatus) => Promise<void>;
}

const STATUS_FILTERS: Array<'all' | BookingStatus> = [
  'all',
  'pending',
  'confirmed',
  'completed',
  'cancelled',
];

export function BookingsView({ bookings, onUpdateStatus }: BookingsViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | BookingStatus>('all');
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'upcoming'>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<BookingRecord | null>(null);

  const todayIso = new Date().toISOString().slice(0, 10);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bookings.filter((b) => {
      if (statusFilter !== 'all' && b.status !== statusFilter) return false;
      if (dateFilter === 'today' && b.preferredDate !== todayIso) return false;
      if (dateFilter === 'upcoming' && b.preferredDate < todayIso) return false;
      if (!q) return true;
      return (
        b.id.toLowerCase().includes(q) ||
        b.customerName.toLowerCase().includes(q) ||
        b.customerPhone.toLowerCase().includes(q) ||
        b.serviceSummary.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, dateFilter, query, todayIso]);

  return (
    <>
      <div className="adm-toolbar">
        <div className="adm-pills">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              className={`adm-pill ${statusFilter === s ? 'is-active' : ''}`}
              onClick={() => setStatusFilter(s)}
            >
              {s === 'all' ? `All (${bookings.length})` : s.charAt(0).toUpperCase() + s.slice(1)}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="adm-select"
            style={{ width: 136 }}
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value as 'all' | 'today' | 'upcoming')}
            aria-label="Filter by date"
          >
            <option value="all">All Dates</option>
            <option value="today">Today</option>
            <option value="upcoming">Upcoming</option>
          </select>

          <div className="adm-search-wrap">
            <Search size={15} className="adm-search-icon" />
            <input
              className="adm-input adm-search-input"
              placeholder="Search name, phone, code..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="adm-table-wrap">
        {filtered.length === 0 ? (
          <div className="adm-empty">No appointments match your current filter.</div>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Customer</th>
                <th>Treatments</th>
                <th>Date & Slot</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((b) => (
                <tr key={b.id}>
                  <td>
                    <span className="adm-mono">{b.id}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{b.customerName}</div>
                    <div className="adm-muted">{b.customerPhone}</div>
                  </td>
                  <td style={{ maxWidth: 260 }}>
                    <div>{b.serviceSummary}</div>
                    <div className="adm-muted">{formatDuration(b.totalDurationMin)}</div>
                  </td>
                  <td>
                    <div>{formatReadableDate(b.preferredDate)}</div>
                    <div className="adm-muted">{b.preferredSlot}</div>
                  </td>
                  <td>
                    <span className="adm-mono">{formatInr(b.totalAmountInr)}</span>
                    {b.couponCode && (
                      <div className="adm-muted" style={{ color: 'var(--success)' }}>
                        {b.couponCode} applied
                      </div>
                    )}
                  </td>
                  <td>
                    <select
                      className="adm-select"
                      style={{ width: 132, padding: '6px 8px', fontSize: '0.8rem' }}
                      value={b.status}
                      onChange={(e) => void onUpdateStatus(b.id, e.target.value as BookingStatus)}
                      aria-label={`Status for ${b.id}`}
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="completed">Completed</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      <a
                        href={buildWhatsAppUrl(
                          b.customerPhone,
                          `Namaste ${b.customerName}! Your Hassi Herbal Beauty appointment (${b.id}) on ${formatReadableDate(b.preferredDate)} at ${b.preferredSlot} is ${b.status}. Total: ₹${b.totalAmountInr}.`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="adm-btn-sm adm-btn-sm--wa"
                      >
                        <MessageCircle size={12} /> WhatsApp
                      </a>
                      <button
                        type="button"
                        className="adm-btn-sm"
                        onClick={() => setSelected(b)}
                      >
                        Details
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {selected && (
        <div className="adm-drawer-backdrop" onClick={() => setSelected(null)}>
          <div className="adm-drawer" onClick={(e) => e.stopPropagation()}>
            <div className="adm-drawer-head">
              <div>
                <h3 className="adm-card-title">{selected.id}</h3>
                <span className={`adm-status-pill adm-status-pill--${selected.status}`}>
                  {selected.status}
                </span>
              </div>
              <button
                type="button"
                className="adm-btn-sm"
                aria-label="Close details"
                onClick={() => setSelected(null)}
              >
                <X size={16} />
              </button>
            </div>
            <div className="adm-drawer-body">
              <div className="adm-card" style={{ padding: 14, background: 'var(--bg-bento)' }}>
                <div style={{ fontWeight: 600, fontSize: '1rem' }}>{selected.customerName}</div>
                <div className="adm-muted" style={{ marginTop: 4 }}>
                  {selected.customerPhone}
                </div>
                <div style={{ display: 'flex', gap: 8, marginTop: 12 }}>
                  <button
                    type="button"
                    className="adm-btn-sm"
                    onClick={() => {
                      window.location.href = `tel:${selected.customerPhone.replace(/\s/g, '')}`;
                    }}
                  >
                    <Phone size={12} /> Call
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      selected.customerPhone,
                      `Namaste ${selected.customerName}! Regarding your Hassi Herbal Beauty appointment (${selected.id}) on ${formatReadableDate(selected.preferredDate)} at ${selected.preferredSlot}.`,
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="adm-btn-sm adm-btn-sm--wa"
                  >
                    <MessageCircle size={12} /> WhatsApp
                  </a>
                </div>
              </div>

              <div>
                <span className="adm-label">Schedule</span>
                <div>
                  {formatReadableDate(selected.preferredDate)} • {selected.preferredSlot} (
                  {formatDuration(selected.totalDurationMin)})
                </div>
              </div>

              <div>
                <span className="adm-label">Selected Treatments</span>
                <div>{selected.serviceSummary}</div>
              </div>

              {selected.notes && (
                <div>
                  <span className="adm-label">Customer Notes</span>
                  <div className="adm-muted">{selected.notes}</div>
                </div>
              )}

              <div className="adm-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="adm-muted">Subtotal</span>
                  <span className="adm-mono">{formatInr(selected.subtotalInr)}</span>
                </div>
                {selected.discountInr > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className="adm-muted">Discount ({selected.couponCode})</span>
                    <span className="adm-mono" style={{ color: 'var(--success)' }}>
                      -{formatInr(selected.discountInr)}
                    </span>
                  </div>
                )}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    borderTop: '1px solid var(--border-soft)',
                    paddingTop: 8,
                    fontWeight: 700,
                  }}
                >
                  <span>Total</span>
                  <span className="adm-mono">{formatInr(selected.totalAmountInr)}</span>
                </div>
              </div>
            </div>
            <div className="adm-drawer-foot">
              <select
                className="adm-select"
                value={selected.status}
                onChange={(e) => {
                  const next = e.target.value as BookingStatus;
                  void onUpdateStatus(selected.id, next);
                  setSelected({ ...selected, status: next });
                }}
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
