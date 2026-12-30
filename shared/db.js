import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_SALON_CONFIG,
  INITIAL_PRODUCTS,
  INITIAL_SERVICES,
} from './catalogSeed.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.join(__dirname, '..');
const DATA_DIR = path.join(ROOT_DIR, 'data');
const LEGACY_STORE_PATH = path.join(DATA_DIR, 'store.json');
const DB_PATH = process.env.DATABASE_PATH || path.join(DATA_DIR, 'hassi.db');

let dbInstance = null;

function normalizePhone10(raw) {
  return String(raw || '').replace(/\D/g, '').slice(-10);
}

export function getDb() {
  if (dbInstance) return dbInstance;
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');

  db.exec(`
    CREATE TABLE IF NOT EXISTS salon_config (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      data_json TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS services (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      sort_order INTEGER NOT NULL DEFAULT 0,
      data_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS customers (
      phone TEXT PRIMARY KEY,
      name TEXT NOT NULL DEFAULT '',
      default_address TEXT NOT NULL DEFAULT '',
      skin_hair_notes TEXT NOT NULL DEFAULT '',
      visit_count INTEGER NOT NULL DEFAULT 0,
      order_count INTEGER NOT NULL DEFAULT 0,
      total_spent_inr INTEGER NOT NULL DEFAULT 0,
      last_service_ids_json TEXT NOT NULL DEFAULT '[]',
      last_visit_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      customer_phone TEXT NOT NULL,
      preferred_date TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      data_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_bookings_phone ON bookings(customer_phone);
    CREATE INDEX IF NOT EXISTS idx_bookings_date ON bookings(preferred_date);
    CREATE INDEX IF NOT EXISTS idx_bookings_status ON bookings(status);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_phone TEXT NOT NULL,
      status TEXT NOT NULL,
      created_at TEXT NOT NULL,
      data_json TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(customer_phone);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  `);

  dbInstance = db;
  seedIfEmpty(db);
  return db;
}

function seedIfEmpty(db) {
  const cfgRow = db.prepare('SELECT id FROM salon_config WHERE id = 1').get();
  if (cfgRow) return;

  let seed = {
    salonConfig: { ...DEFAULT_SALON_CONFIG, updatedAt: new Date().toISOString() },
    services: INITIAL_SERVICES.map((s) => ({ ...s })),
    products: INITIAL_PRODUCTS.map((p) => ({ ...p, isActive: p.isActive !== false })),
    bookings: [],
    orders: [],
  };

  if (fs.existsSync(LEGACY_STORE_PATH)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(LEGACY_STORE_PATH, 'utf8'));
      if (legacy.salonConfig) seed.salonConfig = legacy.salonConfig;
      if (Array.isArray(legacy.services) && legacy.services.length) seed.services = legacy.services;
      if (Array.isArray(legacy.products) && legacy.products.length) seed.products = legacy.products;
      if (Array.isArray(legacy.bookings)) seed.bookings = legacy.bookings;
      if (Array.isArray(legacy.orders)) seed.orders = legacy.orders;
      console.log('[DB] Migrated legacy data/store.json into SQLite:', DB_PATH);
    } catch {
      console.warn('[DB] Could not parse legacy store.json — seeding defaults.');
    }
  }

  writeSalonConfig(seed.salonConfig, db);
  replaceServices(seed.services, db);
  replaceProducts(seed.products, db);

  const insertBooking = db.prepare(
    'INSERT OR REPLACE INTO bookings (id, customer_phone, preferred_date, status, created_at, data_json) VALUES (?, ?, ?, ?, ?, ?)',
  );
  for (const b of seed.bookings) {
    const phone10 = normalizePhone10(b.customerPhone);
    insertBooking.run(b.id, phone10, b.preferredDate || '', b.status || 'pending', b.createdAt || new Date().toISOString(), JSON.stringify(b));
    if (phone10.length === 10) {
      upsertCustomerFromBooking(b, db);
    }
  }

  const insertOrder = db.prepare(
    'INSERT OR REPLACE INTO orders (id, customer_phone, status, created_at, data_json) VALUES (?, ?, ?, ?, ?)',
  );
  for (const o of seed.orders) {
    const phone10 = normalizePhone10(o.customerPhone);
    insertOrder.run(o.id, phone10, o.status || 'pending', o.createdAt || new Date().toISOString(), JSON.stringify(o));
    if (phone10.length === 10) {
      upsertCustomerFromOrder(o, db);
    }
  }
}

function writeSalonConfig(cfg, db = getDb()) {
  const updatedAt = cfg.updatedAt || new Date().toISOString();
  db.prepare(
    'INSERT INTO salon_config (id, data_json, updated_at) VALUES (1, ?, ?) ON CONFLICT(id) DO UPDATE SET data_json = excluded.data_json, updated_at = excluded.updated_at',
  ).run(JSON.stringify({ ...cfg, updatedAt }), updatedAt);
}

