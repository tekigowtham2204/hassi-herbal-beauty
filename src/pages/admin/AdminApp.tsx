import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Delete,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Scissors,
  Settings,
  Users,
  X,
} from 'lucide-react';
import type {
  BookingRecord,
  BookingStatus,
  CustomerProfile,
  OrderRecord,
  OrderStatus,
  OwnerStats,
  ProductCategory,
  ProductItem,
  SalonConfig,
  ServiceCategory,
  ServiceItem,
} from '../../types';
import {
  apiAddProduct,
  apiAddService,
  apiFetchOwnerCustomers,
  apiFetchOwnerDashboard,
  apiOwnerLogin,
  apiOwnerLogout,
  apiOwnerSession,
  apiUpdateBookingStatus,
  apiUpdateConfig,
  apiUpdateOrderStatus,
  apiUpdateOwnerCustomer,
  apiUpdateProduct,
  apiUpdateService,
} from '../../utils/previewApi';
import { navigate } from '../../utils/router';
import './admin.css';
import { BookingsView } from './views/BookingsView';
import { CustomersView } from './views/CustomersView';
import { OrdersView } from './views/OrdersView';
import { OverviewView } from './views/OverviewView';
import { ProductsView } from './views/ProductsView';
import { ServicesView } from './views/ServicesView';
import { SettingsView } from './views/SettingsView';

type AdminView = 'overview' | 'bookings' | 'orders' | 'customers' | 'services' | 'products' | 'settings';

const VIEW_TITLES: Record<AdminView, string> = {
  overview: 'Overview',
  bookings: 'Appointments',
  orders: 'Herbal Shop Orders',
  customers: 'Regular Customers',
  services: 'Services & Prices',
  products: 'Herbal Shop Products',
  settings: 'Offers & Settings',
};

function viewFromPath(pathname: string): AdminView {
  const parts = pathname.replace(/^\/(owner|admin)\/?/, '').split('/').filter(Boolean);
  const key = parts[0] || '';
  if (key === 'bookings' || key === 'appointments') return 'bookings';
  if (key === 'orders') return 'orders';
  if (key === 'customers') return 'customers';
  if (key === 'services') return 'services';
  if (key === 'products') return 'products';
  if (key === 'settings' || key === 'offers') return 'settings';
  return 'overview';
}

