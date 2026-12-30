import { useEffect, useState, type FormEvent } from 'react';
import { MessageCircle, ShieldAlert, Sparkles } from 'lucide-react';
import type { SalonConfig } from '../../../types';

interface SettingsViewProps {
  config: SalonConfig | null;
  usingDefaultPin: boolean;
  whatsappConfigured: boolean;
  onSaveConfig: (patch: Partial<SalonConfig>) => Promise<void>;
}

export function SettingsView({
  config,
  usingDefaultPin,
  whatsappConfigured,
  onSaveConfig,
}: SettingsViewProps) {
  const [form, setForm] = useState({
    salonName: '',
    offerHeadline: '',
    offerCode: '',
    pickupPerkText: '',
    hoursDisplay: '',
    addressLine: '',
    phoneDisplay: '',
    whatsappNumber: '',
    serviceAreas: '',
    founderNote: '',
  });
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!config) return;
    setForm({
      salonName: config.salonName || '',
      offerHeadline: config.offerHeadline || '',
      offerCode: config.offerCode || '',
      pickupPerkText: config.pickupPerkText || '',
      hoursDisplay: config.hoursDisplay || '',
      addressLine: config.addressLine || '',
      phoneDisplay: config.phoneDisplay || '',
      whatsappNumber: config.whatsappNumber || '',
      serviceAreas: config.serviceAreas || '',
      founderNote: config.founderNote || '',
    });
    setDirty(false);
  }, [config]);

  const update = (key: keyof typeof form, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setDirty(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveConfig(form);
      setDirty(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {usingDefaultPin && (
        <div
          className="adm-card"
          style={{
            background: 'var(--warn-soft)',
            borderColor: 'rgba(140, 82, 0, 0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            padding: '14px 18px',
          }}
        >
          <ShieldAlert size={18} color="#8c5200" style={{ flexShrink: 0 }} />
          <div style={{ fontSize: '0.84rem', color: '#6b3e00' }}>
            You are using the default local PIN (<strong>1234</strong>). Set the{' '}
            <code>OWNER_PIN</code> environment variable before deploying publicly.
          </div>
        </div>
      )}

      <div
        className="adm-card"
        style={{
          background: whatsappConfigured ? 'var(--success-soft)' : '#fafafa',
          borderColor: whatsappConfigured ? 'rgba(14, 111, 76, 0.25)' : 'var(--border-soft)',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          padding: '14px 18px',
        }}
      >
        <MessageCircle size={18} color={whatsappConfigured ? '#0e6f4c' : '#5c5c62'} style={{ flexShrink: 0 }} />
        <div style={{ fontSize: '0.84rem', color: whatsappConfigured ? '#0a5237' : 'var(--ink-secondary)' }}>
          <strong>Automated WhatsApp Alerts (Cloud API):</strong>{' '}
          {whatsappConfigured ? (
            'Active — every new booking & order triggers an instant background WhatsApp alert.'
          ) : (
            <>
              Not configured yet. Set <code>WHATSAPP_TOKEN</code> and{' '}
              <code>WHATSAPP_PHONE_NUMBER_ID</code> in your server environment (see{' '}
              <code>.env.example</code>). Click-to-chat <code>wa.me</code> slips remain active.
            </>
          )}
        </div>
      </div>

      {/* Live Preview */}
      <div className="adm-offer-preview">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <Sparkles size={15} />
          <span>{form.offerHeadline || 'Offer headline preview'}</span>
          <span
            style={{
              border: '1px dashed rgba(255,255,255,0.75)',
              borderRadius: 999,
              padding: '2px 10px',
              fontSize: '0.72rem',
              fontWeight: 700,
            }}
          >
            {(form.offerCode || 'CODE').toUpperCase()}
          </span>
        </div>
        <span style={{ opacity: 0.9, fontSize: '0.75rem' }}>{form.hoursDisplay}</span>
      </div>

      <div className="adm-two-col">
        <div className="adm-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="adm-card-title">Promotional Banner & Perks</h2>

          <div>
            <label className="adm-label">Top Strip Headline</label>
            <input
              className="adm-input"
              value={form.offerHeadline}
              onChange={(e) => update('offerHeadline', e.target.value)}
            />
          </div>

          <div>
            <label className="adm-label">Coupon Code</label>
            <input
              className="adm-input"
              value={form.offerCode}
              onChange={(e) => update('offerCode', e.target.value.toUpperCase())}
            />
          </div>

          <div>
            <label className="adm-label">In-Salon Pickup Perk Text</label>
            <textarea
              rows={3}
              className="adm-textarea"
              value={form.pickupPerkText}
              onChange={(e) => update('pickupPerkText', e.target.value)}
            />
          </div>
        </div>

        <div className="adm-card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 className="adm-card-title">Studio Details</h2>

          <div className="adm-form-grid">
            <div>
              <label className="adm-label">Salon Name</label>
              <input
                className="adm-input"
                value={form.salonName}
                onChange={(e) => update('salonName', e.target.value)}
              />
            </div>
            <div>
              <label className="adm-label">Hours Display</label>
              <input
                className="adm-input"
                value={form.hoursDisplay}
                onChange={(e) => update('hoursDisplay', e.target.value)}
              />
            </div>
          </div>

          <div className="adm-form-grid">
            <div>
              <label className="adm-label">Phone Display</label>
              <input
                className="adm-input"
                value={form.phoneDisplay}
                onChange={(e) => update('phoneDisplay', e.target.value)}
              />
            </div>
            <div>
              <label className="adm-label">WhatsApp Number (digits)</label>
              <input
                className="adm-input"
                value={form.whatsappNumber}
                onChange={(e) => update('whatsappNumber', e.target.value.replace(/\D/g, ''))}
              />
            </div>
          </div>

          <div>
            <label className="adm-label">Address Line</label>
            <input
              className="adm-input"
              value={form.addressLine}
              onChange={(e) => update('addressLine', e.target.value)}
            />
          </div>

          <div>
            <label className="adm-label">Service Areas</label>
            <input
              className="adm-input"
              value={form.serviceAreas}
              onChange={(e) => update('serviceAreas', e.target.value)}
            />
          </div>

          <div>
            <label className="adm-label">Founder Note</label>
            <textarea
              rows={2}
              className="adm-textarea"
              value={form.founderNote}
              onChange={(e) => update('founderNote', e.target.value)}
            />
          </div>
        </div>
      </div>

      {dirty && (
        <div className="adm-sticky-save">
          <span>You have unsaved studio changes</span>
          <button
            type="submit"
            disabled={saving}
            className="btn-crimson"
            style={{ padding: '9px 18px', fontSize: '0.82rem' }}
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      )}
    </form>
  );
}
