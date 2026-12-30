import { useMemo, useState, type FormEvent } from 'react';
import { Eye, EyeOff, Pencil, Plus, Search, X } from 'lucide-react';
import type { ProductCategory, ProductItem } from '../../../types';

interface ProductsViewProps {
  products: ProductItem[];
  onSaveProduct: (id: string, patch: Partial<ProductItem>) => Promise<void>;
  onAddProduct: (payload: {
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
  }) => Promise<boolean>;
}

const CATEGORIES: Array<'All' | ProductCategory> = ['All', 'Skincare', 'Haircare', 'Bridal Kit'];

const IMAGE_PRESETS = [
  { label: 'Herbal Jar', url: '/images/product-jar.jpg' },
  { label: 'Herbal Oil', url: '/images/product-oil.jpg' },
];

export function ProductsView({ products, onSaveProduct, onAddProduct }: ProductsViewProps) {
  const [catFilter, setCatFilter] = useState<'All' | ProductCategory>('All');
  const [showHidden, setShowHidden] = useState(true);
  const [query, setQuery] = useState('');
  const [draftPrices, setDraftPrices] = useState<Record<string, string>>({});
  const [drawerMode, setDrawerMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editing, setEditing] = useState<ProductItem | null>(null);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<ProductCategory>('Skincare');
  const [tagline, setTagline] = useState('');
  const [description, setDescription] = useState('');
  const [ingredients, setIngredients] = useState('');
  const [volumeLabel, setVolumeLabel] = useState('100 g');
  const [priceInr, setPriceInr] = useState('');
  const [mrpInr, setMrpInr] = useState('');
  const [badge, setBadge] = useState('New Launch');
  const [imageUrl, setImageUrl] = useState('/images/product-jar.jpg');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'All' && p.category !== catFilter) return false;
      if (!showHidden && p.isActive === false) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.ingredients.toLowerCase().includes(q)
      );
    });
  }, [products, catFilter, showHidden, query]);

  const openCreate = () => {
    setEditing(null);
    setName('');
    setCategory('Skincare');
    setTagline('');
    setDescription('');
    setIngredients('');
    setVolumeLabel('100 g');
    setPriceInr('');
    setMrpInr('');
    setBadge('New Launch');
    setImageUrl('/images/product-jar.jpg');
    setDrawerMode('create');
  };

  const openEdit = (p: ProductItem) => {
    setEditing(p);
    setName(p.name);
    setCategory(p.category);
    setTagline(p.tagline);
    setDescription(p.description);
    setIngredients(p.ingredients);
    setVolumeLabel(p.volumeLabel);
    setPriceInr(String(p.priceInr));
    setMrpInr(String(p.mrpInr));
    setBadge(p.badge);
    setImageUrl(p.imageUrl);
    setDrawerMode('edit');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const numPrice = Math.round(Number(priceInr));
    if (name.trim().length < 2 || !Number.isFinite(numPrice) || numPrice < 20) return;

    if (drawerMode === 'create') {
      const ok = await onAddProduct({
        name: name.trim(),
        category,
        tagline: tagline.trim(),
        description: description.trim(),
        ingredients: ingredients.trim(),
        volumeLabel: volumeLabel.trim(),
        priceInr: numPrice,
        mrpInr: Number(mrpInr) || Math.round(numPrice * 1.25),
        badge: badge.trim(),
        imageUrl,
      });
      if (ok) setDrawerMode('closed');
    } else if (drawerMode === 'edit' && editing) {
      await onSaveProduct(editing.id, {
        name: name.trim(),
        category,
        tagline: tagline.trim(),
        description: description.trim(),
        ingredients: ingredients.trim(),
        volumeLabel: volumeLabel.trim(),
        priceInr: numPrice,
        mrpInr: Number(mrpInr) || editing.mrpInr,
        badge: badge.trim(),
        imageUrl,
      });
      setDrawerMode('closed');
    }
  };

  const saveQuickPrice = async (p: ProductItem) => {
    const parsed = Math.round(Number(draftPrices[p.id]));
    if (!Number.isFinite(parsed) || parsed < 20) return;
    await onSaveProduct(p.id, { priceInr: parsed });
    setDraftPrices((prev) => {
      const next = { ...prev };
      delete next[p.id];
      return next;
    });
  };

  return (
    <>
      <div className="adm-toolbar">
        <div className="adm-pills">
          {CATEGORIES.map((c) => (
            <button
              key={c}
              type="button"
              className={`adm-pill ${catFilter === c ? 'is-active' : ''}`}
              onClick={() => setCatFilter(c)}
            >
              {c}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <button
            type="button"
            className={`adm-pill ${showHidden ? 'is-active' : ''}`}
            onClick={() => setShowHidden((prev) => !prev)}
          >
            {showHidden ? 'Showing Hidden' : 'Hidden Excluded'}
          </button>

          <div className="adm-search-wrap">
            <Search size={15} className="adm-search-icon" />
            <input
              className="adm-input adm-search-input"
              placeholder="Search products..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <button
            type="button"
            className="btn-crimson"
            style={{ padding: '9px 16px', fontSize: '0.82rem' }}
            onClick={openCreate}
          >
            <Plus size={14} /> Add Product
          </button>
        </div>
      </div>

      <div className="adm-table-wrap">
        {filtered.length === 0 ? (
          <div className="adm-empty">No products match your current filter.</div>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price (₹)</th>
                <th>Stock</th>
                <th>Visibility</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const dirty = draftPrices[p.id] !== undefined && draftPrices[p.id] !== String(p.priceInr);
                const hidden = p.isActive === false;
                return (
                  <tr key={p.id} className={hidden ? 'is-hidden-row' : undefined}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <img src={p.imageUrl} alt={p.name} className="adm-prod-thumb" />
                        <div>
                          <div style={{ fontWeight: 600 }}>{p.name}</div>
                          <div className="adm-muted">
                            {p.volumeLabel} {p.badge ? `· ${p.badge}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td>{p.category}</td>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <input
                          type="number"
                          className="adm-input adm-input--compact"
                          value={draftPrices[p.id] ?? String(p.priceInr)}
                          onChange={(e) =>
                            setDraftPrices((prev) => ({ ...prev, [p.id]: e.target.value }))
                          }
                          aria-label={`Price for ${p.name}`}
                        />
                        {dirty && (
                          <button
                            type="button"
                            className="adm-btn-sm adm-btn-sm--crimson"
                            onClick={() => void saveQuickPrice(p)}
                          >
                            Save
                          </button>
                        )}
                      </div>
                    </td>
                    <td>
                      <button
                        type="button"
                        className={`adm-status-pill ${
                          p.inStock ? 'adm-status-pill--completed' : 'adm-status-pill--pending'
                        }`}
                        style={{ border: 'none' }}
                        onClick={() => void onSaveProduct(p.id, { inStock: !p.inStock })}
                      >
                        {p.inStock ? 'In Stock' : 'Out of Stock'}
                      </button>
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
                        <button type="button" className="adm-btn-sm" onClick={() => openEdit(p)}>
                          <Pencil size={12} /> Edit
                        </button>
                        <button
                          type="button"
                          className={`adm-btn-sm ${hidden ? '' : 'adm-btn-sm--danger'}`}
                          onClick={() => void onSaveProduct(p.id, { isActive: hidden })}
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
                {drawerMode === 'create' ? 'Add Herbal Product' : `Edit ${editing?.name}`}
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
                <label className="adm-label">Product Name</label>
                <input
                  className="adm-input"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Kasturi Manjal Glow Pack"
                />
              </div>

              <div className="adm-form-grid">
                <div>
                  <label className="adm-label">Category</label>
                  <select
                    className="adm-select"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ProductCategory)}
                  >
                    <option value="Skincare">Skincare</option>
                    <option value="Haircare">Haircare</option>
                    <option value="Bridal Kit">Bridal Kit</option>
                  </select>
                </div>
                <div>
                  <label className="adm-label">Size / Volume</label>
                  <input
                    className="adm-input"
                    value={volumeLabel}
                    onChange={(e) => setVolumeLabel(e.target.value)}
                    placeholder="100 g / 200 ml"
                  />
                </div>
              </div>

              <div className="adm-form-grid">
                <div>
                  <label className="adm-label">Selling Price (₹)</label>
                  <input
                    type="number"
                    min={20}
                    required
                    className="adm-input"
                    value={priceInr}
                    onChange={(e) => setPriceInr(e.target.value)}
                  />
                </div>
                <div>
                  <label className="adm-label">MRP (₹)</label>
                  <input
                    type="number"
                    min={20}
                    className="adm-input"
                    value={mrpInr}
                    onChange={(e) => setMrpInr(e.target.value)}
                  />
                </div>
              </div>

              <div className="adm-form-grid">
                <div>
                  <label className="adm-label">Badge</label>
                  <input
                    className="adm-input"
                    value={badge}
                    onChange={(e) => setBadge(e.target.value)}
                    placeholder="Bestseller / New Launch"
                  />
                </div>
                <div>
                  <label className="adm-label">Product Image</label>
                  <select
                    className="adm-select"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                  >
                    {IMAGE_PRESETS.map((img) => (
                      <option key={img.url} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="adm-label">Tagline</label>
                <input
                  className="adm-input"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                />
              </div>

              <div>
                <label className="adm-label">Key Ingredients</label>
                <input
                  className="adm-input"
                  value={ingredients}
                  onChange={(e) => setIngredients(e.target.value)}
                />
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
            </div>
            <div className="adm-drawer-foot">
              <button
                type="button"
                className="adm-btn-sm"
                onClick={() => setDrawerMode('closed')}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-crimson"
                style={{ padding: '10px 20px', fontSize: '0.86rem' }}
              >
                {drawerMode === 'create' ? 'Create Product' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
