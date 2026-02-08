import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import jwt from 'jsonwebtoken';
import { sqlite } from '../db';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || 'silvera-v2-secret-key';

// Get wishlist
router.get('/', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Unauthorized' });

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);

    const items = sqlite.prepare(`
      SELECT w.*, p.name, p.price, p.thumbnail, p.slug
      FROM wishlists w
      JOIN products p ON w.product_id = p.id
      WHERE w.user_id = ?
    `).all(decoded.userId);

    res.json(items);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Add to wishlist
router.post('/add', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Unauthorized' });

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);
    const { productId } = req.body;

    const existing = sqlite.prepare(
      'SELECT id FROM wishlists WHERE user_id = ? AND product_id = ?'
    ).get(decoded.userId, productId);

    if (existing) {
      return res.json({ message: 'Already in wishlist' });
    }

    const id = uuid();
    sqlite.prepare('INSERT INTO wishlists (id, user_id, product_id) VALUES (?, ?, ?)')
      .run(id, decoded.userId, productId);

    res.status(201).json({ message: 'Added to wishlist', id });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Remove from wishlist
router.delete('/:productId', (req, res) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) return res.status(401).json({ error: 'Unauthorized' });

    const token = authHeader.split(' ')[1];
    const decoded: any = jwt.verify(token, JWT_SECRET);

    sqlite.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?')
      .run(decoded.userId, req.params.productId);

    res.json({ message: 'Removed from wishlist' });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
