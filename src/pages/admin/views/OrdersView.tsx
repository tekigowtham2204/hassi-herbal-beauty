import { useMemo, useState } from 'react';
import { MessageCircle, Phone, Search, X } from 'lucide-react';
import type { FulfillmentMethod, OrderRecord, OrderStatus } from '../../../types';
import { buildWhatsAppUrl, formatInr } from '../../../utils/salonHelpers';

interface OrdersViewProps {
  orders: OrderRecord[];
  onUpdateStatus: (id: string, status: OrderStatus) => Promise<void>;
}

const STATUS_FILTERS: Array<'all' | OrderStatus> = [
  'all',
  'pending',
  'confirmed',
  'ready_for_pickup',
  'delivered',
  'cancelled',
];

const FULFILLMENT_LABELS: Record<FulfillmentMethod, string> = {
  salon_pickup: 'Salon Pickup',
  local_cod: 'Local COD',
  whatsapp_upi: 'WhatsApp UPI',
};

export function OrdersView({ orders, onUpdateStatus }: OrdersViewProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [fulfillmentFilter, setFulfillmentFilter] = useState<'all' | FulfillmentMethod>('all');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<OrderRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (fulfillmentFilter !== 'all' && o.fulfillmentMethod !== fulfillmentFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerPhone.toLowerCase().includes(q) ||
        o.itemsSummary.toLowerCase().includes(q)
      );
    });
  }, [orders, statusFilter, fulfillmentFilter, query]);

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
              {s === 'all' ? `All (${orders.length})` : s.replace(/_/g, ' ')}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="adm-select"
            style={{ width: 152 }}
            value={fulfillmentFilter}
            onChange={(e) => setFulfillmentFilter(e.target.value as 'all' | FulfillmentMethod)}
            aria-label="Filter by fulfillment"
          >
            <option value="all">All Fulfillment</option>
            <option value="salon_pickup">Salon Pickup</option>
            <option value="local_cod">Local COD</option>
            <option value="whatsapp_upi">WhatsApp UPI</option>
          </select>

          <div className="adm-search-wrap">
            <Search size={15} className="adm-search-icon" />
            <input
              className="adm-input adm-search-input"
              placeholder="Search name, phone, order..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      </div>

      <div className="adm-table-wrap">
        {filtered.length === 0 ? (
          <div className="adm-empty">No shop orders match your current filter.</div>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Items</th>
                <th>Fulfillment</th>
                <th>Total</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((o) => (
                <tr key={o.id}>
                  <td>
                    <span className="adm-mono">{o.id}</span>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{o.customerName}</div>
                    <div className="adm-muted">{o.customerPhone}</div>
                  </td>
                  <td style={{ maxWidth: 260 }}>
                    <div>{o.itemsSummary}</div>
                    <div className="adm-muted">{o.itemCount} item(s)</div>
                  </td>
                  <td>
                    <div>{FULFILLMENT_LABELS[o.fulfillmentMethod]}</div>
                    {o.freeThreadingPerk && (
                      <span
                        className="adm-status-pill adm-status-pill--completed"
                        style={{ marginTop: 4 }}
                      >
                        Free Threading
                      </span>
                    )}
                  </td>
                  <td>
                    <span className="adm-mono">{formatInr(o.totalAmountInr)}</span>
                    {o.deliveryFeeInr > 0 && (
                      <div className="adm-muted">+{formatInr(o.deliveryFeeInr)} delivery</div>
                    )}
                  </td>
                  <td>
                    <select
                      className="adm-select"
                      style={{ width: 148, padding: '6px 8px', fontSize: '0.8rem' }}
                      value={o.status}
                      onChange={(e) => void onUpdateStatus(o.id, e.target.value as OrderStatus)}
                      aria-label={`Status for ${o.id}`}
                    >
                      <option value="pending">Pending</option>
                      <option value="confirmed">Confirmed</option>
                      <option value="ready_for_pickup">Ready for Pickup</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      <a
                        href={buildWhatsAppUrl(
                          o.customerPhone,
                          `Namaste ${o.customerName}! Update on your Hassi Herbal Beauty order (${o.id}): status is now ${o.status.replace(/_/g, ' ')}. Total: ₹${o.totalAmountInr}.`,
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
                        onClick={() => setSelected(o)}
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
                  {selected.status.replace(/_/g, ' ')}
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
                      `Namaste ${selected.customerName}! Regarding your Hassi Herbal Beauty order (${selected.id}): ${selected.itemsSummary}.`,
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
                <span className="adm-label">Fulfillment & Address</span>
                <div>{FULFILLMENT_LABELS[selected.fulfillmentMethod]}</div>
                <div className="adm-muted" style={{ marginTop: 2 }}>
                  {selected.deliveryAddress}
                </div>
              </div>

              <div>
                <span className="adm-label">Items</span>
                <div className="adm-queue-list">
                  {selected.items.map((item) => (
                    <div
                      key={item.productId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '8px 12px',
                        borderRadius: 10,
                        background: 'var(--bg-bento)',
                        fontSize: '0.86rem',
                      }}
                    >
                      <span>
                        {item.name} × {item.quantity}
                      </span>
                      <span className="adm-mono">{formatInr(item.priceInr * item.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="adm-card" style={{ padding: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="adm-muted">Subtotal</span>
                  <span className="adm-mono">{formatInr(selected.subtotalInr)}</span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
                  <span className="adm-muted">Delivery Fee</span>
                  <span className="adm-mono">{formatInr(selected.deliveryFeeInr)}</span>
                </div>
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
                  const next = e.target.value as OrderStatus;
                  void onUpdateStatus(selected.id, next);
                  setSelected({ ...selected, status: next });
                }}
              >
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="ready_for_pickup">Ready for Pickup</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
