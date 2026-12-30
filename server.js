import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SALON_CONFIG,
  FAQ_ITEMS,
} from './shared/catalogSeed.js';
import {
  getCustomerByPhoneDb,
  getDb,
  getDbPath,
  insertBookingDb,
  insertOrderDb,
  listCustomersDb,
  readStoreDb,
  saveSalonConfigDb,
  updateBookingDb,
  updateCustomerNotesDb,
  updateOrderDb,
  upsertProductDb,
  upsertServiceDb,
} from './shared/db.js';
import {
  handleIncomingWhatsAppText,
  isWhatsAppConfigured,
  notifyOwnerNewBooking,
  notifyOwnerNewOrder,
  sendWhatsAppMessage,
} from './shared/whatsappNotifier.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DIST_DIR = path.join(__dirname, 'dist');
const INDEX_HTML_PATH = path.join(DIST_DIR, 'index.html');

function ensureStore() {
  getDb();
}

function readStore() {
  return readStoreDb();
}

function writeStore(store) {
  // Retained as a safe no-op shim; individual writes use ACID SQLite helpers.
  if (store?.salonConfig) saveSalonConfigDb(store.salonConfig);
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
  '/bridal-makeup-tanuku': {
    title: 'Telugu Mugurtham Bridal HD Makeup in Tanuku | Hassi Herbal Beauty',
    description:
      'Signature Telugu Mugurtham bridal HD makeup (₹8,999) in Tanuku with free bridal trial, Kanjeevaram pattu saree draping, fresh jasmine Poola Jada, and 3-visit pre-bridal prep.',
  },
  '/herbal-facials-tanuku': {
    title: 'Herbal Facials & Sun Tan Removal in Tanuku | Hassi Herbal Beauty',
    description:
      'Natural herbal facials and cleanups starting at ₹249 in Tanuku, AP. Haldi-Sandal detan, Neem & Tulsi anti-acne care, zero harsh bleaches, 100% ladies-only studio.',
  },
  '/hair-care-spa-tanuku': {
    title: 'Herbal Haircuts, Hair Spa & Oil Rituals in Tanuku | Hassi Herbal Beauty',
    description:
      'Private ladies haircuts, hibiscus & bhringraj deep-conditioning hair spa, and warm herbal oil massages in Tanuku, West Godavari.',
  },
  '/threading-waxing-tanuku': {
    title: 'Eyebrow Threading (₹40) & Herbal Waxing in Tanuku | Hassi Herbal Beauty',
    description:
      'Single-use hygienic eyebrow threading (₹40), upper lip (₹30), and gentle herbal waxing in Venkatarayapuram, Tanuku. Free threading voucher on herbal pickups!',
  },
  '/areas/tadepalligudem': {
    title: 'Herbal Beauty Salon & Bridal Makeup Near Tadepalligudem | Hassi Herbal Beauty',
    description:
      '25 minutes from Tadepalligudem via NH-16. Ladies-only herbal facials, free bridal trials in Tanuku, and early-morning Telugu Mugurtham venue dressing across Tadepalligudem.',
  },
  '/areas/attili': {
    title: 'Ladies Herbal Salon & Bridal Makeup Near Attili | Hassi Herbal Beauty',
    description:
      '18 minutes from Attili to our private ladies-only studio in Tanuku. Transparent INR prices, herbal facials, monthly combos, and Telugu wedding venue makeup.',
  },
  '/areas/peravali': {
    title: 'Herbal Beauty Parlour & Bridal Studio Near Peravali | Hassi Herbal Beauty',
    description:
      'Only 16 minutes from Peravali. Eyebrow threading ₹40, herbal detan facials from ₹249, hair spa, and Mugurtham bridal HD makeup in Tanuku.',
  },
  '/areas/velpur-road': {
    title: 'Ladies Herbal Beauty Studio Near Velpur Road, Tanuku | Hassi Herbal Beauty',
    description:
      '5 minutes from Velpur Road in Venkatarayapuram, Tanuku. Ladies-only privacy, herbal skincare, free COD over ₹699, and complimentary threading with salon pickup.',
  },
  '/te': {
    title: 'హస్సి హెర్బల్ బ్యూటీ — తణుకు మహిళల హెర్బల్ సెలూన్ & బ్రైడల్ స్టూడియో',
    description:
      'వెంకటరాయపురం, తణుకు (534211) లో 100% మహిళల హెర్బల్ బ్యూటీ సెలూన్. ఫేషియల్స్, ఐబ్రో థ్రెడింగ్ ₹40, హెయిర్ స్పా, తెలుగు ముహూర్తం బ్రైడల్ మేకప్.',
  },
  '/te/bridal': {
    title: 'తెలుగు ముహూర్తం బ్రైడల్ హెచ్‌డి మేకప్ — తణుకు | హస్సి హెర్బల్ బ్యూటీ',
    description:
      '₹8,999 తెలుగు బ్రైడల్ హెచ్‌డి ప్యాకేజీ: ఉచిత ట్రయల్, కంజీవరం పట్టు చీర డ్రేపింగ్, ఫ్రెష్ మల్లెపూల పూల జడ. తణుకు, అత్తిలి, పెరవలి, తాడేపల్లిగూడెం.',
  },
  '/te/services': {
    title: 'ధరల పట్టిక — హెర్బల్ ఫేషియల్స్, ఐబ్రో థ్రెడింగ్ & హెయిర్ స్పా | తణుకు',
    description:
      'తణుకులో పారదర్శకమైన సెలూన్ ధరలు: ఐబ్రో థ్రెడింగ్ ₹40, అప్పర్ లిప్ ₹30, హెర్బల్ ఫేషియల్స్ ₹249 నుండి. ఆన్‌లైన్ స్లాట్ బుకింగ్.',
  },
};