export function AdminApp() {
  const [authChecked, setAuthChecked] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);
  const [usingDefaultPin, setUsingDefaultPin] = useState(false);
  const [whatsappConfigured, setWhatsappConfigured] = useState(false);

  // PIN login state (4-6 digits)
  const [pin, setPin] = useState('');
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Navigation & UI state
  const [view, setView] = useState<AdminView>(() => viewFromPath(window.location.pathname));
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [lastSynced, setLastSynced] = useState<string>('');
  const [toast, setToast] = useState<string | null>(null);

  // Live store data
  const [stats, setStats] = useState<OwnerStats>({
    totalBookings: 0,
    pendingBookings: 0,
    todayBookings: 0,
    totalOrders: 0,
    pendingOrders: 0,
    servicesRevenueInr: 0,
    ordersRevenueInr: 0,
    estimatedRevenueInr: 0,
  });
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerProfile[]>([]);
  const [services, setServices] = useState<ServiceItem[]>([]);
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [config, setConfig] = useState<SalonConfig | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const [data, custList] = await Promise.all([
        apiFetchOwnerDashboard(),
        apiFetchOwnerCustomers(),
      ]);
      setStats(data.stats);
      setBookings(data.bookings || []);
      setOrders(data.orders || []);
      setCustomers(custList);
      setServices(data.services || []);
      setProducts(data.products || []);
      setConfig(data.salonConfig || null);
      setLastSynced(
        new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'UNAUTHORIZED') {
        setAuthenticated(false);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    document.title = 'Owner Desk | Hassi Herbal Beauty';
    const onPop = () => setView(viewFromPath(window.location.pathname));
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  useEffect(() => {
    let active = true;
    void apiOwnerSession().then((res) => {
      if (!active) return;
      setAuthenticated(res.authenticated);
      setUsingDefaultPin(res.usingDefaultPin);
      setWhatsappConfigured(Boolean(res.whatsappConfigured));
      setAuthChecked(true);
      if (res.authenticated) {
        void loadDashboard();
      }
    });
    return () => {
      active = false;
    };
  }, [loadDashboard]);

  const submitPin = useCallback(
    async (value: string) => {
      if (value.length < 4 || value.length > 6 || loggingIn) return;
      setLoggingIn(true);
      setLoginError('');
      try {
        const res = await apiOwnerLogin(value);
        if (res.ok) {
          setAuthenticated(true);
          setUsingDefaultPin(res.usingDefaultPin);
          setPin('');
          await loadDashboard();
        } else {
          setLoginError(res.error);
          setPin('');
        }
      } finally {
        setLoggingIn(false);
      }
    },
    [loggingIn, loadDashboard],
  );

  // Keyboard support for PIN pad
  useEffect(() => {
    if (authenticated || !authChecked) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) {
        setLoginError('');
        setPin((prev) => (prev.length < 6 ? prev + e.key : prev));
      } else if (e.key === 'Backspace') {
        setPin((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter' && pin.length >= 4) {
        void submitPin(pin);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authenticated, authChecked, pin, submitPin]);

  const goToView = (next: AdminView) => {
    setView(next);
    setSidebarOpen(false);
    const target = next === 'overview' ? '/owner' : `/owner/${next}`;
    if (window.location.pathname !== target) {
      window.history.pushState(null, '', target);
    }
  };

  const handleLogout = async () => {
    await apiOwnerLogout();
    setAuthenticated(false);
    setPin('');
    setLoginError('');
  };

  const handleBookingStatus = async (id: string, status: BookingStatus) => {
    await apiUpdateBookingStatus(id, status);
    showToast(`Appointment ${id} marked ${status}`);
    await loadDashboard();
  };

  const handleOrderStatus = async (id: string, status: OrderStatus) => {
    await apiUpdateOrderStatus(id, status);
    showToast(`Order ${id} marked ${status.replace(/_/g, ' ')}`);
    await loadDashboard();
  };

  const handleSaveService = async (id: string, patch: Partial<ServiceItem>) => {
    await apiUpdateService(id, patch);
    showToast(
      patch.isActive === false
        ? 'Service hidden from public site'
        : patch.isActive === true
          ? 'Service visible again'
          : 'Service updated',
    );
    await loadDashboard();
  };

  const handleAddService = async (payload: {
    title: string;
    category: ServiceCategory;
    subType?: string;
    description?: string;
    skinHairTag?: string;
    priceInr: number;
    originalPriceInr?: number;
    durationMinutes: number;
    isFeatured?: boolean;
  }) => {
    const ok = await apiAddService(payload);
    if (ok) {
      showToast('New service added');
      await loadDashboard();
    } else {
      showToast('Could not add service — check details');
    }
    return ok;
  };

  const handleSaveProduct = async (id: string, patch: Partial<ProductItem>) => {
    await apiUpdateProduct(id, patch);
    showToast(
      patch.isActive === false
        ? 'Product hidden from public shop'
        : patch.isActive === true
          ? 'Product visible again'
          : 'Product updated',
    );
    await loadDashboard();
  };

  const handleAddProduct = async (payload: {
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
  }) => {
    const ok = await apiAddProduct(payload);
    if (ok) {
      showToast('New product added');
      await loadDashboard();
    } else {
      showToast('Could not add product — check details');
    }
    return ok;
  };

  const handleSaveConfig = async (patch: Partial<SalonConfig>) => {
    await apiUpdateConfig(patch);
    showToast('Studio settings & offer saved');
    await loadDashboard();
  };

  if (!authChecked) {
    return (
      <div className="adm-login-page">
        <div className="adm-login-brand">hassi.</div>
      </div>
    );
  }

  if (!authenticated) {
    const digits = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
    return (
      <div className="adm-root adm-login-page">
        <div className="adm-login-card">
          <div className="adm-login-brand">hassi.</div>
          <p className="adm-login-sub">Owner Desk · Enter your 4–6 digit PIN</p>

          <div className="adm-pin-dots" aria-label={`PIN entered: ${pin.length} digits`}>
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <span
                key={idx}
                className={`adm-pin-dot ${idx < pin.length ? 'is-filled' : ''}`}
                style={{ opacity: idx < 4 || idx < pin.length ? 1 : 0.35 }}
              />
            ))}
          </div>

          {loginError ? (
            <p className="adm-pin-error" role="alert">
              {loginError}
            </p>
          ) : (
            <p className="adm-pin-hint">
              {usingDefaultPin ? 'Local dev default PIN: 1234' : 'Enter PIN using keypad or keyboard'}
            </p>
          )}

          <div className="adm-keypad">
            {digits.map((d) => (
              <button
                key={d}
                type="button"
                className="adm-key"
                onClick={() => {
                  setLoginError('');
                  setPin((prev) => (prev.length < 6 ? prev + d : prev));
                }}
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              className="adm-key adm-key--muted"
              onClick={() => {
                setPin('');
                setLoginError('');
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="adm-key"
              onClick={() => {
                setLoginError('');
                setPin((prev) => (prev.length < 6 ? prev + '0' : prev));
              }}
            >
              0
            </button>
            <button
              type="button"
              className="adm-key adm-key--muted"
              aria-label="Backspace"
              onClick={() => setPin((prev) => prev.slice(0, -1))}
            >
              <Delete size={18} />
            </button>
          </div>

          <button
            type="button"
            className="btn-crimson adm-login-submit"
            disabled={pin.length < 4 || loggingIn}
            onClick={() => void submitPin(pin)}
          >
            {loggingIn ? 'Unlocking...' : 'Unlock Owner Desk'}
          </button>

          <button
            type="button"
            className="adm-login-footer"
            style={{ background: 'none', border: 'none', marginInline: 'auto' }}
            onClick={() => navigate('/')}
          >
            <ArrowLeft size={14} /> Back to storefront
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="adm-root">
      {toast && (
        <div className="toast-pill" role="status" aria-live="polite">
          <Check size={14} color="#7fe0b6" />
          {toast}
        </div>
      )}

      {sidebarOpen && (
        <div className="adm-sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
      )}

      <div className="adm-shell">
        <aside className={`adm-sidebar ${sidebarOpen ? 'is-open' : ''}`}>
          <div className="adm-brand-row">
            <div className="adm-brand-lockup">
              <span className="adm-brand-mark">hassi.</span>
              <span className="adm-brand-tag">Owner</span>
            </div>
            <button
              type="button"
              className="adm-btn-sm adm-mobile-toggle"
              aria-label="Close navigation"
              onClick={() => setSidebarOpen(false)}
            >
              <X size={15} />
            </button>
          </div>

          <nav className="adm-nav" aria-label="Owner Desk navigation">
            <button
              type="button"
              className={`adm-nav-item ${view === 'overview' ? 'is-active' : ''}`}
              onClick={() => goToView('overview')}
            >
              <LayoutDashboard size={17} />
              <span>Overview</span>
            </button>
            <button
              type="button"
              className={`adm-nav-item ${view === 'bookings' ? 'is-active' : ''}`}
              onClick={() => goToView('bookings')}
            >
              <Calendar size={17} />
              <span>Appointments</span>
              {stats.pendingBookings > 0 && (
                <span className="adm-nav-badge">{stats.pendingBookings}</span>
              )}
            </button>
            <button
              type="button"
              className={`adm-nav-item ${view === 'orders' ? 'is-active' : ''}`}
              onClick={() => goToView('orders')}
            >
              <Package size={17} />
              <span>Orders</span>
              {stats.pendingOrders > 0 && (
                <span className="adm-nav-badge">{stats.pendingOrders}</span>
              )}
            </button>
            <button
              type="button"
              className={`adm-nav-item ${view === 'customers' ? 'is-active' : ''}`}
              onClick={() => goToView('customers')}
            >
              <Users size={17} />
              <span>Customers</span>
            </button>
            <button
              type="button"
              className={`adm-nav-item ${view === 'services' ? 'is-active' : ''}`}
              onClick={() => goToView('services')}
            >
              <Scissors size={17} />
              <span>Services & Prices</span>
            </button>
            <button
              type="button"
              className={`adm-nav-item ${view === 'products' ? 'is-active' : ''}`}
              onClick={() => goToView('products')}
            >
              <Package size={17} />
              <span>Herbal Shop</span>
            </button>
            <button
              type="button"
              className={`adm-nav-item ${view === 'settings' ? 'is-active' : ''}`}
              onClick={() => goToView('settings')}
            >
              <Settings size={17} />
              <span>Offers & Settings</span>
            </button>
          </nav>

          <div className="adm-sidebar-foot">
            <a href="/" target="_blank" rel="noreferrer" className="adm-nav-item">
              <ExternalLink size={16} />
              <span>View Live Site</span>
            </a>
            <button type="button" className="adm-nav-item" onClick={() => void handleLogout()}>
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        <div className="adm-main-col">
          <header className="adm-topbar">
            <div className="adm-topbar-left">
              <button
                type="button"
                className="adm-btn-sm adm-mobile-toggle"
                aria-label="Open navigation"
                onClick={() => setSidebarOpen(true)}
              >
                <Menu size={16} />
              </button>
              <h1 className="adm-page-title">{VIEW_TITLES[view]}</h1>
            </div>

            <div className="adm-topbar-right">
              {lastSynced && <span className="adm-sync-note">Synced {lastSynced}</span>}
              <button
                type="button"
                className="adm-btn-sm"
                onClick={() => void loadDashboard()}
                disabled={loading}
              >
                <RefreshCw size={13} />
                {loading ? 'Syncing...' : 'Refresh'}
              </button>
            </div>
          </header>

          <main className="adm-content">
            {view === 'overview' && (
              <OverviewView
                stats={stats}
                bookings={bookings}
                orders={orders}
                config={config}
                onNavigate={goToView}
                onBookingStatus={handleBookingStatus}
                onOrderStatus={handleOrderStatus}
              />
            )}
            {view === 'bookings' && (
              <BookingsView bookings={bookings} onUpdateStatus={handleBookingStatus} />
            )}
            {view === 'orders' && (
              <OrdersView orders={orders} onUpdateStatus={handleOrderStatus} />
            )}
            {view === 'customers' && (
              <CustomersView
                customers={customers}
                onUpdateCustomer={async (phone, patch) => {
                  await apiUpdateOwnerCustomer(phone, patch);
                  showToast('Customer profile updated');
                  await loadDashboard();
                }}
              />
            )}
            {view === 'services' && (
              <ServicesView
                services={services}
                onSaveService={handleSaveService}
                onAddService={handleAddService}
              />
            )}
            {view === 'products' && (
              <ProductsView
                products={products}
                onSaveProduct={handleSaveProduct}
                onAddProduct={handleAddProduct}
              />
            )}
            {view === 'settings' && (
              <SettingsView
                config={config}
                usingDefaultPin={usingDefaultPin}
                whatsappConfigured={whatsappConfigured}
                onSaveConfig={handleSaveConfig}
              />
            )}
          </main>
        </div>
      </div>
    </div>
  );
}
