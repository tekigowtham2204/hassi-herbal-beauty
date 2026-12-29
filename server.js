import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SALON_CONFIG,
  INITIAL_SERVICES,
  INITIAL_PRODUCTS,
  FAQ_ITEMS,
} from './shared/catalogSeed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');
const DIST_DIR = path.join(__dirname, 'dist');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');

function ensureStore() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initialStore = {
      salonConfig: { ...DEFAULT_SALON_CONFIG, updatedAt: new Date().toISOString() },
      services: INITIAL_SERVICES.map((s) => ({ ...s })),
      products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
      bookings: [],
      orders: [],
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initialStore, null, 2), 'utf8');
  }
}

function readStore() {
  ensureStore();
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw);
    return {
      salonConfig: parsed.salonConfig || { ...DEFAULT_SALON_CONFIG },
      services: Array.isArray(parsed.services) ? parsed.services : [...INITIAL_SERVICES],
      products: Array.isArray(parsed.products) ? parsed.products : [...INITIAL_PRODUCTS],
      bookings: Array.isArray(parsed.bookings) ? parsed.bookings : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
    };
  } catch {
    return {
      salonConfig: { ...DEFAULT_SALON_CONFIG },
      services: [...INITIAL_SERVICES],
      products: [...INITIAL_PRODUCTS],
      bookings: [],
      orders: [],
    };
  }
}

function writeStore(store) {
  ensureStore();
  fs.writeFileSync(STORE_PATH, JSON.stringify(store, null, 2), 'utf8');
}

function normalizePhone(phone) {
  return String(phone || '').replace(/\D/g, '').slice(-10);
}

