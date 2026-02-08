import { sqlite } from '../src/db/index';
import fs from 'fs';
import path from 'path';

const DB_JSON_PATH = path.join(__dirname, '../data/db.json');

console.log('Starting migration from JSON to SQLite...\n');

// Create tables
const createTablesSQL = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  name TEXT NOT NULL,
  phone TEXT,
  role TEXT DEFAULT 'customer',
  avatar TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  image TEXT,
  parent_id TEXT,
  is_active INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  short_description TEXT,
  price REAL NOT NULL,
  compare_price REAL,
  cost REAL,
  sku TEXT,
  barcode TEXT,
  stock INTEGER DEFAULT 0,
  low_stock_threshold INTEGER DEFAULT 5,
  category_id TEXT,
  images TEXT,
  thumbnail TEXT,
  is_active INTEGER DEFAULT 1,
  is_featured INTEGER DEFAULT 0,
  weight REAL,
  dimensions TEXT,
  tags TEXT,
  meta_title TEXT,
  meta_description TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id)
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  order_number TEXT NOT NULL UNIQUE,
  user_id TEXT,
  status TEXT DEFAULT 'pending',
  payment_status TEXT DEFAULT 'pending',
  payment_method TEXT,
  payment_reference TEXT,
  subtotal REAL NOT NULL,
  discount REAL DEFAULT 0,
  shipping REAL DEFAULT 0,
  tax REAL DEFAULT 0,
  total REAL NOT NULL,
  currency TEXT DEFAULT 'PHP',
  items TEXT NOT NULL,
  shipping_address TEXT,
  billing_address TEXT,
  notes TEXT,
  tracking_number TEXT,
  shipped_at TEXT,
  delivered_at TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS carts (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  session_id TEXT,
  items TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS wishlists (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id),
  FOREIGN KEY (product_id) REFERENCES products(id),
  UNIQUE(user_id, product_id)
);

CREATE TABLE IF NOT EXISTS settings (
  id TEXT PRIMARY KEY,
  key TEXT NOT NULL UNIQUE,
  value TEXT,
  type TEXT DEFAULT 'string',
  group_name TEXT DEFAULT 'general',
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS activity_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  action TEXT NOT NULL,
  entity TEXT,
  entity_id TEXT,
  details TEXT,
  ip_address TEXT,
  user_agent TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  type TEXT NOT NULL,
  value REAL NOT NULL,
  min_order_amount REAL,
  max_discount REAL,
  usage_limit INTEGER,
  used_count INTEGER DEFAULT 0,
  start_date TEXT,
  end_date TEXT,
  is_active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`;

console.log('Creating tables...');
sqlite.exec(createTablesSQL);
console.log('Tables created\n');

// Load JSON data
const jsonData = JSON.parse(fs.readFileSync(DB_JSON_PATH, 'utf-8'));

// Migrate users
console.log('Migrating users...');
const userStmt = sqlite.prepare(`
  INSERT OR IGNORE INTO users (id, email, password, name, phone, role, avatar, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
jsonData.users?.forEach((user: any) => {
  userStmt.run(
    user.id, user.email, user.password, user.name, user.phone,
    user.role, user.avatar, user.created_at, user.updated_at
  );
});
console.log(`Migrated ${jsonData.users?.length || 0} users\n`);

// Migrate categories
console.log('Migrating categories...');
const catStmt = sqlite.prepare(`
  INSERT OR IGNORE INTO categories (id, name, slug, description, image, parent_id, is_active, sort_order, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
jsonData.categories?.forEach((cat: any) => {
  catStmt.run(
    cat.id, cat.name, cat.slug, cat.description, cat.image,
    cat.parent_id, cat.is_active ? 1 : 0, cat.sort_order, cat.created_at
  );
});
console.log(`Migrated ${jsonData.categories?.length || 0} categories\n`);

// Migrate products
console.log('Migrating products...');
const prodStmt = sqlite.prepare(`
  INSERT OR IGNORE INTO products (
    id, name, slug, description, short_description, price, compare_price, cost, sku, barcode,
    stock, low_stock_threshold, category_id, images, thumbnail, is_active, is_featured,
    weight, dimensions, tags, meta_title, meta_description, created_at, updated_at
  ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
`);
jsonData.products?.forEach((prod: any) => {
  prodStmt.run(
    prod.id, prod.name, prod.slug, prod.description, prod.short_description,
    prod.price, prod.compare_price, prod.cost, prod.sku, prod.barcode,
    prod.stock, prod.low_stock_threshold, prod.category_id, prod.images, prod.thumbnail,
    prod.is_active ? 1 : 0, prod.is_featured ? 1 : 0,
    prod.weight, prod.dimensions, prod.tags, prod.meta_title, prod.meta_description,
    prod.created_at, prod.updated_at
  );
});
console.log(`Migrated ${jsonData.products?.length || 0} products\n`);

console.log('Creating indexes...');
sqlite.exec(`
  CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
  CREATE INDEX IF NOT EXISTS idx_products_slug ON products(slug);
  CREATE INDEX IF NOT EXISTS idx_categories_slug ON categories(slug);
  CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
  CREATE INDEX IF NOT EXISTS idx_wishlist_user ON wishlists(user_id);
  CREATE INDEX IF NOT EXISTS idx_cart_user ON carts(user_id);
`);
console.log('Indexes created\n');

console.log('Migration completed successfully!');
console.log('Database location: data/silverav2.db');

const counts = sqlite.prepare(`
  SELECT 'users' as table_name, COUNT(*) as count FROM users
  UNION ALL SELECT 'categories', COUNT(*) FROM categories
  UNION ALL SELECT 'products', COUNT(*) FROM products
  UNION ALL SELECT 'orders', COUNT(*) FROM orders
`).all();

console.log('\nDatabase counts:');
counts.forEach((row: any) => {
  console.log(`  ${row.table_name}: ${row.count}`);
});

process.exit(0);