const HREFLANG_PAIRS = {
  '/': { en: '/', te: '/te' },
  '/te': { en: '/', te: '/te' },
  '/bridal-makeup-tanuku': { en: '/bridal-makeup-tanuku', te: '/te/bridal' },
  '/te/bridal': { en: '/bridal-makeup-tanuku', te: '/te/bridal' },
  '/services': { en: '/services', te: '/te/services' },
  '/te/services': { en: '/services', te: '/te/services' },
};

const ROUTE_LABELS = {
  '/': 'Home',
  '/services': 'Price Catalogue',
  '/combos': 'Value Combos',
  '/bridal': 'Bridal Studio',
  '/shop': 'Herbal Shop',
  '/book': 'Book Appointment',
  '/faq': 'FAQ',
  '/bridal-makeup-tanuku': 'Bridal Makeup Tanuku',
  '/herbal-facials-tanuku': 'Herbal Facials Tanuku',
  '/hair-care-spa-tanuku': 'Hair Care & Spa Tanuku',
  '/threading-waxing-tanuku': 'Threading & Waxing Tanuku',
  '/areas/tadepalligudem': 'Tadepalligudem',
  '/areas/attili': 'Attili',
  '/areas/peravali': 'Peravali',
  '/areas/velpur-road': 'Velpur Road',
  '/te': 'తెలుగు హోమ్',
  '/te/bridal': 'తెలుగు బ్రైడల్',
  '/te/services': 'ధరల పట్టిక',
};