function replaceServices(services, db = getDb()) {
  db.prepare('DELETE FROM services').run();
  const stmt = db.prepare('INSERT INTO services (id, sort_order, data_json) VALUES (?, ?, ?)');
  services.forEach((s, idx) => {
    stmt.run(s.id, idx, JSON.stringify(s));
  });
}

function replaceProducts(products, db = getDb()) {
  db.prepare('DELETE FROM products').run();
  const stmt = db.prepare('INSERT INTO products (id, sort_order, data_json) VALUES (?, ?, ?)');
  products.forEach((p, idx) => {
    stmt.run(p.id, idx, JSON.stringify({ ...p, isActive: p.isActive !== false }));
  });
}

export function readStoreDb() {
  const db = getDb();
  const cfgRow = db.prepare('SELECT data_json FROM salon_config WHERE id = 1').get();
  const salonConfig = cfgRow ? JSON.parse(cfgRow.data_json) : { ...DEFAULT_SALON_CONFIG };
  const services = db
    .prepare('SELECT data_json FROM services ORDER BY sort_order ASC')
    .all()
    .map((r) => JSON.parse(r.data_json));
  const products = db
    .prepare('SELECT data_json FROM products ORDER BY sort_order ASC')
    .all()
    .map((r) => ({ ...JSON.parse(r.data_json), isActive: JSON.parse(r.data_json).isActive !== false }));
  const bookings = db
    .prepare('SELECT data_json FROM bookings ORDER BY created_at DESC')
    .all()
    .map((r) => JSON.parse(r.data_json));
  const orders = db
    .prepare('SELECT data_json FROM orders ORDER BY created_at DESC')
    .all()
    .map((r) => JSON.parse(r.data_json));
  return { salonConfig, services, products, bookings, orders };
}

export function saveSalonConfigDb(cfg) {
  writeSalonConfig(cfg);
}

export function upsertServiceDb(service, prepend = false) {
  const db = getDb();
  const existing = db.prepare('SELECT sort_order FROM services WHERE id = ?').get(service.id);
  if (existing) {
    db.prepare('UPDATE services SET data_json = ? WHERE id = ?').run(JSON.stringify(service), service.id);
    return;
  }
  const minRow = db.prepare('SELECT MIN(sort_order) AS m FROM services').get();
  const maxRow = db.prepare('SELECT MAX(sort_order) AS m FROM services').get();
  const order = prepend ? Number(minRow?.m ?? 0) - 1 : Number(maxRow?.m ?? 0) + 1;
  db.prepare('INSERT INTO services (id, sort_order, data_json) VALUES (?, ?, ?)').run(
    service.id,
    order,
    JSON.stringify(service),
  );
}

export function upsertProductDb(product, prepend = false) {
  const db = getDb();
  const clean = { ...product, isActive: product.isActive !== false };
  const existing = db.prepare('SELECT sort_order FROM products WHERE id = ?').get(clean.id);
  if (existing) {
    db.prepare('UPDATE products SET data_json = ? WHERE id = ?').run(JSON.stringify(clean), clean.id);
    return;
  }
  const minRow = db.prepare('SELECT MIN(sort_order) AS m FROM products').get();
  const maxRow = db.prepare('SELECT MAX(sort_order) AS m FROM products').get();
  const order = prepend ? Number(minRow?.m ?? 0) - 1 : Number(maxRow?.m ?? 0) + 1;
  db.prepare('INSERT INTO products (id, sort_order, data_json) VALUES (?, ?, ?)').run(
    clean.id,
    order,
    JSON.stringify(clean),
  );
}

export function upsertCustomerFromBooking(booking, db = getDb()) {
  const phone10 = normalizePhone10(booking.customerPhone);
  if (phone10.length !== 10) return;
  const now = new Date().toISOString();
  const existing = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone10);
  const serviceIdsJson = JSON.stringify(Array.isArray(booking.serviceIds) ? booking.serviceIds : []);
  if (!existing) {
    db.prepare(
      `INSERT INTO customers (phone, name, default_address, skin_hair_notes, visit_count, order_count, total_spent_inr, last_service_ids_json, last_visit_at, created_at, updated_at)
       VALUES (?, ?, '', '', 1, 0, ?, ?, ?, ?, ?)`,
    ).run(
      phone10,
      booking.customerName || '',
      Number(booking.totalAmountInr || 0),
      serviceIdsJson,
      booking.preferredDate || now.slice(0, 10),
      now,
      now,
    );
  } else {
    db.prepare(
      `UPDATE customers
       SET name = ?, visit_count = visit_count + 1, total_spent_inr = total_spent_inr + ?,
           last_service_ids_json = ?, last_visit_at = ?, updated_at = ?
       WHERE phone = ?`,
    ).run(
      booking.customerName || existing.name,
      Number(booking.totalAmountInr || 0),
      serviceIdsJson,
      booking.preferredDate || existing.last_visit_at,
      now,
      phone10,
    );
  }
}

