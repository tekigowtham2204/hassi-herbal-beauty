import { navigate } from '../utils/router';
import { useState, type FormEvent } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Gift,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  type BagLineItem,
  type BookingRecord,
  type CustomerProfile,
  type FulfillmentMethod,
  type OrderRecord,
  type SalonConfig,
  type ServiceItem,
} from '../types';
import {
  buildWhatsAppUrl,
  formatDuration,
  formatInr,
  formatReadableDate,
  getTodayDateStr,
  getTomorrowDateStr,
  normalizeDigits,
} from '../utils/salonHelpers';
import {
  apiCreateBooking,
  apiCreateOrder,
  apiFetchBookings,
  apiFetchOrders,
  apiLookupCustomer,
} from '../utils/previewApi';

export type DrawerTab = 'bookings' | 'bag' | 'activity';

interface BookingBagDrawerProps {
  isOpen: boolean;
  activeTab: DrawerTab;
  onChangeTab: (tab: DrawerTab) => void;
  onClose: () => void;
  config: SalonConfig;
  timeSlots: string[];
  selectedServices: ServiceItem[];
  onRemoveService: (serviceId: string) => void;
  bagItems: BagLineItem[];
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveProduct: (productId: string) => void;
  onClearServices: () => void;
  onClearBag: () => void;
  onBookingCreated: (booking: BookingRecord) => void;
  onOrderCreated: (order: OrderRecord) => void;
  recentBookings: BookingRecord[];
  recentOrders: OrderRecord[];
  prefillCoupon: string;
  onNotify: (msg: string) => void;
}