function buildJsonLd(store, origin, routeKey = '/') {
  const cfg = store.salonConfig;
  const activeServices = store.services.filter((s) => s.isActive !== false);
  const visibleProducts = store.products.filter((p) => p.isActive !== false);
  const areas = String(cfg.serviceAreas || 'Tanuku, Venkatarayapuram, Velpur Road, Sajjapuram, Attili, Peravali, Tadepalligudem')
    .split(/[,•|]/)
    .map((a) => a.trim())
    .filter(Boolean);
  const telDigits = String(cfg.phoneDisplay || '+91 83417 25726').replace(/[^\d+]/g, '');
  const minPrice = activeServices.length
    ? Math.min(...activeServices.map((s) => Number(s.priceInr || 40)))
    : 30;
  const maxPrice = activeServices.length
    ? Math.max(...activeServices.map((s) => Number(s.priceInr || 8999)))
    : 8999;
  const priceValidUntil = new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const salonId = `${origin}/#salon`;
  const websiteId = `${origin}/#website`;

  const graph = [
    {
      '@type': 'BeautySalon',
      '@id': salonId,
      name: cfg.salonName,
      description: cfg.tagline,
      url: origin,
      telephone: telDigits,
      image: `${origin}/images/hero-portrait.jpg`,
      priceRange: `₹${minPrice} - ₹${maxPrice}`,
      currenciesAccepted: 'INR',
      paymentAccepted: 'Cash, UPI, PhonePe, Google Pay',
      knowsLanguage: ['en-IN', 'te-IN'],
      knowsAbout: [
        'Herbal Facials',
        'Eyebrow Threading',
        'Telugu Mugurtham Bridal HD Makeup',
        'Poola Jada Hairdo',
        'Kanjeevaram Saree Draping',
        'Herbal Hair Spa',
        'Natural Skincare Products',
      ],
      address: {
        '@type': 'PostalAddress',
        streetAddress: cfg.addressLine || 'Venkatarayapuram, Near Rashtrapati Road',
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
      areaServed: areas.map((name) => ({ '@type': 'City', name })),
      openingHoursSpecification: [
        {
          '@type': 'OpeningHoursSpecification',
          dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'],
          opens: '09:30',
          closes: '20:00',
        },
      ],
      potentialAction: {
        '@type': 'ReserveAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${origin}/book`,
          inLanguage: 'en-IN',
          actionPlatform: [
            'http://schema.org/DesktopWebPlatform',
            'http://schema.org/MobileWebPlatform',
          ],
        },
        result: {
          '@type': 'Reservation',
          name: 'Salon Appointment Booking',
        },
      },
      hasOfferCatalog: {
        '@type': 'OfferCatalog',
        name: 'Hassi Herbal Beauty Treatment & Price Catalogue',
        itemListElement: activeServices.map((service) => ({
          '@type': 'Offer',
          priceCurrency: 'INR',
          price: String(service.priceInr),
          priceValidUntil,
          availability: 'https://schema.org/InStock',
          itemOffered: {
            '@type': 'Service',
            name: service.title,
            description: service.description,
            category: service.subType,
            areaServed: 'Tanuku, Andhra Pradesh',
            provider: { '@id': salonId },
            serviceOutput: service.skinHairTag,
          },
        })),
      },
    },
    {
      '@type': 'WebSite',
      '@id': websiteId,
      url: origin,
      name: cfg.salonName,
      inLanguage: 'en-IN',
      publisher: { '@id': salonId },
    },
    {
      '@type': 'BreadcrumbList',
      '@id': `${origin}${routeKey}#breadcrumb`,
      itemListElement:
        routeKey === '/'
          ? [{ '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` }]
          : [
              { '@type': 'ListItem', position: 1, name: 'Home', item: `${origin}/` },
              {
                '@type': 'ListItem',
                position: 2,
                name: ROUTE_LABELS[routeKey] || 'Page',
                item: `${origin}${routeKey}`,
              },
            ],
    },
  ];

  // Emit Product schema on homepage and shop only
  if (routeKey === '/' || routeKey === '/shop') {
    graph.push({
      '@type': 'ItemList',
      '@id': `${origin}/shop#products`,
      name: 'Hassi Herbal Beauty Apothecary Products',
      itemListElement: visibleProducts.map((product, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        item: {
          '@type': 'Product',
          sku: product.id,
          name: product.name,
          description: product.description,
          image: `${origin}${product.imageUrl}`,
          category: product.category,
          url: `${origin}/shop`,
          brand: {
            '@type': 'Brand',
            name: cfg.salonName,
          },
          offers: {
            '@type': 'Offer',
            url: `${origin}/shop`,
            priceCurrency: 'INR',
            price: String(product.priceInr),
            priceValidUntil,
            itemCondition: 'https://schema.org/NewCondition',
            availability: product.inStock
              ? 'https://schema.org/InStock'
              : 'https://schema.org/OutOfStock',
            seller: { '@id': salonId },
            shippingDetails: {
              '@type': 'OfferShippingDetails',
              shippingRate: {
                '@type': 'MonetaryAmount',
                value: product.priceInr >= 699 ? '0' : '40',
                currency: 'INR',
              },
              shippingDestination: {
                '@type': 'DefinedRegion',
                addressCountry: 'IN',
                addressRegion: 'AP',
              },
            },
            hasMerchantReturnPolicy: {
              '@type': 'MerchantReturnPolicy',
              applicableCountry: 'IN',
              returnPolicyCategory: 'https://schema.org/MerchantReturnNotPermitted',
            },
          },
        },
      })),
    });
  }

  // Emit FAQPage schema only where FAQs are visibly rendered
  if (
    routeKey === '/' ||
    routeKey === '/faq' ||
    routeKey === '/bridal-makeup-tanuku' ||
    routeKey === '/herbal-facials-tanuku' ||
    routeKey === '/hair-care-spa-tanuku' ||
    routeKey === '/threading-waxing-tanuku'
  ) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${origin}${routeKey}#faq`,
      mainEntity: FAQ_ITEMS.map((item) => ({
        '@type': 'Question',
        name: item.question,
        acceptedAnswer: {
          '@type': 'Answer',
          text: item.answer,
        },
      })),
    });
  }

  // Emit HowTo schema on bridal pages for 3-visit pre-bridal prep
  if (routeKey === '/bridal' || routeKey === '/bridal-makeup-tanuku') {
    graph.push({
      '@type': 'HowTo',
      '@id': `${origin}/bridal-makeup-tanuku#pre-bridal-howto`,
      name: '3-Visit Telugu Pre-Bridal Nalugu Preparation Timeline',
      description: 'How brides in Tanuku prepare naturally for Telugu Mugurtham HD makeup across 3 salon visits.',
      totalTime: 'P30D',
      step: [
        {
          '@type': 'HowToStep',
          position: 1,
          name: 'Visit 1 (25–30 Days Before)',
          text: 'Gentle herbal detan, skin barrier prep, and complimentary bridal makeup trial consultation.',
        },
        {
          '@type': 'HowToStep',
          position: 2,
          name: 'Visit 2 (10–14 Days Before)',
          text: 'Full herbal facial, precision threading, waxing, and hibiscus hair spa nourishment.',
        },
        {
          '@type': 'HowToStep',
          position: 3,
          name: 'Visit 3 (2–3 Days Before)',
          text: 'Bridal nalugu glow cleanup, Kanjeevaram pattu saree pre-pleating, and final shade check.',
        },
      ],
    });
  }

  return `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph })}</script>`;
}

