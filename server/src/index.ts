import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';

import './db'; // Initializes database on import
import authRoutes from './routes/auth';
import productRoutes from './routes/products';
import categoryRoutes from './routes/categories';
import cartRoutes from './routes/cart';
import orderRoutes from './routes/orders';
import wishlistRoutes from './routes/wishlist';
import adminRoutes from './routes/admin';
import uploadRoutes from './routes/upload';
import paymentRoutes from './routes/payment';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT) || 3852;

app.use(cors());
app.use(express.json());

// Static files for uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/wishlist', wishlistRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/upload', uploadRoutes);
app.use('/api/payment', paymentRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'Silvera V2 E-Commerce',
    version: '2.0.0',
    timestamp: new Date().toISOString(),
    features: [
      'Product Management',
      'Order Management',
      'User Authentication',
      'Admin CMS',
      'NexusPay Integration',
      'Cart & Wishlist'
    ]
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🛒 Silvera V2 E-Commerce Backend running on port ${PORT}`);
  console.log(`📊 Admin Dashboard API: http://0.0.0.0:${PORT}/api/admin`);
  console.log(`💳 Payment API: http://0.0.0.0:${PORT}/api/payment`);
});
