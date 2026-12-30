import { ArrowRight, Check, Clock, MapPin, Plus, ShieldCheck } from 'lucide-react';
import { AREA_PAGES, type AreaPageConfig } from '../data/areaPages';
import { SERVICE_LANDING_PAGES } from '../data/landingPages';
import type { SalonConfig, ServiceItem } from '../types';
import { formatDuration, formatInr } from '../utils/salonHelpers';

interface AreaLandingPageProps {
  area: AreaPageConfig;
  config: SalonConfig;
  services: ServiceItem[];
  selectedServiceIds: string[];
  onToggleService: (service: ServiceItem) => void;
  onOpenBooking: () => void;
}

export function AreaLandingPage({
  area,
  config,
  services,
  selectedServiceIds,
  onToggleService,
  onOpenBooking,
}: AreaLandingPageProps) {
  const featuredServices = services
    .filter((s) => s.isActive !== false && (s.isFeatured || s.category === 'combos' || s.category === 'bridal'))
    .slice(0, 8);

  return (
    <div className="section-block">
      <div className="grid-12" style={{ rowGap: 26 }}>
        <nav aria-label="Breadcrumb" className="span-12" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          <a href="/" style={{ textDecoration: 'underline' }}>Home</a>
          <span style={{ marginInline: 8 }}>/</span>
          <span>Service Areas</span>
          <span style={{ marginInline: 8 }}>/</span>
          <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{area.areaName}</span>
        </nav>

        <section
          className="span-12"
          style={{
            background: 'var(--bg-bento)',
            borderRadius: 'var(--radius-bento)',
            padding: 'clamp(26px, 4vw, 48px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
            <span className="pill-tag pill-tag--soft">
              <MapPin size={12} /> {area.areaName} → Tanuku
            </span>
            <span className="pill-tag pill-tag--neutral">
              {area.distanceLabel} · {area.travelTimeLabel}
            </span>
          </div>
          <h1 className="h1-hero" style={{ maxWidth: 820 }}>{area.h1}</h1>

          <div
            style={{
              background: '#ffffff',
              borderRadius: 18,
              padding: '16px 18px',
              border: '1px solid var(--border-soft)',
              maxWidth: 820,
            }}
          >
            <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '0.96rem', margin: '0 0 6px', color: 'var(--crimson)' }}>
              {area.answerQuestion}
            </h2>
            <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
              {area.answerCapsule}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn-crimson" onClick={onOpenBooking}>
              Reserve Slot / Bridal Date
              <span className="btn-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
            <a href="/services" className="btn-outline">Full Price Catalogue</a>
          </div>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--ink-muted)' }}>{area.landmarksNote}</p>
        </section>

        {area.highlights.map((h) => (
          <div
            key={h.title}
            className="span-4"
            style={{
              background: '#ffffff',
              border: '1px solid var(--border-soft)',
              borderRadius: 20,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <ShieldCheck size={16} color="var(--crimson)" />
              <h3 className="h3-card" style={{ fontSize: '1.02rem' }}>{h.title}</h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>{h.detail}</p>
          </div>
        ))}

        <section className="span-12">
          <h2 className="h2-section" style={{ fontSize: 'clamp(1.35rem, 2.2vw, 1.9rem)', marginBottom: 14 }}>
            Popular Treatments &amp; Packages for {area.areaName} Clients
          </h2>
          <div style={{ overflowX: 'auto', borderRadius: 20, border: '1px solid var(--border-soft)', background: '#ffffff' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-bento)', textAlign: 'left' }}>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Treatment</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Duration</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Price</th>
                  <th style={{ padding: '12px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Book</th>
                </tr>
              </thead>
              <tbody>
                {featuredServices.map((svc) => {
                  const selected = selectedServiceIds.includes(svc.id);
                  return (
                    <tr key={svc.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                      <td style={{ padding: '13px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{svc.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{svc.subType}</div>
                      </td>
                      <td style={{ padding: '13px 16px', whiteSpace: 'nowrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={13} /> {formatDuration(svc.durationMinutes)}
                        </span>
                      </td>
                      <td style={{ padding: '13px 16px', whiteSpace: 'nowrap' }}>
                        <strong className="price-tabular">{formatInr(svc.priceInr)}</strong>
                      </td>
                      <td style={{ padding: '13px 16px', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          className={selected ? 'btn-obsidian' : 'btn-outline'}
                          style={{ padding: '8px 14px', fontSize: '0.8rem' }}
                          onClick={() => onToggleService(svc)}
                        >
                          {selected ? (
                            <>
                              <Check size={13} /> Added
                            </>
                          ) : (
                            <>
                              <Plus size={13} /> Add
                            </>
                          )}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section
          className="span-12"
          style={{
            background: 'var(--bg-bento)',
            borderRadius: 22,
            padding: 20,
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ fontSize: '0.86rem', color: 'var(--ink-secondary)' }}>
            <strong>Studio:</strong> {config.addressLine} · {config.hoursDisplay}
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {AREA_PAGES.filter((a) => a.slug !== area.slug).map((a) => (
              <a key={a.slug} href={a.slug} className="btn-outline" style={{ padding: '8px 13px', fontSize: '0.8rem' }}>
                {a.areaName}
              </a>
            ))}
            {SERVICE_LANDING_PAGES.slice(0, 2).map((lp) => (
              <a key={lp.slug} href={lp.slug} className="btn-outline" style={{ padding: '8px 13px', fontSize: '0.8rem' }}>
                {lp.navLabel}
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
