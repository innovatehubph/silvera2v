import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import jwt from 'jsonwebtoken';
import { sqlite } from '../db';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'silvera-v2-secret-key';

function generateOrderNumber() {
  const date = new Date();
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `SLV-${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(date.getDate()).padStart(2, '0')}-${rand}`;
}

// Get user orders
router.get('/', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Unauthorized' });

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);

    const orders = sqlite.prepare(
      'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC'
    ).all(decoded.userId);

    res.json(orders.map((o: any) => ({
      ...o,
      items: JSON.parse(o.items),
      shippingAddress: o.shipping_address ? JSON.parse(o.shipping_address) : null
    })));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single order
router.get('/:id', (req, res) => {
  try {
    const order: any = sqlite.prepare('SELECT * FROM orders WHERE id = ? OR order_number = ?').get(req.params.id, req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found' });

    res.json({
      ...order,
      items: JSON.parse(order.items),
      shippingAddress: order.shipping_address ? JSON.parse(order.shipping_address) : null,
      billingAddress: order.billing_address ? JSON.parse(order.billing_address) : null
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Create order
router.post('/', (req, res) => {
  try {
    const { items, shippingAddress, billingAddress, paymentMethod, notes } = req.body;
    
    let userId = null;
    const authHeader = req.headers.authorization;
    if (authHeader) {
      try {
        const token = authHeader.split(' ')[1];
        const decoded: any = jwt.verify(token, JWT_SECRET);
        userId = decoded.userId;
      } catch {}
    }

    // Calculate totals
    let subtotal = 0;
    for (const item of items) {
      const product: any = sqlite.prepare('SELECT price FROM products WHERE id = ?').get(item.productId);
      if (product) subtotal += product.price * item.quantity;
    }

    const shipping = subtotal >= 1500 ? 0 : 150; // Free shipping over 1500
    const total = subtotal + shipping;

    const id = uuid();
    const orderNumber = generateOrderNumber();

    sqlite.prepare(`
      INSERT INTO orders (id, order_number, user_id, items, subtotal, shipping, total, 
        shipping_address, billing_address, payment_method, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, orderNumber, userId,
      JSON.stringify(items),
      subtotal, shipping, total,
      JSON.stringify(shippingAddress),
      JSON.stringify(billingAddress),
      paymentMethod, notes
    );

    res.status(201).json({
      id,
      orderNumber,
      subtotal,
      shipping,
      total,
      status: 'pending',
      paymentStatus: 'pending'
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
