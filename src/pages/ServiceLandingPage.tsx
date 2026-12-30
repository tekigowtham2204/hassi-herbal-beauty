import { ArrowRight, Check, Clock, Plus, ShieldCheck } from 'lucide-react';
import { SERVICE_LANDING_PAGES, type LandingPageConfig } from '../data/landingPages';
import type { FaqItem, SalonConfig, ServiceItem } from '../types';
import { formatDuration, formatInr } from '../utils/salonHelpers';

interface ServiceLandingPageProps {
  page: LandingPageConfig;
  config: SalonConfig;
  services: ServiceItem[];
  faqs: FaqItem[];
  selectedServiceIds: string[];
  onToggleService: (service: ServiceItem) => void;
  onOpenBooking: () => void;
}

export function ServiceLandingPage({
  page,
  config,
  services,
  faqs,
  selectedServiceIds,
  onToggleService,
  onOpenBooking,
}: ServiceLandingPageProps) {
  const categoryServices = services.filter(
    (s) => s.isActive !== false && s.category === page.category,
  );
  const relatedFaqs = faqs.filter((f) => page.faqIds.includes(f.id));
  const updatedLabel = config.updatedAt
    ? new Date(config.updatedAt).toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      })
    : 'Live pricing';

  return (
    <div className="section-block">
      <div className="grid-12" style={{ rowGap: 28 }}>
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="span-12" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
          <a href="/" style={{ textDecoration: 'underline' }}>Home</a>
          <span style={{ marginInline: 8 }}>/</span>
          <a href="/services" style={{ textDecoration: 'underline' }}>Services</a>
          <span style={{ marginInline: 8 }}>/</span>
          <span style={{ color: 'var(--ink)', fontWeight: 500 }}>{page.navLabel}</span>
        </nav>

        {/* Hero Split */}
        <section
          className="span-7"
          style={{
            background: 'var(--bg-bento)',
            borderRadius: 'var(--radius-bento)',
            padding: 'clamp(24px, 3.5vw, 44px)',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            gap: 18,
          }}
        >
          <span className="pill-tag pill-tag--soft" style={{ alignSelf: 'flex-start' }}>
            {page.eyebrow}
          </span>
          <h1 className="h1-hero">{page.h1}</h1>

          {/* AEO Direct Answer Capsule */}
          <div
            style={{
              background: '#ffffff',
              borderRadius: 18,
              padding: '16px 18px',
              border: '1px solid var(--border-soft)',
            }}
          >
            <h2
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: '0.96rem',
                fontWeight: 600,
                margin: '0 0 6px',
                color: 'var(--crimson)',
              }}
            >
              {page.answerQuestion}
            </h2>
            <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.6, color: 'var(--ink-secondary)' }}>
              {page.answerCapsule}
            </p>
          </div>

          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn-crimson" onClick={onOpenBooking}>
              Book Your Slot
              <span className="btn-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
            <a href="/services" className="btn-outline">
              Full Price Menu
            </a>
            <span style={{ fontSize: '0.76rem', color: 'var(--ink-subtle)' }}>
              Prices updated: {updatedLabel}
            </span>
          </div>
        </section>

        <div className="span-5 parallax-frame" style={{ minHeight: 360 }}>
          <img
            src={page.heroImage}
            alt={page.heroAlt}
            fetchPriority="high"
            loading="eager"
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: 'center 20%',
            }}
          />
        </div>

        {/* Highlights Row */}
        {page.highlights.map((item) => (
          <div
            key={item.title}
            className="span-4"
            style={{
              background: 'var(--bg-surface-soft)',
              border: '1px solid var(--border-soft)',
              borderRadius: 20,
              padding: 20,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
              <ShieldCheck size={16} color="var(--crimson)" />
              <h3 className="h3-card" style={{ fontSize: '1.05rem' }}>{item.title}</h3>
            </div>
            <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)' }}>{item.detail}</p>
          </div>
        ))}

        {/* Machine-Scannable HTML Price & Duration Comparison Table */}
        <section className="span-12">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 14, flexWrap: 'wrap', gap: 10 }}>
            <h2 className="h2-section" style={{ fontSize: 'clamp(1.4rem, 2.2vw, 2rem)' }}>
              {page.navLabel} Price &amp; Duration Table — Tanuku
            </h2>
            <span style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {categoryServices.length} active treatment(s) · 100% ladies-only
            </span>
          </div>

          <div
            style={{
              overflowX: 'auto',
              borderRadius: 20,
              border: '1px solid var(--border-soft)',
              background: '#ffffff',
            }}
          >
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-bento)', textAlign: 'left' }}>
                  <th style={{ padding: '13px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Treatment</th>
                  <th style={{ padding: '13px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Best For</th>
                  <th style={{ padding: '13px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Duration</th>
                  <th style={{ padding: '13px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Price</th>
                  <th style={{ padding: '13px 16px', fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--ink-muted)' }}>Book</th>
                </tr>
              </thead>
              <tbody>
                {categoryServices.map((svc) => {
                  const selected = selectedServiceIds.includes(svc.id);
                  return (
                    <tr key={svc.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                      <td style={{ padding: '14px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{svc.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>{svc.description}</div>
                      </td>
                      <td style={{ padding: '14px 16px', color: 'var(--ink-secondary)', whiteSpace: 'nowrap' }}>
                        {svc.skinHairTag}
                      </td>
                      <td style={{ padding: '14px 16px', whiteSpace: 'nowrap', color: 'var(--ink-secondary)' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Clock size={13} /> {formatDuration(svc.durationMinutes)}
                        </span>
                      </td>
                      <td style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>
                        <strong className="price-tabular">{formatInr(svc.priceInr)}</strong>
                        {svc.originalPriceInr > svc.priceInr && (
                          <span style={{ fontSize: '0.78rem', color: 'var(--ink-subtle)', textDecoration: 'line-through', marginLeft: 6 }}>
                            {formatInr(svc.originalPriceInr)}
                          </span>
                        )}
                      </td>
                      <td style={{ padding: '14px 16px', whiteSpace: 'nowrap' }}>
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

        {/* Optional Bridal 3-Visit Timeline */}
        {page.processSteps && (
          <section className="span-12">
            <h2 className="h2-section" style={{ fontSize: 'clamp(1.35rem, 2vw, 1.85rem)', marginBottom: 14 }}>
              3-Visit Telugu Pre-Bridal Preparation Timeline
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
              {page.processSteps.map((s) => (
                <div
                  key={s.step}
                  style={{
                    background: 'var(--bg-bento)',
                    borderRadius: 20,
                    padding: 20,
                  }}
                >
                  <div style={{ fontWeight: 700, color: 'var(--crimson)', fontSize: '0.84rem', marginBottom: 6 }}>
                    {s.step}
                  </div>
                  <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-secondary)' }}>{s.detail}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Related FAQs */}
        {relatedFaqs.length > 0 && (
          <section className="span-12">
            <h2 className="h2-section" style={{ fontSize: 'clamp(1.35rem, 2vw, 1.85rem)', marginBottom: 14 }}>
              Common Questions About {page.navLabel}
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: 16 }}>
              {relatedFaqs.map((faq) => (
                <article
                  key={faq.id}
                  style={{
                    background: '#ffffff',
                    border: '1px solid var(--border-soft)',
                    borderRadius: 18,
                    padding: 18,
                  }}
                >
                  <h3 style={{ fontSize: '0.96rem', fontWeight: 600, margin: '0 0 8px' }}>
                    {faq.question}
                  </h3>
                  <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--ink-muted)', lineHeight: 1.55 }}>
                    {faq.answer}
                  </p>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Cross-Links to Other Landing Pages */}
        <section
          className="span-12"
          style={{
            background: 'var(--bg-bento)',
            borderRadius: 22,
            padding: 22,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 14,
          }}
        >
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.98rem' }}>Explore More Services in Tanuku</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
              {config.addressLine} · Open {config.hoursDisplay}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {SERVICE_LANDING_PAGES.filter((lp) => lp.slug !== page.slug).map((lp) => (
              <a key={lp.slug} href={lp.slug} className="btn-outline" style={{ padding: '9px 14px', fontSize: '0.82rem' }}>
                {lp.navLabel}
              </a>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