export function BookingBagDrawer({
  isOpen,
  activeTab,
  onChangeTab,
  onClose,
  config,
  timeSlots,
  selectedServices,
  onRemoveService,
  bagItems,
  onUpdateQty,
  onRemoveProduct,
  onClearServices,
  onClearBag,
  onBookingCreated,
  onOrderCreated,
  recentBookings,
  recentOrders,
  prefillCoupon,
  onNotify,
}: BookingBagDrawerProps) {
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [preferredDate, setPreferredDate] = useState(getTomorrowDateStr());
  const [preferredSlot, setPreferredSlot] = useState(timeSlots[2] || '11:30 AM');
  const [bookingNotes, setBookingNotes] = useState('');
  const [couponInput, setCouponInput] = useState(prefillCoupon);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  const [orderName, setOrderName] = useState('');
  const [orderPhone, setOrderPhone] = useState('');
  const [fulfillment, setFulfillment] = useState<FulfillmentMethod>('salon_pickup');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [orderBusy, setOrderBusy] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const [lookupPhone, setLookupPhone] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupBookings, setLookupBookings] = useState<BookingRecord[] | null>(null);
  const [lookupOrders, setLookupOrders] = useState<OrderRecord[] | null>(null);
  const [returningCustomer, setReturningCustomer] = useState<CustomerProfile | null>(null);

  const handleReturningLookup = async (rawPhone: string, mode: 'booking' | 'order') => {
    const digits = rawPhone.replace(/\D/g, '').slice(-10);
    if (digits.length !== 10) {
      setReturningCustomer(null);
      return;
    }
    const found = await apiLookupCustomer(digits);
    if (found) {
      setReturningCustomer(found);
      if (mode === 'booking' && !customerName.trim() && found.name) {
        setCustomerName(found.name);
      }
      if (mode === 'order') {
        if (!orderName.trim() && found.name) setOrderName(found.name);
        if (!deliveryAddress.trim() && found.defaultAddress) setDeliveryAddress(found.defaultAddress);
      }
    } else {
      setReturningCustomer(null);
    }
  };

  if (!isOpen) return null;

  const activeOfferCode = (config.offerCode || 'HASSI20').toUpperCase();
  const serviceSubtotal = selectedServices.reduce((sum, s) => sum + s.priceInr, 0);
  const serviceDuration = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0);
  const facialSubtotal = selectedServices
    .filter((s) => s.category === 'facials')
    .reduce((sum, s) => sum + s.priceInr, 0);
  const appliedCoupon = couponInput.trim().toUpperCase();
  const facialDiscount =
    appliedCoupon === activeOfferCode && facialSubtotal > 0 ? Math.round(facialSubtotal * 0.2) : 0;
  const serviceTotal = Math.max(0, serviceSubtotal - facialDiscount);

  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagSubtotal = bagItems.reduce((sum, item) => sum + item.product.priceInr * item.quantity, 0);
  const deliveryFee = fulfillment === 'salon_pickup' || bagSubtotal >= 699 || bagSubtotal === 0 ? 0 : 40;
  const bagTotal = bagSubtotal + deliveryFee;

  const buildBookingWhatsAppText = (record?: BookingRecord) => {
    if (record) {
      return `Namaste Hassi Herbal Beauty (Tanuku)! 🌸\n\nAppointment Request *${record.id}*\nName: ${record.customerName}\nPhone: ${record.customerPhone}\nDate: ${formatReadableDate(record.preferredDate)} at ${record.preferredSlot}\nTreatments: ${record.serviceSummary}\nEstimated Total: ${formatInr(record.totalAmountInr)}${record.couponCode ? ` (Code: ${record.couponCode})` : ''}\n${record.notes ? `Note: ${record.notes}\n` : ''}\nPlease confirm my slot. Thank you!`;
    }
    const list = selectedServices.map((s) => `• ${s.title} (${formatInr(s.priceInr)})`).join('\n');
    return `Namaste Hassi Herbal Beauty (Tanuku)! 🌸\n\nI would like to book an appointment:\n${list}\nPreferred Date: ${formatReadableDate(preferredDate)} at ${preferredSlot}\nName: ${customerName || 'Client'}\nMobile: ${customerPhone || 'Not provided'}\nEstimated Total: ${formatInr(serviceTotal)}\n${appliedCoupon === activeOfferCode && facialDiscount > 0 ? `Offer Code: ${activeOfferCode} (-${formatInr(facialDiscount)})\n` : ''}${bookingNotes ? `Note: ${bookingNotes}` : ''}`;
  };

  const buildOrderWhatsAppText = (record?: OrderRecord) => {
    if (record) {
      const modeLabel =
        record.fulfillmentMethod === 'salon_pickup'
          ? 'Free In-Salon Pickup (FREE Eyebrow Threading Voucher included!)'
          : record.fulfillmentMethod === 'local_cod'
            ? 'Tanuku Local Cash on Delivery'
            : 'WhatsApp UPI Order Confirmation';
      return `Namaste Hassi Herbal Beauty (Tanuku)! 🌿\n\nHerbal Product Order *${record.id}*\nName: ${record.customerName}\nPhone: ${record.customerPhone}\nItems: ${record.itemsSummary}\nMode: ${modeLabel}\nAddress: ${record.deliveryAddress}\nTotal Payable: ${formatInr(record.totalAmountInr)}\n\nPlease confirm availability!`;
    }
    const list = bagItems
      .map((i) => `• ${i.product.name} × ${i.quantity} (${formatInr(i.product.priceInr * i.quantity)})`)
      .join('\n');
    const modeLabel =
      fulfillment === 'salon_pickup'
        ? 'Free In-Salon Pickup (+ FREE Eyebrow Threading Voucher ₹40)'
        : fulfillment === 'local_cod'
          ? 'Tanuku Local Cash on Delivery'
          : 'WhatsApp UPI Confirmation';
    return `Namaste Hassi Herbal Beauty (Tanuku)! 🌿\n\nI would like to order:\n${list}\nMode: ${modeLabel}\nName: ${orderName || 'Client'}\nMobile: ${orderPhone || 'Not provided'}\n${fulfillment !== 'salon_pickup' ? `Address: ${deliveryAddress || 'Tanuku'}\n` : ''}Total: ${formatInr(bagTotal)}`;
  };

  const handleBookingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setBookingError('');
    setBookingBusy(true);
    try {
      const res = await apiCreateBooking({
        customerName,
        customerPhone,
        preferredDate,
        preferredSlot,
        serviceIds: selectedServices.map((s) => s.id),
        couponCode: appliedCoupon,
        notes: bookingNotes,
      });
      if (!res.ok) {
        setBookingError(res.error);
        return;
      }
      setConfirmedBooking(res.booking);
      onBookingCreated(res.booking);
      onClearServices();
      onNotify(`Appointment ${res.booking.id} saved — opening WhatsApp slip!`);
      window.open(
        buildWhatsAppUrl(config.whatsappNumber, buildBookingWhatsAppText(res.booking)),
        '_blank',
        'noopener,noreferrer',
      );
    } finally {
      setBookingBusy(false);
    }
  };

  const handleOrderSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setOrderError('');
    setOrderBusy(true);
    try {
      const res = await apiCreateOrder({
        customerName: orderName,
        customerPhone: orderPhone,
        fulfillmentMethod: fulfillment,
        deliveryAddress: fulfillment === 'salon_pickup' ? 'In-Salon Pickup, Tanuku' : deliveryAddress,
        items: bagItems.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
      });
      if (!res.ok) {
        setOrderError(res.error);
        return;
      }
      setConfirmedOrder(res.order);
      onOrderCreated(res.order);
      onClearBag();
      onNotify(`Order ${res.order.id} placed — opening WhatsApp slip!`);
      window.open(
        buildWhatsAppUrl(config.whatsappNumber, buildOrderWhatsAppText(res.order)),
        '_blank',
        'noopener,noreferrer',
      );
    } finally {
      setOrderBusy(false);
    }
  };

  const handleActivityLookup = async (e: FormEvent) => {
    e.preventDefault();
    const digits = normalizeDigits(lookupPhone);
    if (digits.length < 10) return;
    setLookupBusy(true);
    try {
      const [bData, oData] = await Promise.all([
        apiFetchBookings(digits),
        apiFetchOrders(digits),
      ]);
      setLookupBookings(bData);
      setLookupOrders(oData);
    } finally {
      setLookupBusy(false);
    }
  };

  const shownBookings = lookupBookings ?? recentBookings;
  const shownOrders = lookupOrders ?? recentOrders;

  return (
    <div
      className="overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Booking and Herbal Shopping Bag"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="drawer-panel">
        <div className="sheet-grabber" aria-hidden="true" />
        <div className="panel-header">
          <div>
            <h2 className="h3-card">Your Hassi Studio Tray</h2>
            <p style={{ margin: '2px 0 0', fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
              Tanuku • 100% Ladies-Only • Instant WhatsApp Slip
            </p>
          </div>
          <button
            type="button"
            className="disc-btn disc-btn--soft"
            aria-label="Close drawer"
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        <div className="panel-tabs">
          <button
            id="drawer-tab-bookings"
            type="button"
            className={`tab-btn ${activeTab === 'bookings' ? 'is-active' : ''}`}
            onClick={() => onChangeTab('bookings')}
          >
            <Calendar size={15} />
            Appointments ({selectedServices.length})
          </button>
          <button
            id="drawer-tab-bag"
            type="button"
            className={`tab-btn ${activeTab === 'bag' ? 'is-active' : ''}`}
            onClick={() => onChangeTab('bag')}
          >
            <ShoppingBag size={15} />
            Herbal Bag ({bagCount})
          </button>
          <button
            id="drawer-tab-activity"
            type="button"
            className={`tab-btn ${activeTab === 'activity' ? 'is-active' : ''}`}
            onClick={() => onChangeTab('activity')}
          >
            <Search size={15} />
            My Activity
          </button>
        </div>

        <div className="panel-body">
          {activeTab === 'bookings' && (
            <>
              {confirmedBooking && (
                <div className="confirm-banner">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <CheckCircle2 size={18} />
                    Booking Confirmed Request • {confirmedBooking.id}
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
                    <strong>{confirmedBooking.customerName}</strong> —{' '}
                    {formatReadableDate(confirmedBooking.preferredDate)} at{' '}
                    {confirmedBooking.preferredSlot} ({formatInr(confirmedBooking.totalAmountInr)}).
                  </div>
                  <a
                    href={buildWhatsAppUrl(
                      config.whatsappNumber,
                      buildBookingWhatsAppText(confirmedBooking),
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-obsidian"
                    style={{ width: '100%' }}
                  >
                    <MessageCircle size={17} />
                    Send Confirmation Slip on WhatsApp
                  </a>
                </div>
              )}

              {selectedServices.length === 0 ? (
                <div className="summary-box" style={{ textAlign: 'center', padding: '28px 18px' }}>
                  <Sparkles size={26} color="var(--crimson)" style={{ margin: '0 auto 6px' }} />
                  <strong>Your appointment tray is empty</strong>
                  <span style={{ color: 'var(--ink-muted)' }}>
                    Tap &ldquo;+ Book&rdquo; on any facial, eyebrow, hair spa, combo, or bridal
                    package in the price menu.
                  </span>
                  <button
                    type="button"
                    className="btn-crimson"
                    style={{ margin: '10px auto 0' }}
                    onClick={() => {
                      onClose();
                      navigate('/services');
                    }}
                  >
                    Browse Price Catalogue
                  </button>
                </div>
              ) : (
                <form id="booking-form" onSubmit={handleBookingSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {selectedServices.map((service) => (
                      <div key={service.id} className="line-item-card">
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.9rem' }}>{service.title}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', display: 'flex', gap: 10, marginTop: 2 }}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={12} /> {formatDuration(service.durationMinutes)}
                            </span>
                            <strong style={{ color: 'var(--ink)' }}>{formatInr(service.priceInr)}</strong>
                          </div>
                        </div>
                        <button
                          type="button"
                          className="disc-btn disc-btn--white"
                          style={{ width: 32, height: 32 }}
                          aria-label={`Remove ${service.title}`}
                          onClick={() => onRemoveService(service.id)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="field-row-2">
                    <div className="field-group">
                      <label htmlFor="booking-date" className="field-label">Preferred Date</label>
                      <input
                        id="booking-date"
                        type="date"
                        className="field-input"
                        min={getTodayDateStr()}
                        value={preferredDate}
                        onChange={(e) => setPreferredDate(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="booking-coupon" className="field-label">
                        Offer Code ({activeOfferCode})
                      </label>
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          id="booking-coupon"
                          type="text"
                          className="field-input"
                          placeholder={activeOfferCode}
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                        />
                        <button
                          type="button"
                          className="mini-btn"
                          onClick={() => setCouponInput(activeOfferCode)}
                        >
                          Apply
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="field-group">
                    <span className="field-label">Preferred Time Slot (Tanuku Studio)</span>
                    <div className="slot-grid">
                      {timeSlots.map((slot) => (
                        <button
                          key={slot}
                          type="button"
                          className={`slot-btn ${preferredSlot === slot ? 'is-active' : ''}`}
                          onClick={() => setPreferredSlot(slot)}
                        >
                          {slot}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="field-row-2">
                    <div className="field-group">
                      <label htmlFor="booking-name" className="field-label">Your Name</label>
                      <input
                        id="booking-name"
                        type="text"
                        className="field-input"
                        placeholder="e.g., Lakshmi Devi"
                        value={customerName}
                        onChange={(e) => setCustomerName(e.target.value)}
                        required
                        minLength={2}
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="booking-phone" className="field-label">Mobile / WhatsApp</label>
                      <input
                        id="booking-phone"
                        type="tel"
                        className="field-input"
                        placeholder="10-digit number"
                        value={customerPhone}
                        onChange={(e) => {
                          setCustomerPhone(e.target.value);
                          void handleReturningLookup(e.target.value, 'booking');
                        }}
                        required
                      />
                    </div>
                  </div>
                  {returningCustomer && (
                    <div
                      style={{
                        background: 'var(--success-soft)',
                        color: 'var(--success)',
                        fontSize: '0.8rem',
                        fontWeight: 500,
                        padding: '8px 12px',
                        borderRadius: 12,
                        marginBottom: 8,
                      }}
                    >
                      Welcome back, <strong>{returningCustomer.name}</strong>! ({returningCustomer.visitCount} visit
                      {returningCustomer.visitCount === 1 ? '' : 's'}
                      {returningCustomer.orderCount > 0 ? ` · ${returningCustomer.orderCount} order${returningCustomer.orderCount === 1 ? '' : 's'}` : ''}) — details auto-filled.
                    </div>
                  )}

                  <div className="field-group">
                    <label htmlFor="booking-notes" className="field-label">Skin / Hair Note (Optional)</label>
                    <input
                      id="booking-notes"
                      type="text"
                      className="field-input"
                      placeholder="Sensitive skin, bridal trial date, etc."
                      value={bookingNotes}
                      onChange={(e) => setBookingNotes(e.target.value)}
                    />
                  </div>

                  <div className="summary-box">
                    <div className="summary-line">
                      <span>Estimated Duration</span>
                      <strong>{formatDuration(serviceDuration)}</strong>
                    </div>
                    <div className="summary-line">
                      <span>Treatments Subtotal</span>
                      <span>{formatInr(serviceSubtotal)}</span>
                    </div>
                    {facialDiscount > 0 ? (
                      <div className="summary-line" style={{ color: 'var(--success)' }}>
                        <span>Welcome Offer ({activeOfferCode} — 20% off facials)</span>
                        <strong>−{formatInr(facialDiscount)}</strong>
                      </div>
                    ) : appliedCoupon === activeOfferCode && facialSubtotal === 0 ? (
                      <div style={{ fontSize: '0.78rem', color: 'var(--warn)' }}>
                        Add any Herbal Facial to unlock 20% off with {activeOfferCode}.
                      </div>
                    ) : null}
                    <div className="summary-line summary-total">
                      <span>Pay at Salon</span>
                      <span className="price-tabular">{formatInr(serviceTotal)}</span>
                    </div>
                  </div>

                  {bookingError && <div className="error-banner">{bookingError}</div>}

                  <button
                    id="submit-booking-btn"
                    type="submit"
                    className="btn-crimson"
                    style={{ width: '100%' }}
                    disabled={bookingBusy}
                  >
                    {bookingBusy ? 'Saving Appointment…' : 'Confirm Online Booking'}
                  </button>

                  <a
                    href={buildWhatsAppUrl(config.whatsappNumber, buildBookingWhatsAppText())}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline"
                    style={{ width: '100%' }}
                  >
                    <MessageCircle size={16} />
                    Instant Book on WhatsApp
                  </a>
                </form>
              )}
            </>
          )}

          {activeTab === 'bag' && (
            <>
              {confirmedOrder && (
                <div className="confirm-banner">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <CheckCircle2 size={18} />
                    Order Reserved • {confirmedOrder.id}
                  </div>
                  <div style={{ fontSize: '0.86rem', color: 'var(--ink)' }}>
                    <strong>{confirmedOrder.customerName}</strong> — {confirmedOrder.itemCount} item(s) •{' '}
                    {formatInr(confirmedOrder.totalAmountInr)}.
                    {confirmedOrder.freeThreadingPerk && (
                      <div style={{ marginTop: 4, color: 'var(--crimson)', fontWeight: 600 }}>
                        Includes FREE Precision Eyebrow Threading Voucher (₹40) at pickup!
                      </div>
                    )}
                  </div>
                  <a
                    href={buildWhatsAppUrl(
                      config.whatsappNumber,
                      buildOrderWhatsAppText(confirmedOrder),
                    )}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-obsidian"
                    style={{ width: '100%' }}
                  >
                    <MessageCircle size={17} />
                    Send Order Slip on WhatsApp
                  </a>
                </div>
              )}

              {bagItems.length === 0 ? (
                <div className="summary-box" style={{ textAlign: 'center', padding: '28px 18px' }}>
                  <ShoppingBag size={26} color="var(--crimson)" style={{ margin: '0 auto 6px' }} />
                  <strong>Your herbal bag is empty</strong>
                  <span style={{ color: 'var(--ink-muted)' }}>
                    Explore small-batch Kumkumadi oil, Kasturi haldi ubtan, hibiscus hair masks &
                    bridal home-glow kits.
                  </span>
                  <button
                    type="button"
                    className="btn-crimson"
                    style={{ margin: '10px auto 0' }}
                    onClick={() => {
                      onClose();
                      navigate('/shop');
                    }}
                  >
                    Shop Herbal Products
                  </button>
                </div>
              ) : (
                <form id="order-form" onSubmit={handleOrderSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {bagItems.map(({ product, quantity }) => (
                      <div key={product.id} className="line-item-card">
                        <img
                          src={product.imageUrl}
                          alt={product.name}
                          style={{ width: 52, height: 52, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: '0.88rem', lineHeight: 1.25 }}>
                            {product.name}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                            {product.volumeLabel} • <strong>{formatInr(product.priceInr)}</strong>
                          </div>
                        </div>
                        <div className="qty-stepper">
                          <button
                            type="button"
                            className="qty-btn"
                            aria-label="Decrease quantity"
                            onClick={() => onUpdateQty(product.id, -1)}
                          >
                            <Minus size={12} />
                          </button>
                          <span style={{ fontWeight: 600, fontSize: '0.85rem', minWidth: 16, textAlign: 'center' }}>
                            {quantity}
                          </span>
                          <button
                            type="button"
                            className="qty-btn"
                            aria-label="Increase quantity"
                            onClick={() => onUpdateQty(product.id, 1)}
                          >
                            <Plus size={12} />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="disc-btn disc-btn--white"
                          style={{ width: 30, height: 30 }}
                          aria-label={`Remove ${product.name}`}
                          onClick={() => onRemoveProduct(product.id)}
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="field-group">
                    <span className="field-label">Pickup or Delivery Method</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                      <label className={`fulfill-option ${fulfillment === 'salon_pickup' ? 'is-active' : ''}`}>
                        <input
                          type="radio"
                          name="fulfillment"
                          checked={fulfillment === 'salon_pickup'}
                          onChange={() => setFulfillment('salon_pickup')}
                        />
                        <div style={{ fontSize: '0.85rem' }}>
                          <strong style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            Free In-Salon Pickup (Tanuku)
                            <span className="pill-tag pill-tag--crimson" style={{ fontSize: '0.62rem', padding: '3px 8px' }}>
                              <Gift size={10} /> Free Brows
                            </span>
                          </strong>
                          <span style={{ color: 'var(--ink-muted)' }}>
                            Zero delivery fee + complimentary Eyebrow Threading voucher (₹40 value)
                          </span>
                        </div>
                      </label>
                      <label className={`fulfill-option ${fulfillment === 'local_cod' ? 'is-active' : ''}`}>
                        <input
                          type="radio"
                          name="fulfillment"
                          checked={fulfillment === 'local_cod'}
                          onChange={() => setFulfillment('local_cod')}
                        />
                        <div style={{ fontSize: '0.85rem' }}>
                          <strong>Tanuku Local Cash on Delivery (COD)</strong>
                          <div style={{ color: 'var(--ink-muted)' }}>
                            Pay on arrival • Free delivery on orders ₹699+ (else ₹40)
                          </div>
                        </div>
                      </label>
                      <label className={`fulfill-option ${fulfillment === 'whatsapp_upi' ? 'is-active' : ''}`}>
                        <input
                          type="radio"
                          name="fulfillment"
                          checked={fulfillment === 'whatsapp_upi'}
                          onChange={() => setFulfillment('whatsapp_upi')}
                        />
                        <div style={{ fontSize: '0.85rem' }}>
                          <strong>WhatsApp UPI Order Confirmation</strong>
                          <div style={{ color: 'var(--ink-muted)' }}>
                            Fast UPI confirmation straight with our Tanuku salon desk
                          </div>
                        </div>
                      </label>
                    </div>
                  </div>

                  <div className="field-row-2">
                    <div className="field-group">
                      <label htmlFor="order-name" className="field-label">Your Name</label>
                      <input
                        id="order-name"
                        type="text"
                        className="field-input"
                        placeholder="e.g., Padmavathi"
                        value={orderName}
                        onChange={(e) => setOrderName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="field-group">
                      <label htmlFor="order-phone" className="field-label">Mobile / WhatsApp</label>
                      <input
                        id="order-phone"
                        type="tel"
                        className="field-input"
                        placeholder="10-digit number"
                        value={orderPhone}
                        onChange={(e) => {
                          setOrderPhone(e.target.value);
                          void handleReturningLookup(e.target.value, 'order');
                        }}
                        required
                      />
                    </div>
                  </div>

                  {fulfillment !== 'salon_pickup' && (
                    <div className="field-group">
                      <label htmlFor="order-address" className="field-label">
                        Tanuku Delivery Address & Landmark
                      </label>
                      <input
                        id="order-address"
                        type="text"
                        className="field-input"
                        placeholder="House no., street, landmark (e.g., Velpur Road)"
                        value={deliveryAddress}
                        onChange={(e) => setDeliveryAddress(e.target.value)}
                        required
                      />
                    </div>
                  )}

                  <div className="summary-box">
                    <div className="summary-line">
                      <span>Herbal Items Subtotal ({bagCount})</span>
                      <span>{formatInr(bagSubtotal)}</span>
                    </div>
                    <div className="summary-line">
                      <span>Delivery Fee</span>
                      <span style={{ color: deliveryFee === 0 ? 'var(--success)' : undefined }}>
                        {deliveryFee === 0 ? 'FREE' : formatInr(deliveryFee)}
                      </span>
                    </div>
                    {fulfillment === 'salon_pickup' && (
                      <div className="summary-line" style={{ color: 'var(--crimson)', fontWeight: 600 }}>
                        <span>Pickup Gift Voucher</span>
                        <span>Free Eyebrow Threading (₹40)</span>
                      </div>
                    )}
                    <div className="summary-line summary-total">
                      <span>Total Payable</span>
                      <span className="price-tabular">{formatInr(bagTotal)}</span>
                    </div>
                  </div>

                  {orderError && <div className="error-banner">{orderError}</div>}

                  <button
                    id="submit-order-btn"
                    type="submit"
                    className="btn-crimson"
                    style={{ width: '100%' }}
                    disabled={orderBusy}
                  >
                    {orderBusy ? 'Placing Order…' : 'Place Herbal Order'}
                  </button>
                  <a
                    href={buildWhatsAppUrl(config.whatsappNumber, buildOrderWhatsAppText())}
                    target="_blank"
                    rel="noreferrer"
                    className="btn-outline"
                    style={{ width: '100%' }}
                  >
                    <MessageCircle size={16} />
                    Order Directly via WhatsApp
                  </a>
                </form>
              )}
            </>
          )}

          {activeTab === 'activity' && (
            <>
              <form onSubmit={handleActivityLookup} style={{ display: 'flex', gap: 8 }}>
                <input
                  type="tel"
                  className="field-input"
                  placeholder="Enter 10-digit mobile to check status"
                  value={lookupPhone}
                  onChange={(e) => setLookupPhone(e.target.value)}
                />
                <button type="submit" className="btn-obsidian" disabled={lookupBusy}>
                  {lookupBusy ? 'Checking…' : 'Check'}
                </button>
              </form>

              <div>
                <h3 className="field-label" style={{ marginBottom: 8 }}>
                  Appointments ({shownBookings.length})
                </h3>
                {shownBookings.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', margin: 0 }}>
                    No appointments found yet. Book a slot or search your 10-digit phone number.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {shownBookings.map((b) => (
                      <div key={b.id} className="owner-record-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: '0.88rem' }}>{b.id}</strong>
                          <span className={`status-chip status-chip--${b.status}`}>
                            {b.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.84rem' }}>
                          {formatReadableDate(b.preferredDate)} • {b.preferredSlot} •{' '}
                          <strong>{formatInr(b.totalAmountInr)}</strong>
                        </div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                          {b.serviceSummary}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="field-label" style={{ marginBottom: 8 }}>
                  Herbal Product Orders ({shownOrders.length})
                </h3>
                {shownOrders.length === 0 ? (
                  <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', margin: 0 }}>
                    No herbal product orders found yet.
                  </p>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {shownOrders.map((o) => (
                      <div key={o.id} className="owner-record-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <strong style={{ fontSize: '0.88rem' }}>{o.id}</strong>
                          <span className={`status-chip status-chip--${o.status}`}>
                            {o.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.84rem' }}>
                          {o.itemsSummary} • <strong>{formatInr(o.totalAmountInr)}</strong>
                        </div>
                        {o.freeThreadingPerk && (
                          <div style={{ fontSize: '0.78rem', color: 'var(--crimson)', fontWeight: 600 }}>
                            Free Eyebrow Threading Voucher included at pickup!
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
