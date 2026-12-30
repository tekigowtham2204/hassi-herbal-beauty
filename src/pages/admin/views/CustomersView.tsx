import { useMemo, useState, type FormEvent } from 'react';
import { MessageCircle, Pencil, Phone, Search, X } from 'lucide-react';
import type { CustomerProfile } from '../../../types';
import { buildWhatsAppUrl, formatInr } from '../../../utils/salonHelpers';

interface CustomersViewProps {
  customers: CustomerProfile[];
  onUpdateCustomer: (
    phone: string,
    patch: { name?: string; defaultAddress?: string; skinHairNotes?: string },
  ) => Promise<void>;
}

export function CustomersView({ customers, onUpdateCustomer }: CustomersViewProps) {
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<CustomerProfile | null>(null);
  const [name, setName] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        (c.skinHairNotes || '').toLowerCase().includes(q),
    );
  }, [customers, query]);

  const openEdit = (c: CustomerProfile) => {
    setEditing(c);
    setName(c.name);
    setAddress(c.defaultAddress || '');
    setNotes(c.skinHairNotes || '');
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    await onUpdateCustomer(editing.phone, {
      name: name.trim(),
      defaultAddress: address.trim(),
      skinHairNotes: notes.trim(),
    });
    setEditing(null);
  };

  return (
    <>
      <div className="adm-toolbar">
        <div className="adm-muted" style={{ fontSize: '0.86rem' }}>
          <strong>{customers.length}</strong> saved customer profile(s) in SQLite database
        </div>
        <div className="adm-search-wrap">
          <Search size={15} className="adm-search-icon" />
          <input
            className="adm-input adm-search-input"
            placeholder="Search name, phone, skin notes..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <div className="adm-table-wrap">
        {filtered.length === 0 ? (
          <div className="adm-empty">
            No customer profiles yet. Regulars are automatically saved on every booking or order.
          </div>
        ) : (
          <table className="adm-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Visits</th>
                <th>Orders</th>
                <th>Total Spend</th>
                <th>Skin / Hair Notes</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((c) => (
                <tr key={c.phone}>
                  <td>
                    <div style={{ fontWeight: 600 }}>{c.name || 'Regular Client'}</div>
                    <div className="adm-muted">{c.phoneDisplay || `+91 ${c.phone}`}</div>
                  </td>
                  <td className="adm-mono">{c.visitCount}</td>
                  <td className="adm-mono">{c.orderCount}</td>
                  <td className="adm-mono">{formatInr(c.totalSpentInr || 0)}</td>
                  <td style={{ maxWidth: 240 }}>
                    <span className="adm-muted">{c.skinHairNotes || '—'}</span>
                  </td>
                  <td>
                    <div className="adm-row-actions">
                      <a
                        href={buildWhatsAppUrl(
                          c.phone,
                          `Namaste ${c.name || 'there'}! Greeting from Hassi Herbal Beauty (Tanuku). Would you like to book your next visit?`,
                        )}
                        target="_blank"
                        rel="noreferrer"
                        className="adm-btn-sm adm-btn-sm--wa"
                      >
                        <MessageCircle size={12} /> WhatsApp
                      </a>
                      <button
                        type="button"
                        className="adm-btn-sm"
                        onClick={() => {
                          window.location.href = `tel:+91${c.phone}`;
                        }}
                      >
                        <Phone size={12} />
                      </button>
                      <button type="button" className="adm-btn-sm" onClick={() => openEdit(c)}>
                        <Pencil size={12} /> Notes
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {editing && (
        <div className="adm-drawer-backdrop" onClick={() => setEditing(null)}>
          <form className="adm-drawer" onClick={(e) => e.stopPropagation()} onSubmit={handleSave}>
            <div className="adm-drawer-head">
              <div>
                <h3 className="adm-card-title">{editing.name || 'Customer Profile'}</h3>
                <span className="adm-muted">{editing.phoneDisplay || `+91 ${editing.phone}`}</span>
              </div>
              <button type="button" className="adm-btn-sm" onClick={() => setEditing(null)}>
                <X size={16} />
              </button>
            </div>
            <div className="adm-drawer-body">
              <div>
                <label className="adm-label">Customer Name</label>
                <input className="adm-input" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="adm-label">Saved Delivery Address (Tanuku)</label>
                <textarea
                  rows={2}
                  className="adm-textarea"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="Autofilled on future Herbal Shop orders"
                />
              </div>
              <div>
                <label className="adm-label">Internal Skin / Hair Notes (Owner Only)</label>
                <textarea
                  rows={4}
                  className="adm-textarea"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Sensitive skin, prefers warm herbal wax, allergic to chemical bleach"
                />
              </div>
            </div>
            <div className="adm-drawer-foot">
              <button type="button" className="adm-btn-sm" onClick={() => setEditing(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-crimson" style={{ padding: '10px 20px', fontSize: '0.86rem' }}>
                Save Profile
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