function makeCode(prefix) {
  const stamp = Date.now().toString(36).toUpperCase().slice(-4);
  const rand = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `${prefix}-${stamp}${rand}`;
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const VALID_SERVICE_CATEGORIES = new Set(['combos', 'facials', 'brows_wax', 'hair', 'bridal']);
const VALID_PRODUCT_CATEGORIES = new Set(['Skincare', 'Haircare', 'Bridal Kit']);
const VALID_BOOKING_STATUS = new Set(['pending', 'confirmed', 'completed', 'cancelled']);
const VALID_ORDER_STATUS = new Set(['pending', 'confirmed', 'ready_for_pickup', 'delivered', 'cancelled']);
const VALID_FULFILLMENT = new Set(['salon_pickup', 'local_cod', 'whatsapp_upi']);

const ROUTE_SEO = {
  '/': {
    title: 'Hassi Herbal Beauty | Ladies Herbal Salon, Bridal Makeup & Skincare in Tanuku, AP',
    description:
      'Tanuku’s ladies-only herbal beauty studio offering facials, eyebrow threading, waxing, haircuts, Telugu Mugurtham bridal HD makeup, and natural herbal products. Book online or call +91 83417 25726.',
  },
  '/services': {
    title: 'Price Catalogue — Facials, Eyebrows, Haircuts & Waxing | Hassi Herbal Beauty Tanuku',
    description:
      'Transparent real-world salon prices in Tanuku, Andhra Pradesh. Eyebrow threading ₹40, herbal facials from ₹249, hair spa ₹699, and monthly grooming combos.',
  },
  '/combos': {
    title: 'Value Grooming Combos & Offers | Hassi Herbal Beauty Tanuku',
    description:
      'Save up to 30% with Monthly Glow Essentials (₹499) and Complete Herbal Pamper Ritual (₹999) in Tanuku, West Godavari.',
  },
  '/bridal': {
    title: 'Telugu Mugurtham Bridal HD Makeup & Pre-Bridal Packages | Tanuku, AP',
    description:
      'Signature Telugu bridal HD makeup with free trial consultation, Poola Jada hairdo, Kanjeevaram pattu saree draping, and 3-visit pre-bridal nalugu packages.',
  },
  '/shop': {
    title: 'Herbal Skincare & Haircare Shop | Hassi Herbal Beauty Tanuku',
    description:
      'Shop Kumkumadi saffron oil, Kasturi haldi bridal ubtan, hibiscus hair oil, and bridal home-glow kits. Free Tanuku in-salon pickup includes complimentary eyebrow threading!',
  },
  '/book': {
    title: 'Book Appointment Online | Hassi Herbal Beauty Tanuku (+91 83417 25726)',
    description:
      'Reserve your preferred date and time slot at Hassi Herbal Beauty, Tanuku with instant WhatsApp slip confirmation.',
  },
  '/faq': {
    title: 'FAQs — Herbal Care, Bridal Trials & Pickup Perks | Hassi Herbal Beauty Tanuku',
    description:
      'Answers about our 100% ladies-only privacy, herbal skin safety, bridal makeup trials, and free eyebrow threading voucher on store pickups.',
  },
};

function buildJsonLd(store, origin) {
  const cfg = store.salonConfig;
  const activeServices = store.services.filter((s) => s.isActive !== false);
  const salonNode = {
    '@context': 'https://schema.org',
    '@type': 'BeautySalon',
    name: cfg.salonName,
    description: cfg.tagline,
    url: origin,
    telephone: '+91-8341725726',
    image: `${origin}/images/hero-portrait.jpg`,
    priceRange: '₹30 - ₹8999',
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Venkatarayapuram, Near Rashtrapati Road',
      addressLocality: 'Tanuku',
      addressRegion: 'Andhra Pradesh',
      postalCode: '534211',
      addressCountry: 'IN',
    },
    geo: {
      '@type': 'GeoCoordinates',
      latitude: 16.7566,
      longitude: 81.6817,
    },
    areaServed: [
      'Tanuku',
      'Venkatarayapuram',
      'Velpur Road',
      'Sajjapuram',
      'Attili',
      'Peravali',
      'Tadepalligudem',
    ],
    openingHoursSpecification: [
      {
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
        opens: '09:30',
        closes: '20:00',
      },
    ],
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: 'Hassi Herbal Beauty Treatment & Price Catalogue',
      itemListElement: activeServices.slice(0, 20).map((service) => ({
        '@type': 'Offer',
        priceCurrency: 'INR',
        price: String(service.priceInr),
        itemOffered: {
          '@type': 'Service',
          name: service.title,
          description: service.description,
          category: service.subType,
        },
      })),
    },
  };

  const productsNode = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: 'Hassi Herbal Beauty Apothecary Products',
    itemListElement: store.products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: {
        '@type': 'Product',
        name: product.name,
        description: product.description,
        image: `${origin}${product.imageUrl}`,
        category: product.category,
        brand: {
          '@type': 'Brand',
          name: 'Hassi Herbal Beauty',
        },
        offers: {
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: String(product.priceInr),
          availability: product.inStock
            ? 'https://schema.org/InStock'
            : 'https://schema.org/OutOfStock',
        },
      },
    })),
  };

  const faqNode = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ_ITEMS.map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: item.answer,
      },
    })),
  };

  return [salonNode, productsNode, faqNode]
    .map((node) => `<script type="application/ld+json">${JSON.stringify(node)}</script>`)
    .join('\n    ');
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Health check
app.get(['/salon-data/health', '/api/health'], (_req, res) => {
  res.json({
    ok: true,
    salon: 'Hassi Herbal Beauty',
    location: 'Tanuku, West Godavari, Andhra Pradesh',
    phone: '+91 83417 25726',
  });
});

// Public catalog endpoint
app.get(['/salon-data/catalog', '/api/catalog'], (_req, res) => {
  const store = readStore();
  res.json({
    salonConfig: store.salonConfig,
    services: store.services,
    products: store.products,
    faqs: FAQ_ITEMS,
  });
});

// Bookings endpoints
app.get(['/salon-data/bookings', '/api/bookings'], (req, res) => {
  const store = readStore();
  const phoneFilter = normalizePhone(req.query.phone);
  let bookings = [...store.bookings];
  if (phoneFilter) {
    bookings = bookings.filter((b) => normalizePhone(b.customerPhone) === phoneFilter);
  }
  bookings.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ bookings });
});

