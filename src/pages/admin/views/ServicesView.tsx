import { useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, Star, X } from 'lucide-react';
import type { ServiceCategory, ServiceItem } from '../../../types';
import { formatDuration } from '../../../utils/salonHelpers';

interface ServicesViewProps {
  services: ServiceItem[];
  onSaveService: (id: string, patch: Partial<ServiceItem>) => Promise<void>;
  onAddService: (payload: {
    title: string;
    category: ServiceCategory;
    subType?: string;
    description?: string;
    skinHairTag?: string;
    priceInr: number;
    originalPriceInr?: number;
    durationMinutes: number;
    isFeatured?: boolean;
  }) => Promise<boolean>;
}

const CATEGORIES: Array<{ key: 'all' | ServiceCategory; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'combos', label: 'Combos' },
  { key: 'facials', label: 'Facials' },
  { key: 'brows_wax', label: 'Brows & Wax' },
  { key: 'hair', label: 'Hair' },
  { key: 'bridal', label: 'Bridal' },
];

export function ServicesView({ services, onSaveService, onAddService }: ServicesViewProps) {
  const [catFilter, setCatFilter] = useState<'all' | ServiceCategory>('all');
  const [showHidden, setShowHidden] = useState(true);
  const [query, setQuery] = useState('');
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [drawerMode, setDrawerMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editing, setEditing] = useState<ServiceItem | null>(null);

  // Form state for create / edit drawer
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ServiceCategory>('facials');
  const [subType, setSubType] = useState('Herbal Treatment');
  const [skinHairTag, setSkinHairTag] = useState('All Skin Types');
  const [description, setDescription] = useState('');
  const [priceInr, setPriceInr] = useState('');
  const [originalPriceInr, setOriginalPriceInr] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [isFeatured, setIsFeatured] = useState(false);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return services.filter((s) => {
      if (catFilter !== 'all' && s.category !== catFilter) return false;
      if (!showHidden && s.isActive === false) return false;
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.subType.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q)
      );
    });
  }, [services, catFilter, showHidden, query]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('facials');
    setSubType('Herbal Treatment');
    setSkinHairTag('All Skin Types');
    setDescription('');
    setPriceInr('');
    setOriginalPriceInr('');
    setDurationMinutes('45');
    setIsFeatured(false);
    setDrawerMode('create');
  };

  const openEdit = (svc: ServiceItem) => {
    setEditing(svc);
    setTitle(svc.title);
    setCategory(svc.category);
    setSubType(svc.subType);
    setSkinHairTag(svc.skinHairTag);
    setDescription(svc.description);
    setPriceInr(String(svc.priceInr));
    setOriginalPriceInr(String(svc.originalPriceInr));
    setDurationMinutes(String(svc.durationMinutes));
    setIsFeatured(svc.isFeatured);
    setDrawerMode('edit');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numPrice = Math.round(Number(priceInr));
    if (title.trim().length < 2 || !Number.isFinite(numPrice) || numPrice < 10) return;

    if (drawerMode === 'create') {
      const ok = await onAddService({
        title: title.trim(),
        category,
        subType: subType.trim(),
        skinHairTag: skinHairTag.trim(),
        description: description.trim(),
        priceInr: numPrice,
        originalPriceInr: Number(originalPriceInr) || Math.round(numPrice * 1.2),
        durationMinutes: Number(durationMinutes) || 45,
        isFeatured,
      });
      if (ok) setDrawerMode('closed');
    } else if (drawerMode === 'edit' && editing) {
      await onSaveService(editing.id, {
        title: title.trim(),
        category,
        subType: subType.trim(),
        skinHairTag: skinHairTag.trim(),
        description: description.trim(),
        priceInr: numPrice,
        originalPriceInr: Number(originalPriceInr) || editing.originalPriceInr,
        durationMinutes: Number(durationMinutes) || editing.durationMinutes,
        isFeatured,
      });
      setDrawerMode('closed');
    }
  };

  const saveQuickPrice = async (svc: ServiceItem) => {
    const raw = draftPrices[svc.id];
    const parsed = Math.round(Number(raw));
    if (!Number.isFinite(parsed) || parsed < 10) return;
    await onSaveService(svc.id, { priceInr: parsed });
    setDraftPrices((prev) => {
      const next = { ...prev };
      delete next[svc.id];
      return next;
    });
  };

  return (
    <>
      <div className="adm-toolbar">
        <div className="adm-pills">
          {CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              className={`adm-pill ${catFilter === c.key ? 'is-active' : ''}`}
              onClick={() => setCatFilter(c.key)}
            >
              {c.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`adm-pill ${showHidden ? 'is-active' : ''}`}
            onClick={() => setShowHidden((p) => !p)}
          >
            {showHidden ? 'Showing Hidden' : 'Hidden Excluded'}
          </button>

          <div className="adm-search-wrap">
            <Search size={15} className="adm-search-icon" />
            <input
              className="adm-input adm-search-input"
              placeholder="Search treatments..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button type="button" className="btn-crimson" style={{ padding: '9px 16px', fontSize: '0.82rem' }} onClick={openCreate}>
            <Plus size={14} /> Add Service
          </button>
        </div>
      </div>

      <div className="adm-table-wrap">
        {filtered.length === 0 ? (
          <div className="adm-empty">No services match your current filter.</div>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Treatment</th>
                <th>Category</th>
                <th>Duration</th>
                <th>Price (₹)</th>
                <th>Visibility</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const dirty = draftPrices[s.id] !== undefined && draftPrices[s.id] !== String(s.priceInr);
                const hidden = s.isActive === false;
                return (
                  <tr key={s.id} className={hidden ? 'is-hidden-row' : undefined}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600 }}>
                        {s.title}
                        {s.isFeatured && <Star size={13} fill="#a9112c" color="#a9112c" />}
                      </div>
                      <div className="adm-muted">{s.subType} · {s.skinHairTag}</div>
                    </td>
                    <td style={{ textTransform: 'capitalize' }}>{s.category.replace('_', ' ')}</td>
                    <td>{formatDuration(s.durationMinutes)}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          className="adm-input adm-input--compact"
                          value={draftPrices[s.id] ?? String(s.priceInr)}
                          onChange={(e) =>
                            setDraftPrices((prev) => ({ ...prev, [s.id]: e.target.value }))
                          }
                          aria-label={`Price for ${s.title}`}
                        />
                        {dirty && (
                          <button
                            type="button"
                            className="adm-btn-sm adm-btn-sm--crimson"
                            onClick={() => void saveQuickPrice(s)}
                          >
                            Save
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <span
                        className={`adm-status-pill ${
                          hidden ? 'adm-status-pill--cancelled' : 'adm-status-pill--completed'
                        }`}
                      >
                        {hidden ? 'Hidden' : 'Visible'}
                      </span>
                    </td>
                    <td>
                      <div className="adm-row-actions">
                        <button type="button" className="adm-btn-sm" onClick={() => openEdit(s)}>
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className={`adm-btn-sm ${hidden ? '' : 'adm-btn-sm--danger'}`}
                          onClick={() => void onSaveService(s.id, { isActive: hidden })}
                        >
                          {hidden ? (
                            <>
                              <Eye size={12} /> Show
                            </>
                          ) : (
                            <>
                              <EyeOff size={12} /> Hide
                            </>
                          )}
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {drawerMode !== 'closed' && (
        <div className="adm-drawer-backdrop" onClick={() => setDrawerMode('closed')}>
          <form className="adm-drawer" onClick={(e) => e.stopPropagation()} onSubmit={handleSubmit}>
            <div className="adm-drawer-head">
              <h3 className="adm-card-title">
                {drawerMode === 'create' ? 'Add New Service' : `Edit ${editing?.title}`}
              </h3>
              <button
                type="button"
                className="adm-btn-sm"
                aria-label="Close drawer"
                onClick={() => setDrawerMode('closed')}
              >
                <X size={16} />
              </button>
            </div>
            <div className="adm-drawer-body">
              <div>
                <label className="adm-label">Service Title</label>
                <input
                  className="adm-input"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Papaya Glow Facial"
                />
              </div>

              <div className="adm-form-grid">
                <div>
                  <label className="adm-label">Category</label>
                  <select
                    className="adm-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                  >
                    <option value="combos">Combos</option>
                    <option value="facials">Facials</option>
                    <option value="brows_wax">Brows & Wax</option>
                    <option value="hair">Hair</option>
                    <option value="bridal">Bridal</option>
                  </select>
                </div>
                <div>
                  <label className="adm-label">Duration (mins)</label>
                  <input
                    type="number"
                    min={5}
                    max={360}
                    className="adm-input"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </div>
              </div>

              <div className="adm-form-grid">
                <div>
                  <label className="adm-label">Price (₹)</label>
                  <input
                    type="number"
                    min={10}
                    required
                    className="adm-input"
                    value={priceInr}
                    onChange={(e) => setPriceInr(e.target.value)}
                  />
                </div>
                <div>
                  <label className="adm-label">Original / MRP (₹)</label>
                  <input
                    type="number"
                    min={10}
                    className="adm-input"
                    value={originalPriceInr}
                    onChange={(e) => setOriginalPriceInr(e.target.value)}
                  />
                </div>
              </div>

              <div className="adm-form-grid">
                <div>
                  <label className="adm-label">Sub-Type</label>
                  <input
                    className="adm-input"
                    value={subType}
                    onChange={(e) => setSubType(e.target.value)}
                  />
                </div>
                <div>
                  <label className="adm-label">Skin / Hair Tag</label>
                  <input
                    className="adm-input"
                    value={skinHairTag}
                    onChange={(e) => setSkinHairTag(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="adm-label">Description</label>
                <textarea
                  rows={3}
                  className="adm-textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.86rem' }}>
                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) => setIsFeatured(e.target.checked)}
                />
                Feature this service on the homepage
              </label>
            </div>
            <div className="adm-drawer-foot">
              <button
                type="button"
                className="adm-btn-sm"
                onClick={() => setDrawerMode('closed')}
              >
                Cancel
              </button>
              <button type="submit" className="btn-crimson" style={{ padding: '10px 20px', fontSize: '0.86rem' }}>
                {drawerMode === 'create' ? 'Create Service' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
