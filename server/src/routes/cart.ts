import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import jwt from 'jsonwebtoken';
import { sqlite } from '../db';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'silvera-v2-secret-key';

function getCartId(req: any) {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    try {
      const token = authHeader.split(' ')[1];
      const decoded: any = jwt.verify(token, JWT_SECRET);
      return { userId: decoded.userId, sessionId: null };
    } catch {}
  }
  return { userId: null, sessionId: req.headers['x-session-id'] || uuid() };
}

// Get cart
router.get('/', (req, res) => {
  try {
    const { userId, sessionId } = getCartId(req);
    const cart: any = userId 
      ? sqlite.prepare('SELECT * FROM carts WHERE user_id = ?').get(userId)
      : sqlite.prepare('SELECT * FROM carts WHERE session_id = ?').get(sessionId);

    if (!cart) {
      return res.json({ items: [], total: 0 });
    }

    const items = JSON.parse(cart.items);
    
    // Enrich with product data
    const enrichedItems = items.map((item: any) => {
      const product: any = sqlite.prepare('SELECT id, name, price, thumbnail, stock FROM products WHERE id = ?').get(item.productId);
      return { ...item, product };
    });

    const total = enrichedItems.reduce((sum: number, item: any) => 
      sum + (item.product?.price || 0) * item.quantity, 0
    );

    res.json({ items: enrichedItems, total, sessionId });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Add to cart
router.post('/add', (req, res) => {
  try {
    const { productId, quantity = 1 } = req.body;
    const { userId, sessionId } = getCartId(req);

    let cart: any = userId 
      ? sqlite.prepare('SELECT * FROM carts WHERE user_id = ?').get(userId)
      : sqlite.prepare('SELECT * FROM carts WHERE session_id = ?').get(sessionId);

    let items = cart ? JSON.parse(cart.items) : [];
    const existingIndex = items.findIndex((i: any) => i.productId === productId);

    if (existingIndex >= 0) {
      items[existingIndex].quantity += quantity;
    } else {
      items.push({ productId, quantity });
    }

    if (cart) {
      sqlite.prepare('UPDATE carts SET items = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(JSON.stringify(items), cart.id);
    } else {
      const id = uuid();
      sqlite.prepare('INSERT INTO carts (id, user_id, session_id, items) VALUES (?, ?, ?, ?)')
        .run(id, userId, sessionId, JSON.stringify(items));
    }

    res.json({ message: 'Added to cart', items });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Update cart item
router.put('/update', (req, res) => {
  try {
    const { productId, quantity } = req.body;
    const { userId, sessionId } = getCartId(req);

    const cart: any = userId 
      ? sqlite.prepare('SELECT * FROM carts WHERE user_id = ?').get(userId)
      : sqlite.prepare('SELECT * FROM carts WHERE session_id = ?').get(sessionId);

    if (!cart) return res.status(404).json({ error: 'Cart not found' });

    let items = JSON.parse(cart.items);
    
    if (quantity <= 0) {
      items = items.filter((i: any) => i.productId !== productId);
    } else {
      const index = items.findIndex((i: any) => i.productId === productId);
      if (index >= 0) items[index].quantity = quantity;
    }

    sqlite.prepare('UPDATE carts SET items = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(JSON.stringify(items), cart.id);

    res.json({ message: 'Cart updated', items });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Clear cart
router.delete('/clear', (req, res) => {
  try {
    const { userId, sessionId } = getCartId(req);
    
    if (userId) {
      sqlite.prepare('DELETE FROM carts WHERE user_id = ?').run(userId);
    } else {
      sqlite.prepare('DELETE FROM carts WHERE session_id = ?').run(sessionId);
    }

    res.json({ message: 'Cart cleared' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