function buildLlmsTxt(store, origin) {
  const cfg = store.salonConfig;
  const activeServices = store.services.filter((s) => s.isActive !== false);
  const visibleProducts = store.products.filter((p) => p.isActive !== false);
  return `# ${cfg.salonName}

> ${cfg.tagline}

## Key Facts
- Type: 100% ladies-only herbal beauty salon, Telugu bridal makeup studio, and natural skincare apothecary
- Location: ${cfg.addressLine}
- City & Pincode: Tanuku, West Godavari, Andhra Pradesh 534211, India
- Coordinates: 16.7566, 81.6817
- Phone / WhatsApp: ${cfg.phoneDisplay}
- Hours: ${cfg.hoursDisplay}
- Service Areas: ${cfg.serviceAreas}
- Current Offer: ${cfg.offerHeadline} (Code: ${cfg.offerCode})
- Pickup Perk: ${cfg.pickupPerkText}
- Active Catalog: ${activeServices.length} salon treatments, ${visibleProducts.length} herbal products

## Pages
- [Home](${origin}/): Studio overview, signature programs, care standards, FAQs
- [Service & Price Catalogue](${origin}/services): Full transparent INR prices for facials, threading, waxing, hair care, combos, and bridal
- [Value Grooming Combos](${origin}/combos): Bundled monthly grooming rituals
- [Bridal Makeup Studio](${origin}/bridal): Telugu Mugurtham HD makeup, Poola Jada, Kanjeevaram draping, pre-bridal packages
- [Telugu Bridal Makeup Tanuku](${origin}/bridal-makeup-tanuku): Dedicated bridal HD makeup guide, pricing table, 3-visit timeline
- [Herbal Facials Tanuku](${origin}/herbal-facials-tanuku): Herbal facial & detan price comparison table
- [Hair Care & Spa Tanuku](${origin}/hair-care-spa-tanuku): Haircuts, hibiscus hair spa, herbal oil rituals
- [Threading & Waxing Tanuku](${origin}/threading-waxing-tanuku): Eyebrow threading (₹40), upper lip (₹30), single-use hygiene waxing
- [Tadepalligudem Area](${origin}/areas/tadepalligudem): Bridal venue & salon access (~25 min via NH-16)
- [Attili Area](${origin}/areas/attili): Bridal venue & salon access (~18 min)
- [Peravali Area](${origin}/areas/peravali): Bridal venue & salon access (~16 min)
- [Velpur Road Area](${origin}/areas/velpur-road): Local Tanuku delivery & pickup (~5 min)
- [Telugu Home](${origin}/te): తెలుగులో హస్సి హెర్బల్ బ్యూటీ వివరాలు
- [Telugu Bridal](${origin}/te/bridal): తెలుగు ముహూర్తం బ్రైడల్ హెచ్‌డి మేకప్
- [Telugu Price Menu](${origin}/te/services): తెలుగు ధరల పట్టిక
- [Herbal Shop](${origin}/shop): Natural skincare, haircare, and bridal kits with local COD & free in-salon pickup
- [Book Online](${origin}/book): Slot booking with instant WhatsApp slip confirmation
- [FAQ](${origin}/faq): Privacy, skin safety, bridal trials, pickup perks
- [Full Catalog Dossier](${origin}/llms-full.txt): Complete services, prices, durations, products, ingredients, and FAQs
`;
}

function buildLlmsFullTxt(store, origin) {
  const cfg = store.salonConfig;
  const activeServices = store.services.filter((s) => s.isActive !== false);
  const visibleProducts = store.products.filter((p) => p.isActive !== false);
  const serviceLines = activeServices.map(
    (s) =>
      `- ${s.title} (${s.category} | ${s.subType}): ₹${s.priceInr} (MRP ₹${s.originalPriceInr}), ${s.durationMinutes} min, Best for: ${s.skinHairTag}. ${s.description}`,
  );
  const productLines = visibleProducts.map(
    (p) =>
      `- ${p.name} (${p.category} | ${p.volumeLabel}): ₹${p.priceInr} (MRP ₹${p.mrpInr}), ${p.inStock ? 'In Stock' : 'Out of Stock'}. Key Ingredients: ${p.ingredients}. ${p.description}`,
  );
  const faqLines = FAQ_ITEMS.map((f) => `### ${f.question}\n${f.answer}`);

  return `${buildLlmsTxt(store, origin)}
## Full Salon Service & Price Menu (INR)
${serviceLines.join('\n')}

## Herbal Beauty Shop Catalog (INR)
${productLines.join('\n')}

## Fulfillment & Pickup Rules
- In-Salon Pickup: Free, includes complimentary eyebrow threading voucher at Tanuku studio
- Local Cash on Delivery (Tanuku): ₹40 fee, FREE on orders ₹699+
- WhatsApp UPI Confirmation: Instant order slip confirmation via ${cfg.phoneDisplay}

## Frequently Asked Questions
${faqLines.join('\n\n')}

## Last Updated
${cfg.updatedAt || new Date().toISOString()}
`;
}

function buildSsrSnapshot(store, routeKey) {
  const cfg = store.salonConfig;
  const activeServices = store.services.filter((s) => s.isActive !== false);
  const visibleProducts = store.products.filter((p) => p.isActive !== false);
  const seo = ROUTE_SEO[routeKey] || ROUTE_SEO['/'];
  const serviceRows = activeServices
    .map(
      (s) =>
        `<tr><td>${escapeHtml(s.title)}</td><td>${escapeHtml(s.subType)}</td><td>${s.durationMinutes} min</td><td>₹${s.priceInr}</td></tr>`,
    )
    .join('');
  const productItems = visibleProducts
    .map(
      (p) =>
        `<li><strong>${escapeHtml(p.name)}</strong> (${escapeHtml(p.volumeLabel)}) — ₹${p.priceInr}. ${escapeHtml(p.tagline)}</li>`,
    )
    .join('');
  const faqItems = FAQ_ITEMS.map(
    (f) => `<dt>${escapeHtml(f.question)}</dt><dd>${escapeHtml(f.answer)}</dd>`,
  ).join('');

  return `<main class="ssr-snapshot" style="max-width:960px;margin:0 auto;padding:24px;font-family:sans-serif;color:#111">
      <header>
        <h1>${escapeHtml(cfg.salonName)} — Tanuku, Andhra Pradesh</h1>
        <p>${escapeHtml(seo.description)}</p>
        <p><strong>Address:</strong> ${escapeHtml(cfg.addressLine)} | <strong>Phone:</strong> ${escapeHtml(cfg.phoneDisplay)} | <strong>Hours:</strong> ${escapeHtml(cfg.hoursDisplay)}</p>
        <p><strong>Current Offer:</strong> ${escapeHtml(cfg.offerHeadline)} (Code: ${escapeHtml(cfg.offerCode)})</p>
      </header>
      <section>
        <h2>Salon Services &amp; Price Menu</h2>
        <table><thead><tr><th>Service</th><th>Type</th><th>Duration</th><th>Price</th></tr></thead><tbody>${serviceRows}</tbody></table>
      </section>
      <section>
        <h2>Herbal Skincare &amp; Haircare Shop</h2>
        <ul>${productItems}</ul>
      </section>
      <section>
        <h2>Frequently Asked Questions</h2>
        <dl>${faqItems}</dl>
      </section>
    </main>`;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

// Owner PIN authentication (4-6 digits; set OWNER_PIN env var for production)
const USING_DEFAULT_PIN = !process.env.OWNER_PIN;
const OWNER_PIN = String(process.env.OWNER_PIN || '1234').trim();
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const SESSION_COOKIE = 'hassi_owner_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const loginAttempts = new Map();

function parseCookies(cookieHeader) {
  const out = {};
  if (!cookieHeader) return out;
  for (const part of String(cookieHeader).split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) out[key] = decodeURIComponent(val);
  }
  return out;
}