app.post(['/salon-data/bookings', '/api/bookings'], (req, res) => {
  const body = req.body || {};
  const customerName = String(body.customerName || '').trim().slice(0, 80);
  const customerPhone = normalizePhone(body.customerPhone);
  const preferredDate = String(body.preferredDate || '').trim().slice(0, 12);
  const preferredSlot = String(body.preferredSlot || '').trim().slice(0, 30);
  const notes = String(body.notes || '').trim().slice(0, 400);
  const couponCode = String(body.couponCode || '').trim().toUpperCase().slice(0, 24);
  const rawServiceIds = Array.isArray(body.serviceIds) ? body.serviceIds.map(String) : [];

  if (customerName.length < 2) {
    return res.status(400).json({ error: 'Please enter your name (at least 2 characters).' });
  }
  if (customerPhone.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
    return res.status(400).json({ error: 'Please choose a valid appointment date.' });
  }
  if (!preferredSlot) {
    return res.status(400).json({ error: 'Please select a preferred time slot.' });
  }
  if (rawServiceIds.length === 0) {
    return res.status(400).json({ error: 'Please select at least one treatment.' });
  }

  const store = readStore();
  const matchedServices = rawServiceIds
    .map((id) => store.services.find((s) => s.id === id))
    .filter(Boolean);

  if (matchedServices.length === 0) {
    return res.status(400).json({ error: 'Selected treatments could not be found.' });
  }

  const rawTotal = matchedServices.reduce((sum, s) => sum + Number(s.priceInr || 0), 0);
  const totalDurationMin = matchedServices.reduce((sum, s) => sum + Number(s.durationMinutes || 0), 0);
  const hasFacial = matchedServices.some((s) => s.category === 'facials');
  const activeCode = String(store.salonConfig.offerCode || 'HASSI20').toUpperCase();
  const discountApplied =
    couponCode && couponCode === activeCode && hasFacial
      ? Math.round(
          matchedServices
            .filter((s) => s.category === 'facials')
            .reduce((sum, s) => sum + Number(s.priceInr || 0), 0) * 0.2,
        )
      : 0;

  const booking = {
    id: makeCode('HSB'),
    customerName,
    customerPhone: `+91 ${customerPhone}`,
    serviceIds: matchedServices.map((s) => s.id),
    serviceSummary: matchedServices.map((s) => `${s.title} (₹${s.priceInr})`).join(', '),
    preferredDate,
    preferredSlot,
    subtotalInr: rawTotal,
    discountInr: discountApplied,
    totalAmountInr: Math.max(0, rawTotal - discountApplied),
    totalDurationMin,
    couponCode: discountApplied > 0 ? activeCode : '',
    notes,
    status: 'pending',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.bookings.unshift(booking);
  writeStore(store);
  return res.status(201).json({ booking });
});

app.patch(['/salon-data/bookings/:id', '/api/bookings/:id'], (req, res) => {
  const store = readStore();
  const booking = store.bookings.find((b) => b.id === req.params.id);
  if (!booking) {
    return res.status(404).json({ error: 'Booking not found.' });
  }
  const nextStatus = String(req.body?.status || '').trim();
  if (!VALID_BOOKING_STATUS.has(nextStatus)) {
    return res.status(400).json({ error: 'Invalid booking status.' });
  }
  booking.status = nextStatus;
  booking.updatedAt = new Date().toISOString();
  writeStore(store);
  return res.json({ booking });
});

// Orders endpoints
app.get(['/salon-data/orders', '/api/orders'], (req, res) => {
  const store = readStore();
  const phoneFilter = normalizePhone(req.query.phone);
  let orders = [...store.orders];
  if (phoneFilter) {
    orders = orders.filter((o) => normalizePhone(o.customerPhone) === phoneFilter);
  }
  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ orders });
});