export function upsertCustomerFromOrder(order, db = getDb()) {
  const phone10 = normalizePhone10(order.customerPhone);
  if (phone10.length !== 10) return;
  const now = new Date().toISOString();
  const address =
    order.fulfillmentMethod && order.fulfillmentMethod !== 'salon_pickup'
      ? String(order.deliveryAddress || '')
      : '';
  const existing = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone10);
  if (!existing) {
    db.prepare(
      `INSERT INTO customers (phone, name, default_address, skin_hair_notes, visit_count, order_count, total_spent_inr, last_service_ids_json, last_visit_at, created_at, updated_at)
       VALUES (?, ?, ?, '', 0, 1, ?, '[]', ?, ?, ?)`,
    ).run(
      phone10,
      order.customerName || '',
      address,
      Number(order.totalAmountInr || 0),
      now.slice(0, 10),
      now,
      now,
    );
  } else {
    db.prepare(
      `UPDATE customers
       SET name = ?, default_address = ?, order_count = order_count + 1,
           total_spent_inr = total_spent_inr + ?, last_visit_at = ?, updated_at = ?
       WHERE phone = ?`,
    ).run(
      order.customerName || existing.name,
      address || existing.default_address,
      Number(order.totalAmountInr || 0),
      existing.last_visit_at || now.slice(0, 10),
      now,
      phone10,
    );
  }
}

export function insertBookingDb(booking) {
  const db = getDb();
  const phone10 = normalizePhone10(booking.customerPhone);
  db.prepare(
    'INSERT INTO bookings (id, customer_phone, preferred_date, status, created_at, data_json) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(booking.id, phone10, booking.preferredDate, booking.status, booking.createdAt, JSON.stringify(booking));
  upsertCustomerFromBooking(booking, db);
}

export function updateBookingDb(booking) {
  const db = getDb();
  db.prepare('UPDATE bookings SET status = ?, data_json = ? WHERE id = ?').run(
    booking.status,
    JSON.stringify(booking),
    booking.id,
  );
}

export function insertOrderDb(order) {
  const db = getDb();
  const phone10 = normalizePhone10(order.customerPhone);
  db.prepare(
    'INSERT INTO orders (id, customer_phone, status, created_at, data_json) VALUES (?, ?, ?, ?, ?)',
  ).run(order.id, phone10, order.status, order.createdAt, JSON.stringify(order));
  upsertCustomerFromOrder(order, db);
}

export function updateOrderDb(order) {
  const db = getDb();
  db.prepare('UPDATE orders SET status = ?, data_json = ? WHERE id = ?').run(
    order.status,
    JSON.stringify(order),
    order.id,
  );
}

function mapCustomerRow(row) {
  let lastServiceIds = [];
  try {
    lastServiceIds = JSON.parse(row.last_service_ids_json || '[]');
  } catch {
    lastServiceIds = [];
  }
  return {
    phone: row.phone,
    phoneDisplay: `+91 ${row.phone}`,
    name: row.name,
    defaultAddress: row.default_address,
    skinHairNotes: row.skin_hair_notes,
    visitCount: Number(row.visit_count || 0),
    orderCount: Number(row.order_count || 0),
    totalSpentInr: Number(row.total_spent_inr || 0),
    lastServiceIds,
    lastVisitAt: row.last_visit_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function getCustomerByPhoneDb(rawPhone) {
  const phone10 = normalizePhone10(rawPhone);
  if (phone10.length !== 10) return null;
  const db = getDb();
  const row = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone10);
  if (!row) return null;
  return mapCustomerRow(row);
}

export function listCustomersDb() {
  const db = getDb();
  return db
    .prepare('SELECT * FROM customers ORDER BY updated_at DESC')
    .all()
    .map(mapCustomerRow);
}

export function updateCustomerNotesDb(rawPhone, patch) {
  const phone10 = normalizePhone10(rawPhone);
  if (phone10.length !== 10) return null;
  const db = getDb();
  const row = db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone10);
  if (!row) return null;
  const now = new Date().toISOString();
  const nextName = patch.name !== undefined ? String(patch.name).trim().slice(0, 80) : row.name;
  const nextAddress =
    patch.defaultAddress !== undefined ? String(patch.defaultAddress).trim().slice(0, 300) : row.default_address;
  const nextNotes =
    patch.skinHairNotes !== undefined ? String(patch.skinHairNotes).trim().slice(0, 500) : row.skin_hair_notes;
  db.prepare(
    'UPDATE customers SET name = ?, default_address = ?, skin_hair_notes = ?, updated_at = ? WHERE phone = ?',
  ).run(nextName, nextAddress, nextNotes, now, phone10);
  return mapCustomerRow(db.prepare('SELECT * FROM customers WHERE phone = ?').get(phone10));
}

export function getDbPath() {
  return DB_PATH;
}