function createSessionToken() {
  const expiresAt = Date.now() + SESSION_TTL_MS;
  const payload = String(expiresAt);
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  return `${payload}.${sig}`;
}

function verifySessionToken(token) {
  if (!token || typeof token !== 'string') return false;
  const dotIdx = token.indexOf('.');
  if (dotIdx === -1) return false;
  const payload = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  const expiresAt = Number(payload);
  if (!Number.isFinite(expiresAt) || expiresAt < Date.now()) return false;
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

function isOwnerAuthenticated(req) {
  const cookies = parseCookies(req.headers.cookie);
  return verifySessionToken(cookies[SESSION_COOKIE]);
}

function requireOwnerAuth(req, res, next) {
  if (!isOwnerAuthenticated(req)) {
    return res.status(401).json({ error: 'Owner authentication required.' });
  }
  return next();
}

function safeComparePin(inputPin) {
  const a = Buffer.from(String(inputPin || ''), 'utf8');
  const b = Buffer.from(OWNER_PIN, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getClientIp(req) {
  return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || 'local')
    .split(',')[0]
    .trim();
}

function isRateLimited(ip) {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) return false;
  return entry.count >= 10;
}

function recordFailedAttempt(ip) {
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const entry = loginAttempts.get(ip);
  if (!entry || now > entry.resetAt) {
    loginAttempts.set(ip, { count: 1, resetAt: now + windowMs });
  } else {
    entry.count += 1;
  }
}

function clearAttempts(ip) {
  loginAttempts.delete(ip);
}

function setSessionCookie(res, token) {
  const secureFlag = process.env.NODE_ENV === 'production' && process.env.K_SERVICE ? '; Secure' : '';
  res.setHeader(
    'Set-Cookie',
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${Math.floor(
      SESSION_TTL_MS / 1000,
    )}${secureFlag}`,
  );
}

function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
}

// Meta WhatsApp Business Cloud API Webhook (two-way WhatsApp booking assistant)
app.get('/api/webhooks/whatsapp', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  const expected = String(process.env.WHATSAPP_VERIFY_TOKEN || '').trim();
  if (mode === 'subscribe' && expected && token === expected) {
    return res.status(200).send(String(challenge || ''));
  }
  return res.sendStatus(403);
});

app.post('/api/webhooks/whatsapp', (req, res) => {
  res.sendStatus(200);
  try {
    const entry = req.body?.entry?.[0];
    const change = entry?.changes?.[0]?.value;
    const msg = change?.messages?.[0];
    if (!msg || msg.type !== 'text') return;
    const from = String(msg.from || '');
    const text = String(msg.text?.body || '');
    if (!from) return;

    const store = readStore();
    const origin = `${req.protocol}://${req.get('host')}`;
    const reply = handleIncomingWhatsAppText({
      from,
      text,
      salonConfig: store.salonConfig,
      origin,
    });
    void sendWhatsAppMessage({ to: from, text: reply });
  } catch (err) {
    console.error('[WhatsApp Webhook] Error:', err instanceof Error ? err.message : err);
  }
});

// Owner auth endpoints
app.get(['/salon-data/owner/session', '/api/owner/session'], (req, res) => {
  res.json({
    authenticated: isOwnerAuthenticated(req),
    usingDefaultPin: USING_DEFAULT_PIN,
    whatsappConfigured: isWhatsAppConfigured(),
  });
});

app.post(['/salon-data/owner/login', '/api/owner/login'], (req, res) => {
  const ip = getClientIp(req);
  if (isRateLimited(ip)) {
    return res.status(429).json({ error: 'Too many attempts. Please try again in 15 minutes.' });
  }
  const pin = String(req.body?.pin || '').trim();
  if (!/^\d{4,6}$/.test(pin)) {
    return res.status(400).json({ error: 'Please enter a valid 4 to 6 digit PIN.' });
  }
  if (!safeComparePin(pin)) {
    recordFailedAttempt(ip);
    return res.status(401).json({ error: 'Incorrect PIN. Please try again.' });
  }
  clearAttempts(ip);
  const token = createSessionToken();
  setSessionCookie(res, token);
  return res.json({ authenticated: true, usingDefaultPin: USING_DEFAULT_PIN });
});

