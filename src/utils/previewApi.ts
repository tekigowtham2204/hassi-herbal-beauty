import {
  DEFAULT_SALON_CONFIG,
  FAQ_ITEMS,
  INITIAL_PRODUCTS,
  INITIAL_SERVICES,
} from '../../shared/catalogSeed.js';
import type {
  BookingRecord,
  BookingStatus,
  CatalogResponse,
  CustomerProfile,
  FulfillmentMethod,
  OrderRecord,
  OrderStatus,
  OwnerStats,
  ProductCategory,
  ProductItem,
  SalonConfig,
  ServiceCategory,
  ServiceItem,
} from '../types';
import { normalizeDigits } from './salonHelpers';

const STORAGE_KEY = 'hassi_herbal_store_v1';

interface LocalStoreShape {
  salonConfig: SalonConfig;
  services: ServiceItem[];
  products: ProductItem[];
  bookings: BookingRecord[];
  orders: OrderRecord[];
}

function makeCode(prefix: string): string {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `${prefix}-${stamp}${rand}`;
}

function readLocalStore(): LocalStoreShape {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalStoreShape>;
      return {
        salonConfig: parsed.salonConfig || { ...DEFAULT_SALON_CONFIG },
        services: Array.isArray(parsed.services) ? parsed.services : [...INITIAL_SERVICES],
        products: Array.isArray(parsed.products) ? parsed.products : [...INITIAL_PRODUCTS],
        bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      };
    }
  } catch {
    // Ignore storage errors and return seed defaults
  }
  return {
    salonConfig: { ...DEFAULT_SALON_CONFIG },
    services: INITIAL_SERVICES.map((s) => ({ ...s })),
    products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
    bookings: [],
    orders: [],
  };
}

function writeLocalStore(store: LocalStoreShape): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore quota errors in restricted sandboxes
  }
}

async function trySalonFetch<T>(
  path: string,
  options?: RequestInit,
): Promise<{ kind: 'ok'; data: T } | { kind: 'validation'; error: string } | { kind: 'fallback' }> {
  try {
    const res = await fetch(`/salon-data${path}`, {
      credentials: 'include',
      ...options,
    });
    const contentType = res.headers.get('content-type') || '';
    if (res.ok && contentType.includes('application/json')) {
      return { kind: 'ok', data: (await res.json()) as T };
    }
    if (res.status === 400 || res.status === 401 || res.status === 404 || res.status === 429) {
      const errData = contentType.includes('application/json') ? ((await res.json()) as { error?: string }) : {};
      return { kind: 'validation', error: errData.error || 'Please check the entered details.' };
    }
    return { kind: 'fallback' };
  } catch {
    return { kind: 'fallback' };
  }
}

function computeStats(bookings: BookingRecord[], orders: OrderRecord[]): OwnerStats {
  return {
    totalBookings: bookings.length,
    pendingBookings: bookings.filter((b) => b.status === 'pending').length,
    totalOrders: orders.length,
    pendingOrders: orders.filter((o) => o.status === 'pending' || o.status === 'ready_for_pickup').length,
    estimatedRevenueInr:
      bookings
        .filter((b) => b.status !== 'cancelled')
        .reduce((sum, b) => sum + Number(b.totalAmountInr || 0), 0) +
      orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + Number(o.totalAmountInr || 0), 0),
  };
}

export async function apiFetchCatalog(): Promise<CatalogResponse> {
  const result = await trySalonFetch<CatalogResponse>('/catalog');
  if (result.kind === 'ok') {
    const store = readLocalStore();
    writeLocalStore({
      ...store,
      salonConfig: result.data.salonConfig,
      services: result.data.services,
      products: result.data.products,
    });
    return result.data;
  }
  const local = readLocalStore();
  return {
    salonConfig: local.salonConfig,
    services: local.services,
    products: local.products,
    faqs: FAQ_ITEMS,
  };
}

