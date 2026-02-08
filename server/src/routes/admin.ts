import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { sqlite } from '../db';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'silvera-v2-secret-key';

// Admin auth middleware
function adminAuth(req: any, res: any, next: any) {
  const authHeader = req.headers.authorization;
  if (!authHeader) return res.status(401).json({ error: 'Unauthorized' });

  try {
    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);
    if (decoded.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
    req.user = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Invalid token' });
  }
}

// Dashboard stats
router.get('/dashboard', adminAuth, (req, res) => {
  try {
    const totalProducts: any = sqlite.prepare('SELECT COUNT(*) as count FROM products').get();
    const totalOrders: any = sqlite.prepare('SELECT COUNT(*) as count FROM orders').get();
    const totalUsers: any = sqlite.prepare('SELECT COUNT(*) as count FROM users WHERE role = "customer"').get();
    const totalRevenue: any = sqlite.prepare('SELECT SUM(total) as sum FROM orders WHERE payment_status = "paid"').get();
    
    const recentOrders = sqlite.prepare(`
      SELECT o.*, u.name as customer_name 
      FROM orders o 
      LEFT JOIN users u ON o.user_id = u.id 
      ORDER BY o.created_at DESC LIMIT 10
    `).all();

    const lowStockProducts = sqlite.prepare(
      'SELECT * FROM products WHERE stock <= low_stock_threshold AND is_active = 1'
    ).all();

    const ordersByStatus = sqlite.prepare(`
      SELECT status, COUNT(*) as count FROM orders GROUP BY status
    `).all();

    res.json({
      stats: {
        totalProducts: totalProducts.count,
        totalOrders: totalOrders.count,
        totalUsers: totalUsers.count,
        totalRevenue: totalRevenue.sum || 0,
      },
      recentOrders: recentOrders.map((o: any) => ({
        ...o,
        items: JSON.parse(o.items)
      })),
      lowStockProducts,
      ordersByStatus,
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// PRODUCT MANAGEMENT
router.get('/products', adminAuth, (req, res) => {
  try {
    const products = sqlite.prepare('SELECT * FROM products ORDER BY created_at DESC').all();
    res.json(products.map((p: any) => ({
      ...p,
      images: p.images ? JSON.parse(p.images) : []
    })));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/products', adminAuth, (req, res) => {
  try {
    const { name, description, shortDescription, price, comparePrice, cost, sku, barcode, 
      stock, categoryId, images, thumbnail, isFeatured, weight, dimensions, tags } = req.body;
    
    const id = uuid();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

    sqlite.prepare(`
      INSERT INTO products (id, name, slug, description, short_description, price, compare_price, 
        cost, sku, barcode, stock, category_id, images, thumbnail, is_featured, weight, dimensions, tags)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, name, slug, description, shortDescription, price, comparePrice, cost, sku, barcode,
      stock || 0, categoryId, JSON.stringify(images || []), thumbnail, isFeatured ? 1 : 0,
      weight, JSON.stringify(dimensions), JSON.stringify(tags || []));

    res.status(201).json({ id, slug, message: 'Product created' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/products/:id', adminAuth, (req, res) => {
  try {
    const { name, description, shortDescription, price, comparePrice, cost, sku, barcode,
      stock, categoryId, images, thumbnail, isActive, isFeatured, weight, dimensions, tags } = req.body;

    sqlite.prepare(`
      UPDATE products SET name = ?, description = ?, short_description = ?, price = ?, 
        compare_price = ?, cost = ?, sku = ?, barcode = ?, stock = ?, category_id = ?,
        images = ?, thumbnail = ?, is_active = ?, is_featured = ?, weight = ?, 
        dimensions = ?, tags = ?, updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).run(name, description, shortDescription, price, comparePrice, cost, sku, barcode,
      stock, categoryId, JSON.stringify(images || []), thumbnail, isActive ? 1 : 0,
      isFeatured ? 1 : 0, weight, JSON.stringify(dimensions), JSON.stringify(tags || []), req.params.id);

    res.json({ message: 'Product updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.delete('/products/:id', adminAuth, (req, res) => {
  try {
    sqlite.prepare('DELETE FROM products WHERE id = ?').run(req.params.id);
    res.json({ message: 'Product deleted' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// CATEGORY MANAGEMENT
router.post('/categories', adminAuth, (req, res) => {
  try {
    const { name, description, image, parentId } = req.body;
    const id = uuid();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

    sqlite.prepare(`
      INSERT INTO categories (id, name, slug, description, image, parent_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, name, slug, description, image, parentId);

    res.status(201).json({ id, slug });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/categories/:id', adminAuth, (req, res) => {
  try {
    const { name, description, image, isActive, sortOrder } = req.body;
    sqlite.prepare(`
      UPDATE categories SET name = ?, description = ?, image = ?, is_active = ?, sort_order = ?
      WHERE id = ?
    `).run(name, description, image, isActive ? 1 : 0, sortOrder, req.params.id);
    res.json({ message: 'Category updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// ORDER MANAGEMENT
router.get('/orders', adminAuth, (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    let query = 'SELECT o.*, u.name as customer_name, u.email as customer_email FROM orders o LEFT JOIN users u ON o.user_id = u.id';
    const params: any[] = [];

    if (status) {
      query += ' WHERE o.status = ?';
      params.push(status);
    }

    query += ' ORDER BY o.created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const orders = sqlite.prepare(query).all(...params);
    res.json(orders.map((o: any) => ({
      ...o,
      items: JSON.parse(o.items),
      shippingAddress: o.shipping_address ? JSON.parse(o.shipping_address) : null
    })));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/orders/:id/status', adminAuth, (req, res) => {
  try {
    const { status, trackingNumber } = req.body;
    const updates: string[] = ['status = ?', 'updated_at = CURRENT_TIMESTAMP'];
    const params: any[] = [status];

    if (trackingNumber) {
      updates.push('tracking_number = ?');
      params.push(trackingNumber);
    }
    if (status === 'shipped') {
      updates.push('shipped_at = CURRENT_TIMESTAMP');
    }
    if (status === 'delivered') {
      updates.push('delivered_at = CURRENT_TIMESTAMP');
    }

    params.push(req.params.id);
    sqlite.prepare(`UPDATE orders SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    res.json({ message: 'Order updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// USER MANAGEMENT
router.get('/users', adminAuth, (req, res) => {
  try {
    const users = sqlite.prepare(
      'SELECT id, email, name, phone, role, avatar, created_at FROM users ORDER BY created_at DESC'
    ).all();
    res.json(users);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/users', adminAuth, async (req, res) => {
  try {
    const { email, password, name, phone, role } = req.body;
    const id = uuid();
    const hashedPassword = await bcrypt.hash(password, 10);

    sqlite.prepare(`
      INSERT INTO users (id, email, password, name, phone, role) VALUES (?, ?, ?, ?, ?, ?)
    `).run(id, email, hashedPassword, name, phone, role || 'customer');

    res.status(201).json({ id, message: 'User created' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// SETTINGS
router.get('/settings', adminAuth, (req, res) => {
  try {
    const settings = sqlite.prepare('SELECT * FROM settings').all();
    const grouped: any = {};
    settings.forEach((s: any) => {
      if (!grouped[s.group]) grouped[s.group] = {};
      grouped[s.group][s.key] = s.type === 'json' ? JSON.parse(s.value) : s.value;
    });
    res.json(grouped);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.put('/settings', adminAuth, (req, res) => {
  try {
    const { settings } = req.body;
    for (const [key, value] of Object.entries(settings)) {
      const existing = sqlite.prepare('SELECT id FROM settings WHERE key = ?').get(key);
      const val = typeof value === 'object' ? JSON.stringify(value) : String(value);
      const type = typeof value === 'object' ? 'json' : typeof value;

      if (existing) {
        sqlite.prepare('UPDATE settings SET value = ?, type = ?, updated_at = CURRENT_TIMESTAMP WHERE key = ?')
          .run(val, type, key);
      } else {
        sqlite.prepare('INSERT INTO settings (id, key, value, type) VALUES (?, ?, ?, ?)')
          .run(uuid(), key, val, type);
      }
    }
    res.json({ message: 'Settings updated' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// COUPONS
router.get('/coupons', adminAuth, (req, res) => {
  try {
    const coupons = sqlite.prepare('SELECT * FROM coupons ORDER BY created_at DESC').all();
    res.json(coupons);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

router.post('/coupons', adminAuth, (req, res) => {
  try {
    const { code, type, value, minOrderAmount, maxDiscount, usageLimit, startDate, endDate } = req.body;
    const id = uuid();

    sqlite.prepare(`
      INSERT INTO coupons (id, code, type, value, min_order_amount, max_discount, usage_limit, start_date, end_date)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(id, code.toUpperCase(), type, value, minOrderAmount, maxDiscount, usageLimit, startDate, endDate);

    res.status(201).json({ id, message: 'Coupon created' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