app.post(['/salon-data/owner/logout', '/api/owner/logout'], (_req, res) => {
  clearSessionCookie(res);
  res.json({ authenticated: false });
});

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
  if (!phoneFilter && !isOwnerAuthenticated(req)) {
    return res.status(401).json({ error: 'Provide a 10-digit phone number or sign in as owner.' });
  }
  let bookings = [...store.bookings];
  if (phoneFilter) {
    bookings = bookings.filter((b) => normalizePhone(b.customerPhone) === phoneFilter);
  }
  bookings.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return res.json({ bookings });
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

  insertBookingDb(booking);
  notifyOwnerNewBooking(booking, store.salonConfig);
  return res.status(201).json({ booking });
});

app.patch(['/salon-data/bookings/:id', '/api/bookings/:id'], requireOwnerAuth, (req, res) => {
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
  updateBookingDb(booking);
  return res.json({ booking });
});

// Orders endpoints
app.get(['/salon-data/orders', '/api/orders'], (req, res) => {
  const store = readStore();
  const phoneFilter = normalizePhone(req.query.phone);
  if (!phoneFilter && !isOwnerAuthenticated(req)) {
    return res.status(401).json({ error: 'Provide a 10-digit phone number or sign in as owner.' });
  }
  let orders = [...store.orders];
  if (phoneFilter) {
    orders = orders.filter((o) => normalizePhone(o.customerPhone) === phoneFilter);
  }
  orders.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  return res.json({ orders });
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

  insertOrderDb(order);
  notifyOwnerNewOrder(order, store.salonConfig);
  return res.status(201).json({ order });
});

app.patch(['/salon-data/orders/:id', '/api/orders/:id'], requireOwnerAuth, (req, res) => {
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
  updateOrderDb(order);
  return res.json({ order });
});

// Returning customer autofill lookup (public, scoped to exact 10-digit phone)
app.get(['/salon-data/customers/lookup', '/api/customers/lookup'], (req, res) => {
  const phone10 = normalizePhone(req.query.phone);
  if (phone10.length !== 10) {
    return res.status(400).json({ error: 'Please provide a valid 10-digit mobile number.' });
  }
  const customer = getCustomerByPhoneDb(phone10);
  if (!customer) {
    return res.json({ found: false, customer: null });
  }
  // Never expose internal owner notes publicly
  return res.json({
    found: true,
    customer: {
      phone: customer.phone,
      name: customer.name,
      defaultAddress: customer.defaultAddress,
      visitCount: customer.visitCount,
      orderCount: customer.orderCount,
      lastServiceIds: customer.lastServiceIds,
      lastVisitAt: customer.lastVisitAt,
    },
  });
});

// Owner Customer CRM endpoints (PIN-authenticated)
app.get(['/salon-data/owner/customers', '/api/owner/customers'], requireOwnerAuth, (_req, res) => {
  res.json({ customers: listCustomersDb() });
});

app.put(['/salon-data/owner/customers/:phone', '/api/owner/customers/:phone'], requireOwnerAuth, (req, res) => {
  const updated = updateCustomerNotesDb(req.params.phone, req.body || {});
  if (!updated) {
    return res.status(404).json({ error: 'Customer not found.' });
  }
  return res.json({ customer: updated });
});

// Owner dashboard endpoints (PIN-authenticated)
app.get(['/salon-data/owner/dashboard', '/api/owner/dashboard'], requireOwnerAuth, (_req, res) => {
  const store = readStore();
  const todayIso = new Date().toISOString().slice(0, 10);
  const servicesRevenueInr = store.bookings
    .filter((b) => b.status !== 'cancelled')
    .reduce((sum, b) => sum + Number(b.totalAmountInr || 0), 0);
  const ordersRevenueInr = store.orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.totalAmountInr || 0), 0);

  res.json({
    salonConfig: store.salonConfig,
    services: store.services,
    products: store.products.map((p) => ({ ...p, isActive: p.isActive !== false })),
    bookings: store.bookings,
    orders: store.orders,
    stats: {
      totalBookings: store.bookings.length,
      pendingBookings: store.bookings.filter((b) => b.status === 'pending').length,
      todayBookings: store.bookings.filter((b) => b.preferredDate === todayIso && b.status !== 'cancelled').length,
      totalOrders: store.orders.length,
      pendingOrders: store.orders.filter((o) => o.status === 'pending' || o.status === 'ready_for_pickup').length,
      servicesRevenueInr,
      ordersRevenueInr,
      estimatedRevenueInr: servicesRevenueInr + ordersRevenueInr,
    },
  });
});

app.put(['/salon-data/owner/config', '/api/owner/config'], requireOwnerAuth, (req, res) => {
  const store = readStore();
  const body = req.body || {};
  store.salonConfig = {
    ...store.salonConfig,
    salonName: String(body.salonName ?? store.salonConfig.salonName).trim().slice(0, 80),
    phoneDisplay: String(body.phoneDisplay ?? store.salonConfig.phoneDisplay).trim().slice(0, 30),
    whatsappNumber: String(body.whatsappNumber ?? store.salonConfig.whatsappNumber).replace(/\D/g, '').slice(0, 15) || store.salonConfig.whatsappNumber,
    serviceAreas: String(body.serviceAreas ?? store.salonConfig.serviceAreas).trim().slice(0, 140),
    founderNote: String(body.founderNote ?? store.salonConfig.founderNote).trim().slice(0, 300),
    offerHeadline: String(body.offerHeadline ?? store.salonConfig.offerHeadline).trim().slice(0, 140),
    offerCode: String(body.offerCode ?? store.salonConfig.offerCode).trim().toUpperCase().slice(0, 24),
    hoursDisplay: String(body.hoursDisplay ?? store.salonConfig.hoursDisplay).trim().slice(0, 90),
    addressLine: String(body.addressLine ?? store.salonConfig.addressLine).trim().slice(0, 180),
    pickupPerkText: String(body.pickupPerkText ?? store.salonConfig.pickupPerkText).trim().slice(0, 180),
    updatedAt: new Date().toISOString(),
  };
  saveSalonConfigDb(store.salonConfig);
  res.json({ salonConfig: store.salonConfig });
});