app.post(['/salon-data/orders', '/api/orders'], (req, res) => {
  const body = req.body || {};
  const customerName = String(body.customerName || '').trim().slice(0, 80);
  const customerPhone = normalizePhone(body.customerPhone);
  const fulfillmentMethod = String(body.fulfillmentMethod || 'salon_pickup').trim();
  const rawAddress = String(body.deliveryAddress || '').trim().slice(0, 300);
  const rawItems = Array.isArray(body.items) ? body.items : [];

  if (customerName.length < 2) {
    return res.status(400).json({ error: 'Please enter your name.' });
  }
  if (customerPhone.length < 10) {
    return res.status(400).json({ error: 'Please enter a valid 10-digit mobile number.' });
  }
  if (!VALID_FULFILLMENT.has(fulfillmentMethod)) {
    return res.status(400).json({ error: 'Please select a valid pickup or delivery option.' });
  }
  if (fulfillmentMethod !== 'salon_pickup' && rawAddress.length < 5) {
    return res.status(400).json({ error: 'Please enter your Tanuku delivery address / landmark.' });
  }
  if (rawItems.length === 0) {
    return res.status(400).json({ error: 'Your herbal bag is empty.' });
  }

  const store = readStore();
  const normalizedItems = [];
  for (const item of rawItems) {
    const product = store.products.find((p) => p.id === String(item.productId || ''));
    const quantity = Math.min(20, Math.max(1, Math.floor(Number(item.quantity || 1))));
    if (product && product.inStock !== false) {
      normalizedItems.push({ product, quantity });
    }
  }

  if (normalizedItems.length === 0) {
    return res.status(400).json({ error: 'No available products found in your bag.' });
  }

  const itemCount = normalizedItems.reduce((sum, i) => sum + i.quantity, 0);
  const subtotalInr = normalizedItems.reduce((sum, i) => sum + i.product.priceInr * i.quantity, 0);
  const deliveryFeeInr = fulfillmentMethod === 'salon_pickup' || subtotalInr >= 699 ? 0 : 40;
  const freeThreadingPerk = fulfillmentMethod === 'salon_pickup';

  const order = {
    id: makeCode('HSO'),
    customerName,
    customerPhone: `+91 ${customerPhone}`,
    fulfillmentMethod,
    deliveryAddress:
      fulfillmentMethod === 'salon_pickup'
        ? 'In-Salon Pickup • Hassi Herbal Beauty, Tanuku'
        : rawAddress,
    freeThreadingPerk,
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
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  store.orders.unshift(order);
  writeStore(store);
  return res.status(201).json({ order });
});

app.patch(['/salon-data/orders/:id', '/api/orders/:id'], (req, res) => {
  const store = readStore();
  const order = store.orders.find((o) => o.id === req.params.id);
  if (!order) {
    return res.status(404).json({ error: 'Order not found.' });
  }
  const nextStatus = String(req.body?.status || '').trim();
  if (!VALID_ORDER_STATUS.has(nextStatus)) {
    return res.status(400).json({ error: 'Invalid order status.' });
  }
  order.status = nextStatus;
  order.updatedAt = new Date().toISOString();
  writeStore(store);
  return res.json({ order });
});

// Owner dashboard endpoints (local preview mode — no custom password wall)
app.get(['/salon-data/owner/dashboard', '/api/owner/dashboard'], (_req, res) => {
  const store = readStore();
  res.json({
    salonConfig: store.salonConfig,
    services: store.services,
    products: store.products,
    bookings: store.bookings,
    orders: store.orders,
    stats: {
      totalBookings: store.bookings.length,
      pendingBookings: store.bookings.filter((b) => b.status === 'pending').length,
      totalOrders: store.orders.length,
      pendingOrders: store.orders.filter((o) => o.status === 'pending' || o.status === 'ready_for_pickup').length,
      estimatedRevenueInr:
        store.bookings
          .filter((b) => b.status !== 'cancelled')
          .reduce((sum, b) => sum + Number(b.totalAmountInr || 0), 0) +
        store.orders
          .filter((o) => o.status !== 'cancelled')
          .reduce((sum, o) => sum + Number(o.totalAmountInr || 0), 0),
    },
  });
});

app.put(['/salon-data/owner/config', '/api/owner/config'], (req, res) => {
  const store = readStore();
  const body = req.body || {};
  store.salonConfig = {
    ...store.salonConfig,
    offerHeadline: String(body.offerHeadline ?? store.salonConfig.offerHeadline).trim().slice(0, 140),
    offerCode: String(body.offerCode ?? store.salonConfig.offerCode).trim().toUpperCase().slice(0, 24),
    hoursDisplay: String(body.hoursDisplay ?? store.salonConfig.hoursDisplay).trim().slice(0, 90),
    addressLine: String(body.addressLine ?? store.salonConfig.addressLine).trim().slice(0, 180),
    pickupPerkText: String(body.pickupPerkText ?? store.salonConfig.pickupPerkText).trim().slice(0, 180),
    updatedAt: new Date().toISOString(),
  };
  writeStore(store);
  res.json({ salonConfig: store.salonConfig });
});

app.put(['/salon-data/owner/services/:id', '/api/owner/services/:id'], (req, res) => {
  const store = readStore();
  const idx = store.services.findIndex((s) => s.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Treatment not found.' });
  }
  const existing = store.services[idx];
  const body = req.body || {};
  const updated = {
    ...existing,
    title: body.title !== undefined ? String(body.title).trim().slice(0, 120) : existing.title,
    subType: body.subType !== undefined ? String(body.subType).trim().slice(0, 80) : existing.subType,
    description:
      body.description !== undefined ? String(body.description).trim().slice(0, 400) : existing.description,
    priceInr:
      body.priceInr !== undefined ? Math.max(10, Math.min(50000, Math.round(Number(body.priceInr)))) : existing.priceInr,
    originalPriceInr:
      body.originalPriceInr !== undefined
        ? Math.max(10, Math.min(60000, Math.round(Number(body.originalPriceInr))))
        : existing.originalPriceInr,
    durationMinutes:
      body.durationMinutes !== undefined
        ? Math.max(5, Math.min(360, Math.round(Number(body.durationMinutes))))
        : existing.durationMinutes,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive,
    isFeatured: body.isFeatured !== undefined ? Boolean(body.isFeatured) : existing.isFeatured,
  };
  store.services[idx] = updated;
  writeStore(store);
  res.json({ service: updated });
});

app.post(['/salon-data/owner/services', '/api/owner/services'], (req, res) => {
  const store = readStore();
  const body = req.body || {};
  const title = String(body.title || '').trim().slice(0, 120);
  const category = String(body.category || 'facials').trim();
  const priceInr = Math.round(Number(body.priceInr || 0));
  if (title.length < 2 || !VALID_SERVICE_CATEGORIES.has(category) || priceInr < 10) {
    return res.status(400).json({ error: 'Please provide a valid title, category, and price (₹).' });
  }
  const service = {
    id: `svc-${Date.now().toString(36)}`,
    title,
    category,
    subType: String(body.subType || 'Herbal Treatment').trim().slice(0, 80),
    description: String(body.description || 'Personalized herbal care performed in our Tanuku ladies studio.')
      .trim()
      .slice(0, 400),
    skinHairTag: String(body.skinHairTag || 'All Skin Types').trim().slice(0, 60),
    durationMinutes: Math.max(5, Math.min(360, Math.round(Number(body.durationMinutes || 45)))),
    priceInr: Math.min(50000, priceInr),
    originalPriceInr: Math.max(priceInr, Math.round(Number(body.originalPriceInr || Math.round(priceInr * 1.2)))),
    isFeatured: Boolean(body.isFeatured),
    isActive: true,
    concernKey: 'saver',
  };
  store.services.unshift(service);
  writeStore(store);
  res.status(201).json({ service });
});

app.put(['/salon-data/owner/products/:id', '/api/owner/products/:id'], (req, res) => {
  const store = readStore();
  const idx = store.products.findIndex((p) => p.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  const existing = store.products[idx];
  const body = req.body || {};
  const updated = {
    ...existing,
    name: body.name !== undefined ? String(body.name).trim().slice(0, 120) : existing.name,
    priceInr:
      body.priceInr !== undefined ? Math.max(20, Math.min(10000, Math.round(Number(body.priceInr)))) : existing.priceInr,
    mrpInr:
      body.mrpInr !== undefined ? Math.max(20, Math.min(15000, Math.round(Number(body.mrpInr)))) : existing.mrpInr,
    inStock: body.inStock !== undefined ? Boolean(body.inStock) : existing.inStock,
    badge: body.badge !== undefined ? String(body.badge).trim().slice(0, 40) : existing.badge,
  };
  store.products[idx] = updated;
  writeStore(store);
  res.json({ product: updated });
});

app.post(['/salon-data/owner/products', '/api/owner/products'], (req, res) => {
  const store = readStore();
  const body = req.body || {};
  const name = String(body.name || '').trim().slice(0, 120);
  const category = String(body.category || 'Skincare').trim();
  const priceInr = Math.round(Number(body.priceInr || 0));
  if (name.length < 2 || !VALID_PRODUCT_CATEGORIES.has(category) || priceInr < 20) {
    return res.status(400).json({ error: 'Please provide a valid product name, category, and price (₹).' });
  }
  const product = {
    id: `prod-${Date.now().toString(36)}`,
    name,
    category,
    tagline: String(body.tagline || 'Handcrafted pure herbal formulation for daily glow').trim().slice(0, 120),
    description: String(body.description || 'Freshly prepared botanical care for home maintenance between salon visits.')
      .trim()
      .slice(0, 400),
    ingredients: String(body.ingredients || 'Pure Botanical Extracts').trim().slice(0, 200),
    volumeLabel: String(body.volumeLabel || '100 g').trim().slice(0, 40),
    priceInr: Math.min(10000, priceInr),
    mrpInr: Math.max(priceInr, Math.round(Number(body.mrpInr || Math.round(priceInr * 1.25)))),
    inStock: true,
    badge: String(body.badge || 'New Launch').trim().slice(0, 40),
    imageUrl: category === 'Haircare' ? '/images/product-oil.jpg' : '/images/product-jar.jpg',
    concernKey: category === 'Haircare' ? 'hairfall' : category === 'Bridal Kit' ? 'bridal' : 'tan',
  };
  store.products.unshift(product);
  writeStore(store);
  res.status(201).json({ product });
});

// SEO endpoints
app.get('/robots.txt', (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain').send(`User-agent: *\nAllow: /\nSitemap: ${origin}/sitemap.xml\n`);
});

app.get('/sitemap.xml', (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  const routes = ['/', '/services', '/combos', '/bridal', '/shop', '/book', '/faq'];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${routes
  .map(
    (route) => `  <url>
    <loc>${origin}${route}</loc>
    <changefreq>${route === '/' || route === '/services' || route === '/shop' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;
  res.type('application/xml').send(xml);
});

// Static assets
app.use(
  '/assets',
  express.static(path.join(DIST_DIR, 'assets'), {
    maxAge: '1y',
    immutable: true,
  }),
);
app.use(express.static(DIST_DIR, { index: false }));

// Dynamic SEO HTML hydration for all SPA routes
app.get(/.*/, (req, res) => {
  if (!fs.existsSync(INDEX_HTML_PATH)) {
    return res
      .status(503)
      .type('text/plain')
      .send('Build output missing. Run "bun run build" before starting the server.');
  }
  const store = readStore();
  const origin = `${req.protocol}://${req.get('host')}`;
  const routeKey = ROUTE_SEO[req.path] ? req.path : '/';
  const seo = ROUTE_SEO[routeKey];
  const seoHead = `<!--SEO_HEAD-->
    <title>${escapeHtml(seo.title)}</title>
    <meta name="description" content="${escapeHtml(seo.description)}" />
    <link rel="canonical" href="${escapeHtml(origin + routeKey)}" />
    <meta property="og:type" content="website" />
    <meta property="og:site_name" content="Hassi Herbal Beauty" />
    <meta property="og:title" content="${escapeHtml(seo.title)}" />
    <meta property="og:description" content="${escapeHtml(seo.description)}" />
    <meta property="og:url" content="${escapeHtml(origin + routeKey)}" />
    <meta property="og:image" content="${escapeHtml(origin + '/images/hero-portrait.jpg')}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(seo.title)}" />
    <meta name="twitter:description" content="${escapeHtml(seo.description)}" />
    <!--SEO_HEAD_END-->`;
  const jsonLd = buildJsonLd(store, origin);

  let html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  html = html.replace(/<!--SEO_HEAD-->[\s\S]*?<!--SEO_HEAD_END-->/, seoHead);
  html = html.replace('<!--SEO_JSON_LD-->', jsonLd);
  res.type('html').send(html);
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

ensureStore();
app.listen(port, host, () => {
  console.log(`Hassi Herbal Beauty running at http://localhost:${port}`);
});
