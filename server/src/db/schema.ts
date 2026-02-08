import { sqliteTable, text, integer, real } from 'drizzle-orm/sqlite-core';

// Users table
export const users = sqliteTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  password: text('password').notNull(),
  name: text('name').notNull(),
  phone: text('phone'),
  role: text('role', { enum: ['admin', 'customer'] }).default('customer'),
  avatar: text('avatar'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// Categories table
export const categories = sqliteTable('categories', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  image: text('image'),
  parentId: text('parent_id'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  sortOrder: integer('sort_order').default(0),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

// Products table
export const products = sqliteTable('products', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  description: text('description'),
  shortDescription: text('short_description'),
  price: real('price').notNull(),
  comparePrice: real('compare_price'),
  cost: real('cost'),
  sku: text('sku'),
  barcode: text('barcode'),
  stock: integer('stock').default(0),
  lowStockThreshold: integer('low_stock_threshold').default(5),
  categoryId: text('category_id').references(() => categories.id),
  images: text('images'), // JSON array of image URLs
  thumbnail: text('thumbnail'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  isFeatured: integer('is_featured', { mode: 'boolean' }).default(false),
  weight: real('weight'),
  dimensions: text('dimensions'), // JSON {length, width, height}
  tags: text('tags'), // JSON array
  metaTitle: text('meta_title'),
  metaDescription: text('meta_description'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// Orders table
export const orders = sqliteTable('orders', {
  id: text('id').primaryKey(),
  orderNumber: text('order_number').notNull().unique(),
  userId: text('user_id').references(() => users.id),
  status: text('status', { 
    enum: ['pending', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'] 
  }).default('pending'),
  paymentStatus: text('payment_status', {
    enum: ['pending', 'paid', 'failed', 'refunded']
  }).default('pending'),
  paymentMethod: text('payment_method'),
  paymentReference: text('payment_reference'),
  subtotal: real('subtotal').notNull(),
  discount: real('discount').default(0),
  shipping: real('shipping').default(0),
  tax: real('tax').default(0),
  total: real('total').notNull(),
  currency: text('currency').default('PHP'),
  items: text('items').notNull(), // JSON array of order items
  shippingAddress: text('shipping_address'), // JSON
  billingAddress: text('billing_address'), // JSON
  notes: text('notes'),
  trackingNumber: text('tracking_number'),
  shippedAt: text('shipped_at'),
  deliveredAt: text('delivered_at'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// Cart table
export const carts = sqliteTable('carts', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id),
  sessionId: text('session_id'),
  items: text('items').notNull(), // JSON array
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// Wishlist table
export const wishlists = sqliteTable('wishlists', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id).notNull(),
  productId: text('product_id').references(() => products.id).notNull(),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

// Settings table (for admin CMS)
export const settings = sqliteTable('settings', {
  id: text('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value'),
  type: text('type', { enum: ['string', 'number', 'boolean', 'json'] }).default('string'),
  group: text('group').default('general'),
  updatedAt: text('updated_at').default('CURRENT_TIMESTAMP'),
});

// Activity Log for admin
export const activityLogs = sqliteTable('activity_logs', {
  id: text('id').primaryKey(),
  userId: text('user_id').references(() => users.id),
  action: text('action').notNull(),
  entity: text('entity'),
  entityId: text('entity_id'),
  details: text('details'), // JSON
  ipAddress: text('ip_address'),
  userAgent: text('user_agent'),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});

// Coupons
export const coupons = sqliteTable('coupons', {
  id: text('id').primaryKey(),
  code: text('code').notNull().unique(),
  type: text('type', { enum: ['percentage', 'fixed'] }).notNull(),
  value: real('value').notNull(),
  minOrderAmount: real('min_order_amount'),
  maxDiscount: real('max_discount'),
  usageLimit: integer('usage_limit'),
  usedCount: integer('used_count').default(0),
  startDate: text('start_date'),
  endDate: text('end_date'),
  isActive: integer('is_active', { mode: 'boolean' }).default(true),
  createdAt: text('created_at').default('CURRENT_TIMESTAMP'),
});
