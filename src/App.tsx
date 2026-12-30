import { navigate, pageFromPath } from './utils/router';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Calendar,
  Check,
  Clock,
  Copy,
  Gift,
  HeartHandshake,
  Leaf,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import {
  CATEGORY_META,
  CONCERN_RECOMMENDATIONS,
  DEFAULT_SALON_CONFIG,
  FAQ_ITEMS,
  INITIAL_PRODUCTS,
  INITIAL_SERVICES,
  TIME_SLOTS,
} from '../shared/catalogSeed.js';
import { BotanicalSilkCanvas } from './components/BotanicalSilkCanvas';
import { BookingBagDrawer, type DrawerTab } from './components/BookingBagDrawer';
import { getAreaPage } from './data/areaPages';
import { getLandingPage } from './data/landingPages';
import { AdminApp } from './pages/admin/AdminApp';
import { AreaLandingPage } from './pages/AreaLandingPage';
import { ServiceLandingPage } from './pages/ServiceLandingPage';
import { TeluguPage } from './pages/TeluguPage';
import { useMotionEngine } from './hooks/useMotionEngine';
import type {
  BagLineItem,
  BookingRecord,
  FaqItem,
  OrderRecord,
  ProductItem,
  SalonConfig,
  ServiceItem,
} from './types';
import { buildWhatsAppUrl, formatDuration, formatInr } from './utils/salonHelpers';
import { apiFetchCatalog } from './utils/previewApi';

interface HotspotConfig {
  id: string;
  serviceId: string;
  label: string;
  shortLabel: string;
  subtitle: string;
  top: string;
  left: string;
  align: 'center' | 'left' | 'right';
}

const HERO_HOTSPOTS: HotspotConfig[] = [
  {
    id: 'hs-brow',
    serviceId: 'brow-threading',
    label: 'Precision Eyebrow Arch',
    shortLabel: 'Brows',
    subtitle: 'Symmetry threading • 10m',
    top: '34%',
    left: '62%',
    align: 'right',
  },
  {
    id: 'hs-detan',
    serviceId: 'facial-detan',
    label: 'Haldi-Sandal Detan',
    shortLabel: 'Detan',
    subtitle: 'Instant tan relief • 25m',
    top: '55%',
    left: '43%',
    align: 'left',
  },
  {
    id: 'hs-bridal',
    serviceId: 'bridal-mugurtham-hd',
    label: 'Mugurtham Bridal HD',
    shortLabel: 'Bridal',
    subtitle: 'Includes free trial',
    top: '76%',
    left: '58%',
    align: 'right',
  },
];

const PRODUCT_FILTERS = ['All', 'Skincare', 'Haircare', 'Bridal Kit'] as const;