export async function apiFetchBookings(phone: string): Promise<BookingRecord[]> {
  const digits = normalizeDigits(phone);
  const result = await trySalonFetch<{ bookings: BookingRecord[] }>(
    `/bookings?phone=${encodeURIComponent(digits)}`,
  );
  if (result.kind === 'ok') return result.data.bookings || [];
  return readLocalStore()
    .bookings.filter((b) => !digits || normalizeDigits(b.customerPhone) === digits)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function apiFetchOrders(phone: string): Promise<OrderRecord[]> {
  const digits = normalizeDigits(phone);
  const result = await trySalonFetch<{ orders: OrderRecord[] }>(
    `/orders?phone=${encodeURIComponent(digits)}`,
  );
  if (result.kind === 'ok') return result.data.orders || [];
  return readLocalStore()
    .orders.filter((o) => !digits || normalizeDigits(o.customerPhone) === digits)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function apiCreateBooking(payload: {
  customerName: string;
  customerPhone: string;
  preferredDate: string;
  preferredSlot: string;
  serviceIds: string[];
  couponCode: string;
  notes: string;
}): Promise<{ ok: true; booking: BookingRecord } | { ok: false; error: string }> {
  const result = await trySalonFetch<{ booking: BookingRecord }>('/bookings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (result.kind === 'ok') {
    const store = readLocalStore();
    store.bookings.unshift(result.data.booking);
    writeLocalStore(store);
    return { ok: true, booking: result.data.booking };
  }
  if (result.kind === 'validation') {
    return { ok: false, error: result.error };
  }

  // Fallback local persistence when preview proxy blocks backend XHR
  const customerName = String(payload.customerName || '').trim().slice(0, 80);
  const customerPhone = normalizeDigits(payload.customerPhone);
  if (customerName.length < 2) {
    return { ok: false, error: 'Please enter your name (at least 2 characters).' };
  }
  if (customerPhone.length < 10) {
    return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.preferredDate)) {
    return { ok: false, error: 'Please choose a valid appointment date.' };
  }

  const store = readLocalStore();
  const matched = payload.serviceIds
    .map((id) => store.services.find((s) => s.id === id))
    .filter(Boolean) as ServiceItem[];
  if (matched.length === 0) {
    return { ok: false, error: 'Please select at least one treatment.' };
  }

  const rawTotal = matched.reduce((sum, s) => sum + s.priceInr, 0);
  const totalDurationMin = matched.reduce((sum, s) => sum + s.durationMinutes, 0);
  const facialSubtotal = matched
    .filter((s) => s.category === 'facials')
    .reduce((sum, s) => sum + s.priceInr, 0);
  const activeCode = String(store.salonConfig.offerCode || 'HASSI20').toUpperCase();
  const applied = String(payload.couponCode || '').trim().toUpperCase();
  const discountInr = applied === activeCode && facialSubtotal > 0 ? Math.round(facialSubtotal * 0.2) : 0;
  const now = new Date().toISOString();

  const booking: BookingRecord = {
    id: makeCode('HSB'),
    customerName,
    customerPhone: `+91 ${customerPhone}`,
    serviceIds: matched.map((s) => s.id),
    serviceSummary: matched.map((s) => `${s.title} (₹${s.priceInr})`).join(', '),
    preferredDate: payload.preferredDate,
    preferredSlot: payload.preferredSlot,
    subtotalInr: rawTotal,
    discountInr,
    totalAmountInr: Math.max(0, rawTotal - discountInr),
    totalDurationMin,
    couponCode: discountInr > 0 ? activeCode : '',
    notes: String(payload.notes || '').trim().slice(0, 400),
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  store.bookings.unshift(booking);
  writeLocalStore(store);
  return { ok: true, booking };
}

export async function apiCreateOrder(payload: {
  customerName: string;
  customerPhone: string;
  fulfillmentMethod: FulfillmentMethod;
  deliveryAddress: string;
  items: { productId: string; quantity: number }[];
}): Promise<{ ok: true; order: OrderRecord } | { ok: false; error: string }> {
  const result = await trySalonFetch<{ order: OrderRecord }>('/orders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (result.kind === 'ok') {
    const store = readLocalStore();
    store.orders.unshift(result.data.order);
    writeLocalStore(store);
    return { ok: true, order: result.data.order };
  }
  if (result.kind === 'validation') {
    return { ok: false, error: result.error };
  }

  const customerName = String(payload.customerName || '').trim().slice(0, 80);
  const customerPhone = normalizeDigits(payload.customerPhone);
  if (customerName.length < 2) return { ok: false, error: 'Please enter your name.' };
  if (customerPhone.length < 10) return { ok: false, error: 'Please enter a valid 10-digit mobile number.' };
  if (payload.fulfillmentMethod !== 'salon_pickup' && payload.deliveryAddress.trim().length < 5) {
    return { ok: false, error: 'Please enter your Tanuku delivery address / landmark.' };
  }

  const store = readLocalStore();
  const normalizedItems = payload.items
    .map((item) => {
      const product = store.products.find((p) => p.id === item.productId);
      const quantity = Math.min(20, Math.max(1, Math.floor(item.quantity || 1)));
      return product && product.inStock ? { product, quantity } : null;
    })
    .filter(Boolean) as { product: ProductItem; quantity: number }[];
  if (normalizedItems.length === 0) return { ok: false, error: 'Your herbal bag is empty.' };

  const itemCount = normalizedItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalInr = normalizedItems.reduce((sum, i) => sum + i.product.priceInr * i.quantity, 0);
  const deliveryFeeInr = payload.fulfillmentMethod === 'salon_pickup' || subtotalInr >= 699 ? 0 : 40;
  const now = new Date().toISOString();

  const order: OrderRecord = {
    id: makeCode('HSO'),
    customerName,
    customerPhone: `+91 ${customerPhone}`,
    fulfillmentMethod: payload.fulfillmentMethod,
    deliveryAddress:
      payload.fulfillmentMethod === 'salon_pickup'
        ? 'In-Salon Pickup • Hassi Herbal Beauty, Tanuku'
        : payload.deliveryAddress.trim(),
    freeThreadingPerk: payload.fulfillmentMethod === 'salon_pickup',
    items: normalizedItems.map((i) => ({
      productId: i.product.id,
      name: i.product.name,
      priceInr: i.product.priceInr,
      quantity: i.quantity,
    })),
    itemsSummary: normalizedItems.map((i) => `${i.product.name} × ${i.quantity}`).join(', '),
    itemCount,
    subtotalInr,
    deliveryFeeInr,
    totalAmountInr: subtotalInr + deliveryFeeInr,
    status: 'pending',
    createdAt: now,
    updatedAt: now,
  };
  store.orders.unshift(order);
  writeLocalStore(store);
  return { ok: true, order };
}

export async function apiOwnerSession(): Promise<{
  authenticated: boolean;
  usingDefaultPin: boolean;
  whatsappConfigured?: boolean;
}> {
  const result = await trySalonFetch<{
    authenticated: boolean;
    usingDefaultPin: boolean;
    whatsappConfigured?: boolean;
  }>('/owner/session');
  if (result.kind === 'ok') return result.data;
  return { authenticated: false, usingDefaultPin: true, whatsappConfigured: false };
}

export async function apiOwnerLogin(
  pin: string,
): Promise<{ ok: true; usingDefaultPin: boolean } | { ok: false; error: string }> {
  const result = await trySalonFetch<{ authenticated: boolean; usingDefaultPin: boolean }>(
    '/owner/login',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    },
  );
  if (result.kind === 'ok' && result.data.authenticated) {
    return { ok: true, usingDefaultPin: result.data.usingDefaultPin };
  }
  if (result.kind === 'validation') {
    return { ok: false, error: result.error };
  }
  return { ok: false, error: 'Unable to reach server. Please try again.' };
}

export async function apiOwnerLogout(): Promise<void> {
  await trySalonFetch('/owner/logout', { method: 'POST' });
}

export async function apiFetchOwnerDashboard(): Promise<{
  salonConfig: SalonConfig;
  services: ServiceItem[];
  products: ProductItem[];
  bookings: BookingRecord[];
  orders: OrderRecord[];
  stats: OwnerStats;
}> {
  const result = await trySalonFetch<{
    salonConfig: SalonConfig;
    services: ServiceItem[];
    products: ProductItem[];
    bookings: BookingRecord[];
    orders: OrderRecord[];
    stats: OwnerStats;
  }>('/owner/dashboard');
  if (result.kind === 'ok') return result.data;
  if (result.kind === 'validation') {
    throw new Error('UNAUTHORIZED');
  }
  const local = readLocalStore();
  return {
    ...local,
    stats: computeStats(local.bookings, local.orders),
  };
}

export async function apiUpdateBookingStatus(id: string, status: BookingStatus): Promise<void> {
  const result = await trySalonFetch(`/bookings/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const store = readLocalStore();
  const target = store.bookings.find((b) => b.id === id);
  if (target) {
    target.status = status;
    target.updatedAt = new Date().toISOString();
    writeLocalStore(store);
  }
  if (result.kind === 'ok') return;
}

export async function apiUpdateOrderStatus(id: string, status: OrderStatus): Promise<void> {
  const result = await trySalonFetch(`/orders/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status }),
  });
  const store = readLocalStore();
  const target = store.orders.find((o) => o.id === id);
  if (target) {
    target.status = status;
    target.updatedAt = new Date().toISOString();
    writeLocalStore(store);
  }
  if (result.kind === 'ok') return;
}

