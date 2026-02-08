import { Router } from 'express';
import { v4 as uuid } from 'uuid';
import { sqlite } from '../db';

const router = Router();

// Get all categories
router.get('/', (req, res) => {
  try {
    const categories = sqlite.prepare(
      'SELECT * FROM categories WHERE is_active = 1 ORDER BY sort_order ASC'
    ).all();
    res.json(categories);
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Get category by slug
router.get('/:slug', (req, res) => {
  try {
    const category: any = sqlite.prepare(
      'SELECT * FROM categories WHERE slug = ? AND is_active = 1'
    ).get(req.params.slug);

    if (!category) return res.status(404).json({ error: 'Category not found' });

    // Get products in this category
    const products = sqlite.prepare(
      'SELECT * FROM products WHERE category_id = ? AND is_active = 1'
    ).all(category.id);

    res.json({
      ...category,
      products: products.map((p: any) => ({
        ...p,
        images: p.images ? JSON.parse(p.images) : []
      }))
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

export default router;