app.put(['/salon-data/owner/services/:id', '/api/owner/services/:id'], requireOwnerAuth, (req, res) => {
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
    category:
      body.category !== undefined && VALID_SERVICE_CATEGORIES.has(String(body.category))
        ? String(body.category)
        : existing.category,
    subType: body.subType !== undefined ? String(body.subType).trim().slice(0, 80) : existing.subType,
    skinHairTag:
      body.skinHairTag !== undefined ? String(body.skinHairTag).trim().slice(0, 60) : existing.skinHairTag,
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
  upsertServiceDb(updated);
  res.json({ service: updated });
});

app.post(['/salon-data/owner/services', '/api/owner/services'], requireOwnerAuth, (req, res) => {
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
  upsertServiceDb(service, true);
  res.status(201).json({ service });
});

app.put(['/salon-data/owner/products/:id', '/api/owner/products/:id'], requireOwnerAuth, (req, res) => {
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
    category:
      body.category !== undefined && VALID_PRODUCT_CATEGORIES.has(String(body.category))
        ? String(body.category)
        : existing.category,
    tagline: body.tagline !== undefined ? String(body.tagline).trim().slice(0, 120) : existing.tagline,
    description:
      body.description !== undefined ? String(body.description).trim().slice(0, 400) : existing.description,
    ingredients:
      body.ingredients !== undefined ? String(body.ingredients).trim().slice(0, 200) : existing.ingredients,
    volumeLabel:
      body.volumeLabel !== undefined ? String(body.volumeLabel).trim().slice(0, 40) : existing.volumeLabel,
    imageUrl: body.imageUrl !== undefined ? String(body.imageUrl).trim().slice(0, 200) : existing.imageUrl,
    priceInr:
      body.priceInr !== undefined ? Math.max(20, Math.min(10000, Math.round(Number(body.priceInr)))) : existing.priceInr,
    mrpInr:
      body.mrpInr !== undefined ? Math.max(20, Math.min(15000, Math.round(Number(body.mrpInr)))) : existing.mrpInr,
    inStock: body.inStock !== undefined ? Boolean(body.inStock) : existing.inStock,
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive !== false,
    badge: body.badge !== undefined ? String(body.badge).trim().slice(0, 40) : existing.badge,
  };
  upsertProductDb(updated);
  res.json({ product: updated });
});

app.post(['/salon-data/owner/products', '/api/owner/products'], requireOwnerAuth, (req, res) => {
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
  upsertProductDb(product, true);
  res.status(201).json({ product });
});

// SEO, AEO & GEO endpoints
app.get('/robots.txt', (req, res) => {
  const origin = `${req.protocol}://${req.get('host')}`;
  res
    .type('text/plain')
    .send(`User-agent: *
Allow: /
Disallow: /owner
Disallow: /owner/
Disallow: /admin
Disallow: /admin/
Disallow: /api/
Disallow: /salon-data/

User-agent: OAI-SearchBot
Allow: /
Disallow: /owner
Disallow: /admin
Disallow: /api/
Disallow: /salon-data/

User-agent: GPTBot
Allow: /
Disallow: /owner
Disallow: /admin
Disallow: /api/
Disallow: /salon-data/

User-agent: PerplexityBot
Allow: /
Disallow: /owner
Disallow: /admin
Disallow: /api/
Disallow: /salon-data/

User-agent: ClaudeBot
Allow: /
Disallow: /owner
Disallow: /admin
Disallow: /api/
Disallow: /salon-data/

User-agent: Google-Extended
Allow: /

User-agent: Applebot-Extended
Allow: /

Sitemap: ${origin}/sitemap.xml
# LLMs: ${origin}/llms.txt
# LLMs-Full: ${origin}/llms-full.txt
`);
});

app.get('/llms.txt', (req, res) => {
  const store = readStore();
  const origin = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain; charset=utf-8').send(buildLlmsTxt(store, origin));
});

app.get('/llms-full.txt', (req, res) => {
  const store = readStore();
  const origin = `${req.protocol}://${req.get('host')}`;
  res.type('text/plain; charset=utf-8').send(buildLlmsFullTxt(store, origin));
});