export function App() {
  const [loc, setLoc] = useState({ path: window.location.pathname, hash: window.location.hash });
  const page = pageFromPath(loc.path);
  const [config, setConfig] = useState<SalonConfig>(DEFAULT_SALON_CONFIG);
  const [services, setServices] = useState<ServiceItem[]>(INITIAL_SERVICES as ServiceItem[]);
  const [products, setProducts] = useState<ProductItem[]>(INITIAL_PRODUCTS as ProductItem[]);
  const [faqs, setFaqs] = useState<FaqItem[]>(FAQ_ITEMS as FaqItem[]);

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [serviceQuery, setServiceQuery] = useState('');
  const [productFilter, setProductFilter] = useState<(typeof PRODUCT_FILTERS)[number]>('All');
  const [activeConcernKey, setActiveConcernKey] = useState<string>('tan');
  const [openFaqId, setOpenFaqId] = useState<string>(FAQ_ITEMS[1].id);
  const [activeHotspotId, setActiveHotspotId] = useState<string>('hs-detan');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeProductIdx, setActiveProductIdx] = useState(0);
  const productsTrackRef = useRef<HTMLDivElement | null>(null);

  // Unified Booking Tray & Herbal Shopping Bag
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [bagItems, setBagItems] = useState<BagLineItem[]>([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<DrawerTab>('bookings');
  const [prefillCoupon, setPrefillCoupon] = useState('');

  // Session history for immediate "My Activity" lookup
  const [recentBookings, setRecentBookings] = useState<BookingRecord[]>([]);
  const [recentOrders, setRecentOrders] = useState<OrderRecord[]>([]);
  const [callbackPhone, setCallbackPhone] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [mobileMenuOpen]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2800);
  }, []);

  useEffect(() => {
    const onNav = () => setLoc({ path: window.location.pathname, hash: window.location.hash });
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
      const a = (e.target as HTMLElement).closest?.('a');
      const href = a?.getAttribute('href');
      if (!a || !href || !href.startsWith('/') || a.target === '_blank') return;
      e.preventDefault();
      navigate(href);
    };
    window.addEventListener('popstate', onNav);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('popstate', onNav);
      document.removeEventListener('click', onClick);
    };
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    if (page === 'admin') {
      document.title = 'Owner Desk | Hassi Herbal Beauty';
      return;
    }
    const activeLanding = getLandingPage(loc.path);
    const activeArea = getAreaPage(loc.path);
    const titles: Record<string, string> = {
      home: 'Hassi Herbal Beauty | Ladies Herbal Salon, Bridal Makeup & Skincare in Tanuku, AP',
      services: 'Price Catalogue — Facials, Eyebrows, Haircuts & Waxing | Hassi Herbal Beauty Tanuku',
      shop: 'Herbal Beauty Shop | Hassi Herbal Beauty Tanuku',
      faq: 'FAQs — Herbal Care, Bridal Trials & Pickup Perks | Hassi Herbal Beauty Tanuku',
      landing: activeLanding
        ? `${activeLanding.h1} | Hassi Herbal Beauty`
        : 'Hassi Herbal Beauty | Tanuku',
      area: activeArea
        ? `${activeArea.h1} | Hassi Herbal Beauty`
        : 'Hassi Herbal Beauty | West Godavari',
      telugu:
        loc.path === '/te/bridal'
          ? 'తెలుగు ముహూర్తం బ్రైడల్ హెచ్‌డి మేకప్ — తణుకు'
          : loc.path === '/te/services'
            ? 'హస్సి హెర్బల్ బ్యూటీ ధరల పట్టిక — తణుకు'
            : 'హస్సి హెర్బల్ బ్యూటీ — తణుకు మహిళల హెర్బల్ సెలూన్',
    };
    document.title = titles[page];
    const id = loc.hash.replace('#', '');
    const t = window.setTimeout(() => {
      const el = id ? document.getElementById(id) : null;
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      else window.scrollTo(0, 0);
    }, 60);
    return () => window.clearTimeout(t);
  }, [loc, page]);

  const fetchCatalog = useCallback(async () => {
    const data = await apiFetchCatalog();
    if (data.salonConfig) setConfig(data.salonConfig);
    if (Array.isArray(data.services)) setServices(data.services);
    if (Array.isArray(data.products)) setProducts(data.products);
    if (Array.isArray(data.faqs)) setFaqs(data.faqs);
  }, []);

  useEffect(() => {
    void fetchCatalog();
    const path = window.location.pathname;
    if (path === '/combos') setSelectedCategory('combos');
    else if (path === '/bridal') setSelectedCategory('bridal');
    else if (path === '/book') {
      setDrawerTab('bookings');
      setDrawerOpen(true);
    }
  }, [fetchCatalog]);

  const activeServices = useMemo(() => services.filter((s) => s.isActive !== false), [services]);

  const filteredServices = useMemo(() => {
    const q = serviceQuery.trim().toLowerCase();
    return activeServices.filter((s) => {
      const matchesCat = selectedCategory === 'all' || s.category === selectedCategory;
      const matchesQuery =
        !q ||
        s.title.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.subType.toLowerCase().includes(q) ||
        s.skinHairTag.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  }, [activeServices, selectedCategory, serviceQuery]);

  const filteredProducts = useMemo(() => {
    const visibleProducts = products.filter((p) => p.isActive !== false);
    if (productFilter === 'All') return visibleProducts;
    return visibleProducts.filter((p) => p.category === productFilter);
  }, [products, productFilter]);

  const selectedServices = useMemo(
    () => selectedServiceIds.map((id) => services.find((s) => s.id === id)).filter(Boolean) as ServiceItem[],
    [selectedServiceIds, services],
  );

  const serviceTotalInr = selectedServices.reduce((sum, s) => sum + s.priceInr, 0);
  const serviceTotalMins = selectedServices.reduce((sum, s) => sum + s.durationMinutes, 0);
  const bagCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);
  const bagTotalInr = bagItems.reduce((sum, item) => sum + item.product.priceInr * item.quantity, 0);
  const dockActive = selectedServices.length > 0 || bagCount > 0;

  const { isScrolled, activeSection: spySection } = useMotionEngine(
    `${page}-${selectedCategory}-${productFilter}-${filteredServices.length}-${filteredProducts.length}`,
  );

  const activeSection =
    page === 'home' ? (spySection === 'programs' ? 'programs' : 'about') : page;

  const toggleService = (service: ServiceItem) => {
    setSelectedServiceIds((prev) => {
      const exists = prev.includes(service.id);
      if (exists) {
        showToast(`Removed ${service.title}`);
        return prev.filter((id) => id !== service.id);
      }
      showToast(`Added ${service.title} to booking tray`);
      return [...prev, service.id];
    });
  };

  const addProductToBag = (product: ProductItem) => {
    if (!product.inStock) return;
    setBagItems((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: Math.min(20, i.quantity + 1) } : i,
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
    showToast(`Added ${product.name} to bag`);
  };

  const updateBagQty = (productId: string, delta: number) => {
    setBagItems((prev) =>
      prev
        .map((i) =>
          i.product.id === productId ? { ...i, quantity: i.quantity + delta } : i,
        )
        .filter((i) => i.quantity > 0),
    );
  };

  const jumpToCategory = (categoryKey: string) => {
    setSelectedCategory(categoryKey);
    navigate('/services');
  };

  const handleCopyCoupon = () => {
    const code = config.offerCode || 'HASSI20';
    setPrefillCoupon(code);
    navigator.clipboard?.writeText(code).catch(() => {});
    showToast(`Offer code ${code} copied & ready at checkout!`);
  };

  const currentConcern =
    CONCERN_RECOMMENDATIONS.find((c) => c.key === activeConcernKey) || CONCERN_RECOMMENDATIONS[0];
  const recommendedService = activeServices.find((s) => s.id === currentConcern.serviceId);
  const recommendedProduct = products.find((p) => p.id === currentConcern.productId);

  const handleAddRecommendedPair = () => {
    if (recommendedService && !selectedServiceIds.includes(recommendedService.id)) {
      setSelectedServiceIds((prev) => [...prev, recommendedService.id]);
    }
    if (recommendedProduct && recommendedProduct.inStock) {
      addProductToBag(recommendedProduct);
    }
    setDrawerTab('bookings');
    setDrawerOpen(true);
    showToast('Added your paired salon ritual + herbal care!');
  };

  const handleCallbackSubmit = (e: FormEvent) => {
    e.preventDefault();
    const digits = callbackPhone.replace(/\D/g, '').slice(-10);
    if (digits.length < 10) {
      showToast('Please enter your 10-digit mobile number.');
      return;
    }
    const url = buildWhatsAppUrl(
      config.whatsappNumber,
      `Namaste Hassi Herbal Beauty (Tanuku)! Please call me back regarding salon treatments / bridal booking. My number: +91 ${digits}`,
    );
    window.open(url, '_blank', 'noopener,noreferrer');
    setCallbackPhone('');
  };

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: activeServices.length };
    activeServices.forEach((s) => {
      counts[s.category] = (counts[s.category] || 0) + 1;
    });
    return counts;
  }, [activeServices]);

  if (page === 'admin') {
    return <AdminApp />;
  }

  return (
    <div>
      {/* Scroll Progress Hairline */}
      <div className="scroll-progress-track" aria-hidden="true">
        <div className="scroll-progress-bar" />
      </div>

      {/* Micro Toast */}
      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          <Check size={14} color="#7fe0b6" />
          {toast}
        </div>
      )}

      {/* Top Revival Offer Strip */}
      <div className="offer-strip">
        <div className="offer-strip-inner">
          <div className="offer-strip-main">
            <Sparkles size={14} />
            <span>{config.offerHeadline}</span>
            <button type="button" className="offer-code-btn" onClick={handleCopyCoupon}>
              <Copy size={11} />
              {config.offerCode}
            </button>
          </div>
          <span className="offer-strip-meta">{config.hoursDisplay} • {config.city}</span>
        </div>
      </div>

      {/* Floating Eterna Pill Navbar */}
      <header className={`site-header ${isScrolled ? 'is-scrolled' : ''}`}>
        <div className="nav-shell">
          <nav className="nav-bar" aria-label="Main navigation">
            <div className="nav-left">
              <div className="nav-social">
                <a
                  href={buildWhatsAppUrl(
                    config.whatsappNumber,
                    'Namaste Hassi Herbal Beauty (Tanuku)! I have a quick inquiry about your services.',
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="disc-btn disc-btn--crimson"
                  aria-label="Chat on WhatsApp"
                >
                  <MessageCircle size={17} />
                </a>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = `tel:${config.phoneDisplay.replace(/\s/g, '')}`;
                  }}
                  className="disc-btn disc-btn--crimson"
                  aria-label="Call Hassi Herbal Beauty"
                >
                  <Phone size={16} />
                </button>
              </div>
              <div className="nav-links">
                <a href="/" className={`nav-link ${activeSection === 'about' ? 'is-active' : ''}`}>
                  About
                </a>
                <a
                  href="/#programs"
                  className={`nav-link ${activeSection === 'programs' ? 'is-active' : ''}`}
                >
                  Programs
                </a>
                <a
                  href="/services"
                  className={`nav-link ${activeSection === 'services' ? 'is-active' : ''}`}
                >
                  Price Menu
                </a>
              </div>
            </div>

            <a href="/" className="nav-brand">
              {config.brandMark}
            </a>

            <div className="nav-right">
              <div className="nav-links">
                <a href="/shop" className={`nav-link ${activeSection === 'shop' ? 'is-active' : ''}`}>
                  Herbal Shop
                </a>
                <a href="/faq" className={`nav-link ${activeSection === 'faq' ? 'is-active' : ''}`}>
                  FAQ
                </a>
              </div>
              <button
                id="nav-bag-button"
                type="button"
                className="nav-bag-btn"
                onClick={() => {
                  setDrawerTab(bagCount > 0 && selectedServices.length === 0 ? 'bag' : 'bookings');
                  setDrawerOpen(true);
                }}
              >
                <ShoppingBag size={15} />
                <span className="nav-bag-count">{selectedServices.length + bagCount}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  window.location.href = `tel:${config.phoneDisplay.replace(/\s/g, '')}`;
                }}
                className="btn-obsidian nav-phone-cta"
              >
                <Phone size={14} />
                {config.phoneDisplay}
              </button>
              <button
                type="button"
                className="disc-btn disc-btn--soft mobile-menu-toggle"
                aria-label="Toggle navigation menu"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
              >
                {mobileMenuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </nav>

        </div>
      </header>

      {mobileMenuOpen && (
        <div className="mobile-menu-sheet" role="dialog" aria-modal="true" aria-label="Mobile Navigation">
          <div className="mobile-sheet-top">
            <span style={{ width: 40 }} aria-hidden="true" />
            <span className="mobile-sheet-brand">{config.brandMark}</span>
            <button
              type="button"
              className="disc-btn"
              style={{ background: 'var(--ink)', color: '#fff' }}
              aria-label="Close navigation menu"
              onClick={() => setMobileMenuOpen(false)}
            >
              <X size={18} />
            </button>
          </div>

          <div className="mobile-sheet-links">
            <a
              href="/"
              className={`mobile-sheet-link ${activeSection === 'about' ? 'is-active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>About Studio</span>
              <ArrowUpRight size={20} />
            </a>
            <a
              href="/#programs"
              className={`mobile-sheet-link ${activeSection === 'programs' ? 'is-active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>Care Programs</span>
              <ArrowUpRight size={20} />
            </a>
            <a
              href="/services"
              className={`mobile-sheet-link ${activeSection === 'services' ? 'is-active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>Price Catalogue</span>
              <ArrowUpRight size={20} />
            </a>
            <a
              href="/services#recommender"
              className={`mobile-sheet-link ${false ? 'is-active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>30s Skin & Hair Guide</span>
              <ArrowUpRight size={20} />
            </a>
            <a
              href="/shop"
              className={`mobile-sheet-link ${activeSection === 'shop' ? 'is-active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>Herbal Shop</span>
              <ArrowUpRight size={20} />
            </a>
            <a
              href="/faq"
              className={`mobile-sheet-link ${activeSection === 'faq' ? 'is-active' : ''}`}
              onClick={() => setMobileMenuOpen(false)}
            >
              <span>FAQ</span>
              <ArrowUpRight size={20} />
            </a>
            <button
              type="button"
              className="mobile-sheet-link"
              onClick={() => {
                setMobileMenuOpen(false);
                setDrawerTab('activity');
                setDrawerOpen(true);
              }}
            >
              <span>My Bookings & Orders</span>
              <ArrowUpRight size={20} />
            </button>
          </div>

          <div className="mobile-sheet-card">
            <div className="mobile-sheet-card-left">
              <img
                src="/images/hero-portrait.jpg"
                alt="Hassi Herbal Beauty Tanuku"
                className="mobile-sheet-thumb"
              />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontWeight: 600, fontSize: '0.92rem' }}>Tanuku • Ladies Only</div>
                <div style={{ fontSize: '0.74rem', opacity: 0.88, marginTop: 2 }}>
                  Daily 9:30 AM – 8:00 PM
                </div>
              </div>
            </div>
            <div className="mobile-sheet-actions">
              <a
                href={buildWhatsAppUrl(
                  config.whatsappNumber,
                  'Namaste Hassi Herbal Beauty (Tanuku)! I would like to book an appointment.',
                )}
                target="_blank"
                rel="noreferrer"
                className="disc-btn disc-btn--white"
                aria-label="WhatsApp Hassi Herbal Beauty"
              >
                <MessageCircle size={17} />
              </a>
              <button
                type="button"
                onClick={() => {
                  window.location.href = `tel:${config.phoneDisplay.replace(/\s/g, '')}`;
                }}
                className="disc-btn disc-btn--white"
                aria-label="Call Hassi Herbal Beauty"
              >
                <Phone size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      <main className={page !== 'home' ? 'page-offset' : undefined}>
        {page === 'telugu' && (
          <TeluguPage
            route={(loc.path === '/te/bridal' || loc.path === '/te/services' ? loc.path : '/te')}
            config={config}
            services={services}
            selectedServiceIds={selectedServiceIds}
            onToggleService={toggleService}
            onOpenBooking={() => {
              setDrawerTab('bookings');
              setDrawerOpen(true);
            }}
          />
        )}
        {page === 'area' && (() => {
          const area = getAreaPage(loc.path);
          return area ? (
            <AreaLandingPage
              area={area}
              config={config}
              services={services}
              selectedServiceIds={selectedServiceIds}
              onToggleService={toggleService}
              onOpenBooking={() => {
                setDrawerTab('bookings');
                setDrawerOpen(true);
              }}
            />
          ) : null;
        })()}
        {page === 'landing' && (() => {
          const lp = getLandingPage(loc.path);
          return lp ? (
            <ServiceLandingPage
              page={lp}
              config={config}
              services={services}
              faqs={faqs}
              selectedServiceIds={selectedServiceIds}
              onToggleService={toggleService}
              onOpenBooking={() => {
                setDrawerTab('bookings');
                setDrawerOpen(true);
              }}
            />
          ) : null;
        })()}
        {page === 'home' && (<>
        {/* 1. Split 12-Column Bento Hero */}
        <section id="about" className="hero-section">
          <div className="grid-12">
            <div className="hero-left span-7" data-reveal style={{ '--stagger-i': 0 } as React.CSSProperties}>
              <BotanicalSilkCanvas variant="light" />
              <div className="hero-left-inner">
                <div className="hero-trust-row">
                  <div className="avatar-stack" aria-hidden="true">
                    <img src="/images/hero-portrait.jpg" alt="" />
                    <img src="/images/care-programs.jpg" alt="" />
                    <img src="/images/bridal-portrait.jpg" alt="" />
                  </div>
                  <span className="hero-trust-text">
                    Trusted by women & brides across Tanuku, West Godavari
                  </span>
                </div>

                <div className="hero-brand-lockup">
                  <div className="hero-eyebrow-line">
                    <span>herbal beauty studio</span>
                    <span>Tanuku • AP 534211</span>
                  </div>
                  <h1 className="hero-wordmark">Hassi.</h1>
                  <div className="hero-subgrid">
                    <p className="lead-copy">
                      Pure herbal skincare, precision eyebrow framing, restorative hair rituals &
                      Telugu Mugurtham bridal artistry — designed strictly for ladies in Tanuku.
                    </p>
                    <div className="hero-cta-group">
                      <button
                        id="hero-book-cta"
                        type="button"
                        className="btn-obsidian"
                        onClick={() => {
                          setDrawerTab('bookings');
                          setDrawerOpen(true);
                        }}
                      >
                        Book Appointment
                        <span className="btn-arrow">
                          <ArrowRight size={16} />
                        </span>
                      </button>
                      <a href="/services" className="btn-outline">
                        Price Menu
                      </a>
                    </div>
                  </div>
                </div>

                <div className="hero-footer-strip">
                  <div className="hero-medallions">
                    <img
                      src="/images/care-programs.jpg"
                      alt="Herbal facial care"
                      className="medallion-thumb"
                    />
                    <img
                      src="/images/bridal-portrait.jpg"
                      alt="Telugu bridal makeup"
                      className="medallion-thumb"
                    />
                    <img
                      src="/images/product-jar.jpg"
                      alt="Botanical skincare jars"
                      className="medallion-thumb"
                    />
                  </div>
                  <span className="hero-caption-note">
                    Gentle botanical care crafted for natural, lasting confidence — open daily 9:30 AM – 8:00 PM.
                  </span>
                </div>
              </div>
            </div>

            <div
              className="hero-right parallax-frame span-5"
              data-reveal
              style={{ '--stagger-i': 1 } as React.CSSProperties}
            >
              <img
                src="/images/hero-portrait.jpg"
                alt="Radiant South Indian woman with dewy herbal glass-glow skin at Hassi Herbal Beauty Tanuku"
                className="parallax-img"
                data-parallax="24"
                fetchPriority="high"
                loading="eager"
              />
              {HERO_HOTSPOTS.map((hs) => {
                const svc = services.find((s) => s.id === hs.serviceId);
                if (!svc) return null;
                const isOpen = activeHotspotId === hs.id;
                const isSelected = selectedServiceIds.includes(svc.id);
                return (
                  <div
                    key={hs.id}
                    className={`hotspot-pin ${isOpen ? 'is-open' : ''}`}
                    style={{ top: hs.top, left: hs.left }}
                  >
                    <button
                      type="button"
                      className="hotspot-dot"
                      aria-label={`Inspect ${hs.label}`}
                      aria-expanded={isOpen}
                      onClick={() => setActiveHotspotId(isOpen ? '' : hs.id)}
                    >
                      <Plus size={13} />
                    </button>
                    {isOpen && (
                      <div
                        className={`hotspot-card ${
                          hs.align === 'right'
                            ? 'hotspot-card--align-right'
                            : hs.align === 'left'
                              ? 'hotspot-card--align-left'
                              : ''
                        }`}
                      >
                        <p className="hotspot-title">{hs.label}</p>
                        <div style={{ fontSize: '0.75rem', color: 'var(--ink-muted)' }}>
                          {hs.subtitle}
                        </div>
                        <div className="hotspot-meta">
                          <strong className="price-tabular" style={{ fontSize: '0.96rem', color: 'var(--crimson)' }}>
                            {formatInr(svc.priceInr)}
                          </strong>
                          <button
                            type="button"
                            className="hotspot-book-btn"
                            onClick={() => {
                              if (!isSelected) toggleService(svc);
                              setDrawerTab('bookings');
                              setDrawerOpen(true);
                            }}
                          >
                            {isSelected ? 'Open Tray' : '+ Book'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {/* Mobile-only Docked Quick-Book Strip (keeps model face clear) */}
              {(() => {
                const activeHs =
                  HERO_HOTSPOTS.find((h) => h.id === activeHotspotId) || HERO_HOTSPOTS[1];
                const activeSvc = services.find((sv) => sv.id === activeHs.serviceId);
                const isSelected = activeSvc ? selectedServiceIds.includes(activeSvc.id) : false;
                return (
                  <div className="hero-mobile-quickstrip">
                    <div className="quickstrip-chips">
                      {HERO_HOTSPOTS.map((hs) => {
                        const sv = services.find((x) => x.id === hs.serviceId);
                        if (!sv) return null;
                        return (
                          <button
                            key={hs.id}
                            type="button"
                            className={`quickstrip-chip ${activeHs.id === hs.id ? 'is-active' : ''}`}
                            onClick={() => setActiveHotspotId(hs.id)}
                          >
                            {hs.shortLabel} {formatInr(sv.priceInr)}
                          </button>
                        );
                      })}
                    </div>
                    {activeSvc && (
                      <div className="quickstrip-active-bar">
                        <div style={{ minWidth: 0 }}>
                          <div className="quickstrip-active-title">{activeHs.label}</div>
                          <div className="quickstrip-active-sub">{activeHs.subtitle}</div>
                        </div>
                        <button
                          type="button"
                          className="hotspot-book-btn"
                          style={{ padding: '8px 13px', fontSize: '0.76rem', flexShrink: 0 }}
                          onClick={() => {
                            if (!isSelected) toggleService(activeSvc);
                            setDrawerTab('bookings');
                            setDrawerOpen(true);
                          }}
                        >
                          {isSelected ? 'Open Tray' : `+ Book ${formatInr(activeSvc.priceInr)}`}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
          </div>
        </section>

        {/* 2. Crimson "Our Standards of Herbal Excellence" Banner */}
        <section className="section-block">
          <div className="grid-12">
            <div className="standards-banner span-12" data-reveal>
              <BotanicalSilkCanvas variant="crimson" />
              <div className="standards-inner">
                <div className="standards-content">
                  <div>
                    <h2 className="h2-section" style={{ color: '#ffffff' }}>
                      Our standards of
                      <br />
                      herbal excellence
                    </h2>
                    <p className="standards-lead">
                      Hassi Herbal Beauty brings calm, studio-grade care to Tanuku — pairing time-tested
                      Telugu botanical rituals with spotless hygiene and authentic branded formulations.
                    </p>
                  </div>
                  <div className="standards-pillars">
                    <div data-reveal style={{ '--stagger-i': 0 } as React.CSSProperties}>
                      <h3 className="pillar-title">Pure Herbal Formulations</h3>
                      <p className="pillar-desc">
                        Kasturi haldi, sandalwood, hibiscus, neem & kumkumadi blends — zero harsh bleach shortcuts.
                      </p>
                    </div>
                    <div data-reveal style={{ '--stagger-i': 1 } as React.CSSProperties}>
                      <h3 className="pillar-title">100% Ladies-Only Privacy</h3>
                      <p className="pillar-desc">
                        A peaceful, welcoming women’s studio designed for complete comfort during every visit.
                      </p>
                    </div>
                    <div data-reveal style={{ '--stagger-i': 2 } as React.CSSProperties}>
                      <h3 className="pillar-title">Fresh Hygiene Protocol</h3>
                      <p className="pillar-desc">
                        Single-use waxing strips, sanitized steel tools & fresh cotton thread for every single client.
                      </p>
                    </div>
                    <div data-reveal style={{ '--stagger-i': 3 } as React.CSSProperties}>
                      <h3 className="pillar-title">Honest Tanuku Pricing</h3>
                      <p className="pillar-desc">
                        Clear upfront rates from ₹30 threading to ₹8,999 bridal packages — zero surprise add-ons.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="standards-spotlight" data-reveal style={{ '--stagger-i': 2 } as React.CSSProperties}>
                  <div>
                    <h3 className="h3-card">Herbal care beyond the salon</h3>
                    <p className="spotlight-copy" style={{ marginTop: 8 }}>
                      Small-batch ubtans, oils & bridal kits ready for free Tanuku pickup.
                    </p>
                  </div>
                  <a href="/shop" className="btn-obsidian">
                    Product Catalog
                    <span className="btn-arrow">
                      <ArrowRight size={15} />
                    </span>
                  </a>
                  <img
                    src="/images/product-jar.jpg"
                    alt="Hassi Herbal Revitalizing Facial Cream Jar with rose petals and saffron"
                    className="spotlight-img"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 3. Personalized Care Programs Asymmetric Bento */}
        <section id="programs" className="section-block">
          <div className="grid-12">
            <div className="span-12 section-header-center" data-reveal>
              <h2 className="h2-section">Personalized care programs</h2>
              <p>
                Every facial, brow shape, hair spa, and bridal look is tailored after a gentle skin
                & hair consultation right here in Tanuku.
              </p>
            </div>

            <div className="span-12 programs-grid">
              <div className="programs-portrait parallax-frame" data-reveal style={{ '--stagger-i': 0 } as React.CSSProperties}>
                <img
                  src="/images/care-programs.jpg"
                  alt="Two joyful South Indian women with radiant herbal-nourished skin"
                  className="parallax-img"
                  data-parallax="20"
                />
              </div>

              <button
                type="button"
                className="program-card"
                data-reveal
                style={{ '--stagger-i': 1 } as React.CSSProperties}
                onClick={() => jumpToCategory('facials')}
              >
                <div className="program-card-top">
                  <h3 className="program-card-title">
                    Herbal Facials
                    <br />& Skin Rituals
                  </h3>
                  <span className="disc-btn disc-btn--white">
                    <ArrowUpRight size={17} className="disc-rotate" />
                  </span>
                </div>
                <ul className="program-bullets">
                  <li>Haldi-Sandal Detan</li>
                  <li>Fruit & Aloe Cleanup</li>
                  <li>24K Saffron Radiance</li>
                  <li>O3+ Glass-Skin Facial</li>
                </ul>
              </button>

              <button
                type="button"
                className="program-card"
                data-reveal
                style={{ '--stagger-i': 2 } as React.CSSProperties}
                onClick={() => jumpToCategory('brows_wax')}
              >
                <div className="program-card-top">
                  <h3 className="program-card-title">
                    Eyebrows &
                    <br />
                    Gentle Waxing
                  </h3>
                  <span className="disc-btn disc-btn--white">
                    <ArrowUpRight size={17} className="disc-rotate" />
                  </span>
                </div>
                <ul className="program-bullets">
                  <li>Precision Threading</li>
                  <li>Henna Brow Tint</li>
                  <li>Herbal Honey Wax</li>
                  <li>Rica White-Chocolate</li>
                </ul>
              </button>

              <button
                type="button"
                className="program-card"
                data-reveal
                style={{ '--stagger-i': 3 } as React.CSSProperties}
                onClick={() => jumpToCategory('hair')}
              >
                <div className="program-card-top">
                  <h3 className="program-card-title">
                    Haircuts, Styling
                    <br />& Herbal Spa
                  </h3>
                  <span className="disc-btn disc-btn--white">
                    <ArrowUpRight size={17} className="disc-rotate" />
                  </span>
                </div>
                <ul className="program-bullets">
                  <li>Layer & Butterfly Cut</li>
                  <li>Poola Jada Hairdo</li>
                  <li>Hibiscus Hair Spa</li>
                  <li>Keratin Smoothening</li>
                </ul>
              </button>

              <button
                type="button"
                className="program-card program-card--crimson"
                data-reveal
                style={{ '--stagger-i': 4 } as React.CSSProperties}
                onClick={() => jumpToCategory('bridal')}
              >
                <div className="program-card-top">
                  <h3 className="program-card-title">
                    Bridal &
                    <br />
                    Mugurtham Studio
                  </h3>
                  <span className="disc-btn disc-btn--white">
                    <ArrowUpRight size={17} className="disc-rotate" />
                  </span>
                </div>
                <ul className="program-bullets">
                  <li>Telugu Bridal HD</li>
                  <li>3-Visit Pre-Bridal</li>
                  <li>Pattu Saree Draping</li>
                  <li>Party Glam Combo</li>
                </ul>
              </button>
            </div>
          </div>
        </section>

        </>)}
        {page === 'services' && (<>
        {/* 4. Interactive Service & Real-World Tanuku Price Ledger */}
        <section id="services" className="section-block">
          <div className="grid-12">
            <div className="span-12 section-header-row" data-reveal>
              <div>
                <h2 className="h2-section">Service & price catalogue</h2>
                <p className="lead-copy" style={{ marginTop: 8 }}>
                  Real-world Tanuku rates — tap any treatment to build your custom appointment slot.
                </p>
              </div>
              <button
                type="button"
                className="btn-outline hide-on-mobile"
                onClick={() => {
                  setDrawerTab('bookings');
                  setDrawerOpen(true);
                }}
              >
                Open Tray ({selectedServices.length})
              </button>
            </div>

            <aside className="span-3 ledger-rail" data-reveal style={{ '--stagger-i': 0 } as React.CSSProperties}>
              <div className="rail-top-row">
                <div className="rail-search-wrap">
                  <Search size={16} className="rail-search-icon" />
                  <input
                    id="service-search-input"
                    type="search"
                    className="rail-search-input"
                    placeholder="Search facial, brows, bridal…"
                    value={serviceQuery}
                    onChange={(e) => setServiceQuery(e.target.value)}
                  />
                </div>
                <button
                  type="button"
                  className="rail-offer-chip-mobile"
                  onClick={handleCopyCoupon}
                >
                  <Tag size={11} />
                  {config.offerCode}
                </button>
              </div>

              <div className="rail-filters" role="tablist" aria-label="Treatment categories">
                {CATEGORY_META.map((cat) => (
                  <button
                    key={cat.key}
                    id={`cat-filter-${cat.key}`}
                    type="button"
                    role="tab"
                    aria-selected={selectedCategory === cat.key}
                    className={`rail-filter-btn ${selectedCategory === cat.key ? 'is-active' : ''}`}
                    onClick={() => setSelectedCategory(cat.key)}
                  >
                    <span className="rail-filter-label">{cat.label}</span>
                    <span className="rail-filter-count">{categoryCounts[cat.key] || 0}</span>
                  </button>
                ))}
              </div>

              <div className="rail-voucher-card">
                <strong>First-Visit Savings</strong>
                Use code <b>{config.offerCode}</b> at checkout for <b>20% OFF</b> any herbal facial.
              </div>
            </aside>

            <div className="span-9">
              {filteredServices.length === 0 ? (
                <div className="summary-box" style={{ padding: 36, textAlign: 'center' }}>
                  No treatments matched &ldquo;{serviceQuery}&rdquo;. Try clearing your search.
                </div>
              ) : (
                <div className="ledger-list">
                  {filteredServices.map((service, index) => {
                    const isAdded = selectedServiceIds.includes(service.id);
                    const savings = Math.max(0, service.originalPriceInr - service.priceInr);
                    return (
                      <article
                        key={service.id}
                        className={`service-card ${isAdded ? 'is-selected' : ''}`}
                        data-reveal
                        style={{ '--stagger-i': Math.min(index, 5) } as React.CSSProperties}
                      >
                        <div>
                          <div className="service-card-head">
                            <span
                              className={`pill-tag ${
                                service.isFeatured ? 'pill-tag--crimson' : 'pill-tag--soft'
                              }`}
                            >
                              {service.subType}
                            </span>
                            <span className="service-duration">
                              <Clock size={13} />
                              {formatDuration(service.durationMinutes)}
                            </span>
                          </div>
                          <h3 className="service-title">{service.title}</h3>
                          <p className="service-desc">{service.description}</p>
                          <span className="service-suitability">
                            <Leaf size={13} />
                            {service.skinHairTag}
                          </span>
                        </div>

                        <div className="service-card-foot">
                          <div>
                            <div className="price-group">
                              <span className="price-tabular">{formatInr(service.priceInr)}</span>
                              {savings > 0 && (
                                <span className="price-mrp">
                                  {formatInr(service.originalPriceInr)}
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            id={`book-svc-${service.id}`}
                            type="button"
                            className={`add-toggle-btn ${isAdded ? 'is-added' : ''}`}
                            onClick={() => toggleService(service)}
                          >
                            {isAdded ? (
                              <>
                                <Check size={14} /> In Tray
                              </>
                            ) : (
                              <>
                                <Plus size={14} /> Book
                              </>
                            )}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 5. Interactive 30-Second Herbal Skin & Hair Recommender */}
        <section id="recommender" className="section-block">
          <div className="grid-12">
            <div className="span-6 recommender-left" data-reveal style={{ '--stagger-i': 0 } as React.CSSProperties}>
              <div>
                <span className="pill-tag pill-tag--soft">30-Second Personal Guide</span>
                <h2 className="h2-section" style={{ marginTop: 14 }}>
                  What does your skin or hair need most right now?
                </h2>
                <p className="lead-copy" style={{ marginTop: 10 }}>
                  Pick your main concern and we will pair one in-salon Tanuku ritual with the exact
                  herbal home product to make results last longer.
                </p>
              </div>
              <div className="concern-grid" role="tablist" aria-label="Beauty concerns">
                {CONCERN_RECOMMENDATIONS.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    role="tab"
                    aria-selected={activeConcernKey === c.key}
                    className={`concern-pill ${activeConcernKey === c.key ? 'is-active' : ''}`}
                    onClick={() => setActiveConcernKey(c.key)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="span-6 recommender-right" data-reveal style={{ '--stagger-i': 1 } as React.CSSProperties}>
              <div>
                <div style={{ fontSize: '0.78rem', textTransform: 'uppercase', letterSpacing: '0.08em', opacity: 0.8 }}>
                  Recommended Pairing • {currentConcern.label}
                </div>
                <p style={{ margin: '10px 0 0', fontSize: '0.96rem', color: 'rgba(255,255,255,0.9)' }}>
                  {currentConcern.summary}
                </p>
              </div>

              <div className="rec-pair-list">
                {recommendedService && (
                  <div className="rec-pair-item">
                    <div className="rec-pair-label">1. In-Salon Treatment</div>
                    <h3 className="rec-pair-name">{recommendedService.title}</h3>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                      <span style={{ opacity: 0.84 }}>
                        {formatDuration(recommendedService.durationMinutes)}
                      </span>
                      <strong>{formatInr(recommendedService.priceInr)}</strong>
                    </div>
                  </div>
                )}
                {recommendedProduct && (
                  <div className="rec-pair-item">
                    <div className="rec-pair-label">2. Take-Home Herbal Care</div>
                    <h3 className="rec-pair-name">{recommendedProduct.name}</h3>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.86rem' }}>
                      <span style={{ opacity: 0.84 }}>{recommendedProduct.volumeLabel}</span>
                      <strong>{formatInr(recommendedProduct.priceInr)}</strong>
                    </div>
                  </div>
                )}
              </div>

              <div className="rec-footer">
                <div>
                  <div style={{ fontSize: '0.78rem', opacity: 0.8 }}>Combined Value</div>
                  <div className="price-tabular" style={{ fontSize: '1.35rem' }}>
                    {formatInr(
                      (recommendedService?.priceInr || 0) + (recommendedProduct?.priceInr || 0),
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-white"
                  onClick={handleAddRecommendedPair}
                >
                  Add Recommended Pair
                  <span className="btn-arrow">
                    <ArrowRight size={15} />
                  </span>
                </button>
              </div>
            </div>
          </div>
        </section>

        </>)}
        {page === 'shop' && (<>
        {/* 6. Herbal E-Commerce Storefront */}
        <section id="shop" className="section-block">
          <div className="grid-12">
            <div className="span-12 section-header-row" data-reveal>
              <div>
                <h2 className="h2-section">Hassi Herbal Bestsellers</h2>
                <p className="lead-copy" style={{ marginTop: 8 }}>
                  Fresh botanical skincare, haircare & bridal home-glow kits made for daily maintenance.
                </p>
              </div>
              <div className="product-filters">
                {PRODUCT_FILTERS.map((f) => (
                  <button
                    key={f}
                    type="button"
                    className={`concern-pill ${productFilter === f ? 'is-active' : ''}`}
                    style={{ padding: '9px 16px', fontSize: '0.83rem' }}
                    onClick={() => setProductFilter(f)}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div className="span-12 pickup-perk-banner" data-reveal>
              <div className="pickup-perk-text">
                <Gift size={20} color="var(--crimson)" style={{ flexShrink: 0 }} />
                <span>{config.pickupPerkText}</span>
              </div>
              <button
                type="button"
                className="btn-crimson"
                style={{ padding: '10px 18px', fontSize: '0.82rem' }}
                onClick={() => {
                  setDrawerTab('bag');
                  setDrawerOpen(true);
                }}
              >
                Open Herbal Bag ({bagCount})
              </button>
            </div>

            <div className="span-12">
              <div
                ref={productsTrackRef}
                className="products-track"
                onScroll={(e) => {
                  const el = e.currentTarget;
                  if (el.scrollWidth <= el.clientWidth + 10) return;
                  const step = el.scrollWidth / Math.max(1, filteredProducts.length);
                  const idx = Math.min(
                    filteredProducts.length - 1,
                    Math.max(0, Math.round(el.scrollLeft / step)),
                  );
                  if (idx !== activeProductIdx) setActiveProductIdx(idx);
                }}
              >
                {filteredProducts.map((product, index) => {
                  const inBag = bagItems.find((i) => i.product.id === product.id);
                  return (
                    <article
                      key={product.id}
                      className="product-card"
                      data-reveal
                      style={{ '--stagger-i': Math.min(index, 3) } as React.CSSProperties}
                    >
                  <div>
                    <div className="product-img-wrap">
                      <img src={product.imageUrl} alt={product.name} />
                      <span className="pill-tag pill-tag--crimson product-badge-pos">
                        {product.badge || product.category}
                      </span>
                    </div>
                    <div className="product-meta-row" style={{ marginTop: 12 }}>
                      <span>{product.category}</span>
                      <span>{product.volumeLabel}</span>
                    </div>
                    <h3 className="product-title">{product.name}</h3>
                    <p className="product-tagline">{product.tagline}</p>
                    <p className="product-ingredients">{product.ingredients}</p>
                  </div>

                  <div className="product-foot">
                    <div className="price-group">
                      <span className="price-tabular">{formatInr(product.priceInr)}</span>
                      {product.mrpInr > product.priceInr && (
                        <span className="price-mrp">{formatInr(product.mrpInr)}</span>
                      )}
                    </div>
                    <button
                      id={`add-prod-${product.id}`}
                      type="button"
                      className={`add-toggle-btn ${inBag ? 'is-added' : ''}`}
                      disabled={!product.inStock}
                      onClick={() => addProductToBag(product)}
                    >
                      {!product.inStock ? (
                        'Sold Out'
                      ) : inBag ? (
                        <>
                          <Check size={13} /> In Bag ({inBag.quantity})
                        </>
                      ) : (
                        <>
                          <Plus size={13} /> Add
                        </>
                      )}
                    </button>
                  </div>
                    </article>
                  );
                })}
              </div>

              {filteredProducts.length > 1 && (
                <div className="products-dots-mobile">
                  <div className="carousel-dots" role="tablist" aria-label="Product slide indicators">
                    {filteredProducts.map((prod, idx) => (
                      <button
                        key={prod.id}
                        type="button"
                        aria-label={`View ${prod.name}`}
                        className={`carousel-dot ${activeProductIdx === idx ? 'is-active' : ''}`}
                        onClick={() => {
                          setActiveProductIdx(idx);
                          const track = productsTrackRef.current;
                          const target = track?.children[idx] as HTMLElement | undefined;
                          if (track && target) {
                            track.scrollTo({ left: target.offsetLeft - 4, behavior: 'smooth' });
                          }
                        }}
                      />
                    ))}
                  </div>
                  <span className="carousel-swipe-hint">
                    Swipe products <ArrowRight size={13} />
                  </span>
                </div>
              )}
            </div>
          </div>
        </section>

        </>)}
        {page === 'home' && (<>
        {/* 7. Monochrome Editorial Founder Guide Banner */}
        <section className="section-block">
          <div className="grid-12">
            <div className="guide-banner span-12" data-reveal>
              <img
                src="/images/founder-bw.jpg"
                alt="Graceful Indian woman with herbal facial cream in editorial monochrome portrait"
                className="guide-bg-img"
              />
              <div className="guide-overlay">
                <div className="guide-right-copy">
                  <h2 className="guide-title">
                    Your trusted guide to
                    <br />
                    pure herbal beauty
                    <br />
                    in Tanuku
                  </h2>
                  <p className="lead-copy" style={{ maxWidth: 380 }}>
                    Learn which gentle botanical facials, brow shaping, and hair care suit your skin
                    in Andhra’s warm climate.
                  </p>
                  <button
                    type="button"
                    className="btn-obsidian"
                    onClick={() =>
                      navigate('/services#recommender')
                    }
                  >
                    Find Your Ritual
                    <span className="btn-arrow">
                      <ArrowRight size={15} />
                    </span>
                  </button>
                </div>

                <img
                  src="/images/founder-bw.jpg"
                  alt="Graceful Indian woman with herbal facial cream"
                  className="guide-portrait-mobile"
                />

                <div className="guide-bottom-row">
                  <div className="guide-quote-card">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6, fontWeight: 600 }}>
                      <HeartHandshake size={16} />
                      Our Promise to Every Woman in Tanuku
                    </div>
                    {config.founderNote}
                  </div>
                  <div className="guide-thumbs">
                    <img src="/images/bridal-portrait.jpg" alt="Bridal finish" className="guide-thumb" />
                    <img src="/images/product-oil.jpg" alt="Herbal oils" className="guide-thumb" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        </>)}
        {page === 'faq' && (<>
        {/* 8. Crimson-Active FAQ Accordion + Bridal Portrait */}
        <section id="faq" className="section-block">
          <div className="grid-12">
            <div className="span-12 section-header-center" data-reveal>
              <h2 className="h2-section">Answering what matters to you</h2>
              <p>Helpful answers to common questions from women and brides around Tanuku.</p>
            </div>

            <div className="span-7 faq-list">
              {faqs.map((item, idx) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div
                    key={item.id}
                    className={`faq-item ${isOpen ? 'is-open' : ''}`}
                    data-reveal
                    style={{ '--stagger-i': Math.min(idx, 5) } as React.CSSProperties}
                  >
                    <button
                      type="button"
                      className="faq-trigger"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                    >
                      <span>{item.question}</span>
                      <span className="faq-disc">
                        <ArrowDownRight size={17} />
                      </span>
                    </button>
                    <div className="faq-panel">
                      <div className="faq-panel-inner">
                        <p className="faq-answer">{item.answer}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            <div
              className="span-5 faq-portrait parallax-frame"
              data-reveal
              style={{ '--stagger-i': 2 } as React.CSSProperties}
            >
              <img
                src="/images/bridal-portrait.jpg"
                alt="Traditional Telugu bride wearing fresh jasmine Poola Jada and HD glow makeup at Hassi Herbal Beauty Tanuku"
                className="parallax-img"
                data-parallax="18"
                style={{ objectPosition: 'center top' }}
              />
            </div>
          </div>
        </section>
        </>)}
      </main>

      {/* 9. Signature Rounded Crimson Monument Footer */}
      <footer className="site-footer-wrap">
        <div className="grid-12">
          <div className="crimson-footer span-12">
            <div className="footer-top-grid">
              <div className="footer-brand-col">
                <p className="h3-card" style={{ color: '#ffffff', maxWidth: 360 }}>
                  Pure herbal beauty that celebrates you — right in the heart of Tanuku.
                </p>
                <form className="footer-callback-form" onSubmit={handleCallbackSubmit}>
                  <input
                    type="tel"
                    className="footer-callback-input"
                    placeholder="Your 10-digit mobile number"
                    aria-label="Your mobile number for callback"
                    value={callbackPhone}
                    onChange={(e) => setCallbackPhone(e.target.value)}
                  />
                  <button type="submit" className="btn-obsidian" style={{ padding: '10px 16px', fontSize: '0.82rem' }}>
                    Request Callback
                    <span className="btn-arrow">
                      <ArrowRight size={14} />
                    </span>
                  </button>
                </form>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: '0.82rem', opacity: 0.9 }}>
                  <ShieldCheck size={15} />
                  <span>{config.serviceAreas}</span>
                </div>
              </div>

              <div className="footer-links-col">
                <span className="footer-col-label">Services</span>
                <a href="/bridal-makeup-tanuku" className="footer-link">Bridal Makeup</a>
                <a href="/herbal-facials-tanuku" className="footer-link">Herbal Facials</a>
                <a href="/hair-care-spa-tanuku" className="footer-link">Hair Care &amp; Spa</a>
                <a href="/threading-waxing-tanuku" className="footer-link">Threading &amp; Waxing</a>
                <a href="/services" className="footer-link">Full Price Menu</a>
              </div>

              <div className="footer-links-col">
                <span className="footer-col-label">Shop &amp; Areas</span>
                <a href="/shop" className="footer-link">Herbal Shop</a>
                <a href="/faq" className="footer-link">FAQ</a>
                <a href="/areas/tadepalligudem" className="footer-link">Tadepalligudem</a>
                <a href="/areas/attili" className="footer-link">Attili &amp; Peravali</a>
                <a href="/te" className="footer-link" lang="te-IN">తెలుగు పేజీ</a>
                <button
                  type="button"
                  className="footer-link"
                  onClick={() => {
                    setDrawerTab('activity');
                    setDrawerOpen(true);
                  }}
                >
                  My Bookings &amp; Orders
                </button>
              </div>

              <div className="footer-contact-col">
                <span className="footer-col-label">Visit Us</span>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = `tel:${config.phoneDisplay.replace(/\s/g, '')}`;
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    fontWeight: 600,
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    color: 'inherit',
                  }}
                >
                  <Phone size={15} /> {config.phoneDisplay}
                </button>
                <span style={{ display: 'inline-flex', alignItems: 'flex-start', gap: 8 }}>
                  <MapPin size={16} style={{ flexShrink: 0, marginTop: 2 }} />
                  {config.addressLine}
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Clock size={15} /> {config.hoursDisplay}
                </span>
              </div>
            </div>

            <div className="footer-monument-wrap" aria-hidden="true">
              <div className="footer-monument" data-monument>
                {config.brandMark}
              </div>
            </div>

            <div className="footer-subline">
              <span>© {new Date().getFullYear()} {config.salonName} • {config.city}</span>
              <span>100% Ladies-Only Studio • Natural Botanical Care</span>
            </div>
          </div>
        </div>
      </footer>

      {/* Unified Floating Bottom Dock */}
      {dockActive && !drawerOpen && (
        <div className="floating-dock" role="region" aria-label="Active selection summary">
          <div className="dock-info">
            {selectedServices.length > 0 && (
              <span>
                <strong>{selectedServices.length}</strong> slot item(s) •{' '}
                <strong className="price-tabular" style={{ fontSize: '0.9rem' }}>
                  {formatInr(serviceTotalInr)}
                </strong>
                <span className="dock-hide-mobile" style={{ opacity: 0.72 }}>
                  {' '}({formatDuration(serviceTotalMins)})
                </span>
              </span>
            )}
            {selectedServices.length > 0 && bagCount > 0 && <span className="dock-divider" />}
            {bagCount > 0 && (
              <span>
                <strong>{bagCount}</strong> bag item(s) •{' '}
                <strong className="price-tabular" style={{ fontSize: '0.9rem' }}>
                  {formatInr(bagTotalInr)}
                </strong>
              </span>
            )}
          </div>
          <button
            type="button"
            className="btn-crimson"
            style={{ padding: '10px 18px', fontSize: '0.84rem' }}
            onClick={() => {
              setDrawerTab(selectedServices.length > 0 ? 'bookings' : 'bag');
              setDrawerOpen(true);
            }}
          >
            Checkout / Book
            <span className="btn-arrow">
              <ArrowRight size={14} />
            </span>
          </button>
        </div>
      )}

      {/* Persistent Mobile Bottom Thumb Navigation Bar */}
      {!drawerOpen && !mobileMenuOpen && (
        <nav className="mobile-bottom-nav" aria-label="Quick mobile actions">
          <a
            href="/services"
            className={`mob-nav-btn ${activeSection === 'services' ? 'is-active' : ''}`}
          >
            <Sparkles size={16} />
            <span>Prices</span>
          </a>
          <a
            href="/shop"
            className={`mob-nav-btn ${activeSection === 'shop' ? 'is-active' : ''}`}
          >
            <ShoppingBag size={16} />
            <span>Herbal</span>
          </a>
          <a
            href={buildWhatsAppUrl(
              config.whatsappNumber,
              'Namaste Hassi Herbal Beauty (Tanuku)! I would like to inquire about a treatment.',
            )}
            target="_blank"
            rel="noreferrer"
            className="mob-nav-btn"
          >
            <MessageCircle size={16} />
            <span>WhatsApp</span>
          </a>
          <button
            id="mobile-bottom-book-btn"
            type="button"
            className="mob-nav-book"
            onClick={() => {
              setDrawerTab(bagCount > 0 && selectedServices.length === 0 ? 'bag' : 'bookings');
              setDrawerOpen(true);
            }}
          >
            <Calendar size={15} />
            <span>
              {selectedServices.length + bagCount > 0
                ? `Tray (${selectedServices.length + bagCount}) • ${formatInr(serviceTotalInr + bagTotalInr)}`
                : 'Book Now'}
            </span>
          </button>
        </nav>
      )}

      {/* Slide-Over Booking, Herbal Bag & Activity Drawer */}
      <BookingBagDrawer
        isOpen={drawerOpen}
        activeTab={drawerTab}
        onChangeTab={setDrawerTab}
        onClose={() => setDrawerOpen(false)}
        config={config}
        timeSlots={TIME_SLOTS}
        selectedServices={selectedServices}
        onRemoveService={(id) => setSelectedServiceIds((prev) => prev.filter((item) => item !== id))}
        bagItems={bagItems}
        onUpdateQty={updateBagQty}
        onRemoveProduct={(id) => setBagItems((prev) => prev.filter((i) => i.product.id !== id))}
        onClearServices={() => setSelectedServiceIds([])}
        onClearBag={() => setBagItems([])}
        onBookingCreated={(b) => setRecentBookings((prev) => [b, ...prev])}
        onOrderCreated={(o) => setRecentOrders((prev) => [o, ...prev])}
        recentBookings={recentBookings}
        recentOrders={recentOrders}
        prefillCoupon={prefillCoupon}
        onNotify={showToast}
      />
    </div>
  );
}

export default App;
