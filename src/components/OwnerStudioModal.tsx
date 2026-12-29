import { useEffect, useState, type FormEvent } from 'react';
import {
  Calendar,
  Check,
  MessageCircle,
  Package,
  Phone,
  Plus,
  Scissors,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  type BookingRecord,
  type BookingStatus,
  type OrderRecord,
  type OrderStatus,
  type OwnerStats,
  type ProductCategory,
  type ProductItem,
  type SalonConfig,
  type ServiceCategory,
  type ServiceItem,
} from '../types';
import { buildWhatsAppUrl, formatInr, formatReadableDate } from '../utils/salonHelpers';
import {
  apiAddProduct,
  apiAddService,
  apiFetchOwnerDashboard,
  apiUpdateBookingStatus,
  apiUpdateConfig,
  apiUpdateOrderStatus,
  apiUpdateProduct,
  apiUpdateService,
} from '../utils/previewApi';

type OwnerTab = 'appointments' | 'orders' | 'services' | 'products' | 'offers';

interface OwnerStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCatalogUpdated: () => Promise<void>;
  onNotify: (msg: string) => void;
}

export function OwnerStudioModal({
  isOpen,
  onClose,
  onCatalogUpdated,
  onNotify,
}: OwnerStudioModalProps) {
  const [tab, setTab] = useState<OwnerTab>('appointments');
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<OwnerStats>({
    totalBookings: 0,
    pendingBookings: 0,
    totalOrders: 0,
    pendingOrders: 0,
    estimatedRevenueInr: 0,
  });
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [config, setConfig] = useState<SalonConfig | null>(null);

  // Price editing drafts
  const [serviceDrafts, setServiceDrafts] = useState<Record<string, string>>({});
  const [productDrafts, setProductDrafts] = useState<Record<string, string>>({});

  // New treatment form
  const [newSvcTitle, setNewSvcTitle] = useState('');
  const [newSvcCategory, setNewSvcCategory] = useState<ServiceCategory>('facials');
  const [newSvcPrice, setNewSvcPrice] = useState('');
  const [newSvcDuration, setNewSvcDuration] = useState('45');

  // New product form
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<ProductCategory>('Skincare');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdVolume, setNewProdVolume] = useState('100 g');

  // Offer config form
  const [offerHeadline, setOfferHeadline] = useState('');
  const [offerCode, setOfferCode] = useState('');
  const [hoursDisplay, setHoursDisplay] = useState('');
  const [addressLine, setAddressLine] = useState('');
  const [pickupPerkText, setPickupPerkText] = useState('');

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const data = await apiFetchOwnerDashboard();
      setStats(data.stats);
      setBookings(data.bookings || []);
      setOrders(data.orders || []);
      setServices(data.services || []);
      setProducts(data.products || []);
      setConfig(data.salonConfig);
      if (data.salonConfig) {
        setOfferHeadline(data.salonConfig.offerHeadline || '');
        setOfferCode(data.salonConfig.offerCode || '');
        setHoursDisplay(data.salonConfig.hoursDisplay || '');
        setAddressLine(data.salonConfig.addressLine || '');
        setPickupPerkText(data.salonConfig.pickupPerkText || '');
      }
      const sDraft: Record<string, string> = {};
      (data.services || []).forEach((s: ServiceItem) => {
        sDraft[s.id] = String(s.priceInr);
      });
      setServiceDrafts(sDraft);
      const pDraft: Record<string, string> = {};
      (data.products || []).forEach((p: ProductItem) => {
        pDraft[p.id] = String(p.priceInr);
      });
      setProductDrafts(pDraft);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      void loadDashboard();
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const updateBookingStatus = async (id: string, status: BookingStatus) => {
    await apiUpdateBookingStatus(id, status);
    onNotify(`Booking ${id} marked ${status}`);
    await loadDashboard();
  };

  const updateOrderStatus = async (id: string, status: OrderStatus) => {
    await apiUpdateOrderStatus(id, status);
    onNotify(`Order ${id} marked ${status.replace(/_/g, ' ')}`);
    await loadDashboard();
  };

  const saveServicePrice = async (service: ServiceItem) => {
    const nextPrice = Number(serviceDrafts[service.id]);
    if (!Number.isFinite(nextPrice) || nextPrice < 10) return;
    await apiUpdateService(service.id, { priceInr: nextPrice });
    onNotify(`Updated ${service.title} to ${formatInr(nextPrice)}`);
    await Promise.all([loadDashboard(), onCatalogUpdated()]);
  };

  const toggleServiceActive = async (service: ServiceItem) => {
    await apiUpdateService(service.id, { isActive: !service.isActive });
    await Promise.all([loadDashboard(), onCatalogUpdated()]);
  };

  const handleAddService = async (e: FormEvent) => {
    e.preventDefault();
    if (!newSvcTitle.trim() || Number(newSvcPrice) < 10) return;
    const ok = await apiAddService({
      title: newSvcTitle,
      category: newSvcCategory,
      priceInr: Number(newSvcPrice),
      durationMinutes: Number(newSvcDuration || 45),
    });
    if (ok) {
      setNewSvcTitle('');
      setNewSvcPrice('');
      onNotify('New treatment added to live price catalogue!');
      await Promise.all([loadDashboard(), onCatalogUpdated()]);
    }
  };

  const saveProductPrice = async (product: ProductItem) => {
    const nextPrice = Number(productDrafts[product.id]);
    if (!Number.isFinite(nextPrice) || nextPrice < 20) return;
    await apiUpdateProduct(product.id, { priceInr: nextPrice });
    onNotify(`Updated ${product.name} to ${formatInr(nextPrice)}`);
    await Promise.all([loadDashboard(), onCatalogUpdated()]);
  };

  const toggleProductStock = async (product: ProductItem) => {
    await apiUpdateProduct(product.id, { inStock: !product.inStock });
    await Promise.all([loadDashboard(), onCatalogUpdated()]);
  };

  const handleAddProduct = async (e: FormEvent) => {
    e.preventDefault();
    if (!newProdName.trim() || Number(newProdPrice) < 20) return;
    const ok = await apiAddProduct({
      name: newProdName,
      category: newProdCategory,
      priceInr: Number(newProdPrice),
      volumeLabel: newProdVolume,
    });
    if (ok) {
      setNewProdName('');
      setNewProdPrice('');
      onNotify('New herbal product published to storefront!');
      await Promise.all([loadDashboard(), onCatalogUpdated()]);
    }
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    await apiUpdateConfig({
      offerHeadline,
      offerCode,
      hoursDisplay,
      addressLine,
      pickupPerkText,
    });
    onNotify('Salon banner & details updated live!');
    await Promise.all([loadDashboard(), onCatalogUpdated()]);
  };

  return (
    <div
      className="overlay-backdrop overlay-backdrop--center"
      role="dialog"
      aria-modal="true"
      aria-label="Hassi Owner Studio Dashboard"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-panel">
        <div className="panel-header">
          <div>
            <h2 className="h3-card" style={{ color: 'var(--crimson)' }}>
              Hassi Owner Studio • Manager Desk
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              {config?.city || 'Tanuku, Andhra Pradesh'} • Update bookings, herbal orders, prices &
              festival offers
            </p>
          </div>
          <button
            type="button"
            className="disc-btn disc-btn--soft"
            aria-label="Close Owner Studio"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="panel-tabs">
          <button
            type="button"
            className={`tab-btn ${tab === 'appointments' ? 'is-active' : ''}`}
            onClick={() => setTab('appointments')}
          >
            <Calendar size={14} /> Appointments ({bookings.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'orders' ? 'is-active' : ''}`}
            onClick={() => setTab('orders')}
          >
            <Package size={14} /> Product Orders ({orders.length})
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'services' ? 'is-active' : ''}`}
            onClick={() => setTab('services')}
          >
            <Scissors size={14} /> Prices & Services
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'products' ? 'is-active' : ''}`}
            onClick={() => setTab('products')}
          >
            <Sparkles size={14} /> Herbal Products
          </button>
          <button
            type="button"
            className={`tab-btn ${tab === 'offers' ? 'is-active' : ''}`}
            onClick={() => setTab('offers')}
          >
            <Tag size={14} /> Offers & Banner
          </button>
        </div>

        <div className="panel-body">
          <div className="preview-notice">
            Local preview workspace — owner sign-in protection activates when published online. All
            edits below immediately update the storefront menu and prices.
          </div>

          <div className="owner-stats-grid">
            <div className="owner-stat-card">
              <div className="owner-stat-val">{stats.totalBookings}</div>
              <div className="owner-stat-label">Total Bookings</div>
            </div>
            <div className="owner-stat-card">
              <div className="owner-stat-val">{stats.pendingBookings}</div>
              <div className="owner-stat-label">Pending Slots</div>
            </div>
            <div className="owner-stat-card">
              <div className="owner-stat-val">{stats.totalOrders}</div>
              <div className="owner-stat-label">Herbal Orders</div>
            </div>
            <div className="owner-stat-card">
              <div className="owner-stat-val">{formatInr(stats.estimatedRevenueInr)}</div>
              <div className="owner-stat-label">Estimated Value</div>
            </div>
          </div>

          {loading ? (
            <p style={{ color: 'var(--ink-muted)' }}>Loading studio desk…</p>
          ) : null}

          {tab === 'appointments' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {bookings.length === 0 ? (
                <div className="summary-box">No appointments booked yet.</div>
              ) : (
                bookings.map((b) => (
                  <div key={b.id} className="owner-record-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>{b.customerName}</strong> •{' '}
                        <span style={{ color: 'var(--ink-muted)' }}>{b.customerPhone}</span>{' '}
                        <span className="pill-tag pill-tag--neutral" style={{ marginLeft: 4 }}>
                          {b.id}
                        </span>
                      </div>
                      <span className={`status-chip status-chip--${b.status}`}>
                        {b.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.86rem' }}>
                      <strong>{formatReadableDate(b.preferredDate)}</strong> at{' '}
                      <strong>{b.preferredSlot}</strong> — {b.serviceSummary} •{' '}
                      <strong style={{ color: 'var(--crimson)' }}>
                        {formatInr(b.totalAmountInr)}
                      </strong>
                    </div>
                    {b.notes && (
                      <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                        Note: {b.notes}
                      </div>
                    )}
                    <div className="owner-actions-row">
                      <a href={`tel:${b.customerPhone}`} className="mini-btn">
                        <Phone size={12} /> Call
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          b.customerPhone,
                          `Namaste ${b.customerName}! Your appointment (${b.id}) at Hassi Herbal Beauty, Tanuku for ${formatReadableDate(b.preferredDate)} at ${b.preferredSlot} is confirmed. Looking forward to welcoming you! 🌸`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="mini-btn mini-btn--whatsapp"
                      >
                        <MessageCircle size={12} /> Confirm WhatsApp
                      </a>
                      <a
                        href={buildWhatsAppUrl(
                          b.customerPhone,
                          `Thank you so much for visiting Hassi Herbal Beauty, ${b.customerName}! 🌸 We hope you loved your glow. Remember to book your next visit in 3 weeks to maintain your herbal results!`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="mini-btn"
                      >
                        21-Day Rebook Msg
                      </a>
                      {b.status === 'pending' && (
                        <button
                          type="button"
                          className="mini-btn mini-btn--crimson"
                          onClick={() => updateBookingStatus(b.id, 'confirmed')}
                        >
                          <Check size={12} /> Mark Confirmed
                        </button>
                      )}
                      {b.status !== 'completed' && b.status !== 'cancelled' && (
                        <button
                          type="button"
                          className="mini-btn mini-btn--success"
                          onClick={() => updateBookingStatus(b.id, 'completed')}
                        >
                          Complete
                        </button>
                      )}
                      {b.status !== 'cancelled' && (
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => updateBookingStatus(b.id, 'cancelled')}
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'orders' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {orders.length === 0 ? (
                <div className="summary-box">No herbal product orders placed yet.</div>
              ) : (
                orders.map((o) => (
                  <div key={o.id} className="owner-record-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>{o.customerName}</strong> •{' '}
                        <span style={{ color: 'var(--ink-muted)' }}>{o.customerPhone}</span>{' '}
                        <span className="pill-tag pill-tag--neutral" style={{ marginLeft: 4 }}>
                          {o.id}
                        </span>
                      </div>
                      <span className={`status-chip status-chip--${o.status}`}>
                        {o.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.86rem' }}>
                      {o.itemsSummary} •{' '}
                      <strong style={{ color: 'var(--crimson)' }}>
                        {formatInr(o.totalAmountInr)}
                      </strong>
                    </div>
                    <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      {o.deliveryAddress}
                      {o.freeThreadingPerk ? ' • Gift: Free Eyebrow Threading Voucher (₹40)' : ''}
                    </div>
                    <div className="owner-actions-row">
                      <a
                        href={buildWhatsAppUrl(
                          o.customerPhone,
                          `Namaste ${o.customerName}! Your Hassi Herbal Beauty order (${o.id}) is ready! ${o.freeThreadingPerk ? 'Do claim your complimentary Eyebrow Threading when you pick up in Tanuku!' : 'We are preparing delivery.'} 🌿`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="mini-btn mini-btn--whatsapp"
                      >
                        <MessageCircle size={12} /> WhatsApp Update
                      </a>
                      {o.status === 'pending' && (
                        <button
                          type="button"
                          className="mini-btn mini-btn--crimson"
                          onClick={() => updateOrderStatus(o.id, 'ready_for_pickup')}
                        >
                          Ready for Pickup
                        </button>
                      )}
                      {o.status !== 'delivered' && o.status !== 'cancelled' && (
                        <button
                          type="button"
                          className="mini-btn mini-btn--success"
                          onClick={() => updateOrderStatus(o.id, 'delivered')}
                        >
                          Mark Delivered
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {tab === 'services' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <form onSubmit={handleAddService} className="owner-record-card" style={{ background: 'var(--bg-bento)' }}>
                <strong style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Plus size={16} color="var(--crimson)" /> Add New Treatment
                </strong>
                <div className="field-row-2">
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Treatment name"
                    value={newSvcTitle}
                    onChange={(e) => setNewSvcTitle(e.target.value)}
                    required
                  />
                  <select
                    className="field-select"
                    value={newSvcCategory}
                    onChange={(e) => setNewSvcCategory(e.target.value as ServiceCategory)}
                  >
                    <option value="combos">Value Combos</option>
                    <option value="facials">Facials & Skin</option>
                    <option value="brows_wax">Eyebrows & Waxing</option>
                    <option value="hair">Haircuts & Spa</option>
                    <option value="bridal">Bridal & Party</option>
                  </select>
                  <input
                    type="number"
                    className="field-input"
                    placeholder="Price (₹)"
                    min={10}
                    value={newSvcPrice}
                    onChange={(e) => setNewSvcPrice(e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="number"
                      className="field-input"
                      placeholder="Mins"
                      min={5}
                      value={newSvcDuration}
                      onChange={(e) => setNewSvcDuration(e.target.value)}
                    />
                    <button type="submit" className="btn-crimson">
                      Add
                    </button>
                  </div>
                </div>
              </form>

              {services.map((s) => (
                <div key={s.id} className="owner-record-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <strong>{s.title}</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                        {s.subType} • {s.durationMinutes}m • {s.isActive ? 'Visible' : 'Hidden'}
                      </div>
                    </div>
                    <div className="owner-actions-row">
                      <input
                        type="number"
                        aria-label={`Price for ${s.title}`}
                        className="field-input"
                        style={{ width: 100, padding: '7px 10px' }}
                        value={serviceDrafts[s.id] ?? s.priceInr}
                        onChange={(e) =>
                          setServiceDrafts((prev) => ({ ...prev, [s.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="mini-btn mini-btn--crimson"
                        onClick={() => saveServicePrice(s)}
                      >
                        Save ₹
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => toggleServiceActive(s)}
                      >
                        {s.isActive ? 'Hide' : 'Show'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'products' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <form onSubmit={handleAddProduct} className="owner-record-card" style={{ background: 'var(--bg-bento)' }}>
                <strong style={{ fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Plus size={16} color="var(--crimson)" /> Add New Herbal Product
                </strong>
                <div className="field-row-2">
                  <input
                    type="text"
                    className="field-input"
                    placeholder="Product name"
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    required
                  />
                  <select
                    className="field-select"
                    value={newProdCategory}
                    onChange={(e) => setNewProdCategory(e.target.value as ProductCategory)}
                  >
                    <option value="Skincare">Skincare</option>
                    <option value="Haircare">Haircare</option>
                    <option value="Bridal Kit">Bridal Kit</option>
                  </select>
                  <input
                    type="number"
                    className="field-input"
                    placeholder="Price (₹)"
                    min={20}
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    required
                  />
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      type="text"
                      className="field-input"
                      placeholder="Volume (e.g., 100 ml)"
                      value={newProdVolume}
                      onChange={(e) => setNewProdVolume(e.target.value)}
                    />
                    <button type="submit" className="btn-crimson">
                      Add
                    </button>
                  </div>
                </div>
              </form>

              {products.map((p) => (
                <div key={p.id} className="owner-record-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <img
                        src={p.imageUrl}
                        alt={p.name}
                        style={{ width: 44, height: 44, borderRadius: 10, objectFit: 'cover' }}
                      />
                      <div>
                        <strong>{p.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
                          {p.category} • {p.volumeLabel} • {p.inStock ? 'In Stock' : 'Sold Out'}
                        </div>
                      </div>
                    </div>
                    <div className="owner-actions-row">
                      <input
                        type="number"
                        aria-label={`Price for ${p.name}`}
                        className="field-input"
                        style={{ width: 100, padding: '7px 10px' }}
                        value={productDrafts[p.id] ?? p.priceInr}
                        onChange={(e) =>
                          setProductDrafts((prev) => ({ ...prev, [p.id]: e.target.value }))
                        }
                      />
                      <button
                        type="button"
                        className="mini-btn mini-btn--crimson"
                        onClick={() => saveProductPrice(p)}
                      >
                        Save ₹
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => toggleProductStock(p)}
                      >
                        {p.inStock ? 'Mark Sold Out' : 'Restock'}
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'offers' && (
            <form onSubmit={handleSaveConfig} className="owner-record-card" style={{ gap: 14 }}>
              <div className="field-group">
                <label className="field-label">Top Revival / Festival Offer Headline</label>
                <input
                  type="text"
                  className="field-input"
                  value={offerHeadline}
                  onChange={(e) => setOfferHeadline(e.target.value)}
                />
              </div>
              <div className="field-row-2">
                <div className="field-group">
                  <label className="field-label">Offer Coupon Code</label>
                  <input
                    type="text"
                    className="field-input"
                    value={offerCode}
                    onChange={(e) => setOfferCode(e.target.value.toUpperCase())}
                  />
                </div>
                <div className="field-group">
                  <label className="field-label">Opening Hours Display</label>
                  <input
                    type="text"
                    className="field-input"
                    value={hoursDisplay}
                    onChange={(e) => setHoursDisplay(e.target.value)}
                  />
                </div>
              </div>
              <div className="field-group">
                <label className="field-label">Tanuku Salon Address / Landmark</label>
                <input
                  type="text"
                  className="field-input"
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                />
              </div>
              <div className="field-group">
                <label className="field-label">Store Pickup Perk Copy</label>
                <input
                  type="text"
                  className="field-input"
                  value={pickupPerkText}
                  onChange={(e) => setPickupPerkText(e.target.value)}
                />
              </div>
              <button type="submit" className="btn-crimson" style={{ alignSelf: 'flex-start' }}>
                Save Live Studio Settings
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
