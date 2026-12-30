import { ArrowRight, Check, MessageCircle, Sparkles } from 'lucide-react';
import type {
  BookingRecord,
  BookingStatus,
  OrderRecord,
  OrderStatus,
  OwnerStats,
  SalonConfig,
} from '../../../types';
import { buildWhatsAppUrl, formatInr, formatReadableDate } from '../../../utils/salonHelpers';

interface OverviewViewProps {
  stats: OwnerStats;
  bookings: BookingRecord[];
  orders: OrderRecord[];
  config: SalonConfig | null;
  onNavigate: (view: 'bookings' | 'orders' | 'services' | 'products' | 'settings') => void;
  onBookingStatus: (id: string, status: BookingStatus) => Promise<void>;
  onOrderStatus: (id: string, status: OrderStatus) => Promise<void>;
}

export function OverviewView({
  stats,
  bookings,
  orders,
  config,
  onNavigate,
  onBookingStatus,
  onOrderStatus,
}: OverviewViewProps) {
  const pendingBookings = bookings.filter((b) => b.status === 'pending').slice(0, 5);
  const actionOrders = orders
    .filter((o) => o.status === 'pending' || o.status === 'ready_for_pickup')
    .slice(0, 5);

  return (
    <>
      {/* KPI Strip */}
      <div className="adm-kpi-grid">
        <button type="button" className="adm-kpi adm-kpi--accent" onClick={() => onNavigate('bookings')}>
          <span className="adm-kpi-label">Pending Appointments</span>
          <span className="adm-kpi-val">{stats.pendingBookings}</span>
          <span className="adm-kpi-sub">{stats.totalBookings} total bookings</span>
        </button>

        <button type="button" className="adm-kpi adm-kpi--accent" onClick={() => onNavigate('orders')}>
          <span className="adm-kpi-label">Pending / Pickup Orders</span>
          <span className="adm-kpi-val">{stats.pendingOrders}</span>
          <span className="adm-kpi-sub">{stats.totalOrders} total shop orders</span>
        </button>

        <button type="button" className="adm-kpi" onClick={() => onNavigate('bookings')}>
          <span className="adm-kpi-label">Today's Bookings</span>
          <span className="adm-kpi-val">{stats.todayBookings ?? 0}</span>
          <span className="adm-kpi-sub">Scheduled for today</span>
        </button>

        <div className="adm-kpi">
          <span className="adm-kpi-label">Estimated Revenue</span>
          <span className="adm-kpi-val">{formatInr(stats.estimatedRevenueInr)}</span>
          <span className="adm-kpi-sub">
            Services {formatInr(stats.servicesRevenueInr ?? 0)} · Shop{' '}
            {formatInr(stats.ordersRevenueInr ?? 0)}
          </span>
        </div>
      </div>

      {/* Live Offer Banner Preview */}
      {config && (
        <div className="adm-offer-preview">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <Sparkles size={15} />
            <span>{config.offerHeadline}</span>
            <span
              style={{
                border: '1px dashed rgba(255,255,255,0.7)',
                borderRadius: 999,
                padding: '2px 10px',
                fontSize: '0.72rem',
                fontWeight: 700,
              }}
            >
              {config.offerCode}
            </span>
          </div>
          <button
            type="button"
            className="adm-btn-sm"
            style={{ background: '#ffffff', borderColor: '#ffffff', color: 'var(--ink)' }}
            onClick={() => onNavigate('settings')}
          >
            Edit Offer <ArrowRight size={12} />
          </button>
        </div>
      )}

      {/* Action Queues */}
      <div className="adm-two-col">
        <div className="adm-card">
          <div className="adm-card-head">
            <h2 className="adm-card-title">Appointments to Confirm</h2>
            <button type="button" className="adm-btn-sm" onClick={() => onNavigate('bookings')}>
              View All <ArrowRight size={12} />
            </button>
          </div>
          {pendingBookings.length === 0 ? (
            <div className="adm-empty">All caught up — no pending appointments right now.</div>
          ) : (
            <div className="adm-queue-list">
              {pendingBookings.map((b) => (
                <div key={b.id} className="adm-queue-item">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {b.customerName}{' '}
                      <span className="adm-muted">· {formatInr(b.totalAmountInr)}</span>
                    </div>
                    <div className="adm-muted">
                      {formatReadableDate(b.preferredDate)} • {b.preferredSlot}
                    </div>
                    <div className="adm-muted" style={{ marginTop: 2 }}>
                      {b.serviceSummary}
                    </div>
                  </div>
                  <div className="adm-row-actions">
                    <button
                      type="button"
                      className="adm-btn-sm adm-btn-sm--crimson"
                      onClick={() => void onBookingStatus(b.id, 'confirmed')}
                    >
                      <Check size={12} /> Confirm
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        b.customerPhone,
                        `Namaste ${b.customerName}! Your Hassi Herbal Beauty appointment (${b.id}) on ${formatReadableDate(b.preferredDate)} at ${b.preferredSlot} is confirmed.`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="adm-btn-sm adm-btn-sm--wa"
                      aria-label={`WhatsApp ${b.customerName}`}
                    >
                      <MessageCircle size={12} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="adm-card">
          <div className="adm-card-head">
            <h2 className="adm-card-title">Orders Needing Action</h2>
            <button type="button" className="adm-btn-sm" onClick={() => onNavigate('orders')}>
              View All <ArrowRight size={12} />
            </button>
          </div>
          {actionOrders.length === 0 ? (
            <div className="adm-empty">No pending or pickup-ready shop orders right now.</div>
          ) : (
            <div className="adm-queue-list">
              {actionOrders.map((o) => (
                <div key={o.id} className="adm-queue-item">
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>
                      {o.customerName}{' '}
                      <span className="adm-muted">· {formatInr(o.totalAmountInr)}</span>
                    </div>
                    <div className="adm-muted">{o.itemsSummary}</div>
                    <div style={{ marginTop: 4, display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className={`adm-status-pill adm-status-pill--${o.status}`}>
                        {o.status.replace(/_/g, ' ')}
                      </span>
                      {o.freeThreadingPerk && (
                        <span className="adm-status-pill adm-status-pill--completed">
                          Free Threading Perk
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="adm-row-actions">
                    <button
                      type="button"
                      className="adm-btn-sm adm-btn-sm--crimson"
                      onClick={() =>
                        void onOrderStatus(
                          o.id,
                          o.status === 'pending'
                            ? o.fulfillmentMethod === 'salon_pickup'
                              ? 'ready_for_pickup'
                              : 'confirmed'
                            : 'delivered',
                        )
                      }
                    >
                      {o.status === 'pending'
                        ? o.fulfillmentMethod === 'salon_pickup'
                          ? 'Mark Ready'
                          : 'Confirm'
                        : 'Delivered'}
                    </button>
                    <a
                      href={buildWhatsAppUrl(
                        o.customerPhone,
                        `Namaste ${o.customerName}! Update on your Hassi Herbal Beauty order (${o.id}): ${o.itemsSummary}.`,
                      )}
                      target="_blank"
                      rel="noreferrer"
                      className="adm-btn-sm adm-btn-sm--wa"
                      aria-label={`WhatsApp ${o.customerName}`}
                    >
                      <MessageCircle size={12} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
