import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { sqlite } from '../db';

const router = Router();

// Get all products (with filters)
router.get('/', (req, res) => {
  try {
    const { category, featured, search, page = 1, limit = 20 } = req.query;
    let query = 'SELECT * FROM products WHERE is_active = 1';
    const params: any[] = [];

    if (category) {
      query += ' AND category_id = ?';
      params.push(category);
    }
    if (featured === 'true') {
      query += ' AND is_featured = 1';
    }
    if (search) {
      query += ' AND (name LIKE ? OR description LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }

    query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
    params.push(Number(limit), (Number(page) - 1) * Number(limit));

    const products = sqlite.prepare(query).all(...params);
    const total: any = sqlite.prepare('SELECT COUNT(*) as count FROM products WHERE is_active = 1').get();

    res.json({ 
      products: products.map((p: any) => ({
        ...p,
        images: p.images ? JSON.parse(p.images) : [],
        tags: p.tags ? JSON.parse(p.tags) : []
      })),
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: total.count,
        pages: Math.ceil(total.count / Number(limit))
      }
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get single product
router.get('/:idOrSlug', (req, res) => {
  try {
    const { idOrSlug } = req.params;
    const product: any = sqlite.prepare(
      'SELECT * FROM products WHERE (id = ? OR slug = ?) AND is_active = 1'
    ).get(idOrSlug, idOrSlug);

    if (!product) return res.status(404).json({ error: 'Product not found' });

    res.json({
      ...product,
      images: product.images ? JSON.parse(product.images) : [],
      tags: product.tags ? JSON.parse(product.tags) : [],
      dimensions: product.dimensions ? JSON.parse(product.dimensions) : null
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get featured products
router.get('/featured/list', (req, res) => {
  try {
    const products = sqlite.prepare(
      'SELECT * FROM products WHERE is_active = 1 AND is_featured = 1 ORDER BY created_at DESC LIMIT 10'
    ).all();

    res.json(products.map((p: any) => ({
      ...p,
      images: p.images ? JSON.parse(p.images) : []
    })));
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