export async function apiUpdateService(id: string, patch: Partial<ServiceItem>): Promise<void> {
  await trySalonFetch(`/owner/services/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const store = readLocalStore();
  store.services = store.services.map((s) => (s.id === id ? { ...s, ...patch } : s));
  writeLocalStore(store);
}

export async function apiAddService(payload: {
  title: string;
  category: ServiceCategory;
  subType?: string;
  description?: string;
  skinHairTag?: string;
  priceInr: number;
  originalPriceInr?: number;
  durationMinutes: number;
  isFeatured?: boolean;
}): Promise<boolean> {
  const result = await trySalonFetch<{ service: ServiceItem }>('/owner/services', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (result.kind === 'validation') return false;
  const store = readLocalStore();
  if (result.kind === 'ok') {
    store.services.unshift(result.data.service);
  } else {
    store.services.unshift({
      id: `svc-${Date.now().toString(36)}`,
      title: payload.title.trim(),
      category: payload.category,
      subType: 'Herbal Treatment',
      description: 'Personalized herbal care performed in our Tanuku ladies studio.',
      skinHairTag: 'All Skin Types',
      durationMinutes: payload.durationMinutes || 45,
      priceInr: payload.priceInr,
      originalPriceInr: Math.round(payload.priceInr * 1.2),
      isFeatured: false,
      isActive: true,
      concernKey: 'saver',
    });
  }
  writeLocalStore(store);
  return true;
}

export async function apiUpdateProduct(id: string, patch: Partial<ProductItem>): Promise<void> {
  await trySalonFetch(`/owner/products/${id}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const store = readLocalStore();
  store.products = store.products.map((p) => (p.id === id ? { ...p, ...patch } : p));
  writeLocalStore(store);
}

export async function apiAddProduct(payload: {
  name: string;
  category: ProductCategory;
  tagline?: string;
  description?: string;
  ingredients?: string;
  priceInr: number;
  mrpInr?: number;
  volumeLabel: string;
  badge?: string;
  imageUrl?: string;
}): Promise<boolean> {
  const result = await trySalonFetch<{ product: ProductItem }>('/owner/products', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (result.kind === 'validation') return false;
  const store = readLocalStore();
  if (result.kind === 'ok') {
    store.products.unshift(result.data.product);
  } else {
    store.products.unshift({
      id: `prod-${Date.now().toString(36)}`,
      name: payload.name.trim(),
      category: payload.category,
      tagline: 'Handcrafted pure herbal formulation for daily glow',
      description: 'Freshly prepared botanical care for home maintenance between salon visits.',
      ingredients: 'Pure Botanical Extracts',
      volumeLabel: payload.volumeLabel || '100 g',
      priceInr: payload.priceInr,
      mrpInr: Math.round(payload.priceInr * 1.25),
      inStock: true,
      badge: 'New Launch',
      imageUrl: payload.category === 'Haircare' ? '/images/product-oil.jpg' : '/images/product-jar.jpg',
      concernKey: payload.category === 'Haircare' ? 'hairfall' : payload.category === 'Bridal Kit' ? 'bridal' : 'tan',
    });
  }
  writeLocalStore(store);
  return true;
}

export async function apiLookupCustomer(phone: string): Promise<CustomerProfile | null> {
  const digits = normalizeDigits(phone);
  if (digits.length !== 10) return null;
  const result = await trySalonFetch<{ found: boolean; customer: CustomerProfile | null }>(
    `/customers/lookup?phone=${encodeURIComponent(digits)}`,
  );
  if (result.kind === 'ok' && result.data.found && result.data.customer) {
    return result.data.customer;
  }
  return null;
}

export async function apiFetchOwnerCustomers(): Promise<CustomerProfile[]> {
  const result = await trySalonFetch<{ customers: CustomerProfile[] }>('/owner/customers');
  if (result.kind === 'ok') return result.data.customers || [];
  return [];
}

export async function apiUpdateOwnerCustomer(
  phone: string,
  patch: { name?: string; defaultAddress?: string; skinHairNotes?: string },
): Promise<CustomerProfile | null> {
  const result = await trySalonFetch<{ customer: CustomerProfile }>(
    `/owner/customers/${encodeURIComponent(phone)}`,
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    },
  );
  if (result.kind === 'ok') return result.data.customer;
  return null;
}

export async function apiUpdateConfig(patch: Partial<SalonConfig>): Promise<void> {
  await trySalonFetch('/owner/config', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(patch),
  });
  const store = readLocalStore();
  store.salonConfig = { ...store.salonConfig, ...patch, updatedAt: new Date().toISOString() };
  writeLocalStore(store);
}