app.get('/sitemap.xml', (req, res) => {
  const store = readStore();
  const origin = `${req.protocol}://${req.get('host')}`;
  const lastmod = String(store.salonConfig.updatedAt || new Date().toISOString()).slice(0, 10);
  const routeImages = {
    '/': { url: '/images/hero-portrait.jpg', title: 'Hassi Herbal Beauty Ladies Salon Tanuku' },
    '/bridal': { url: '/images/bridal-portrait.jpg', title: 'Telugu Mugurtham Bridal HD Makeup Tanuku' },
    '/bridal-makeup-tanuku': { url: '/images/bridal-portrait.jpg', title: 'Telugu Mugurtham Bridal HD Makeup Tanuku' },
    '/herbal-facials-tanuku': { url: '/images/hero-portrait.jpg', title: 'Herbal Facials & Detan Tanuku' },
    '/hair-care-spa-tanuku': { url: '/images/product-oil.jpg', title: 'Herbal Hair Spa & Oil Rituals Tanuku' },
    '/threading-waxing-tanuku': { url: '/images/product-jar.jpg', title: 'Eyebrow Threading & Herbal Waxing Tanuku' },
    '/shop': { url: '/images/product-jar.jpg', title: 'Hassi Herbal Skincare Products Tanuku' },
  };
  const routes = [
    '/',
    '/services',
    '/combos',
    '/bridal',
    '/bridal-makeup-tanuku',
    '/herbal-facials-tanuku',
    '/hair-care-spa-tanuku',
    '/threading-waxing-tanuku',
    '/areas/tadepalligudem',
    '/areas/attili',
    '/areas/peravali',
    '/areas/velpur-road',
    '/te',
    '/te/bridal',
    '/te/services',
    '/shop',
    '/book',
    '/faq',
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"
        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${routes
  .map((route) => {
    const img = routeImages[route];
    const imgBlock = img
      ? `\n    <image:image>\n      <image:loc>${origin}${img.url}</image:loc>\n      <image:title>${escapeHtml(img.title)}</image:title>\n    </image:image>`
      : '';
    return `  <url>
    <loc>${origin}${route}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${route === '/' || route === '/services' || route === '/shop' ? 'weekly' : 'monthly'}</changefreq>
    <priority>${route === '/' ? '1.0' : '0.8'}</priority>${imgBlock}
  </url>`;
  })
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
  const isOwnerPath = req.path.startsWith('/owner') || req.path.startsWith('/admin');
  const origin = `${req.protocol}://${req.get('host')}`;
  const routeKey = ROUTE_SEO[req.path] ? req.path : '/';
  const seo = isOwnerPath
    ? { title: 'Owner Desk | Hassi Herbal Beauty', description: 'Private owner management workspace.' }
    : ROUTE_SEO[routeKey];
  const isTeluguRoute = routeKey === '/te' || routeKey.startsWith('/te/');
  const pair = HREFLANG_PAIRS[routeKey];
  const hreflangTags = pair
    ? `\n    <link rel="alternate" hreflang="en-IN" href="${escapeHtml(origin + pair.en)}" />\n    <link rel="alternate" hreflang="te-IN" href="${escapeHtml(origin + pair.te)}" />\n    <link rel="alternate" hreflang="x-default" href="${escapeHtml(origin + pair.en)}" />`
    : '';
  const robotsTag = isOwnerPath ? '\n    <meta name="robots" content="noindex, nofollow" />' : '';
  const seoHead = `<!--SEO_HEAD-->
    <title>${escapeHtml(seo.title)}</title>
    <meta name="description" content="${escapeHtml(seo.description)}" />${robotsTag}
    <link rel="canonical" href="${escapeHtml(origin + (isOwnerPath ? req.path : routeKey))}" />${hreflangTags}
    <meta property="og:type" content="website" />
    <meta property="og:locale" content="en_IN" />
    <meta property="og:locale:alternate" content="te_IN" />
    <meta property="og:site_name" content="Hassi Herbal Beauty" />
    <meta property="og:title" content="${escapeHtml(seo.title)}" />
    <meta property="og:description" content="${escapeHtml(seo.description)}" />
    <meta property="og:url" content="${escapeHtml(origin + routeKey)}" />
    <meta property="og:image" content="${escapeHtml(origin + '/images/hero-portrait.jpg')}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${escapeHtml(seo.title)}" />
    <meta name="twitter:description" content="${escapeHtml(seo.description)}" />
    <meta name="twitter:image" content="${escapeHtml(origin + '/images/hero-portrait.jpg')}" />
    <!--SEO_HEAD_END-->`;
  const jsonLd = isOwnerPath ? '' : buildJsonLd(store, origin, routeKey);
  const ssrBody = isOwnerPath ? '' : buildSsrSnapshot(store, routeKey);

  let html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  if (isTeluguRoute) {
    html = html.replace('<html lang="en-IN">', '<html lang="te-IN">');
  }
  html = html.replace(/<!--SEO_HEAD-->[\s\S]*?<!--SEO_HEAD_END-->/, seoHead);
  html = html.replace('<!--SEO_JSON_LD-->', jsonLd);
  html = html.replace('<!--SSR_BODY-->', ssrBody);
  res.type('html').send(html);
});

const port = Number(process.env.PORT) || 8080;
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';

ensureStore();
app.listen(port, host, () => {
  console.log(`Hassi Herbal Beauty running at http://localhost:${port}`);
  console.log(`SQLite database ready: ${getDbPath()}`);
  if (USING_DEFAULT_PIN) {
    console.log('Owner Desk PIN (local default): 1234 — set OWNER_PIN env var to change it.');
  }
  console.log(
    `WhatsApp Cloud API alerts: ${isWhatsAppConfigured() ? 'ENABLED' : 'NOT CONFIGURED (set WHATSAPP_TOKEN & WHATSAPP_PHONE_NUMBER_ID)'}`,
  );
});
