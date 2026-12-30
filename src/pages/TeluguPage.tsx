import { ArrowRight, Check, Globe, Plus } from 'lucide-react';
import type { SalonConfig, ServiceItem } from '../types';
import { formatDuration, formatInr } from '../utils/salonHelpers';

interface TeluguPageProps {
  route: '/te' | '/te/bridal' | '/te/services';
  config: SalonConfig;
  services: ServiceItem[];
  selectedServiceIds: string[];
  onToggleService: (service: ServiceItem) => void;
  onOpenBooking: () => void;
}

const ENGLISH_MIRROR: Record<'/te' | '/te/bridal' | '/te/services', string> = {
  '/te': '/',
  '/te/bridal': '/bridal-makeup-tanuku',
  '/te/services': '/services',
};

export function TeluguPage({
  route,
  config,
  services,
  selectedServiceIds,
  onToggleService,
  onOpenBooking,
}: TeluguPageProps) {
  const activeServices = services.filter((s) => s.isActive !== false);
  const shownServices =
    route === '/te/bridal'
      ? activeServices.filter((s) => s.category === 'bridal')
      : route === '/te/services'
        ? activeServices
        : activeServices.filter((s) => s.isFeatured || s.category === 'combos').slice(0, 8);

  const heading =
    route === '/te/bridal'
      ? 'తెలుగు ముహూర్తం బ్రైడల్ హెచ్‌డి మేకప్ — తణుకు'
      : route === '/te/services'
        ? 'హస్సి హెర్బల్ బ్యూటీ ధరల పట్టిక — తణుకు'
        : 'హస్సి హెర్బల్ బ్యూటీ — తణుకు మహిళల హెర్బల్ సెలూన్';

  const intro =
    route === '/te/bridal'
      ? 'మా సిగ్నేచర్ తెలుగు ముహూర్తం బ్రైడల్ హెచ్‌డి ప్యాకేజీ (₹8,999) లో ఉచిత బ్రైడల్ ట్రయల్, కంజీవరం పట్టు చీర డ్రేపింగ్, ఫ్రెష్ మల్లెపూల పూల జడ సెట్టింగ్ మరియు వాటర్‌ప్రూఫ్ హెచ్‌డి మేకప్ ఉంటాయి. తెల్లవారుజామున 3–5 గంటల ముహూర్తాలకు తణుకు, అత్తిలి, పెరవలి, తాడేపల్లిగూడెం ప్రాంతాలకు అందుబాటులో ఉన్నాము.'
      : route === '/te/services'
        ? 'తణుకులో పూర్తిగా పారదర్శకమైన ధరలు: ఐబ్రో థ్రెడింగ్ ₹40, అప్పర్ లిప్ ₹30, హెర్బల్ ఫేషియల్స్ ₹249 నుండి ప్రారంభం. ప్రతి ట్రీట్‌మెంట్ 100% మహిళల ప్రైవేట్ స్టూడియోలో నిర్వహించబడుతుంది.'
        : 'వెంకటరాయపురం, తణుకు (534211) లో 100% మహిళల హెర్బల్ బ్యూటీ సెలూన్. కెమికల్స్ లేకుండా హెర్బల్ ఫేషియల్స్, ఐబ్రో థ్రెడింగ్, హెయిర్ స్పా, తెలుగు బ్రైడల్ మేకప్ మరియు సహజ హెర్బల్ ప్రొడక్ట్స్ అందుబాటులో ఉన్నాయి.';

  return (
    <div className="section-block" lang="te-IN">
      <div className="grid-12" style={{ rowGap: 24 }}>
        <div
          className="span-12"
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 10,
          }}
        >
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <a href="/te" className={route === '/te' ? 'btn-obsidian' : 'btn-outline'} style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
              హోమ్
            </a>
            <a href="/te/bridal" className={route === '/te/bridal' ? 'btn-obsidian' : 'btn-outline'} style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
              బ్రైడల్ మేకప్
            </a>
            <a href="/te/services" className={route === '/te/services' ? 'btn-obsidian' : 'btn-outline'} style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
              ధరల పట్టిక
            </a>
          </div>
          <a href={ENGLISH_MIRROR[route]} className="btn-outline" style={{ padding: '8px 14px', fontSize: '0.82rem' }}>
            <Globe size={14} /> English Version
          </a>
        </div>

        <section
          className="span-12"
          style={{
            background: 'var(--bg-bento)',
            borderRadius: 'var(--radius-bento)',
            padding: 'clamp(26px, 4vw, 44px)',
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          <span className="pill-tag pill-tag--soft" style={{ alignSelf: 'flex-start' }}>
            తణుకు • 100% మహిళల సెలూన్
          </span>
          <h1 className="h1-hero" style={{ fontSize: 'clamp(1.7rem, 3.2vw, 2.7rem)' }}>{heading}</h1>
          <p style={{ margin: 0, maxWidth: 820, fontSize: '1rem', lineHeight: 1.7, color: 'var(--ink-secondary)' }}>
            {intro}
          </p>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'center' }}>
            <button type="button" className="btn-crimson" onClick={onOpenBooking}>
              స్లాట్ బుక్ చేయండి
              <span className="btn-arrow">
                <ArrowRight size={15} />
              </span>
            </button>
            <span style={{ fontSize: '0.88rem', color: 'var(--ink-muted)' }}>
              ఫోన్ / వాట్సాప్: <strong>{config.phoneDisplay}</strong> · సమయం: {config.hoursDisplay}
            </span>
          </div>
        </section>

        <section className="span-12">
          <h2 className="h2-section" style={{ fontSize: 'clamp(1.3rem, 2vw, 1.8rem)', marginBottom: 14 }}>
            {route === '/te/bridal' ? 'బ్రైడల్ ప్యాకేజీలు' : 'సేవలు & ధరలు (INR)'}
          </h2>
          <div style={{ overflowX: 'auto', borderRadius: 20, border: '1px solid var(--border-soft)', background: '#ffffff' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.9rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-bento)', textAlign: 'left' }}>
                  <th style={{ padding: '12px 16px' }}>సేవ (Service)</th>
                  <th style={{ padding: '12px 16px' }}>సమయం</th>
                  <th style={{ padding: '12px 16px' }}>ధర</th>
                  <th style={{ padding: '12px 16px' }}>బుక్</th>
                </tr>
              </thead>
              <tbody>
                {shownServices.map((svc) => {
                  const selected = selectedServiceIds.includes(svc.id);
                  return (
                    <tr key={svc.id} style={{ borderTop: '1px solid var(--border-soft)' }}>
                      <td style={{ padding: '13px 16px' }}>
                        <div style={{ fontWeight: 600 }}>{svc.title}</div>
                        <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>{svc.subType}</div>
                      </td>
                      <td style={{ padding: '13px 16px', whiteSpace: 'nowrap' }}>{formatDuration(svc.durationMinutes)}</td>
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
                              <Check size={13} /> యాడ్ అయింది
                            </>
                          ) : (
                            <>
                              <Plus size={13} /> యాడ్ చేయండి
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
            background: 'var(--crimson-soft)',
            border: '1px solid var(--crimson-border)',
            borderRadius: 20,
            padding: 20,
            fontSize: '0.92rem',
            lineHeight: 1.6,
          }}
        >
          <strong>ఉచిత ఐబ్రో థ్రెడింగ్ ఆఫర్:</strong> హెర్బల్ షాప్‌లో ఆన్‌లైన్ ఆర్డర్ చేసి{' '}
          <strong>In-Salon Pickup (Tanuku)</strong> ఎంచుకుంటే డెలివరీ చార్జీ ₹0 మరియు{' '}
          <strong>₹40 విలువైన ఐబ్రో థ్రెడింగ్ ఉచితం!</strong>
        </section>
      </div>
    </div>
  );
}
